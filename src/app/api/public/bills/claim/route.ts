import { NextRequest, NextResponse } from "next/server";
import type { BillHistoryEntry } from "@/data/schema";
import { handleApiError } from "@/lib/api-utils";
import { toPublicBill } from "@/lib/public-dto";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { emitBillUpdated } from "@/lib/realtime";
import {
  tableSessionCookieName,
  validateOrEnsureCustomerSession,
} from "@/lib/table-session";
import { claimPaymentSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = claimPaymentSchema.parse(body);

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

    const { table, db } = validated;

    const cookieToken =
      req.cookies.get(tableSessionCookieName(table._id))?.value ?? null;
    const customerSession = await validateOrEnsureCustomerSession(db, {
      table,
      guestSessionId: parsed.guestSessionId,
      cookieToken,
    });

    const bill = await db.payments.findById(parsed.billId);
    if (!bill || bill.tableId !== table._id) {
      return NextResponse.json(
        { error: "Bill not found for this table" },
        { status: 404 }
      );
    }

    if (
      bill.customerSessionId &&
      bill.customerSessionId !== customerSession.sessionId
    ) {
      return NextResponse.json(
        { error: "You do not have permission to access this table's bill" },
        { status: 403 }
      );
    }

    const status =
      bill.billStatus ??
      (bill.status === "completed" ? "PAID" : "PAYMENT_REQUESTED");

    if (status === "PAID") {
      return NextResponse.json(
        { error: "This bill has already been verified and marked paid" },
        { status: 409 }
      );
    }

    if (status === "CANCELLED") {
      return NextResponse.json(
        { error: "This bill request was cancelled" },
        { status: 400 }
      );
    }

    const now = new Date();
    const cleanUtr = parsed.utrNumber.trim();
    const cleanScreenshot = parsed.screenshotUrl?.trim() || undefined;
    const prevHistory: BillHistoryEntry[] = Array.isArray(bill.history)
      ? [...bill.history]
      : [];
    prevHistory.push({
      event: "CUSTOMER_CLAIMED_PAID",
      actorRole: "customer",
      actorName: `Table ${table.tableNumber}`,
      note: `Customer submitted UTR ${cleanUtr}`,
      timestamp: now.toISOString(),
    });

    const updatedBill = await db.payments.updateOne(
      { _id: bill._id, billStatus: { $ne: "PAID" } },
      {
        $set: {
          billStatus: "CUSTOMER_CLAIMED_PAID",
          status: "pending",
          customerUtr: cleanUtr,
          transactionRef: cleanUtr,
          ...(cleanScreenshot ? { customerScreenshotUrl: cleanScreenshot } : {}),
          claimedPaidAt: now,
          rejectionReason: null as unknown as string,
          history: prevHistory,
        },
      }
    );

    if (!updatedBill) {
      return NextResponse.json(
        { error: "Could not submit payment claim" },
        { status: 409 }
      );
    }

    await db.notifications.create({
      targetRoles: ["restaurant_admin", "owner", "manager", "cashier"],
      type: "payment",
      title: `UPI Payment Claimed · Table ${table.tableNumber}`,
      body: `Guest submitted UTR ${cleanUtr} for ${bill.billNumber || "bill"}`,
      data: { billId: updatedBill._id, tableId: table._id, utr: cleanUtr },
    });

    await emitBillUpdated(db.restaurantId, table._id, updatedBill);

    return NextResponse.json({
      bill: toPublicBill(updatedBill),
      serverTime: now.toISOString(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
