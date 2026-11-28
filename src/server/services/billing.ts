import { getStore, DuplicateKeyError } from "@/data";
import { HttpError } from "@/lib/errors";
import { writeAudit } from "@/server/services/audit";
import type { Subscription, Invoice, SubscriptionStatus } from "@/data/schema";
import { applyBps } from "@/lib/money";
import { createHmac, timingSafeEqual } from "node:crypto";

function razorpaySubscriptionsEnabled(): boolean {
  return process.env.RAZORPAY_SUBSCRIPTIONS_ENABLED !== "false" &&
    Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET && process.env.RAZORPAY_WEBHOOK_SECRET);
}

export function manualUPIConfigured(): boolean {
  return Boolean(process.env.DINEPLUS_UPI_ID?.trim() || process.env.DINEPLUS_UPI_QR_URL?.trim());
}

export function deriveSubscriptionStatus(
  subscription: Pick<Subscription, "status" | "currentPeriodEnd" | "graceEndsAt" | "trialPass">,
  now: Date
): { status: SubscriptionStatus; daysLeft: number } {
  const periodEnd = new Date(subscription.currentPeriodEnd);
  const utcDay = (date: Date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const daysLeft = Math.max(0, Math.ceil((utcDay(periodEnd) - utcDay(now)) / 86_400_000));
  let status = subscription.status;
  if (status === "CANCELLED") return { status, daysLeft };
  if (periodEnd.getTime() <= now.getTime()) {
    const graceEnd = subscription.graceEndsAt
      ? new Date(subscription.graceEndsAt).getTime()
      : periodEnd.getTime() + 3 * 86_400_000;
    status = subscription.trialPass || now.getTime() >= graceEnd ? "SUSPENDED" : "PAST_DUE";
  } else if (status !== "TRIAL" && daysLeft <= 7 && status !== "SUSPENDED") {
    status = "DUE_SOON";
  } else if (status === "PAST_DUE" || status === "DUE_SOON") {
    status = "ACTIVE";
  }
  return { status, daysLeft };
}

export interface PaymentProvider {
  name: string;
  initiatePayment(params: InitiatePaymentParams): Promise<PaymentResult>;
  verifyPayment(params: VerifyPaymentParams): Promise<VerificationResult>;
}

export interface InitiatePaymentParams {
  restaurantId: string;
  subscriptionId: string;
  amountPaise: number;
  periodStart: Date;
  periodEnd: Date;
  metadata?: Record<string, unknown>;
}

export interface PaymentResult {
  success: boolean;
  paymentId?: string;
  reference?: string;
  error?: string;
  requiresAction?: boolean;
  actionData?: Record<string, unknown>;
}

export interface VerifyPaymentParams {
  paymentId: string;
  reference?: string;
  utr?: string;
  webhookPayload?: Record<string, unknown>;
  rawBody?: string;
  signature?: string;
}

export interface VerificationResult {
  success: boolean;
  verifiedAt: Date;
  error?: string;
}

/**
 * Manual UPI Payment Provider
 * Restaurant sees DinePlus's UPI ID + QR, enters UTR, optional screenshot.
 * Super Admin manually verifies - never auto-marked as paid.
 */
class ManualUPIProvider implements PaymentProvider {
  name = "manual_upi";

  async initiatePayment(params: InitiatePaymentParams): Promise<PaymentResult> {
    const store = await getStore();
    if (!manualUPIConfigured()) {
      throw new HttpError(503, "DinePlus UPI payment details are not configured. Please contact support.");
    }
    const openAttempts = await store.subscriptionPayments.find({
      restaurantId: params.restaurantId,
      subscriptionId: params.subscriptionId,
      method: "manual_upi",
      status: "pending",
    }, { sort: { createdAt: -1 } });
    if (openAttempts.length) {
      const existing = openAttempts[0];
      if (openAttempts.length > 1) {
        await store.subscriptionPayments.deleteMany({
          _id: { $in: openAttempts.slice(1).map((item) => item._id) },
        });
      }
      return {
        success: true,
        paymentId: existing._id,
        reference: existing.reference || `UPI-${existing._id.toString().slice(-8)}`,
      };
    }
    const payment = await store.subscriptionPayments.create({
      restaurantId: params.restaurantId,
      subscriptionId: params.subscriptionId,
      amountPaise: params.amountPaise,
      method: "manual_upi",
      status: "pending",
      periodStart: params.periodStart,
      periodEnd: params.periodEnd,
      metadata: params.metadata,
    });

    return {
      success: true,
      paymentId: payment._id,
      reference: `UPI-${payment._id.toString().slice(-8)}`,
    };
  }

  async verifyPayment(_params: VerifyPaymentParams): Promise<VerificationResult> {
    // Manual UPI is never auto-verified. Super Admin must manually mark as paid.
    void _params;
    throw new HttpError(400, "Manual UPI payments require manual verification by Super Admin");
  }
}

/**
 * Razorpay Payment Provider (behind feature flag)
 * Handles server-side webhook signature verification and idempotency.
 */
class RazorpayProvider implements PaymentProvider {
  name = "razorpay";

  async initiatePayment(params: InitiatePaymentParams): Promise<PaymentResult> {
    const store = await getStore();
    if (!razorpaySubscriptionsEnabled()) {
      throw new HttpError(503, "Razorpay subscription payments are disabled or not fully configured");
    }
    const razorpayKeyId = process.env.RAZORPAY_KEY_ID;
    const razorpayKeySecret = process.env.RAZORPAY_KEY_SECRET;

    if (!razorpayKeyId || !razorpayKeySecret) {
      throw new HttpError(503, "Razorpay is not configured");
    }

    const openAttempts = await store.subscriptionPayments.find({
      restaurantId: params.restaurantId,
      subscriptionId: params.subscriptionId,
      method: "razorpay",
      status: "pending",
    }, { sort: { createdAt: -1 } });
    if (openAttempts.length) {
      const existing = openAttempts[0];
      if (existing.reference && existing.amountPaise === params.amountPaise) {
        if (openAttempts.length > 1) {
          await store.subscriptionPayments.deleteMany({
            _id: { $in: openAttempts.slice(1).map((item) => item._id) },
          });
        }
        return {
          success: true,
          paymentId: existing._id,
          reference: existing.reference,
          requiresAction: true,
          actionData: { keyId: razorpayKeyId, amount: existing.amountPaise, currency: "INR", orderId: existing.reference },
        };
      }
      await store.subscriptionPayments.deleteMany({
        _id: { $in: openAttempts.map((item) => item._id) },
      });
    }

    const payment = await store.subscriptionPayments.create({
      restaurantId: params.restaurantId,
      subscriptionId: params.subscriptionId,
      amountPaise: params.amountPaise,
      method: "razorpay",
      status: "pending",
      periodStart: params.periodStart,
      periodEnd: params.periodEnd,
      metadata: params.metadata,
    });

    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const Razorpay = require("razorpay");
    const razorpay = new Razorpay({ key_id: razorpayKeyId, key_secret: razorpayKeySecret });
    const order = await razorpay.orders.create({
      amount: params.amountPaise,
      currency: "INR",
      receipt: payment._id.slice(-16),
      notes: { subscriptionPaymentId: payment._id, subscriptionId: params.subscriptionId },
    });
    await store.subscriptionPayments.updateOne({ _id: payment._id }, { $set: { reference: order.id } });

    return {
      success: true,
      paymentId: payment._id,
      reference: order.id,
      requiresAction: true,
      actionData: { keyId: razorpayKeyId, amount: params.amountPaise, currency: "INR", orderId: order.id },
    };
  }

  async verifyPayment(params: VerifyPaymentParams): Promise<VerificationResult> {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!webhookSecret || !razorpaySubscriptionsEnabled()) {
      throw new HttpError(503, "Razorpay is not configured");
    }
    if (!params.rawBody || !params.signature) throw new HttpError(400, "Webhook body and signature are required");
    const expected = createHmac("sha256", webhookSecret).update(params.rawBody).digest();
    const received = Buffer.from(params.signature, "hex");
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      throw new HttpError(400, "Invalid Razorpay webhook signature");
    }
    if (!params.webhookPayload) throw new HttpError(400, "Webhook payload is invalid");
    const event = params.webhookPayload.event;
    const success = event === "payment.captured" || event === "order.paid";
    return { success, verifiedAt: new Date(), error: success ? undefined : `Unsupported webhook event: ${String(event)}` };
  }
}

