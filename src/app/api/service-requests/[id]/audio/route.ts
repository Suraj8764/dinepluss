import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary } from "cloudinary";
import { requireStaffSession } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { HttpError } from "@/lib/errors";
import { getEnv, integrations } from "@/lib/env";
import { getTenantDb } from "@/lib/tenant-db";

export async function GET(req: NextRequest, context: { params: Promise<{ id: string }> }) {
  try {
    const session = await requireStaffSession(["owner", "restaurant_admin", "manager", "waiter"]);
    const db = await getTenantDb(session);
    const { id } = await context.params;
    const request = await db.serviceRequests.findById(id);
    if (!request) throw new HttpError(404, "Service request not found");
    if (!request.audioPublicId) throw new HttpError(404, "No voice recording is available");

    const env = getEnv();
    if (!integrations(env).storage) throw new HttpError(503, "Voice recording storage is not configured");
    cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });

    const expiresAt = Math.floor(Date.now() / 1000) + 300;
    const signedUrl = cloudinary.url(request.audioPublicId, {
      resource_type: "video",
      type: "authenticated",
      secure: true,
      sign_url: true,
      expires_at: expiresAt,
      format: request.audioFormat,
    });

    return NextResponse.json({ url: signedUrl, expiresAt: new Date(expiresAt * 1000).toISOString() });
  } catch (err) {
    return handleApiError(err);
  }
}
