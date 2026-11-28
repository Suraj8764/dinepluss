import { NextRequest, NextResponse } from "next/server";
import { DuplicateKeyError } from "@/data";
import { handleApiError } from "@/lib/api-utils";
import { sanitizeFeedbackComment } from "@/lib/feedback";
import { toPublicFeedback } from "@/lib/public-dto";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { emitFeedbackSubmitted } from "@/lib/realtime";
import {
  tableSessionCookieName,
  validateOrEnsureCustomerSession,
} from "@/lib/table-session";
import { submitFeedbackSchema } from "@/lib/validation";
import { writeAudit } from "@/server/services/audit";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const parsed = submitFeedbackSchema.parse(body);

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

    const settings = await db.restaurantSettings.findOne({});
    if (settings && settings.enableFeedbackFlow === false) {
      return NextResponse.json(
        { error: "Feedback is disabled for this restaurant" },
        { status: 403 }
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
        { error: "Feedback can only be submitted after the bill is PAID" },
        { status: 400 }
      );
    }

    const primaryOrderId = bill.orderIds?.[0];
    if (!primaryOrderId) {
      return NextResponse.json(
        { error: "Bill has no associated order" },
        { status: 400 }
      );
    }

    const primaryOrder = await db.orders.findById(primaryOrderId);
    if (!primaryOrder || primaryOrder.tableId !== table._id) {
      return NextResponse.json(
        { error: "Order does not belong to this table" },
        { status: 403 }
      );
    }

    const cleanComment = sanitizeFeedbackComment(parsed.comment || "");
    const cleanTags = Array.from(new Set(parsed.tags || []));
    const now = new Date();

    const existing = await db.feedbacks.findOne({ billId: bill._id });
    if (existing?.submittedAt) {
      return NextResponse.json(
        { error: "Feedback has already been submitted for this bill" },
        { status: 409 }
      );
    }

    let feedback;
    if (existing) {
      feedback = await db.feedbacks.updateOne(
        { _id: existing._id, submittedAt: null },
        {
          $set: {
            rating: parsed.rating,
            comment: cleanComment,
            tags: cleanTags,
            submittedAt: now,
            ...(parsed.googleReviewClicked
              ? { googleReviewClicked: true, googleReviewClickedAt: now }
              : {}),
          },
        }
      );
      if (!feedback) {
        return NextResponse.json(
          { error: "Feedback has already been submitted for this bill" },
          { status: 409 }
        );
      }
    } else {
      try {
        feedback = await db.feedbacks.create({
          tableId: table._id,
          tableNumber: table.tableNumber,
          tableZone: table.zone,
          orderId: primaryOrder._id,
          billId: bill._id,
          billNumber: bill.billNumber || "",
          customerSessionId: customerSession.sessionId,
          rating: parsed.rating,
          comment: cleanComment,
          tags: cleanTags,
          googleReviewClicked: Boolean(parsed.googleReviewClicked),
          ...(parsed.googleReviewClicked ? { googleReviewClickedAt: now } : {}),
          submittedAt: now,
          status: "new",
        });
      } catch (err) {
        if (err instanceof DuplicateKeyError) {
          return NextResponse.json(
            { error: "Feedback has already been submitted for this bill" },
            { status: 409 }
          );
        }
        throw err;
      }
    }

    await Promise.all([
      emitFeedbackSubmitted(db.restaurantId, feedback),
      writeAudit({
        action: "feedback.submit",
        entityType: "feedback",
        entityId: feedback._id,
        restaurantId: db.restaurantId,
        req,
        metadata: {
          billId: bill._id,
          tableNumber: table.tableNumber,
          rating: parsed.rating,
        },
      }),
    ]);

    return NextResponse.json(
      { feedback: toPublicFeedback(feedback) },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
