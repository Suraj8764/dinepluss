import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { NextRequest, NextResponse } from "next/server";
import { requirePermission } from "@/lib/auth";
import { handleApiError, assertSameOrigin } from "@/lib/api-utils";
import { getEnv, integrations } from "@/lib/env";

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif"]);
const MAX_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    await requirePermission("subscription:view");
    const env = getEnv();
    if (!integrations(env).storage) return NextResponse.json({ error: "Receipt uploads are not configured" }, { status: 503 });
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File) || !ALLOWED.has(file.type) || file.size > MAX_BYTES) {
      return NextResponse.json({ error: "Choose a JPEG, PNG, WebP, or AVIF image under 5MB" }, { status: 400 });
    }
    cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });
    const buffer = Buffer.from(await file.arrayBuffer());
    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      cloudinary.uploader.upload_stream({ resource_type: "image", folder: "dineplus/subscription-receipts", transformation: [{ quality: "auto", fetch_format: "auto" }, { width: 1200, height: 1200, crop: "limit" }] }, (error, uploaded) => {
        if (error || !uploaded) reject(error ?? new Error("Upload failed"));
        else resolve(uploaded);
      }).end(buffer);
    });
    return NextResponse.json({ url: result.secure_url });
  } catch (error) {
    return handleApiError(error);
  }
}