export function getPaymentProvider(method: string): PaymentProvider {
  switch (method) {
    case "manual_upi":
      return new ManualUPIProvider();
    case "razorpay":
      if (!razorpaySubscriptionsEnabled()) throw new HttpError(503, "Razorpay subscription payments are disabled");
      return new RazorpayProvider();
    default:
      throw new HttpError(400, `Unsupported payment method: ${method}`);
  }
}

/**
 * Create a new subscription for a restaurant
 */
export async function createSubscription(params: {
  restaurantId: string;
  planId: string;
  trial?: boolean;
}): Promise<Subscription> {
  const store = await getStore();
  const plan = await store.plans.findById(params.planId);
  if (!plan) throw new HttpError(404, "Plan not found");

  const now = new Date();
  const periodEnd = new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days

  const subscription = await store.subscriptions.create({
    restaurantId: params.restaurantId,
    planId: params.planId,
    status: params.trial ? "TRIAL" : "ACTIVE",
    currentPeriodStart: now,
    currentPeriodEnd: periodEnd,
    trialUsed: params.trial,
    priceAtSignup: plan.pricePaise,
    payments: [],
  });

  // Sync with restaurant legacy fields
  await store.restaurants.updateOne(
    { _id: params.restaurantId },
    { $set: { subscriptionPlan: plan.key, mrr: Math.round(plan.pricePaise / 100) } }
  );
  if (subscription.status !== status) {
    await writeAudit({
      action: "subscription.status_change",
      entityType: "subscription",
      entityId: subscription._id,
      restaurantId: subscription.restaurantId,
      actor: { role: "system" },
      metadata: { from: subscription.status, to: status, reason: "payment_verified" },
    });
  }

  return subscription;
}

