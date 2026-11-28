import { NextRequest, NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { emitOrderUpdated, emitTableUpdated } from "@/lib/realtime";
import { updateOrderSchema } from "@/lib/validation";
import { getTenantDb } from "@/lib/tenant-db";
import type { Order, Update } from "@/data";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireStaffSession([
      "owner",
      "manager",
      "kitchen",
      "waiter",
    ]);
    const db = await getTenantDb(session);
    const { id } = await context.params;

    const order = await db.orders.findById(id);

    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireStaffSession([
      "owner",
      "manager",
      "kitchen",
      "waiter",
    ]);
    const db = await getTenantDb(session);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = updateOrderSchema.parse(body);

    const existing = await db.orders.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Role checks
    if (session.role === "kitchen") {
      if (
        parsed.status &&
        !["accepted", "preparing", "ready"].includes(parsed.status)
      ) {
        return NextResponse.json(
          { error: "Kitchen staff can only accept, prepare, or mark orders ready" },
          { status: 403 }
        );
      }
    }
    if (session.role === "waiter") {
      if (
        parsed.status &&
        !["served", "completed"].includes(parsed.status)
      ) {
        return NextResponse.json(
          { error: "Waiter staff can only mark ready orders as served or completed" },
          { status: 403 }
        );
      }
    }

    const next: Order = { ...existing, items: existing.items.map((it) => ({ ...it })) };

    if (
      typeof parsed.itemIndex === "number" &&
      parsed.itemStatus &&
      next.items[parsed.itemIndex]
    ) {
      next.items[parsed.itemIndex].itemStatus = parsed.itemStatus;
      if (next.status === "accepted" && parsed.itemStatus === "prepping") {
        next.status = "preparing";
        next.preparingAt = next.preparingAt ?? new Date();
      }
    }

    let notifyKitchen = false;
    let notifyWaiterReady = false;

    if (parsed.status) {
      next.status = parsed.status;
      const now = new Date();
      if (parsed.status === "accepted") {
        next.acceptedAt = next.acceptedAt ?? now;
        next.assignedChef =
          parsed.assignedChef ?? next.assignedChef ?? session.name;
        notifyKitchen = true;
      } else if (parsed.status === "preparing") {
        next.acceptedAt = next.acceptedAt ?? now;
        next.preparingAt = next.preparingAt ?? now;
        next.assignedChef =
          parsed.assignedChef ?? next.assignedChef ?? session.name;
        next.items.forEach((item) => {
          if (item.itemStatus === "queued") item.itemStatus = "prepping";
        });
      } else if (parsed.status === "ready") {
        next.readyAt = now;
        next.assignedRunner =
          parsed.assignedRunner ?? next.assignedRunner ?? session.name;
        next.items.forEach((item) => {
          item.itemStatus = "done";
        });
        notifyWaiterReady = true;
      } else if (parsed.status === "served") {
        next.servedAt = now;
        next.assignedRunner =
          parsed.assignedRunner ?? next.assignedRunner ?? session.name;
      } else if (parsed.status === "completed") {
        next.completedAt = now;
      } else if (parsed.status === "rejected") {
        next.rejectionReason =
          parsed.rejectionReason || "Item unavailable / modified by host";
      }
    }

    if (parsed.paymentStatus) {
      if (session.role === "kitchen") {
        return NextResponse.json(
          { error: "Kitchen staff cannot modify payment status" },
          { status: 403 }
        );
      }
      next.paymentStatus = parsed.paymentStatus;
      if (parsed.paymentStatus === "paid") {
        next.status = "completed";
        next.completedAt = new Date();

        const ref = `TXN-STAFF-${Date.now().toString().slice(-6)}`;
        const nowPaid = new Date();
        await db.payments.create({
          tableId: existing.tableId,
          tableNumber: existing.tableNumber,
          orderIds: [existing._id],
          billNumber: existing.orderNumber.replace("#ORD-", "BILL-"),
          billStatus: "PAID",
          customerSessionId: existing.guestSessionId,
          items: existing.items.map((it) => ({
            menuItemId: it.menuItemId,
            name: it.name,
            quantity: it.quantity,
            unitPrice: it.unitPrice,
            lineTotal: it.unitPrice * it.quantity,
          })),
          subtotal: existing.subtotal,
          taxAmount: existing.taxAmount,
          serviceCharge: existing.serviceCharge || 0,
          discountAmount: 0,
          tipAmount: existing.tipAmount || 0,
          totalAmount: existing.totalAmount,
          method: parsed.paymentMethod ?? "cash",
          status: "completed",
          splitCount: 1,
          transactionRef: ref,
          verifiedByUserId: session.userId,
          verifiedByName: session.name,
          verifiedAt: nowPaid,
          paidAt: nowPaid,
          history: [
            {
              event: "PAYMENT_VERIFIED",
              actorRole: session.role,
              actorId: session.userId,
              actorName: session.name,
              note: `Marked ${(parsed.paymentMethod ?? "cash").toUpperCase()} paid on live orders dashboard`,
              timestamp: nowPaid.toISOString(),
            },
          ],
        });

        await db.serviceRequests.updateMany(
          {
            tableId: existing.tableId,
            type: "bill",
            status: { $ne: "resolved" },
          },
          { $set: { status: "resolved", resolvedAt: new Date() } }
        );
      }
    }

    if (parsed.assignedChef) next.assignedChef = parsed.assignedChef;
    if (parsed.assignedRunner) next.assignedRunner = parsed.assignedRunner;

    const patch: NonNullable<Update<Order>["$set"]> = {
      status: next.status,
      items: next.items,
    };
    if (next.paymentStatus) patch.paymentStatus = next.paymentStatus;
    if (next.acceptedAt) patch.acceptedAt = next.acceptedAt;
    if (next.preparingAt) patch.preparingAt = next.preparingAt;
    if (next.readyAt) patch.readyAt = next.readyAt;
    if (next.servedAt) patch.servedAt = next.servedAt;
    if (next.completedAt) patch.completedAt = next.completedAt;
    if (next.assignedChef) patch.assignedChef = next.assignedChef;
    if (next.assignedRunner) patch.assignedRunner = next.assignedRunner;
    if (next.rejectionReason) patch.rejectionReason = next.rejectionReason;

    const order = await db.orders.updateOne({ _id: existing._id }, { $set: patch });
    if (!order) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    // Update table floor status cleanly based on active orders at that table
    const table = await db.tables.findById(order.tableId);
    if (table) {
      const openOrders = await db.orders.find({
        tableId: table._id,
        status: { $in: ["pending", "accepted", "preparing", "ready"] },
      });

      let tableStatus = table.status;
      if (openOrders.some((o) => o.status === "ready")) {
        tableStatus = "ready";
      } else if (openOrders.some((o) => o.status === "pending")) {
        tableStatus = "order_new";
      } else if (
        openOrders.some(
          (o) => o.status === "accepted" || o.status === "preparing"
        )
      ) {
        tableStatus = "preparing";
      } else if (order.status === "served") {
        tableStatus = "occupied";
      } else if (order.status === "completed") {
        tableStatus = order.paymentStatus === "paid" ? "dirty" : "occupied";
      } else if (order.status === "rejected" && openOrders.length === 0) {
        tableStatus = "occupied";
      }

      const updatedTable = await db.tables.updateOne(
        { _id: table._id },
        { $set: { status: tableStatus } }
      );
      await emitTableUpdated(session.restaurantId, updatedTable ?? table);
    }

    await emitOrderUpdated(session.restaurantId, order.tableId, order, {
      notifyKitchen,
      notifyWaiterReady,
    });

    return NextResponse.json({ order });
  } catch (err) {
    return handleApiError(err);
  }
}
