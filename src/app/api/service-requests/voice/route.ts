import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/data";
import { handleApiError, parseBody } from "@/lib/api-utils";
import { HttpError, RateLimitError } from "@/lib/errors";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { clientIp, rateLimit } from "@/lib/rate-limit";
import {
  tableSessionCookieName,
  validateOrEnsureCustomerSession,
  verifyTableSessionToken,
} from "@/lib/table-session";
import { getTenantDbFromVerifiedSession } from "@/lib/tenant-db";
import {
  classifyVoiceIntent,
  containsAbusiveText,
  sanitizeVoiceText,
} from "@/server/services/voice-service";
import { createServiceRequest } from "@/server/services/service-requests";
import { z } from "zod";

const voiceIntentSchema = z
  .object({
    transcript: z.string().min(1).max(200),
    language: z.enum(["en-IN", "hi-IN"]),
    audioPublicId: z.string().max(300).optional(),
    audioFormat: z.string().max(20).optional(),
  })
  .strict();

const TABLE_ID_PATTERN =
  /^(?:[0-9a-fA-F]{24}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;

export async function POST(req: NextRequest) {
  try {
    const ipLimit = await rateLimit(`voice-ip:${clientIp(req)}`, {
      limit: 20,
      windowSec: 60,
    });
    if (!ipLimit.allowed) throw new RateLimitError(ipLimit.retryAfterSec);

    const parsed = await parseBody(req, voiceIntentSchema);
    const transcript = sanitizeVoiceText(parsed.transcript);
    if (!transcript) throw new HttpError(400, "Please say or type a service request.");
    if (containsAbusiveText(transcript)) {
      throw new HttpError(400, "Please rephrase your request politely.");
    }

    const tableId = req.headers.get("x-dineplus-table-id")?.trim() ?? "";
    if (!TABLE_ID_PATTERN.test(tableId)) {
      throw new HttpError(401, "Please refresh your table session and try again.");
    }
    const cookieToken =
      req.cookies.get(tableSessionCookieName(tableId))?.value ?? null;
    if (!cookieToken) {
      throw new HttpError(401, "Your table session has expired. Please rescan the table QR.");
    }
    const signedSession = await verifyTableSessionToken(cookieToken);
    if (!signedSession || signedSession.tid !== tableId) {
      throw new HttpError(401, "Your table session could not be verified.");
    }

    const [store, db] = await Promise.all([
      getStore(),
      getTenantDbFromVerifiedSession(signedSession.rid),
    ]);
    const [restaurant, table] = await Promise.all([
      store.restaurants.findById(signedSession.rid),
      db.tables.findById(signedSession.tid),
    ]);
    if (!restaurant || !table) {
      throw new HttpError(401, "Your table session could not be verified.");
    }

    const validated = await resolveValidatedTableContext({
      restaurantSlug: restaurant.slug,
      tableNumber: table.tableNumber,
      token: table.qrToken,
    });
    if (!validated.ok || validated.table._id !== table._id) {
      throw new HttpError(
        validated.ok ? 403 : validated.status,
        validated.ok ? "Your table session could not be verified." : validated.message
      );
    }

    const session = await validateOrEnsureCustomerSession(validated.db, {
      table: validated.table,
      guestSessionId: signedSession.sid,
      cookieToken,
    });
    const settings = await validated.db.restaurantSettings.findOne({});
    if (settings?.enableVoiceServiceRequests === false) {
      throw new HttpError(403, "Voice service requests are currently turned off.");
    }

    const action = req.headers.get("x-dineplus-voice-action") ?? "classify";
    if (action !== "classify" && action !== "send") {
      throw new HttpError(400, "Invalid voice request action.");
    }

    const sessionLimit = await rateLimit(`voice-session:${session.sessionId}`, {
      limit: 6,
      windowSec: 60,
    });
    if (!sessionLimit.allowed) throw new RateLimitError(sessionLimit.retryAfterSec);

    const result = await classifyVoiceIntent(transcript);

    if (action === "send") {
      const confirmedIntent = req.headers.get("x-dineplus-confirmed-intent");
      if (
        confirmedIntent !== "CALL_WAITER" &&
        confirmedIntent !== "TABLE_WATER" &&
        confirmedIntent !== "REQUEST_BILL" &&
        confirmedIntent !== "SOMMELIER" &&
        confirmedIntent !== "CUSTOM"
      ) {
        throw new HttpError(400, "Please confirm the detected request first.");
      }
      if (result.intent === "UNKNOWN") {
        return NextResponse.json({
          ...result,
          transcript,
          language: parsed.language,
        });
      }
      if (result.intent !== confirmedIntent) {
        return NextResponse.json({
          ...result,
          transcript,
          language: parsed.language,
          confirmationChanged: true,
        });
      }
      const requestType = {
        CALL_WAITER: "waiter",
        TABLE_WATER: "water",
        REQUEST_BILL: "bill",
        SOMMELIER: "sommelier",
        CUSTOM: "custom",
      } as const;
      const note =
        result.intent === "CUSTOM"
          ? result.note ?? transcript
          : {
              CALL_WAITER: `Table ${table.tableNumber} · Assistance requested`,
              TABLE_WATER: `Table ${table.tableNumber} · Water refill requested`,
              REQUEST_BILL: `Table ${table.tableNumber} · Requested bill settlement`,
              SOMMELIER: `Table ${table.tableNumber} · Beverage consultation requested`,
            }[result.intent];
      const created = await createServiceRequest({
        db: validated.db,
        restaurantId: restaurant._id,
        tableId: table._id,
        tableNumber: table.tableNumber,
        tableZone: table.zone,
        guestSessionId: session.sessionId,
        type: requestType[result.intent],
        note,
        source: "voice",
        transcript,
        language: parsed.language,
        audioPublicId: parsed.audioPublicId,
        audioFormat: parsed.audioFormat,
      });
      return NextResponse.json({
        ...created,
        intent: result.intent,
        transcript,
        language: parsed.language,
      }, { status: created.alreadyActive ? 200 : 201 });
    }

    return NextResponse.json({ ...result, transcript, language: parsed.language });
  } catch (err) {
    return handleApiError(err);
  }
}