/**
 * Initiate a payment for subscription renewal
 */
export async function initiateSubscriptionPayment(params: {
  restaurantId: string;
  subscriptionId: string;
  method: "manual_upi" | "razorpay";
  planId?: string;
}): Promise<{ paymentId: string; reference: string; actionData?: Record<string, unknown> }> {
  const store = await getStore();
  const subscription = await store.subscriptions.findById(params.subscriptionId);
  if (!subscription) throw new HttpError(404, "Subscription not found");
  if (subscription.restaurantId !== params.restaurantId) {
    throw new HttpError(403, "Subscription does not belong to this restaurant");
  }

  const planId = params.planId ?? subscription.planId;
  const plan = await store.plans.findOne({ _id: planId, isActive: true });
  if (!plan) throw new HttpError(404, "Plan not found");

  const now = new Date();
  const periodStart = new Date(Math.max(now.getTime(), new Date(subscription.currentPeriodEnd).getTime()));
  const periodEnd = new Date(periodStart.getTime() + 30 * 24 * 60 * 60 * 1000); // 30 days
  const baseAmountPaise = params.planId && params.planId !== subscription.planId ? plan.pricePaise : subscription.priceAtSignup;
  const totalAmountPaise = baseAmountPaise + applyBps(baseAmountPaise, 1800);

  const provider = getPaymentProvider(params.method);
  const result = await provider.initiatePayment({
    restaurantId: params.restaurantId,
    subscriptionId: params.subscriptionId,
    amountPaise: totalAmountPaise,
    periodStart,
    periodEnd,
    metadata: { ...(params.planId ? { planId: params.planId } : {}), baseAmountPaise },
  });

  if (!result.success || !result.paymentId) {
    throw new HttpError(500, result.error || "Failed to initiate payment");
  }
  await writeAudit({
    action: "payment.mark",
    entityType: "subscription_payment",
    entityId: result.paymentId,
    restaurantId: params.restaurantId,
    actor: { role: "restaurant_admin" },
    metadata: { status: "pending", method: params.method, amountPaise: totalAmountPaise, baseAmountPaise },
  });

  return {
    paymentId: result.paymentId,
    reference: result.reference || "",
    actionData: result.actionData,
  };
}

