import { getStore } from "@/data";
import type { Subscription, SubscriptionStatus } from "@/data/schema";
import { writeAudit } from "@/server/services/audit";
import { sendEmail } from "@/lib/email";

export function getSubscriptionReminderMilestone(subscription: Subscription, now: Date): number | null {
  if (subscription.trialPass) return null;
  const end = new Date(subscription.currentPeriodEnd);
  const day = 86_400_000;
  const utcDay = (date: Date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
  const daysUntilDue = Math.ceil((utcDay(end) - utcDay(now)) / day);
  return [7, 3, 1, 0].includes(daysUntilDue) ? daysUntilDue : null;
}

/**
 * Daily cron job to update subscription statuses and send reminders
 * This should be called via a cron job (e.g., Vercel Cron Jobs or external scheduler)
 */
export async function runSubscriptionCron(): Promise<{
  updated: number;
  remindersSent: number;
  details: string[];
}> {
  const store = await getStore();
  const now = new Date();
  const details: string[] = [];
  let updated = 0;
  let remindersSent = 0;

  const subscriptions = await store.subscriptions.find({ status: { $ne: "CANCELLED" } });

  for (const subscription of subscriptions) {
    const currentPeriodEnd = new Date(subscription.currentPeriodEnd);
    const day = 24 * 60 * 60 * 1000;
    const utcDay = (date: Date) => Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
    const daysUntilDue = subscription.trialPass
      ? Math.ceil((currentPeriodEnd.getTime() - now.getTime()) / day)
      : Math.ceil((utcDay(currentPeriodEnd) - utcDay(now)) / day);

    // Determine new status based on days until due
    let newStatus: SubscriptionStatus | null = null;
    const reminderMilestone = getSubscriptionReminderMilestone(subscription, now);

    if (subscription.trialPass && currentPeriodEnd.getTime() <= now.getTime()) {
      newStatus = "SUSPENDED";
    } else if (currentPeriodEnd.getTime() <= now.getTime()) {
      const graceEndsAt = subscription.graceEndsAt
        ? new Date(subscription.graceEndsAt)
        : new Date(currentPeriodEnd.getTime() + 3 * day);
      newStatus = now.getTime() >= graceEndsAt.getTime() ? "SUSPENDED" : "PAST_DUE";
      if (!subscription.graceEndsAt && newStatus === "PAST_DUE") {
        await store.subscriptions.updateOne({ _id: subscription._id }, { $set: { graceEndsAt } });
      }
    } else if (daysUntilDue <= 7 && subscription.status !== "TRIAL") {
      newStatus = "DUE_SOON";
    } else if (subscription.status === "DUE_SOON" || subscription.status === "PAST_DUE") {
      newStatus = "ACTIVE";
    }

    if (newStatus && newStatus !== subscription.status) {
      await store.subscriptions.updateOne({ _id: subscription._id }, { $set: { status: newStatus } });
      updated++;
      details.push(`Subscription ${subscription._id}: ${subscription.status} → ${newStatus}`);
      await writeAudit({
        action: "subscription.status_change",
        entityType: "subscription",
        entityId: subscription._id,
        restaurantId: subscription.restaurantId,
        actor: { userId: "system", role: "system" },
        metadata: { from: subscription.status, to: newStatus },
      });
    }

    // Send reminder if milestone reached and not already sent
    if (reminderMilestone !== null) {
      const reminderSent = await sendReminder(subscription, reminderMilestone);
      if (reminderSent) {
        remindersSent++;
        details.push(`Subscription ${subscription._id}: Sent ${reminderMilestone}-day reminder`);
      }
    }
    if (daysUntilDue < 0 && daysUntilDue >= -3) {
      const graceReminderSent = await sendReminder(subscription, daysUntilDue);
      if (graceReminderSent) remindersSent++;
    }
  }

  return { updated, remindersSent, details };
}

/**
 * Send reminder email (and WhatsApp/SMS if configured)
 * Prevents duplicate reminders for the same milestone
 */
async function sendReminder(subscription: Subscription, milestone: number | "manual"): Promise<boolean> {
  const store = await getStore();
  const restaurant = await store.restaurants.findById(subscription.restaurantId);
  if (!restaurant) return false;

  // Check if reminder was already sent for this milestone
  const periodKey = new Date(subscription.currentPeriodEnd).toISOString();
  const reservationId = `${subscription._id}:${String(milestone)}:${periodKey}`;
  const reservation = await store.auditLogs.createIfAbsent({
    action: "subscription.reminder",
    entityId: reservationId,
  }, {
    action: "subscription.reminder",
    entityType: "subscription",
    entityId: reservationId,
    restaurantId: subscription.restaurantId,
    actorRole: "system",
    metadata: { subscriptionId: subscription._id, milestone, periodEnd: periodKey, sentTo: restaurant.ownerEmail, delivery: "pending" },
  });
  if (!reservation) return false;

  const dueDate = new Date(subscription.currentPeriodEnd).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
  const subject = milestone === "manual"
    ? `DinePlus billing reminder — ${restaurant.name}`
    : milestone < 0
    ? `DinePlus subscription is past due — ${restaurant.name}`
    : milestone === 0
      ? `DinePlus payment due today — ${restaurant.name}`
      : `DinePlus plan renews in ${milestone} day${milestone === 1 ? "" : "s"}`;
  const emailResult = await sendEmail(
    restaurant.ownerEmail,
    subject,
    `<p>Hello ${restaurant.ownerName || "there"},</p><p>${restaurant.name}: your plan ${milestone === "manual" ? "needs your attention" : milestone < 0 ? "is past due" : milestone === 0 ? "payment is due today" : `renews on ${dueDate}`}.</p><p>Please visit your DinePlus Billing page to manage payment.</p>`
  );
  const message = `${restaurant.name}: ${milestone === "manual" ? "Your DinePlus subscription needs attention." : milestone < 0 ? "Your DinePlus plan is past due." : milestone === 0 ? "DinePlus payment is due today." : `Your DinePlus plan renews on ${dueDate}.`} Please visit your Billing page.`;
  const smsSent = restaurant.ownerPhone
    ? await sendConfiguredMessage("SUBSCRIPTION_SMS_WEBHOOK_URL", restaurant.ownerPhone, message)
    : false;
  const whatsappSent = restaurant.ownerPhone
    ? await sendConfiguredMessage("SUBSCRIPTION_WHATSAPP_WEBHOOK_URL", restaurant.ownerPhone, message)
    : false;
  const emailSent = emailResult.sent || smsSent || whatsappSent;

  if (emailSent) {
    await store.auditLogs.updateOne({ _id: reservation._id }, { $set: { metadata: { subscriptionId: subscription._id, milestone, periodEnd: periodKey, sentTo: restaurant.ownerEmail, channels: { email: emailResult.sent, sms: smsSent, whatsapp: whatsappSent }, delivery: "sent" } } });
    return true;
  }

  await store.auditLogs.deleteOne({ _id: reservation._id });
  return false;
}

async function sendConfiguredMessage(envKey: string, phone: string, text: string): Promise<boolean> {
  const endpoint = process.env[envKey]?.trim();
  if (!endpoint) return false;
  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(process.env.SUBSCRIPTION_MESSAGE_WEBHOOK_TOKEN
          ? { Authorization: `Bearer ${process.env.SUBSCRIPTION_MESSAGE_WEBHOOK_TOKEN}` }
          : {}),
      },
      body: JSON.stringify({ to: phone, text }),
    });
    return response.ok;
  } catch (error) {
    console.error(`[subscription-reminder] ${envKey} delivery failed`, error);
    return false;
  }
}

