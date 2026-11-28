import { getStore } from "@/data";
import type { Restaurant } from "@/data/schema";

export interface PlatformOverview {
  restaurants: { total: number; active: number; trial: number; inactive: number; suspended: number; pendingActivation: number };
  totalUsers: number;
  totalOrders: number;
  mrrPaise: number;
  platformRevenuePaise: number;
  subscriptions: { active: number; trialing: number; expired: number };
  growth: { month: string; newRestaurants: number; totalRestaurants: number }[];
  recentActivity: { id: string; action: string; entityType: string; restaurantName?: string; at: string }[];
}

function monthKey(date: Date): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

export async function getPlatformOverview(): Promise<PlatformOverview> {
  const store = await getStore();
  const now = new Date();
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - 11, 1));

  const [statusCounts, totalUsers, totalOrders, mrrPaise, subscriptionsWithPayments, subCounts, created, before, recent] =
    await Promise.all([
      store.restaurants.groupCount("status"),
      store.users.count({ role: { $ne: "super_admin" } }),
      store.orders.count(),
      store.subscriptions.sum("priceAtSignup", { status: { $in: ["ACTIVE", "DUE_SOON", "PAST_DUE"] } }),
      store.subscriptions.find({}, { select: ["payments"] }),
      store.subscriptions.groupCount("status"),
      store.restaurants.find({ createdAt: { $gte: start } }, { select: ["createdAt"] }),
      store.restaurants.count({ createdAt: { $lt: start } }),
      store.auditLogs.find({}, { sort: { createdAt: -1 }, limit: 10 }),
    ]);

  const platformRevenuePaise = subscriptionsWithPayments.reduce(
    (sum, s) => sum + (s.payments ?? []).reduce((inner, p) => inner + (p.amountPaise ?? 0), 0),
    0
  );

  const createdByMonth = new Map<string, number>();
  for (const r of created) createdByMonth.set(monthKey(r.createdAt), (createdByMonth.get(monthKey(r.createdAt)) ?? 0) + 1);
  let running = before;
  const growth = Array.from({ length: 12 }, (_, i) => {
    const key = monthKey(new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1)));
    const n = createdByMonth.get(key) ?? 0;
    running += n;
    return { month: key, newRestaurants: n, totalRestaurants: running };
  });

  const restaurantIds = [...new Set(recent.map((r) => r.restaurantId).filter((id): id is string => Boolean(id)))];
  const names = restaurantIds.length ? await store.restaurants.find({ _id: { $in: restaurantIds } }, { select: ["name"] }) : [];
  const nameById = new Map(names.map((r) => [r._id, r.name]));

  return {
    restaurants: {
      total: [...statusCounts.values()].reduce((a, b) => a + b, 0),
      active: statusCounts.get("active") ?? 0,
      trial: statusCounts.get("trial") ?? 0,
      inactive: statusCounts.get("inactive") ?? 0,
      suspended: statusCounts.get("suspended") ?? 0,
      pendingActivation: statusCounts.get("pending_activation") ?? 0,
    },
    totalUsers,
    totalOrders,
    mrrPaise,
    platformRevenuePaise,
    subscriptions: {
      active: (subCounts.get("ACTIVE") ?? 0) + (subCounts.get("DUE_SOON") ?? 0),
      trialing: subCounts.get("TRIAL") ?? 0,
      expired: (subCounts.get("SUSPENDED") ?? 0) + (subCounts.get("PAST_DUE") ?? 0),
    },
    growth,
    recentActivity: recent.map((r) => ({
      id: r._id,
      action: r.action,
      entityType: r.entityType,
      restaurantName: r.restaurantId ? nameById.get(r.restaurantId) : undefined,
      at: r.createdAt.toISOString(),
    })),
  };
}

export interface RestaurantRow {
  id: string;
  name: string;
  slug: string;
  tenantId: string;
  category: string;
  status: string;
  ownerName: string;
  ownerEmail: string;
  planName: string;
  planKey: string;
  subscriptionStatus: string;
  renewsAt?: string;
  tables: number;
  orders: number;
  createdAt: string;
}

export async function listRestaurants(params: { q?: string; status?: string; page: number; pageSize: number }) {
  const store = await getStore();
  const filter: Parameters<typeof store.restaurants.find>[0] = {};
  if (params.status) filter.status = params.status as Restaurant["status"];
  if (params.q) {
    filter.$or = [
      { name: { $contains: params.q } },
      { slug: { $contains: params.q } },
      { ownerEmail: { $contains: params.q } },
      { ownerName: { $contains: params.q } },
    ];
  }

  const [total, docs] = await Promise.all([
    store.restaurants.count(filter),
    store.restaurants.find(filter, {
      sort: { createdAt: -1 },
      skip: (params.page - 1) * params.pageSize,
      limit: params.pageSize,
    }),
  ]);
  const ids = docs.map((d) => d._id);
  const [subs, plans, tableCounts, orderCounts] = ids.length
    ? await Promise.all([
        store.subscriptions.find({ restaurantId: { $in: ids } }),
        store.plans.find({}, { select: ["key", "name"] }),
        store.tables.groupCount("restaurantId", { restaurantId: { $in: ids } }),
        store.orders.groupCount("restaurantId", { restaurantId: { $in: ids } }),
      ])
    : [[], [], new Map<string, number>(), new Map<string, number>()];

  const subByRestaurant = new Map(subs.map((s) => [s.restaurantId, s]));
  const planById = new Map(plans.map((p) => [p._id, p]));

  const items: RestaurantRow[] = docs.map((d) => {
    const sub = subByRestaurant.get(d._id);
    const plan = sub ? planById.get(sub.planId) : undefined;
    return {
      id: d._id,
      name: d.name,
      slug: d.slug,
      tenantId: d.tenantId,
      category: d.cuisineType,
      status: d.status,
      ownerName: d.ownerName,
      ownerEmail: d.ownerEmail,
      planName: plan?.name ?? d.subscriptionPlan,
      planKey: plan?.key ?? d.subscriptionPlan,
      subscriptionStatus: sub?.status ?? "none",
      renewsAt: sub?.currentPeriodEnd?.toISOString(),
      tables: tableCounts.get(d._id) ?? 0,
      orders: orderCounts.get(d._id) ?? 0,
      createdAt: d.createdAt.toISOString(),
    };
  });
  return { items, total, page: params.page, pageSize: params.pageSize };
}