/**
 * Restaurant claims they made a payment (for Manual UPI)
 */
export async function claimPayment(params: {
  restaurantId: string;
  paymentId: string;
  utr: string;
  screenshotUrl?: string;
}): Promise<void> {
  const store = await getStore();
  const payment = await store.subscriptionPayments.findById(params.paymentId);
  if (!payment) throw new HttpError(404, "Payment not found");
  if (payment.restaurantId !== params.restaurantId) {
    throw new HttpError(403, "Payment does not belong to this restaurant");
  }
  if (payment.method !== "manual_upi") {
    throw new HttpError(400, "Only manual UPI payments can be claimed");
  }
  if (payment.status !== "pending") {
    throw new HttpError(400, `Payment is already ${payment.status}`);
  }

  // Check for duplicate UTR
  const existingPayment = await store.subscriptionPayments.findOne({
    utr: params.utr,
    status: { $in: ["claimed", "paid", "rejected"] },
  });
  if (existingPayment) {
    throw new HttpError(409, "This UTR has already been used for another payment");
  }

  let claimed;
  try {
    claimed = await store.subscriptionPayments.updateOne(
      { _id: params.paymentId, status: "pending" },
      {
        $set: {
          status: "claimed",
          utr: params.utr,
          screenshotUrl: params.screenshotUrl,
        },
      }
    );
  } catch (error) {
    if (error instanceof DuplicateKeyError) throw new HttpError(409, "This UTR has already been used for another subscription payment");
    throw error;
  }
  if (!claimed) throw new HttpError(409, "Payment has already been claimed or verified");
  await writeAudit({
    action: "payment.claim",
    entityType: "subscription_payment",
    entityId: params.paymentId,
    restaurantId: params.restaurantId,
    actor: { role: "restaurant_admin" },
    metadata: { utr: params.utr },
  });
}

/**
 * Super Admin verifies a payment (Manual UPI)
 */
export async function verifyPaymentByAdmin(params: {
  paymentId: string;
  superAdminId?: string;
  approved: boolean;
  rejectionReason?: string;
}): Promise<void> {
  const store = await getStore();
  const payment = await store.subscriptionPayments.findById(params.paymentId);
  if (!payment) throw new HttpError(404, "Payment not found");
  if (payment.status === "paid") {
    const invoice = await store.invoices.findOne({ paymentId: payment._id });
    if (invoice) throw new HttpError(409, "Payment has already been verified");
    // Recover a previously approved payment if invoice generation was interrupted.
  } else if (payment.status !== "claimed") {
    throw new HttpError(400, `Payment is ${payment.status}, cannot verify`);
  }

  if (params.approved) {
    if (payment.status === "claimed") {
      const markedPaid = await store.subscriptionPayments.updateOne(
        { _id: params.paymentId, status: "claimed" },
        {
          $set: {
            status: "paid",
            ...(params.superAdminId ? { verifiedBy: params.superAdminId } : {}),
            verifiedAt: new Date(),
          },
        }
      );
      if (!markedPaid) throw new HttpError(409, "Payment has already been verified or changed");
    }
    const period = await extendSubscription({
      subscriptionId: payment.subscriptionId,
      method: payment.method,
      amountPaise: typeof payment.metadata?.baseAmountPaise === "number" ? payment.metadata.baseAmountPaise : payment.amountPaise,
      isTrialPass: payment.metadata?.type === "trial_pass",
      paymentId: payment._id,
      planId: typeof payment.metadata?.planId === "string" ? payment.metadata.planId : undefined,
    });

    await generateInvoice({
      restaurantId: payment.restaurantId,
      subscriptionId: payment.subscriptionId,
      paymentId: payment._id,
      amountPaise: typeof payment.metadata?.baseAmountPaise === "number" ? payment.metadata.baseAmountPaise : payment.amountPaise,
      periodStart: period.start,
      periodEnd: period.end,
    });

    await writeAudit({
      action: "payment.verify",
      entityType: "subscription_payment",
      entityId: params.paymentId,
      actor: { userId: params.superAdminId, role: params.superAdminId ? "super_admin" : "system" },
      metadata: { amountPaise: payment.amountPaise, utr: payment.utr },
    });
  } else if (!params.approved) {
    const rejected = await store.subscriptionPayments.updateOne(
      { _id: params.paymentId, status: "claimed" },
      {
        $set: {
          status: "rejected",
          rejectionReason: params.rejectionReason,
          ...(params.superAdminId ? { verifiedBy: params.superAdminId } : {}),
          verifiedAt: new Date(),
        },
      }
    );
    if (!rejected) throw new HttpError(409, "Payment has already been verified or changed");

    await writeAudit({
      action: "payment.reject",
      entityType: "subscription_payment",
      entityId: params.paymentId,
      actor: { userId: params.superAdminId, role: params.superAdminId ? "super_admin" : "system" },
      metadata: { amountPaise: payment.amountPaise, utr: payment.utr, reason: params.rejectionReason },
    });
  }
}

