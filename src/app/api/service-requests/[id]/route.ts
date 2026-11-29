import { NextRequest, NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { emitServiceRequest, emitTableUpdated } from "@/lib/realtime";
import { updateServiceRequestSchema } from "@/lib/validation";
import { getTenantDb } from "@/lib/tenant-db";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireStaffSession(["owner", "manager", "waiter"]);
    const db = await getTenantDb(session);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateServiceRequestSchema.parse(body);

    const sr = await db.serviceRequests.updateOne(
      { _id: id },
      {
        $set: {
          status: parsed.status,
          acknowledgedBy: session.name,
          ...(parsed.adminResponse ? { adminResponse: parsed.adminResponse } : {}),
          ...(parsed.status === "resolved" ? { resolvedAt: new Date() } : {}),
        },
      }
    );
    if (!sr) {
      return NextResponse.json(
        { error: "Service request not found" },
        { status: 404 }
      );
    }

    if (parsed.status === "resolved") {
      const table = await db.tables.findById(sr.tableId);
      if (table) {
        let updatedTable = table;
        if (sr.type === "turnover_clean") {
          updatedTable =
            (await db.tables.updateOne(
              { _id: table._id },
              { $set: { status: "available", currentGuestCount: 0 } }
            )) ?? table;
        } else if (
          table.status === "call_waiter" ||
          (sr.type === "bill" && table.status === "bill_requested")
        ) {
          updatedTable =
            (await db.tables.updateOne(
              { _id: table._id },
              { $set: { status: "occupied" } }
            )) ?? table;
        }
        await emitTableUpdated(session.restaurantId, updatedTable);
      }
    }

    await emitServiceRequest(
      session.restaurantId,
      sr.tableId,
      "service:updated",
      sr
    );

    return NextResponse.json({ serviceRequest: sr });
  } catch (err) {
    return handleApiError(err);
  }
}
