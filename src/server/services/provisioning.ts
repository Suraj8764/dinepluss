import { getStore } from "@/data";
import { DuplicateKeyError } from "@/data/errors";
import { connectDB } from "@/lib/db";
import { hashPassword } from "@/lib/auth";
import { slugify } from "@/lib/api-utils";
import { HttpError } from "@/lib/errors";
import { inviteEmailHtml, sendEmail } from "@/lib/email";
import { unusablePassword } from "@/lib/tokens";
import type { ProvisionRestaurantInput, UpdateRestaurantInput } from "@/lib/schemas";
import { writeAudit } from "@/server/services/audit";
import { createInvite, OWNER_INVITE_TTL_HOURS } from "@/server/services/invites";
import { ensureDefaultPlans, syncRestaurantPlanFields } from "@/server/services/plans";
import { User, Restaurant } from "@/models";

export const DEFAULT_TRIAL_DAYS = 14;
const DEFAULT_OPENING_HOURS = Array.from({ length: 7 }, (_, day) => ({ day, open: "10:00", close: "23:00", closed: false }));

export interface Actor {
  userId: string;
  role: string;
}

export interface ProvisionResult {
  restaurantId: string;
  slug: string;
  tenantId: string;
  ownerUserId: string;
  inviteUrl: string;
  inviteExpiresAt: string;
  emailSent: boolean;
}

async function uniqueSlug(name: string): Promise<string> {
  await connectDB();
  const base = slugify(name) || "restaurant";
  for (let i = 0; i < 20; i++) {
    const candidate = i === 0 ? base : `${base}-${i + 1}`;
    const existing = await Restaurant.findOne({ slug: candidate });
    if (!existing) return candidate;
  }
  return `${base}-${Date.now().toString(36)}`;
}

function makeTenantId(name: string): string {
  const initials = name.split(/\s+/).map((w) => w[0] ?? "").join("").replace(/[^A-Za-z0-9]/g, "").toUpperCase().slice(0, 4) || "DP";
  const suffix = Math.floor(Math.random() * 1_000_000).toString().padStart(6, "0");
  return `${initials}-${new Date().getFullYear()}-${suffix}`;
}

/**
 * Creates restaurant, settings, owner, subscription and invite. Each step is rolled back by hand if a later
 * one fails (works the same on every provider); unique indexes guard against duplicates.
 */