/**
 * Extend subscription period after successful payment
 */
async function extendSubscription(params: {
  subscriptionId: string;
  method: "manual_upi" | "razorpay";
  amountPaise: number;
  paymentId: string;
  isTrialPass?: boolean;
  planId?: string;
}): Promise<{ start: Date; end: Date }> {
  const store = await getStore();
  const subscription = await store.subscriptions.findById(params.subscriptionId);
  if (!subscription) throw new HttpError(404, "Subscription not found");

  const now = new Date();
  const isTrialPass = params.isTrialPass ?? false;
  const targetPlanId = params.planId ?? subscription.planId;
  const targetPlan = await store.plans.findById(targetPlanId);
  if (!targetPlan) throw new HttpError(404, "Payment plan not found");
  const previousPayment = (subscription.payments ?? []).find((entry) => entry.reference === params.paymentId);
  if (previousPayment) return { start: new Date(previousPayment.periodStart), end: new Date(previousPayment.periodEnd) };
  const currentEnd = new Date(subscription.currentPeriodEnd);
  const periodStart = isTrialPass ? now : new Date(Math.max(now.getTime(), currentEnd.getTime()));
  const periodEnd = new Date(periodStart.getTime() + (isTrialPass ? 24 * 60 * 60 * 1000 : 30 * 24 * 60 * 60 * 1000));
  const status = isTrialPass ? "TRIAL" : "ACTIVE";
  await store.subscriptions.updateOne(
    { _id: params.subscriptionId },
    {
      $set: {
        status,
        planId: targetPlanId,
        priceAtSignup: targetPlan.pricePaise,
        currentPeriodStart: periodStart,
        currentPeriodEnd: periodEnd,
        ...(isTrialPass ? { trialPass: true, trialUsed: true } : {}),
        payments: [
          ...(subscription.payments ?? []),
          { amountPaise: params.amountPaise, method: params.method, reference: params.paymentId, paidAt: now, periodStart, periodEnd },
        ],
      },
      $unset: { graceEndsAt: true },
    }
  );
  await store.restaurants.updateOne(
    { _id: subscription.restaurantId },
    { $set: { subscriptionPlan: targetPlan.key, planId: targetPlan._id, mrr: Math.round(targetPlan.pricePaise / 100) } }
  );
  return { start: periodStart, end: periodEnd };
}

/**
 * Generate an invoice for a payment
 */