export async function sendManualSubscriptionReminder(subscriptionId: string): Promise<boolean> {
  const store = await getStore();
  const subscription = await store.subscriptions.findById(subscriptionId);
  if (!subscription) return false;
  return sendReminder(subscription, "manual");
}

/**
 * Manual override: Extend subscription by Super Admin
 */
export async function extendSubscription(params: {
  subscriptionId: string;
  days: number;
  superAdminId: string;
}): Promise<void> {
  const store = await getStore();
  const subscription = await store.subscriptions.findById(params.subscriptionId);
  if (!subscription) throw new Error("Subscription not found");

  const currentEnd = new Date(subscription.currentPeriodEnd);
  const newEnd = new Date(currentEnd.getTime() + params.days * 24 * 60 * 60 * 1000);

  await store.subscriptions.updateOne(
    { _id: params.subscriptionId },
    {
      $set: {
        currentPeriodEnd: newEnd,
        status: "ACTIVE",
        graceEndsAt: undefined,
      },
    }
  );

  await writeAudit({
    action: "subscription.extend",
    entityType: "subscription",
    entityId: params.subscriptionId,
    actor: { userId: params.superAdminId, role: "super_admin" },
    metadata: { days: params.days, previousEnd: currentEnd, newEnd },
  });
}

/**
 * Get subscriptions needing attention for Super Admin dashboard
 */
export async function getSubscriptionAlerts(): Promise<{
  expiringIn7Days: Array<{ restaurantName: string; dueDate: Date }>;
  pastDue: Array<{ restaurantName: string; graceEndsAt?: Date }>;
  suspended: Array<{ restaurantName: string; suspendedAt: Date }>;
}> {
  const store = await getStore();
  const now = new Date();
  const sevenDaysFromNow = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

  const subscriptions = await store.subscriptions.find({
    status: { $in: ["DUE_SOON", "PAST_DUE", "SUSPENDED"] },
  });

  const expiringIn7Days: Array<{ restaurantName: string; dueDate: Date }> = [];
  const pastDue: Array<{ restaurantName: string; graceEndsAt?: Date }> = [];
  const suspended: Array<{ restaurantName: string; suspendedAt: Date }> = [];

  for (const subscription of subscriptions) {
    const restaurant = await store.restaurants.findById(subscription.restaurantId);
    if (!restaurant) continue;

    const dueDate = new Date(subscription.currentPeriodEnd);

    if (subscription.status === "DUE_SOON" && dueDate <= sevenDaysFromNow) {
      expiringIn7Days.push({ restaurantName: restaurant.name, dueDate });
    } else if (subscription.status === "PAST_DUE") {
      pastDue.push({
        restaurantName: restaurant.name,
        graceEndsAt: subscription.graceEndsAt ? new Date(subscription.graceEndsAt) : undefined,
      });
    } else if (subscription.status === "SUSPENDED") {
      suspended.push({ restaurantName: restaurant.name, suspendedAt: subscription.updatedAt });
    }
  }

  return { expiringIn7Days, pastDue, suspended };
}
