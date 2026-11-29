import { NextRequest, NextResponse } from "next/server";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";
import { getEnv, integrations } from "@/lib/env";
import { handleApiError } from "@/lib/api-utils";
import { HttpError } from "@/lib/errors";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { tableSessionCookieName, validateOrEnsureCustomerSession, verifyTableSessionToken } from "@/lib/table-session";
import { getTenantDbFromVerifiedSession } from "@/lib/tenant-db";

const ALLOWED_TYPES = new Set(["audio/webm", "audio/ogg", "audio/mp4", "audio/mpeg", "audio/wav"]);
const MAX_AUDIO_BYTES = 5 * 1024 * 1024;

export async function POST(req: NextRequest) {
  try {
    const tableId = req.headers.get("x-dineplus-table-id")?.trim() ?? "";
    const cookieToken = req.cookies.get(tableSessionCookieName(tableId))?.value ?? null;
    if (!tableId || !cookieToken) throw new HttpError(401, "Please refresh your table session and try again.");

    const signedSession = await verifyTableSessionToken(cookieToken);
    if (!signedSession || signedSession.tid !== tableId) throw new HttpError(401, "Your table session could not be verified.");

    const [db, store] = await Promise.all([getTenantDbFromVerifiedSession(signedSession.rid), (await import("@/data")).getStore()]);
    const [restaurant, table] = await Promise.all([
      store.restaurants.findById(signedSession.rid),
      db.tables.findById(signedSession.tid),
    ]);
    if (!restaurant || !table) throw new HttpError(401, "Your table session could not be verified.");

    const validated = await resolveValidatedTableContext({ restaurantSlug: restaurant.slug, tableNumber: table.tableNumber, token: table.qrToken });
    if (!validated.ok || validated.table._id !== table._id) throw new HttpError(401, "Your table session could not be verified.");

    await validateOrEnsureCustomerSession(validated.db, {
      table: validated.table,
      guestSessionId: signedSession.sid,
      cookieToken,
    });

    const form = await req.formData();
    const file = form.get("audio");
    if (!(file instanceof File)) throw new HttpError(400, "No voice recording provided.");
    if (!ALLOWED_TYPES.has(file.type)) throw new HttpError(415, "Unsupported audio format.");
    if (file.size > MAX_AUDIO_BYTES) throw new HttpError(413, "Voice recording is too large.");

    const env = getEnv();
    if (!integrations(env).storage) throw new HttpError(503, "Voice recording storage is not configured.");
    cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });

    const audioBytes = Buffer.from(await file.arrayBuffer());
    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      cloudinary.uploader.upload_stream(
        {
          resource_type: "video",
          type: "authenticated",
          folder: `dineplus/voice/${signedSession.rid}/${table._id}`,
          access_mode: "authenticated",
        },
        (error, uploaded) => error || !uploaded ? reject(error ?? new Error("Voice upload failed")) : resolve(uploaded)
      ).end(audioBytes);
    });

    return NextResponse.json({ publicId: result.public_id, format: result.format || file.type.split("/")[1] || "audio" });
  } catch (err) {
    return handleApiError(err);
  }
}