async function generateInvoice(params: {
  restaurantId: string;
  subscriptionId: string;
  paymentId: string;
  amountPaise: number;
  periodStart: Date;
  periodEnd: Date;
}): Promise<Invoice> {
  const store = await getStore();
  const existingInvoice = await store.invoices.findOne({ paymentId: params.paymentId });
  if (existingInvoice) return existingInvoice;
  const subscription = await store.subscriptions.findById(params.subscriptionId);
  if (!subscription) throw new HttpError(404, "Subscription not found");

  const plan = await store.plans.findById(subscription.planId);
  if (!plan) throw new HttpError(404, "Plan not found");

  // Calculate tax (18% GST)
  const taxPaise = applyBps(params.amountPaise, 1800);
  const totalPaise = params.amountPaise + taxPaise;

  // Generate invoice number (INV-{YYYYMMDD}-{sequence})
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const counter = await store.nextSequence(params.restaurantId, "invoice");
  const invoiceNumber = `INV-${dateStr}-${String(counter).padStart(4, "0")}`;

  const invoice = await store.invoices.create({
    restaurantId: params.restaurantId,
    subscriptionId: params.subscriptionId,
    invoiceNumber,
    planId: subscription.planId,
    planName: plan.name,
    amountPaise: params.amountPaise,
    taxPaise,
    totalPaise,
    currency: "INR",
    status: "paid",
    dueDate: params.periodStart,
    paidAt: new Date(),
    paymentId: params.paymentId,
    periodStart: params.periodStart,
    periodEnd: params.periodEnd,
  });

  return invoice;
}

/**
 * Get subscription status for a restaurant
 */
export async function getSubscriptionStatus(restaurantId: string): Promise<{
  subscription: Subscription | null;
  status: SubscriptionStatus;
  daysLeft: number;
  nextDueDate: Date | null;
}> {
  const store = await getStore();
  const subscription = await store.subscriptions.findOne({ restaurantId });
  if (!subscription) {
    return { subscription: null, status: "CANCELLED", daysLeft: 0, nextDueDate: null };
  }

  const now = new Date();
  const { status, daysLeft } = deriveSubscriptionStatus(subscription, now);

  return {
    subscription,
    status,
    daysLeft,
    nextDueDate: new Date(subscription.currentPeriodEnd),
  };
}

/**
 * Check if a restaurant can take new orders (not suspended)
 */
export async function canRestaurantAcceptOrders(restaurantId: string): Promise<boolean> {
  const { subscription, status } = await getSubscriptionStatus(restaurantId);
  return Boolean(subscription && status !== "SUSPENDED" && status !== "CANCELLED");
}

export async function assertRestaurantWritable(restaurantId: string): Promise<void> {
  const { subscription, status } = await getSubscriptionStatus(restaurantId);
  if (!subscription || status === "SUSPENDED" || status === "CANCELLED") {
    throw new HttpError(403, "Subscription suspended. Restaurant access is read-only; visit Billing to restore service.");
  }
}

export async function assertPlanLimit(
  restaurantId: string,
  resource: "tables" | "staff" | "branches" | "aiScanPages",
  requested = 1
): Promise<void> {
  await assertRestaurantWritable(restaurantId);
  const store = await getStore();
  const subscription = await store.subscriptions.findOne({ restaurantId });
  const plan = subscription ? await store.plans.findById(subscription.planId) : null;
  if (!plan) throw new HttpError(403, "Choose a subscription plan before adding more resources.");
  const limit = plan.limits[resource];
  if (limit === null || limit === undefined) return;

  let used: number;
  if (resource === "tables") used = await store.tables.count({ restaurantId, isActive: true });
  else if (resource === "staff") used = await store.users.count({ restaurantId, isActive: true });
  else if (resource === "branches") used = await store.branches.count({ restaurantId, isActive: true });
  else {
    const now = new Date();
    const monthStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));
    const jobs = await store.aiScanJobs.find({ restaurantId, createdAt: { $gte: monthStart } });
    used = jobs.reduce((sum, job) => sum + (job.pageCount ?? 0), 0);
  }
  if (used + requested > limit) {
    throw new HttpError(409, `Plan limit reached for ${resource} (${used}/${limit}). Upgrade your plan to continue.`);
  }
}

/**
 * Purchase 1-Day Trial Pass (Rs 30)
 * Blocks repeats using restaurantId, owner email and phone
 */
