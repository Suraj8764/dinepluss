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

    const sessionMatches =
      !bill.customerSessionId ||
      bill.customerSessionId === customerSession.sessionId;
    if (!sessionMatches) {
      const orderMatch = await db.orders.exists({
        _id: { $in: bill.orderIds },
        guestSessionId: customerSession.sessionId,
      });
      if (!orderMatch) {
        return NextResponse.json(
          { error: "You do not have permission to access this table's bill" },
          { status: 403 }
        );
      }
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
        { error: "This bill request was cancelled by the restaurant" },
        { status: 400 }
      );
    }

    const now = new Date();
    const history: BillHistoryEntry[] = Array.isArray(bill.history)
      ? [...bill.history]
      : [];

    history.push({
      event: "CUSTOMER_CLAIMED_PAID",
      actorRole: "guest",
      actorId: customerSession.sessionId,
      actorName: `Table ${table.tableNumber} Guest`,
      note: `Customer claimed paid via UPI. UTR: ${parsed.utrNumber}${
        parsed.screenshotUrl ? " (Screenshot uploaded)" : ""
      }`,
      timestamp: now.toISOString(),
    });

    const updatedBill = await db.payments.updateOne(
      { _id: bill._id },
      {
        $set: {
          billStatus: "CUSTOMER_CLAIMED_PAID",
          status: "pending",
          claimedPaidAt: now,
          customerUtr: parsed.utrNumber,
          customerScreenshotUrl: parsed.screenshotUrl || undefined,
          history,
        },
      }
    );

    if (!updatedBill) {
      return NextResponse.json(
        { error: "Failed to update bill payment claim" },
        { status: 500 }
      );
    }

    await emitBillUpdated(db.restaurantId, table._id, updatedBill);

    return NextResponse.json({
      bill: toPublicBill(updatedBill),
      serverTime: now.toISOString(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
