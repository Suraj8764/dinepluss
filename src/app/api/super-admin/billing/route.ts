import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/data";
import { assertSameOrigin, handleApiError } from "@/lib/api-utils";
import { requirePermission } from "@/lib/auth";
import { verifyPaymentByAdmin } from "@/server/services/billing";
import { extendSubscription, sendManualSubscriptionReminder } from "@/server/services/subscription-cron";
import { z } from "zod";

export const dynamic = "force-dynamic";

const mutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("verify"), paymentId: z.string().min(1), approved: z.boolean(), rejectionReason: z.string().trim().max(500).optional() }),
  z.object({ action: z.literal("extend"), subscriptionId: z.string().min(1), days: z.number().int().min(1).max(365) }),
  z.object({ action: z.literal("remind"), subscriptionId: z.string().min(1) }),
]);

export async function GET() {
  try {
    await requirePermission("platform:manage");
    const store = await getStore();
    const [payments, subscriptions] = await Promise.all([
      store.subscriptionPayments.find({}, { sort: { createdAt: -1 }, limit: 500 }),
      store.subscriptions.find({ status: { $ne: "CANCELLED" } }),
    ]);
    const restaurantIds = [...new Set([...payments.map((p) => p.restaurantId), ...subscriptions.map((s) => s.restaurantId)])];
    const [restaurants, plans] = await Promise.all([
      restaurantIds.length ? store.restaurants.find({ _id: { $in: restaurantIds } }) : Promise.resolve([]),
      store.plans.find({}),
    ]);
    const restaurantById = new Map(restaurants.map((r) => [r._id, r]));
    const planById = new Map(plans.map((p) => [p._id, p]));
    const now = Date.now();
    const attention = subscriptions.map((subscription) => {
      const due = new Date(subscription.currentPeriodEnd);
      const dueTime = due.getTime();
      const grace = subscription.graceEndsAt ? new Date(subscription.graceEndsAt).getTime() : dueTime + 3 * 86_400_000;
      const dueSoon = dueTime > now && dueTime - now <= 7 * 86_400_000;
      const pastDue = dueTime <= now && grace > now && !subscription.trialPass;
      const suspended = subscription.status === "SUSPENDED" || dueTime <= now && (subscription.trialPass || !grace || grace <= now);
      return {
        id: subscription._id,
        restaurantId: subscription.restaurantId,
        restaurantName: restaurantById.get(subscription.restaurantId)?.name ?? "Restaurant",
        ownerEmail: restaurantById.get(subscription.restaurantId)?.ownerEmail ?? "",
        status: suspended ? "SUSPENDED" : pastDue ? "PAST_DUE" : dueSoon ? "DUE_SOON" : subscription.status,
        planName: planById.get(subscription.planId)?.name ?? "—",
        periodEnd: subscription.currentPeriodEnd,
        graceEndsAt: subscription.graceEndsAt,
      };
    });
    return NextResponse.json({
      payments: payments.map((payment) => ({
        ...payment,
        restaurantName: restaurantById.get(payment.restaurantId)?.name ?? "Restaurant",
        ownerEmail: restaurantById.get(payment.restaurantId)?.ownerEmail ?? "",
        planName: planById.get(typeof payment.metadata?.planId === "string" ? payment.metadata.planId : "")?.name ?? planById.get(subscriptions.find((s) => s._id === payment.subscriptionId)?.planId ?? "")?.name ?? "—",
      })),
      attention,
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const session = await requirePermission("platform:manage");
    const body = mutationSchema.parse(await req.json());
    if (body.action === "verify") {
      if (!body.approved && !body.rejectionReason?.trim()) {
        return NextResponse.json({ error: "A rejection reason is required." }, { status: 400 });
      }
      await verifyPaymentByAdmin({ paymentId: body.paymentId, superAdminId: session.userId, approved: body.approved, rejectionReason: body.rejectionReason });
    } else if (body.action === "extend") {
      await extendSubscription({ subscriptionId: body.subscriptionId, days: body.days, superAdminId: session.userId });
    } else {
      const sent = await sendManualSubscriptionReminder(body.subscriptionId);
      if (!sent) return NextResponse.json({ error: "Reminder email was not sent (email is unconfigured or already sent for this period)." }, { status: 409 });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