export async function provisionRestaurant(actor: Actor, input: ProvisionRestaurantInput, req?: Request): Promise<ProvisionResult> {
  await connectDB();
  await ensureDefaultPlans();

  console.log("[provision] Checking for existing user:", input.ownerEmail.toLowerCase());
  // Check if user already exists using Mongoose directly
  const existingUser = await User.findOne({ email: input.ownerEmail.toLowerCase() });
  if (existingUser) {
    console.log("[provision] User already exists:", existingUser.email);
    throw new HttpError(409, `The email ${input.ownerEmail} is already registered. Please use a different email.`);
  }
  console.log("[provision] User check passed");

  const store = await getStore();
  const plan = await store.plans.findOne({ _id: input.planId, isActive: true });
  if (!plan) throw new HttpError(400, "Selected plan is not available");
  console.log("[provision] Plan found:", plan.name);

  const rollbackSteps: (() => Promise<unknown>)[] = [];
  const rollback = async () => {
    for (const step of rollbackSteps.reverse()) {
      await step().catch((e: unknown) => console.error("[provision] rollback failed", e));
    }
  };

  try {
    console.log("[provision] Attempting to create restaurant:", input.name);
    let restaurant = null;
    for (let attempt = 0; attempt < 5 && !restaurant; attempt++) {
      try {
        const slug = await uniqueSlug(input.name);
        console.log("[provision] Attempt", attempt + 1, "with slug:", slug);
        restaurant = await store.restaurants.create({
          name: input.name,
          slug,
          tenantId: makeTenantId(input.name),
          cuisineType: input.category,
          address: input.address,
          phone: input.ownerPhone,
          ownerName: input.ownerName,
          ownerEmail: input.ownerEmail,
          ownerPhone: input.ownerPhone,
          status: input.status,
          planId: plan._id,
          subscriptionPlan: plan.key,
          mrr: Math.round(plan.pricePaise / 100),
          tableCount: 0,
          currency: "INR",
          currencySymbol: "₹",
          taxRate: 0.05,
          serviceChargeRate: 0,
          monogram: input.name.trim().charAt(0).toUpperCase() || "D",
          onboardingCompleted: false,
          onboardingStep: 1,
          isPublished: true,
        });
        console.log("[provision] Restaurant created successfully:", restaurant._id);
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        const code = typeof err === "object" && err !== null && "code" in err ? (err as { code?: unknown }).code : undefined;
        console.log("[provision] Create attempt failed:", msg, code);
        if (!(err instanceof DuplicateKeyError) || attempt === 4) {
          if (err instanceof DuplicateKeyError) {
            console.log("[provision] Duplicate key error");
            throw new HttpError(409, "A restaurant with this name or similar details already exists. Please use a different name.");
          }
          console.log("[provision] Other error:", err);
          throw err;
        }
      }
    }
    if (!restaurant) throw new HttpError(500, "Could not allocate a unique restaurant identifier");
    const restaurantId = restaurant._id;
    rollbackSteps.push(() => store.restaurants.deleteOne({ _id: restaurantId }));

    await store.restaurantSettings.create({
      restaurantId,
      currency: "INR",
      taxBps: 500,
      serviceChargeBps: 0,
      openingHours: DEFAULT_OPENING_HOURS,
      paymentMethods: ["cash", "upi"],
    });
    rollbackSteps.push(() => store.restaurantSettings.deleteMany({ restaurantId }));

    const owner = await store.users.create({
      restaurantId,
      name: input.ownerName,
      email: input.ownerEmail,
      passwordHash: await hashPassword(unusablePassword()),
      role: "restaurant_admin",
      title: "Restaurant Admin",
      phone: input.ownerPhone,
      isActive: true,
      isActivated: false,
    });
    rollbackSteps.push(() => store.users.deleteOne({ _id: owner._id }));

    const now = new Date();
    const trialing = input.status === "trial";
    const periodEnd = new Date(now.getTime() + (trialing ? DEFAULT_TRIAL_DAYS : 30) * 86_400_000);
    await store.subscriptions.create({
      restaurantId,
      planId: plan._id,
      status: trialing ? "trialing" : "active",
      trialEndsAt: trialing ? periodEnd : undefined,
      currentPeriodStart: now,
      renewsAt: periodEnd,
      pricePaise: plan.pricePaise,
    });
    rollbackSteps.push(() => store.subscriptions.deleteMany({ restaurantId }));

    const invite = await createInvite({ userId: owner._id, restaurantId, purpose: "owner_activation" });
    rollbackSteps.push(() => store.inviteTokens.deleteMany({ userId: owner._id }));
    const email = await sendEmail(
      input.ownerEmail,
      `Activate your ${input.name} workspace on DinePlus`,
      inviteEmailHtml({ ownerName: input.ownerName, restaurantName: input.name, link: invite.url, expiresHours: OWNER_INVITE_TTL_HOURS })
    );

    await writeAudit({
      action: "restaurant.create",
      entityType: "restaurant",
      entityId: restaurantId,
      restaurantId,
      actor,
      req,
      metadata: { plan: plan.key, status: input.status, emailSent: email.sent },
    });

    return {
      restaurantId,
      slug: restaurant.slug,
      tenantId: restaurant.tenantId,
      ownerUserId: owner._id,
      inviteUrl: invite.url,
      inviteExpiresAt: invite.expiresAt.toISOString(),
      emailSent: email.sent,
    };
  } catch (err) {
    await rollback();
    if (err instanceof DuplicateKeyError) {
      throw new HttpError(409, "A restaurant or owner with these details already exists. Please check:\n- Restaurant name may already be in use\n- Owner email may already be registered\n- Try using a different restaurant name or owner email");
    }
    throw err;
  }
}