export async function purchaseTrialPass(params: {
  restaurantId: string;
  ownerEmail: string;
  ownerPhone: string;
  creditTowardFirstPlan?: boolean;
}): Promise<{ subscription: Subscription; paymentId: string; reference: string }> {
  const store = await getStore();
  const restaurant = await store.restaurants.findById(params.restaurantId);
  if (!restaurant) throw new HttpError(404, "Restaurant not found");

  const ownerEmail = (restaurant.ownerEmail || params.ownerEmail).trim().toLowerCase();
  const normalizePhone = (phone: string) => phone.replace(/\D/g, "").slice(-10);
  const ownerPhone = normalizePhone(restaurant.ownerPhone || params.ownerPhone);
  const existingSubscription = await store.subscriptions.findOne({ restaurantId: params.restaurantId });
  if (existingSubscription?.trialUsed || existingSubscription?.trialPass) {
    throw new HttpError(409, "Trial pass has already been used for this restaurant");
  }
  if ((existingSubscription?.payments ?? []).length) {
    throw new HttpError(409, "The 1-Day Trial Pass is available before a paid subscription begins");
  }
  if (existingSubscription) {
    const unresolvedPayments = await store.subscriptionPayments.count({
      subscriptionId: existingSubscription._id,
      status: { $in: ["pending", "claimed"] },
    });
    if (unresolvedPayments > 0) throw new HttpError(409, "Resolve the existing subscription payment before buying a trial pass");
  }

  const allRestaurants = await store.restaurants.find({});
  const matchingIds = allRestaurants
    .filter((item) => item._id !== params.restaurantId && (
      (ownerEmail && item.ownerEmail.trim().toLowerCase() === ownerEmail) ||
      (ownerPhone && normalizePhone(item.ownerPhone) === ownerPhone)
    ))
    .map((item) => item._id);
  if (matchingIds.length) {
    const usedByOwner = await store.subscriptions.find({
      restaurantId: { $in: matchingIds },
      $or: [{ trialUsed: true }, { trialPass: true }],
    });
    if (usedByOwner.length) throw new HttpError(409, "Trial pass has already been used with this owner email or phone");
  }

  // Get Starter plan
  const starterPlan = await store.plans.findOne({ key: "starter" });
  if (!starterPlan) throw new HttpError(404, "Starter plan not found");

  const TRIAL_PASS_PRICE = 3000; // Rs 30 in paise
  const now = new Date();
  const trialEnd = new Date(now.getTime() + 24 * 60 * 60 * 1000); // 24 hours

  // Keep the subscription locked until the Super Admin verifies the UPI payment.
  const subscription = existingSubscription
    ? await store.subscriptions.updateOne({ _id: existingSubscription._id }, {
        $set: {
          planId: starterPlan._id,
          status: "SUSPENDED",
          currentPeriodStart: now,
          currentPeriodEnd: now,
          trialUsed: false,
          trialPass: true,
          priceAtSignup: starterPlan.pricePaise,
          payments: [],
        },
        $unset: { graceEndsAt: true },
      })
    : await store.subscriptions.create({
        restaurantId: params.restaurantId,
        planId: starterPlan._id,
        status: "SUSPENDED",
        currentPeriodStart: now,
        currentPeriodEnd: now,
        trialUsed: false,
        trialPass: true,
        priceAtSignup: starterPlan.pricePaise,
        payments: [],
      });
  if (!subscription) throw new HttpError(409, "Subscription has changed; reload Billing and try again");
  await writeAudit({
    action: "subscription.status_change",
    entityType: "subscription",
    entityId: subscription._id,
    restaurantId: params.restaurantId,
    actor: { role: "restaurant_admin" },
    metadata: { from: existingSubscription?.status ?? null, to: "SUSPENDED", reason: "trial_pass_payment_pending" },
  });

  // Create payment record for the trial pass
  const payment = await store.subscriptionPayments.create({
    restaurantId: params.restaurantId,
    subscriptionId: subscription._id,
    amountPaise: TRIAL_PASS_PRICE,
    method: "manual_upi",
    status: "pending",
    periodStart: now,
    periodEnd: trialEnd,
    metadata: {
      type: "trial_pass",
      creditTowardFirstPlan: false,
      baseAmountPaise: 2542,
    },
  });

  await writeAudit({
    action: "payment.mark",
    entityType: "subscription_payment",
    entityId: payment._id,
    restaurantId: params.restaurantId,
    actor: { role: "restaurant_admin" },
    metadata: { status: "pending", method: "manual_upi", amountPaise: TRIAL_PASS_PRICE, type: "trial_pass" },
  });

  // Sync with restaurant legacy fields
  await store.restaurants.updateOne(
    { _id: params.restaurantId },
    { $set: { subscriptionPlan: "starter", mrr: Math.round(starterPlan.pricePaise / 100) } }
  );

  return {
    subscription,
    paymentId: payment._id,
    reference: `TRIAL-${payment._id.toString().slice(-8)}`,
  };
}

