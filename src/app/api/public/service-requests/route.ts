import { NextRequest, NextResponse } from "next/server";
import type { TableStatus } from "@/data/schema";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/api-utils";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { emitServiceRequest, emitTableUpdated } from "@/lib/realtime";
import { tableSessionCookieName, validateOrEnsureCustomerSession } from "@/lib/table-session";
import { createServiceRequestSchema } from "@/lib/validation";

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

    // Deduplicate active requests of the same type for this table
    const existingActive = await db.serviceRequests.findOne({
      tableId: table._id,
      type: parsed.type,
      status: "active",
    });

    if (existingActive) {
      return NextResponse.json({
        serviceRequest: existingActive,
        alreadyActive: true,
      });
    }

    const serviceRequest = await db.serviceRequests.create({
      tableId: table._id,
      tableNumber: table.tableNumber,
      tableZone: table.zone,
      guestSessionId: activeGuestSessionId,
      type: parsed.type,
      note: parsed.note,
      status: "active",
    });

    let nextStatus: TableStatus | undefined;
    if (parsed.type === "bill") {
      nextStatus = "bill_requested";
    } else if (parsed.type === "waiter" || parsed.type === "sommelier") {
      nextStatus = "call_waiter";
    }
    const updatedTable =
      (await db.tables.updateOne(
        { _id: table._id },
        { $set: { ...(nextStatus ? { status: nextStatus } : {}), lastActiveAt: new Date() } }
      )) ?? table;

    await emitServiceRequest(restaurant._id, table._id, "service:requested", serviceRequest);
    await emitTableUpdated(restaurant._id, updatedTable);

    return NextResponse.json({ serviceRequest }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