export async function updateRestaurant(actor: Actor, restaurantId: string, patch: UpdateRestaurantInput, req?: Request): Promise<void> {
  const store = await getStore();
  const restaurant = await store.restaurants.findById(restaurantId);
  if (!restaurant) throw new HttpError(404, "Restaurant not found");

  const { planId, status, category, ...rest } = patch;
  const previous = { status: restaurant.status, plan: restaurant.subscriptionPlan };
  await store.restaurants.updateOne(
    { _id: restaurantId },
    { $set: { ...rest, ...(category ? { cuisineType: category } : {}), ...(status ? { status } : {}) } }
  );

  if (planId) {
    const plan = await store.plans.findOne({ _id: planId, isActive: true });
    if (!plan) throw new HttpError(400, "Selected plan is not available");
    await store.restaurants.updateOne({ _id: restaurantId }, { $set: { planId: plan._id } });
    await store.subscriptions.updateOne({ restaurantId }, { $set: { planId: plan._id, pricePaise: plan.pricePaise } });
    await syncRestaurantPlanFields(restaurantId, plan);
    await writeAudit({
      action: "plan.change",
      entityType: "restaurant",
      entityId: restaurantId,
      restaurantId,
      actor,
      req,
      metadata: { from: previous.plan, to: plan.key },
    });
  }

  if (status && status !== previous.status) {
    const action = status === "suspended" ? "restaurant.suspend" : status === "active" ? "restaurant.activate" : "restaurant.update";
    await writeAudit({ action, entityType: "restaurant", entityId: restaurantId, restaurantId, actor, req, metadata: { from: previous.status, to: status } });
    if (status === "suspended" || status === "inactive") {
      // Signs every restaurant user out immediately.
      await store.users.updateMany({ restaurantId }, { $inc: { sessionVersion: 1 } });
    }
  }
  const otherFields = Object.keys(patch).filter((k) => k !== "status" && k !== "planId");
  if (otherFields.length > 0) {
    await writeAudit({ action: "restaurant.update", entityType: "restaurant", entityId: restaurantId, restaurantId, actor, req, metadata: { fields: otherFields } });
  }
}

/** Issues a fresh owner invite and invalidates all existing sessions for that owner. */
export async function resetRestaurantAdmin(actor: Actor, restaurantId: string, req?: Request) {
  const store = await getStore();
  const restaurant = await store.restaurants.findById(restaurantId);
  if (!restaurant) throw new HttpError(404, "Restaurant not found");
  const owner = await store.users.findOne({ restaurantId, role: { $in: ["restaurant_admin", "owner"] } });
  if (!owner) throw new HttpError(404, "Restaurant admin not found");

  await store.users.updateOne(
    { _id: owner._id },
    { $set: { isActivated: false, passwordHash: await hashPassword(unusablePassword()) }, $inc: { sessionVersion: 1 } }
  );

  const invite = await createInvite({ userId: owner._id, restaurantId: restaurant._id, purpose: "owner_activation" });
  const email = await sendEmail(
    owner.email,
    `Reset your ${restaurant.name} admin access`,
    inviteEmailHtml({ ownerName: owner.name, restaurantName: restaurant.name, link: invite.url, expiresHours: OWNER_INVITE_TTL_HOURS })
  );
  await writeAudit({ action: "restaurant.admin_reset", entityType: "user", entityId: owner._id, restaurantId, actor, req, metadata: { emailSent: email.sent } });
  return { inviteUrl: invite.url, inviteExpiresAt: invite.expiresAt.toISOString(), emailSent: email.sent };
}
