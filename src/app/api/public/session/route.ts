import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, parseBody } from "@/lib/api-utils";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { enforceRateLimit } from "@/lib/rate-limit";
import {
  startOrResumeCustomerSession,
  TABLE_SESSION_TTL_SECONDS,
  tableSessionCookieName,
} from "@/lib/table-session";

const sessionInitSchema = z.object({
  restaurantSlug: z.string().min(1),
  tableNumber: z.string().min(1).optional(),
  tableToken: z.string().min(1),
  guestSessionId: z.string().max(120).optional(),
  startFresh: z.boolean().optional(),
});

export async function POST(req: NextRequest) {
  try {
    const parsed = await parseBody(req, sessionInitSchema);
    await enforceRateLimit(req, "publicRead", parsed.tableToken);

    const validated = await resolveValidatedTableContext({
      restaurantSlug: parsed.restaurantSlug,
      tableNumber: parsed.tableNumber,
      token: parsed.tableToken,
    });

    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.message, reason: validated.reason },
        { status: validated.status }
      );
    }

    const { table, db } = validated;
    const cookieName = tableSessionCookieName(table._id);
    const cookieToken = req.cookies.get(cookieName)?.value ?? null;

    const result = await startOrResumeCustomerSession(db, {
      table,
      guestSessionId: parsed.guestSessionId,
      startFresh: parsed.startFresh,
      cookieToken,
    });

    if (!result.ok) {
      const res = NextResponse.json(
        {
          sessionClosed: true,
          reason: result.reason,
          message: result.message,
        },
        { status: 200 }
      );
      res.cookies.delete(cookieName);
      return res;
    }

    const res = NextResponse.json({
      sessionClosed: false,
      sessionId: result.session.sessionId,
      expiresAt: result.expiresAt,
      tableId: table._id,
    });

    res.cookies.set(cookieName, result.cookieToken, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: TABLE_SESSION_TTL_SECONDS,
    });

    return res;
  } catch (err) {
    return handleApiError(err);
  }
}
