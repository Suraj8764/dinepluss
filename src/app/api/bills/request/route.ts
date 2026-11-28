import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/data";
import type { BillLineItem, Order } from "@/data/schema";
import { handleApiError, roundCurrency } from "@/lib/api-utils";
import { requirePermission } from "@/lib/auth";
import {
  emitBillUpdated,
  emitOrderUpdated,
  emitTableUpdated,
} from "@/lib/realtime";
import { getTenantDb } from "@/lib/tenant-db";
import { requestBillSchema } from "@/lib/validation";
import { writeAudit } from "@/server/services/audit";

const BILL_TIMEOUT_MS = 3 * 60 * 1000;

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("bills:view");
    const body = await req.json();
    const parsed = requestBillSchema.parse(body);

    const [db, store] = await Promise.all([getTenantDb(session), getStore()]);

    let targetTableId: string | null = parsed.tableId ?? null;
    let targetSessionId: string | null = null;
    let candidateOrders: Order[] = [];

    if (parsed.orderId) {
      const primaryOrder = await db.orders.findById(parsed.orderId);
      if (!primaryOrder) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      if (
        primaryOrder.status === "cancelled" ||
        primaryOrder.status === "rejected"
      ) {
        return NextResponse.json(
          { error: "Cannot request bill for a cancelled or rejected order" },
          { status: 400 }
        );
      }
      if (primaryOrder.paymentStatus === "paid") {
        return NextResponse.json(
          { error: "This order is already paid" },
          { status: 409 }
        );
      }
      targetTableId = primaryOrder.tableId;
      targetSessionId = primaryOrder.guestSessionId;

      const sessionOrders = await db.orders.find(
        {
          tableId: primaryOrder.tableId,
          guestSessionId: primaryOrder.guestSessionId,
          paymentStatus: { $in: ["unpaid", "bill_requested"] },
          status: { $nin: ["cancelled", "rejected"] },
        },
        { sort: { createdAt: 1 } }
      );
      candidateOrders = sessionOrders.length > 0 ? sessionOrders : [primaryOrder];
    } else if (targetTableId) {
      const unpaidOnTable = await db.orders.find(
        {
          tableId: targetTableId,
          paymentStatus: { $in: ["unpaid", "bill_requested"] },
          status: { $nin: ["cancelled", "rejected"] },
        },
        { sort: { createdAt: 1 } }
      );
      if (unpaidOnTable.length === 0) {
        return NextResponse.json(
          { error: "No unpaid orders found for this table" },
          { status: 404 }
        );
      }
      targetSessionId = unpaidOnTable[unpaidOnTable.length - 1].guestSessionId;
      candidateOrders = unpaidOnTable.filter(
        (o) => o.guestSessionId === targetSessionId
      );
      if (candidateOrders.length === 0) candidateOrders = unpaidOnTable;
    }

    if (!targetTableId || candidateOrders.length === 0) {
      return NextResponse.json(
        { error: "No eligible orders found for billing" },
        { status: 404 }
      );
    }

    // Prevent duplicate active bill requests for the same table session or order
    const activeBills = await db.payments.find({
      tableId: targetTableId,
      billStatus: { $in: ["PAYMENT_REQUESTED", "CUSTOMER_CLAIMED_PAID"] },
    });
    const orderIdSet = new Set(candidateOrders.map((o) => o._id));
    const duplicate = activeBills.find(
      (b) =>
        (targetSessionId && b.customerSessionId === targetSessionId) ||
        b.orderIds.some((oid) => orderIdSet.has(oid))
    );
    if (duplicate) {
      return NextResponse.json(
        {
          error: "An active bill request already exists for this table session",
          existingBill: duplicate,
        },
        { status: 409 }
      );
    }

    const [table, restaurant, settings] = await Promise.all([
      db.tables.findById(targetTableId),
      store.restaurants.findById(db.restaurantId),
      db.restaurantSettings.findOne({}),
    ]);

    if (!table || !restaurant) {
      return NextResponse.json(
        { error: "Table or restaurant not found" },
        { status: 404 }
      );
    }

    // Compute authoritative bill breakdown directly from stored order items & quantities
    const lineItems: BillLineItem[] = [];
    let subtotal = 0;
    let tipAmount = 0;
    let serviceCharge = 0;

    for (const order of candidateOrders) {
      let orderItemsSubtotal = 0;
      for (const item of order.items) {
        const lineTotal = roundCurrency(item.unitPrice * item.quantity);
        orderItemsSubtotal = roundCurrency(orderItemsSubtotal + lineTotal);
        const custSummary = item.selectedCustomizations
          ?.map((c) => c.optionLabel)
          .filter(Boolean)
          .join(", ");
        lineItems.push({
          menuItemId: item.menuItemId,
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
          lineTotal,
          ...(custSummary ? { customizations: custSummary } : {}),
        });
      }
      subtotal = roundCurrency(
        subtotal + (orderItemsSubtotal > 0 ? orderItemsSubtotal : order.subtotal)
      );
      tipAmount = roundCurrency(tipAmount + (order.tipAmount || 0));
      serviceCharge = roundCurrency(serviceCharge + (order.serviceCharge || 0));
    }

    const discountAmount = Math.min(
      subtotal,
      roundCurrency(parsed.discountAmount ?? 0)
    );
    const taxableBase = Math.max(0, roundCurrency(subtotal - discountAmount));
    const taxAmount =
      discountAmount > 0
        ? roundCurrency(taxableBase * (restaurant.taxRate ?? 0.05))
        : roundCurrency(
          candidateOrders.reduce((s, o) => s + (o.taxAmount || 0), 0)
        );
    const totalAmount = roundCurrency(
      taxableBase + taxAmount + serviceCharge + tipAmount
    );

    const seq = await store.nextSequence(db.restaurantId, "bill_number");
    const billNumber = `BILL-${1000 + seq}`;
    const now = new Date();
    const expiresAt = new Date(now.getTime() + BILL_TIMEOUT_MS);

    const bill = await db.payments.create({
      tableId: table._id,
      tableNumber: table.tableNumber,
      orderIds: candidateOrders.map((o) => o._id),
      billNumber,
      billStatus: "PAYMENT_REQUESTED",
      customerSessionId: targetSessionId ?? "",
      items: lineItems,
      subtotal,
      taxAmount,
      serviceCharge,
      discountAmount,
      tipAmount,
      totalAmount,
      method: "upi",
      status: "pending",
      splitCount: 1,
      transactionRef: "",
      requestedAt: now,
      expiresAt,
      upiIdSnapshot: settings?.upiId?.trim() || undefined,
      upiHolderSnapshot:
        settings?.upiAccountHolder?.trim() || restaurant.name,
      upiQrSnapshot: settings?.upiQrImageUrl?.trim() || undefined,
      upiInstructionsSnapshot:
        settings?.upiPaymentInstructions?.trim() || undefined,
      history: [
        {
          event: "BILL_REQUESTED",
          actorRole: session.role,
          actorId: session.userId,
          actorName: session.name,
          note: `Requested ${billNumber} (${restaurant.currencySymbol}${totalAmount.toFixed(
            2
          )})`,
          timestamp: now.toISOString(),
        },
      ],
    });

    await db.orders.updateMany(
      { _id: { $in: candidateOrders.map((o) => o._id) } },
      { $set: { paymentStatus: "bill_requested" } }
    );

    const updatedTable =
      (await db.tables.updateOne(
        { _id: table._id },
        { $set: { status: "bill_requested" } }
      )) ?? table;

    await Promise.all([
      emitBillUpdated(db.restaurantId, table._id, bill),
      emitTableUpdated(db.restaurantId, updatedTable),
      ...candidateOrders.map((ord) =>
        emitOrderUpdated(db.restaurantId, table._id, {
          ...ord,
          paymentStatus: "bill_requested",
        })
      ),
      writeAudit({
        action: "bill.request",
        entityType: "payment",
        entityId: bill._id,
        restaurantId: db.restaurantId,
        actor: { userId: session.userId, role: session.role },
        req,
        metadata: { billNumber, tableNumber: table.tableNumber, totalAmount },
      }),
    ]);

    return NextResponse.json(
      { bill, serverTime: now.toISOString() },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
