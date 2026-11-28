import { getStore } from "@/data";
import { DEFAULT_PLANS } from "@/data/defaults";
import type { Plan } from "@/data/schema";
import { HttpError } from "@/lib/errors";
import { writeAudit } from "@/server/services/audit";
import type { UpdatePlanInput } from "@/lib/schemas";

export interface PlanView {
  id: string;
  key: string;
  name: string;
  pricePaise: number;
  billingCycle: Plan["billingCycle"];
  limits: Plan["limits"];
  features: string[];
  isCustomPricing: boolean;
  isActive: boolean;
  sortOrder: number;
  restaurantCount: number;
}

/** Seeds defaults once; later edits made in the Super Admin UI are never overwritten. */
export async function ensureDefaultPlans(): Promise<void> {
  const store = await getStore();
  for (const plan of DEFAULT_PLANS) {
    await store.plans.createIfAbsent({ key: plan.key }, plan);
  }
}

export async function listPlans(options: { includeInactive?: boolean } = {}): Promise<PlanView[]> {
  await ensureDefaultPlans();
  const store = await getStore();
  const [plans, subscriptions] = await Promise.all([
    store.plans.find(options.includeInactive ? {} : { isActive: true }, { sort: { sortOrder: 1 } }),
    store.subscriptions.find({ status: { $in: ["ACTIVE", "DUE_SOON", "PAST_DUE"] } }),
  ]);
  const now = Date.now();
  const counts = new Map<string, number>();
  for (const subscription of subscriptions) {
    const periodIsCurrent = new Date(subscription.currentPeriodEnd).getTime() > now;
    const graceEnd = subscription.graceEndsAt
      ? new Date(subscription.graceEndsAt).getTime()
      : new Date(subscription.currentPeriodEnd).getTime() + 3 * 86_400_000;
    const graceIsCurrent = subscription.status !== "TRIAL" && subscription.status !== "CANCELLED" &&
      new Date(subscription.currentPeriodEnd).getTime() <= now && graceEnd > now && !subscription.trialPass;
    if (!periodIsCurrent && !graceIsCurrent) continue;
    counts.set(subscription.planId, (counts.get(subscription.planId) ?? 0) + 1);
  }
  return plans.map((p) => ({
    id: p._id,
    key: p.key,
    name: p.name,
    pricePaise: p.pricePaise,
    billingCycle: p.billingCycle,
    limits: p.limits,
    features: p.features,
    isCustomPricing: p.isCustomPricing,
    isActive: p.isActive,
    sortOrder: p.sortOrder,
    restaurantCount: counts.get(p._id) ?? 0,
  }));
}

export async function updatePlan(
  actor: { userId: string; role: string },
  planId: string,
  patch: UpdatePlanInput,
  req?: Request
): Promise<void> {
  const store = await getStore();
  const plan = await store.plans.findById(planId);
  if (!plan) throw new HttpError(404, "Plan not found");
  const before = { pricePaise: plan.pricePaise, limits: { ...plan.limits } };
  const { limits, ...rest } = patch;
  const updated = await store.plans.updateOne(
    { _id: planId },
    { $set: { ...rest, ...(limits ? { limits: { ...plan.limits, ...limits } } : {}) } }
  );
  if (!updated) throw new HttpError(404, "Plan not found");
  // Existing subscriptions keep their locked price; only the plan record changes.
  await writeAudit({
    action: "plan.edit",
    entityType: "plan",
    entityId: planId,
    actor,
    req,
    metadata: { before, after: { pricePaise: updated.pricePaise, limits: updated.limits }, fields: Object.keys(patch) },
  });
}

/** Mirrors the plan onto the restaurant's legacy display fields (rupees, plan key). */
export async function syncRestaurantPlanFields(restaurantId: string, plan: Plan): Promise<void> {
  const store = await getStore();
  await store.restaurants.updateOne(
    { _id: restaurantId },
    { $set: { subscriptionPlan: plan.key, mrr: Math.round(plan.pricePaise / 100) } }
  );
}