/**
 * Verify Razorpay checkout on the server
 */
export async function verifyRazorpayCheckout(params: {
  restaurantId: string;
  paymentId: string;
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): Promise<void> {
  if (!razorpaySubscriptionsEnabled()) throw new HttpError(503, "Razorpay is not configured");
  const store = await getStore();
  const payment = await store.subscriptionPayments.findById(params.paymentId);
  if (!payment || payment.restaurantId !== params.restaurantId) throw new HttpError(404, "Subscription payment not found");
  if (payment.method !== "razorpay") throw new HttpError(400, "Payment is not a Razorpay payment");
  if (payment.reference !== params.razorpayOrderId) throw new HttpError(400, "Razorpay order does not match this payment");
  const keySecret = process.env.RAZORPAY_KEY_SECRET!;
  const expected = createHmac("sha256", keySecret)
    .update(`${params.razorpayOrderId}|${params.razorpayPaymentId}`)
    .digest("hex");
  const received = Buffer.from(params.razorpaySignature, "hex");
  const expectedBuffer = Buffer.from(expected, "hex");
  if (received.length !== expectedBuffer.length || !timingSafeEqual(received, expectedBuffer)) {
    throw new HttpError(400, "Payment verification failed");
  }

  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const Razorpay = require("razorpay");
  const gateway = new Razorpay({ key_id: process.env.RAZORPAY_KEY_ID, key_secret: keySecret });
  const captured = await gateway.payments.fetch(params.razorpayPaymentId);
  if (captured.status !== "captured" || captured.order_id !== params.razorpayOrderId) {
    throw new HttpError(409, "Payment is not captured");
  }
  if (Number(captured.amount) !== payment.amountPaise || captured.currency !== "INR") {
    throw new HttpError(400, "Captured amount does not match the subscription payment");
  }

  if (payment.status === "paid") return;
  const claimed = await store.subscriptionPayments.updateOne(
    { _id: payment._id, status: "pending" },
    { $set: { status: "paid", metadata: { ...payment.metadata, razorpayPaymentId: params.razorpayPaymentId } } }
  );
  if (!claimed) {
    const alreadyPaid = await store.subscriptionPayments.findById(payment._id);
    if (alreadyPaid?.status !== "paid") throw new HttpError(409, "Payment state changed");
    return;
  }

  const period = await extendSubscription({
    subscriptionId: payment.subscriptionId,
    method: "razorpay",
    amountPaise: typeof payment.metadata?.baseAmountPaise === "number" ? payment.metadata.baseAmountPaise : payment.amountPaise,
    paymentId: payment._id,
    planId: typeof payment.metadata?.planId === "string" ? payment.metadata.planId : undefined,
  });
  await generateInvoice({
    restaurantId: payment.restaurantId,
    subscriptionId: payment.subscriptionId,
    paymentId: payment._id,
    amountPaise: typeof payment.metadata?.baseAmountPaise === "number" ? payment.metadata.baseAmountPaise : payment.amountPaise,
    periodStart: period.start,
    periodEnd: period.end,
  });
  await writeAudit({
    action: "payment.verify",
    entityType: "subscription_payment",
    entityId: payment._id,
    restaurantId: payment.restaurantId,
    actor: { role: "system" },
    metadata: { method: "razorpay", razorpayPaymentId: params.razorpayPaymentId, razorpayOrderId: params.razorpayOrderId, amountPaise: payment.amountPaise },
  });
}
