import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/data";
import { handleApiError, assertSameOrigin } from "@/lib/api-utils";
import { requirePermission } from "@/lib/auth";
import { getSubscriptionStatus, initiateSubscriptionPayment, purchaseTrialPass, claimPayment, verifyRazorpayCheckout } from "@/server/services/billing";
import { writeAudit } from "@/server/services/audit";
import { z } from "zod";

export const dynamic = "force-dynamic";

const mutationSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start_payment"), planId: z.string().min(1), method: z.enum(["manual_upi", "razorpay"]) }),
  z.object({ action: z.literal("verify_razorpay"), paymentId: z.string().min(1), razorpay_order_id: z.string().min(1), razorpay_payment_id: z.string().min(1), razorpay_signature: z.string().min(1) }),
  z.object({ action: z.literal("claim"), paymentId: z.string().min(1), utr: z.string().trim().min(6).max(64), screenshotUrl: z.string().url().optional() }),
  z.object({ action: z.literal("trial_pass") }),
]);

export async function GET() {
  try {
    const session = await requirePermission("subscription:view");
    const store = await getStore();
    const [{ subscription, status, daysLeft, nextDueDate }, plans, payments, invoices] = await Promise.all([
      getSubscriptionStatus(session.restaurantId),
      store.plans.find({ isActive: true }, { sort: { sortOrder: 1 } }),
      store.subscriptionPayments.find({ restaurantId: session.restaurantId }, { sort: { createdAt: -1 }, limit: 50 }),
      store.invoices.find({ restaurantId: session.restaurantId }, { sort: { createdAt: -1 }, limit: 50 }),
    ]);
    const currentPlan = subscription ? await store.plans.findById(subscription.planId) : null;
    const gatewayEnabled = process.env.RAZORPAY_SUBSCRIPTIONS_ENABLED !== "false" &&
      Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET);
    return NextResponse.json({
      subscription: subscription ? { ...subscription, status, daysLeft, nextDueDate } : null,
      currentPlan,
      plans: plans.map((plan) => plan.isCustomPricing ? { ...plan, pricePaise: 0 } : plan),
      payments,
      invoices,
      paymentInstructions: {
        upiId: process.env.DINEPLUS_UPI_ID ?? "",
        qrUrl: process.env.DINEPLUS_UPI_QR_URL ?? "",
        gatewayEnabled,
        manualUpiEnabled: Boolean(process.env.DINEPLUS_UPI_ID?.trim() || process.env.DINEPLUS_UPI_QR_URL?.trim()),
      },
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    assertSameOrigin(req);
    const session = await requirePermission("subscription:view");
    const body = mutationSchema.parse(await req.json());
    const store = await getStore();

    if (body.action === "verify_razorpay") {
      await verifyRazorpayCheckout({
        restaurantId: session.restaurantId,
        paymentId: body.paymentId,
        razorpayOrderId: body.razorpay_order_id,
        razorpayPaymentId: body.razorpay_payment_id,
        razorpaySignature: body.razorpay_signature,
      });
      return NextResponse.json({ success: true });
    }

    if (body.action === "claim") {
      await claimPayment({ restaurantId: session.restaurantId, ...body });
      return NextResponse.json({ success: true });
    }

    if (body.action === "trial_pass") {
      const restaurant = await store.restaurants.findById(session.restaurantId);
      if (!restaurant) return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
      const trial = await purchaseTrialPass({ restaurantId: session.restaurantId, ownerEmail: restaurant.ownerEmail, ownerPhone: restaurant.ownerPhone });
      return NextResponse.json({ paymentId: trial.paymentId, reference: trial.reference, amountPaise: 3000 });
    }

    const plan = await store.plans.findOne({ _id: body.planId, isActive: true });
    if (!plan) return NextResponse.json({ error: "Plan not available" }, { status: 404 });
    if (plan.isCustomPricing) {
      return NextResponse.json({ error: "Enterprise requires a custom sales quote. Contact sales; this plan cannot be paid online." }, { status: 400 });
    }
    let subscription = await store.subscriptions.findOne({ restaurantId: session.restaurantId });
    if (!subscription) {
      const now = new Date();
      subscription = await store.subscriptions.create({
        restaurantId: session.restaurantId,
        planId: plan._id,
        status: "SUSPENDED",
        currentPeriodStart: now,
        currentPeriodEnd: now,
        trialUsed: false,
        trialPass: false,
        priceAtSignup: plan.pricePaise,
        payments: [],
      });
      await writeAudit({
        action: "subscription.status_change",
        entityType: "subscription",
        entityId: subscription._id,
        restaurantId: session.restaurantId,
        actor: { userId: session.userId, role: session.role },
        metadata: { from: null, to: "SUSPENDED", reason: "subscription_checkout_created" },
      });
    }
    const result = await initiateSubscriptionPayment({
      restaurantId: session.restaurantId,
      subscriptionId: subscription._id,
      method: body.method,
      planId: plan._id,
    });
    const payment = await store.subscriptionPayments.findById(result.paymentId);
    return NextResponse.json({
      ...result,
      amountPaise: payment?.amountPaise,
      paymentInstructions: { upiId: process.env.DINEPLUS_UPI_ID ?? "", qrUrl: process.env.DINEPLUS_UPI_QR_URL ?? "" },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
