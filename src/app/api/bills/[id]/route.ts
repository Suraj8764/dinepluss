import { NextRequest, NextResponse } from "next/server";
import type { BillHistoryEntry } from "@/data/schema";
import { handleApiError } from "@/lib/api-utils";
import { requirePermission } from "@/lib/auth";
import {
  emitBillUpdated,
  emitOrderUpdated,
  emitServiceRequest,
  emitTableUpdated,
} from "@/lib/realtime";
import { getTenantDb } from "@/lib/tenant-db";
import { adminVerifyBillSchema } from "@/lib/validation";
import { writeAudit } from "@/server/services/audit";

const BILL_TIMEOUT_MS = 3 * 60 * 1000;

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("payments:mark");
    const db = await getTenantDb(session);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = adminVerifyBillSchema.parse(body);

    const existing = await db.payments.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Bill not found" }, { status: 404 });
    }

    const currentStatus =
      existing.billStatus ??
      (existing.status === "completed" ? "PAID" : "PAYMENT_REQUESTED");

    if (currentStatus === "PAID") {
      return NextResponse.json(
        { error: "This bill is already verified and marked PAID" },
        { status: 409 }
      );
    }

    if (currentStatus === "CANCELLED" && parsed.action !== "cancel") {
      return NextResponse.json(
        { error: "Cannot modify a cancelled bill" },
        { status: 400 }
      );
    }

    const now = new Date();
    const prevHistory: BillHistoryEntry[] = Array.isArray(existing.history)
      ? [...existing.history]
      : [];

    if (parsed.action === "mark_paid") {
      const ref =
        existing.customerUtr?.trim() ||
        existing.transactionRef?.trim() ||
        `TXN-${Date.now().toString().slice(-6)}`;

      prevHistory.push({
        event: "PAYMENT_VERIFIED",
        actorRole: session.role,
        actorId: session.userId,
        actorName: session.name,
        note: `Verified by ${session.name} (Ref: ${ref})`,
        timestamp: now.toISOString(),
      });

      const updatedBill = await db.payments.updateOne(
        { _id: existing._id, billStatus: { $ne: "PAID" } },
        {
          $set: {
            billStatus: "PAID",
            status: "completed",
            method: parsed.method ?? existing.method ?? "upi",
            transactionRef: ref,
            verifiedByUserId: session.userId,
            verifiedByName: session.name,
            verifiedAt: now,
            paidAt: now,
            history: prevHistory,
          },
        }
      );

      if (!updatedBill) {
        return NextResponse.json(
          { error: "Bill was already verified" },
          { status: 409 }
        );
      }

      if (existing.orderIds.length > 0) {
        await db.orders.updateMany(
          { _id: { $in: existing.orderIds } },
          {
            $set: {
              paymentStatus: "paid",
              status: "completed",
              completedAt: now,
            },
          }
        );
      }

      await db.serviceRequests.updateMany(
        {
          tableId: existing.tableId,
          type: "bill",
          status: { $ne: "resolved" },
        },
        { $set: { status: "resolved", resolvedAt: now } }
      );

      const remainingOpenOrders = await db.orders.count({
        tableId: existing.tableId,
        status: { $in: ["pending", "accepted", "preparing", "ready"] },
      });

      const table = await db.tables.findById(existing.tableId);
      const updatedTable =
        table && remainingOpenOrders === 0
          ? (await db.tables.updateOne(
              { _id: table._id },
              { $set: { status: "dirty" } }
            )) ?? table
          : table;

      const updatedOrders =
        existing.orderIds.length > 0
          ? await db.orders.find({ _id: { $in: existing.orderIds } })
          : [];

      await Promise.all([
        emitBillUpdated(db.restaurantId, existing.tableId, updatedBill),
        ...(updatedTable ? [emitTableUpdated(db.restaurantId, updatedTable)] : []),
        ...updatedOrders.map((ord) =>
          emitOrderUpdated(db.restaurantId, existing.tableId, ord)
        ),
        emitServiceRequest(db.restaurantId, existing.tableId, "service:updated", {
          tableId: existing.tableId,
        }),
        writeAudit({
          action: "payment.verify",
          entityType: "payment",
          entityId: updatedBill._id,
          restaurantId: db.restaurantId,
          actor: { userId: session.userId, role: session.role },
          req,
          metadata: {
            billNumber: updatedBill.billNumber,
            totalAmount: updatedBill.totalAmount,
            utr: ref,
          },
        }),
      ]);

      return NextResponse.json({
        bill: updatedBill,
        serverTime: now.toISOString(),
      });
    }

    if (parsed.action === "reject") {
      const reason = parsed.reason?.trim();
      if (!reason) {
        return NextResponse.json(
          { error: "Please provide a reason for rejecting this payment claim" },
          { status: 400 }
        );
      }

      prevHistory.push({
        event: "PAYMENT_REJECTED",
        actorRole: session.role,
        actorId: session.userId,
        actorName: session.name,
        note: reason,
        timestamp: now.toISOString(),
      });

      const updatedBill = await db.payments.updateOne(
        { _id: existing._id },
        {
          $set: {
            billStatus: "PAYMENT_REJECTED",
            status: "pending",
            rejectionReason: reason,
            rejectedAt: now,
            history: prevHistory,
          },
        }
      );

      await Promise.all([
        emitBillUpdated(db.restaurantId, existing.tableId, updatedBill),
        writeAudit({
          action: "payment.reject",
          entityType: "payment",
          entityId: existing._id,
          restaurantId: db.restaurantId,
          actor: { userId: session.userId, role: session.role },
          req,
          metadata: { billNumber: existing.billNumber, reason },
        }),
      ]);

      return NextResponse.json({
        bill: updatedBill,
        serverTime: now.toISOString(),
      });
    }

    if (parsed.action === "remind") {
      const nextExpiresAt = new Date(now.getTime() + BILL_TIMEOUT_MS);
      prevHistory.push({
        event: "REMINDER_SENT",
        actorRole: session.role,
        actorId: session.userId,
        actorName: session.name,
        note: "Payment reminder sent with fresh 3-minute countdown",
        timestamp: now.toISOString(),
      });

      const updatedBill = await db.payments.updateOne(
        { _id: existing._id },
        {
          $set: {
            billStatus: "PAYMENT_REQUESTED",
            requestedAt: now,
            expiresAt: nextExpiresAt,
            reminderSentAt: now,
            history: prevHistory,
          },
        }
      );

      await Promise.all([
        emitBillUpdated(db.restaurantId, existing.tableId, updatedBill),
        writeAudit({
          action: "bill.remind",
          entityType: "payment",
          entityId: existing._id,
          restaurantId: db.restaurantId,
          actor: { userId: session.userId, role: session.role },
          req,
          metadata: { billNumber: existing.billNumber },
        }),
      ]);

      return NextResponse.json({
        bill: updatedBill,
        serverTime: now.toISOString(),
      });
    }

    // Cancel active unpaid bill request
    prevHistory.push({
      event: "BILL_CANCELLED",
      actorRole: session.role,
      actorId: session.userId,
      actorName: session.name,
      note: parsed.reason?.trim() || "Cancelled by staff",
      timestamp: now.toISOString(),
    });

    const cancelledBill = await db.payments.updateOne(
      { _id: existing._id },
      {
        $set: {
          billStatus: "CANCELLED",
          status: "refunded",
          history: prevHistory,
        },
      }
    );

    if (existing.orderIds.length > 0) {
      await db.orders.updateMany(
        { _id: { $in: existing.orderIds }, paymentStatus: { $ne: "paid" } },
        { $set: { paymentStatus: "unpaid" } }
      );
    }

    const table = await db.tables.findById(existing.tableId);
    const updatedTable =
      table && table.status === "bill_requested"
        ? (await db.tables.updateOne(
            { _id: table._id },
            { $set: { status: "occupied" } }
          )) ?? table
        : table;

    await Promise.all([
      emitBillUpdated(db.restaurantId, existing.tableId, cancelledBill),
      ...(updatedTable ? [emitTableUpdated(db.restaurantId, updatedTable)] : []),
      writeAudit({
        action: "bill.cancel",
        entityType: "payment",
        entityId: existing._id,
        restaurantId: db.restaurantId,
        actor: { userId: session.userId, role: session.role },
        req,
        metadata: { billNumber: existing.billNumber },
      }),
    ]);

    return NextResponse.json({
      bill: cancelledBill,
      serverTime: now.toISOString(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
