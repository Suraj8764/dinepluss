import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { toPublicBill, toPublicFeedback } from "@/lib/public-dto";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { enforceRateLimit } from "@/lib/rate-limit";
import { getLatestTableSessionResetAt } from "@/lib/table-session";

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, "publicRead");

    const { searchParams } = new URL(req.url);
    const restaurantSlug = searchParams.get("restaurantSlug");
    const tableNumber = searchParams.get("tableNumber");
    const tableToken = searchParams.get("tableToken");
    const guestSessionId = searchParams.get("guestSessionId")?.trim() || "";

    if (!restaurantSlug || !tableToken) {
      return NextResponse.json(
        { error: "restaurantSlug and tableToken are required" },
        { status: 400 }
      );
    }

    const validated = await resolveValidatedTableContext({
      restaurantSlug,
      tableNumber,
      token: tableToken,
    });

    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.message, reason: validated.reason },
        { status: validated.status }
      );
    }

    const { table, db } = validated;

    if (guestSessionId) {
      const sess = await db.customerSessions.findOne({ sessionId: guestSessionId });
      if (sess && sess.tableId !== table._id) {
        return NextResponse.json(
          { error: "Session does not belong to this table" },
          { status: 403 }
        );
      }
      if (
        sess &&
        (sess.revokedAt || new Date(sess.expiresAt) <= new Date())
      ) {
        return NextResponse.json({
          bill: null,
          feedback: null,
          sessionClosed: true,
          serverTime: new Date().toISOString(),
        });
      }
    }

    const lastResetAt = await getLatestTableSessionResetAt(db, table._id);
    const bills = await db.payments.find(
      {
        tableId: table._id,
        billStatus: { $ne: "CANCELLED" },
        ...(lastResetAt ? { createdAt: { $gt: lastResetAt } } : {}),
      },
      { sort: { createdAt: -1 }, limit: 10 }
    );

    const matchingBill =
      bills.find(
        (b) =>
          guestSessionId &&
          b.customerSessionId &&
          b.customerSessionId === guestSessionId
      ) ??
      bills.find((b) => !b.customerSessionId) ??
      (bills[0] && !guestSessionId ? bills[0] : null);

    if (!matchingBill) {
      return NextResponse.json({
        bill: null,
        feedback: null,
        serverTime: new Date().toISOString(),
      });
    }

    // Ensure settings values for UPI come strictly from this restaurant's own settings if missing on snapshot
    const settings = await db.restaurantSettings.findOne({});
    const hydratedBill = {
      ...matchingBill,
      upiIdSnapshot: matchingBill.upiIdSnapshot ?? settings?.upiId,
      upiHolderSnapshot:
        matchingBill.upiHolderSnapshot ?? settings?.upiAccountHolder,
      upiQrSnapshot: matchingBill.upiQrSnapshot ?? settings?.upiQrImageUrl,
      upiInstructionsSnapshot:
        matchingBill.upiInstructionsSnapshot ?? settings?.upiPaymentInstructions,
    };

    const existingFeedback =
      matchingBill.billStatus === "PAID" || matchingBill.status === "completed"
        ? await db.feedbacks.findOne({ billId: matchingBill._id })
        : null;

    return NextResponse.json({
      bill: toPublicBill(hydratedBill),
      feedback: toPublicFeedback(existingFeedback),
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
