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
          { error: "This bill belongs to another table session" },
          { status: 403 }
        );
      }
    }

    const effectiveStatus =
      bill.billStatus ??
      (bill.status === "completed" ? "PAID" : "PAYMENT_REQUESTED");

    if (effectiveStatus !== "PAID" && bill.status !== "completed") {
      return NextResponse.json(
        { error: "Feedback can only be submitted after the bill is marked PAID" },
        { status: 400 }
      );
    }

    const existingFeedback = await db.feedbacks.findOne({
      restaurantId: db.restaurantId,
      billId: bill._id,
    });

    const now = new Date();
    const sanitizedComment = sanitizeFeedbackComment(parsed.comment || "");

    let savedFeedback;
    if (existingFeedback) {
      if (existingFeedback.submittedAt) {
        return NextResponse.json(
          { error: "Feedback has already been submitted for this paid bill" },
          { status: 409 }
        );
      }

      savedFeedback = await db.feedbacks.updateOne(
        { _id: existingFeedback._id },
        {
          $set: {
            rating: parsed.rating,
            comment: sanitizedComment,
            tags: parsed.tags || [],
            googleReviewClicked:
              parsed.googleReviewClicked ?? existingFeedback.googleReviewClicked,
            submittedAt: now,
          },
        }
      );
    } else {
      savedFeedback = await db.feedbacks.create({
        restaurantId: db.restaurantId,
        tableId: table._id,
        tableNumber: table.tableNumber,
        tableZone: table.zone,
        orderId: bill.orderIds[0] || "",
        billId: bill._id,
        billNumber: bill.billNumber || "",
        customerSessionId: customerSession.sessionId,
        rating: parsed.rating,
        comment: sanitizedComment,
        tags: parsed.tags || [],
        googleReviewClicked: Boolean(parsed.googleReviewClicked),
        googleReviewClickedAt: parsed.googleReviewClicked ? now : undefined,
        submittedAt: now,
        status: "new",
      });
    }

    if (!savedFeedback) {
      return NextResponse.json(
        { error: "Unable to record feedback" },
        { status: 500 }
      );
    }

    await Promise.all([
      emitFeedbackSubmitted(db.restaurantId, savedFeedback),
      writeAudit({
        action: "feedback.submit",
        entityType: "payment",
        entityId: bill._id,
        restaurantId: db.restaurantId,
        actor: { userId: customerSession.sessionId, role: "guest" },
        req,
        metadata: {
          billNumber: bill.billNumber,
          rating: parsed.rating,
          tags: parsed.tags,
        },
      }),
    ]);

    return NextResponse.json(
      { feedback: toPublicFeedback(savedFeedback) },
      { status: 201 }
    );
  } catch (err) {
    if (err instanceof DuplicateKeyError) {
      return NextResponse.json(
        { error: "Feedback has already been submitted for this paid bill" },
        { status: 409 }
      );
    }
    return handleApiError(err);
  }
}
