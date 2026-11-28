import { NextRequest, NextResponse } from "next/server";
import { DuplicateKeyError } from "@/data";
import { handleApiError } from "@/lib/api-utils";
import { toPublicFeedback } from "@/lib/public-dto";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { emitFeedbackSubmitted } from "@/lib/realtime";
import {
  tableSessionCookieName,
  validateOrEnsureCustomerSession,
} from "@/lib/table-session";
import { googleClickSchema } from "@/lib/validation";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = googleClickSchema.parse(body);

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
    const settings = await db.restaurantSettings.findOne({});
    if (!settings?.googlePlaceId?.trim() || settings.enableFeedbackFlow === false) {
      return NextResponse.json(
        { error: "Google review link is not configured" },
        { status: 400 }
      );
    }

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
        { error: "This bill belongs to another table session" },
        { status: 403 }
      );
    }

    const effectiveBillStatus =
      bill.billStatus ??
      (bill.status === "completed" ? "PAID" : "PAYMENT_REQUESTED");
    if (effectiveBillStatus !== "PAID") {
      return NextResponse.json(
        { error: "Feedback is available only after payment is confirmed" },
        { status: 400 }
      );
    }

    const orderId = bill.orderIds?.[0];
    if (!orderId) {
      return NextResponse.json(
        { error: "Bill has no associated order" },
        { status: 400 }
      );
    }

    const now = new Date();
    let feedback = await db.feedbacks.findOne({ billId: bill._id });

    if (feedback) {
      feedback =
        (await db.feedbacks.updateOne(
          { _id: feedback._id },
          {
            $set: {
              googleReviewClicked: true,
              googleReviewClickedAt: feedback.googleReviewClickedAt ?? now,
              ...(parsed.rating && !feedback.submittedAt
                ? { rating: parsed.rating }
                : {}),
            },
          }
        )) ?? feedback;
    } else {
      try {
        feedback = await db.feedbacks.create({
          tableId: table._id,
          tableNumber: table.tableNumber,
          tableZone: table.zone,
          orderId,
          billId: bill._id,
          billNumber: bill.billNumber || "",
          customerSessionId: customerSession.sessionId,
          rating: parsed.rating ?? 5,
          comment: "",
          tags: [],
          googleReviewClicked: true,
          googleReviewClickedAt: now,
          status: "new",
        });
      } catch (err) {
        if (err instanceof DuplicateKeyError) {
          const existing = await db.feedbacks.findOne({ billId: bill._id });
          if (existing) {
            feedback =
              (await db.feedbacks.updateOne(
                { _id: existing._id },
                { $set: { googleReviewClicked: true, googleReviewClickedAt: now } }
              )) ?? existing;
          }
        } else {
          throw err;
        }
      }
    }

    if (feedback) {
      await emitFeedbackSubmitted(db.restaurantId, feedback);
    }

    return NextResponse.json({
      feedback: toPublicFeedback(feedback),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
