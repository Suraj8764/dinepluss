import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { requireStaffSession } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { getEnv, integrations } from "@/lib/env";
import { ForbiddenError, hasPermission, normalizeRole } from "@/lib/permissions";
import { assertRestaurantWritable } from "@/server/services/billing";

const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const MAX_FILE_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const session = await requireStaffSession(["owner", "manager"]);
    await assertRestaurantWritable(session.restaurantId);
    const role = normalizeRole(session.role);
    if (!role || (!hasPermission(role, "menu:write") && !hasPermission(role, "settings:write"))) {
      throw new ForbiddenError("You do not have permission to upload images");
    }

    const formData = await req.formData();
    const file = formData.get("file");
    const folderRaw = formData.get("folder");
    const folder =
      folderRaw === "upi-qr" ? "dineplus/upi-qr" : "dineplus/menu-items";

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "No file provided" },
        { status: 400 }
      );
    }

    if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPEG, PNG, WebP, GIF, and AVIF images are allowed" },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_BYTES) {
      return NextResponse.json(
        { error: "File size must be less than 5MB" },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const env = getEnv();
    if (!integrations(env).storage) {
      // Allow QR/small asset data-URI fallback when Cloudinary is unavailable
      if (folder === "dineplus/upi-qr" && file.size <= 1_000_000) {
        const b64 = buffer.toString("base64");
        return NextResponse.json({
          url: `data:${file.type};base64,${b64}`,
          publicId: `local-${Date.now()}`,
        });
      }
      return NextResponse.json(
        { error: "Cloudinary is not configured" },
        { status: 503 }
      );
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
            folder,
            transformation: [
              { quality: "auto", fetch_format: "auto" },
              { width: 800, height: 800, crop: "limit" },
            ],
          },
          (error, uploadResult) => {
            if (error || !uploadResult) {
              reject(error ?? new Error("Cloudinary upload failed"));
              return;
            }
            resolve(uploadResult);
          }
        )
        .end(buffer);
    });

    return NextResponse.json({
      url: result.secure_url,
      publicId: result.public_id,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
