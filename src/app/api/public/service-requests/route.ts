import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/api-utils";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { tableSessionCookieName, validateOrEnsureCustomerSession } from "@/lib/table-session";
import { createServiceRequestSchema } from "@/lib/validation";
import { createServiceRequest } from "@/server/services/service-requests";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = createServiceRequestSchema.parse(body);

    await enforceRateLimit(req, "orderPlace", parsed.tableToken);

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

    const { restaurant, table, db } = validated;

    const cookieToken = req.cookies.get(tableSessionCookieName(table._id))?.value ?? null;
    let activeGuestSessionId = parsed.guestSessionId?.trim();
    if (activeGuestSessionId && activeGuestSessionId.length >= 4) {
      const customerSession = await validateOrEnsureCustomerSession(db, {
        table,
        guestSessionId: activeGuestSessionId,
        cookieToken,
      });
      activeGuestSessionId = customerSession.sessionId;
    }

    const created = await createServiceRequest({
      db,
      restaurantId: restaurant._id,
      tableId: table._id,
      tableNumber: table.tableNumber,
      tableZone: table.zone,
      guestSessionId: activeGuestSessionId,
      type: parsed.type,
      note: parsed.note,
      source: "tap",
    });

    return NextResponse.json(
      created,
      { status: created.alreadyActive ? 200 : 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
