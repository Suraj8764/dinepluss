import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { handleApiError } from "@/lib/api-utils";
import { getEnv, integrations } from "@/lib/env";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  tableSessionCookieName,
  validateOrEnsureCustomerSession,
} from "@/lib/table-session";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const formData = await req.formData();
    const restaurantSlug = String(formData.get("restaurantSlug") ?? "");
    const tableNumber = String(formData.get("tableNumber") ?? "");
    const tableToken = String(formData.get("tableToken") ?? "");
    const guestSessionId = String(formData.get("guestSessionId") ?? "");
    const file = formData.get("file");

    if (!restaurantSlug || !tableToken || !guestSessionId) {
      return NextResponse.json(
        { error: "Missing table session context" },
        { status: 400 }
      );
    }

    await enforceRateLimit(req, "orderPlace", tableToken);

    const validated = await resolveValidatedTableContext({
      restaurantSlug,
      tableNumber: tableNumber || undefined,
      token: tableToken,
    });
    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.message },
        { status: validated.status }
      );
    }

    const cookieToken =
      req.cookies.get(tableSessionCookieName(validated.table._id))?.value ?? null;
    await validateOrEnsureCustomerSession(validated.db, {
      table: validated.table,
      guestSessionId,
      cookieToken,
    });

    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file provided" }, { status: 400 });
    }
    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, and WebP images are allowed" },
        { status: 400 }
      );
    }
    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "Screenshot must be under 5MB" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const env = getEnv();
    if (!integrations(env).storage) {
      if (file.size > 900_000) {
        return NextResponse.json(
          { error: "Image too large without cloud storage configured (max 900KB)" },
          { status: 400 }
        );
      }
      return NextResponse.json({
        url: `data:${file.type};base64,${buffer.toString("base64")}`,
      });
    }

    cloudinary.config({
      cloud_name: env.CLOUDINARY_CLOUD_NAME,
      api_key: env.CLOUDINARY_API_KEY,
      api_secret: env.CLOUDINARY_API_SECRET,
      secure: true,
    });

    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      cloudinary.uploader
        .upload_stream(
          {
            resource_type: "image",
            folder: "dineplus/payment-proofs",
            transformation: [
              { quality: "auto", fetch_format: "auto" },
              { width: 900, height: 1200, crop: "limit" },
            ],
          },
          (error, uploadResult) => {
            if (error || !uploadResult) {
              reject(error ?? new Error("Upload failed"));
              return;
            }
            resolve(uploadResult);
          }
        )
        .end(buffer);
    });

    return NextResponse.json({ url: result.secure_url });
  } catch (err) {
    return handleApiError(err);
  }
}
