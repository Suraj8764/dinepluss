import { test } from "node:test";
import assert from "node:assert/strict";
import type { DataStore } from "@/data/store";
import { claimPayment, purchaseTrialPass, verifyPaymentByAdmin } from "./billing";

const A = "aaaaaaaaaaaaaaaaaaaaaaaa";
const B = "bbbbbbbbbbbbbbbbbbbbbbbb";

type Row = Record<string, any> & { _id: string };
function matches(row: Row, filter: Record<string, any> = {}): boolean {
  return Object.entries(filter).every(([key, condition]) => {
    if (key === "$or") return condition.some((branch: Record<string, any>) => matches(row, branch));
    const value = row[key];
    if (condition && typeof condition === "object" && !Array.isArray(condition) && !(condition instanceof Date)) {
      if ("$in" in condition) return condition.$in.includes(value);
      if ("$ne" in condition) return value !== condition.$ne;
      return false;
    }
    return value === condition;
  });
}

function fakeStore(seed: Record<string, Row[]>) {
  let sequence = 0;
  const collections = new Map<string, Row[]>();
  for (const [name, rows] of Object.entries(seed)) collections.set(name, rows);
  const store = new Proxy({ nextSequence: async () => ++sequence, ping: async () => {} }, {
    get(target, name: string) {
      if (name in target) return target[name as keyof typeof target];
      const rows = collections.get(name) ?? [];
      collections.set(name, rows);
      return {
        findById: async (id: string) => rows.find((row) => row._id === id) ?? null,
        findOne: async (filter: Record<string, any>) => rows.find((row) => matches(row, filter)) ?? null,
        find: async (filter: Record<string, any> = {}) => rows.filter((row) => matches(row, filter)),
        count: async (filter: Record<string, any> = {}) => rows.filter((row) => matches(row, filter)).length,
        create: async (doc: Record<string, any>) => {
          const row = { ...doc, _id: doc._id ?? `generated-${++sequence}`, createdAt: doc.createdAt ?? new Date(), updatedAt: new Date() } as Row;
          rows.push(row);
          return row;
        },
        updateOne: async (filter: Record<string, any>, update: Record<string, any>) => {
          const row = rows.find((item) => matches(item, filter));
          if (!row) return null;
          Object.assign(row, update.$set ?? {});
          for (const key of Object.keys(update.$unset ?? {})) delete row[key];
          return row;
        },
      };
    },
  }) as unknown as DataStore;
  return { store, collections };
}

async function withStore<T>(store: DataStore, run: () => Promise<T>): Promise<T> {
  const previous = globalThis.__dineplusStore;
  globalThis.__dineplusStore = Promise.resolve(store);
  try { return await run(); }
  finally { globalThis.__dineplusStore = previous; }
}

const pendingPayment = (restaurantId: string, utr?: string): Row => ({
  _id: "payment-a",
  restaurantId,
  subscriptionId: "subscription-a",
  amountPaise: 3540,
  method: "manual_upi",
  status: utr ? "claimed" : "pending",
  ...(utr ? { utr } : {}),
  periodStart: new Date("2026-11-28T00:00:00.000Z"),
  periodEnd: new Date("2026-12-28T00:00:00.000Z"),
  metadata: { baseAmountPaise: 3000 },
});

test("tenant A cannot claim tenant B's subscription payment", async () => {
  const { store } = fakeStore({ subscriptionPayments: [pendingPayment(B)] });
  await withStore(store, async () => {
    await assert.rejects(
      claimPayment({ restaurantId: A, paymentId: "payment-a", utr: "UTR123456" }),
      /does not belong to this restaurant/
    );
  });
});

test("duplicate UTRs are rejected across restaurants", async () => {
  const { store } = fakeStore({
    subscriptionPayments: [pendingPayment(A), { ...pendingPayment(B, "UTR123456"), _id: "payment-b" }],
  });
  await withStore(store, async () => {
    await assert.rejects(
      claimPayment({ restaurantId: A, paymentId: "payment-a", utr: "UTR123456" }),
      /already been used/
    );
  });
});

test("manual approval extends 30 days, invoices include GST, and duplicate verification is blocked", async () => {
  const payment = { ...pendingPayment(A, "UTR998877"), status: "claimed" };
  const subscription: Row = {
    _id: "subscription-a",
    restaurantId: A,
    planId: "plan-a",
    status: "SUSPENDED",
    currentPeriodStart: new Date("2026-10-29T00:00:00.000Z"),
    currentPeriodEnd: new Date("2026-11-28T00:00:00.000Z"),
    trialUsed: false,
    trialPass: false,
    priceAtSignup: 3000,
    payments: [],
  };
  const plan: Row = { _id: "plan-a", name: "Starter", key: "starter", pricePaise: 3000 };
  const { store, collections } = fakeStore({
    subscriptionPayments: [payment],
    subscriptions: [subscription],
    plans: [plan],
    restaurants: [{ _id: A, subscriptionPlan: "starter", status: "suspended" }],
    invoices: [],
    auditLogs: [],
  });
  await withStore(store, async () => {
    await verifyPaymentByAdmin({ paymentId: payment._id, superAdminId: "super-admin", approved: true });
    const paid = collections.get("subscriptionPayments")?.[0];
    const updated = collections.get("subscriptions")?.[0];
    const invoice = collections.get("invoices")?.[0];
    assert.equal(paid?.status, "paid");
    assert.equal(updated?.status, "ACTIVE");
    assert.equal(new Date(updated!.currentPeriodEnd).getTime() - Date.now() >= 29 * 86_400_000, true);
    assert.equal(invoice?.amountPaise, 3000);
    assert.equal(invoice?.taxPaise, 540);
    assert.equal(invoice?.totalPaise, 3540);
    await assert.rejects(
      verifyPaymentByAdmin({ paymentId: payment._id, superAdminId: "super-admin", approved: true }),
      /already been verified/
    );
    assert.equal(collections.get("invoices")?.length, 1);
  });
});

test("paid 1-Day Trial Pass activates for 24 hours and cannot be purchased twice", async () => {
  const { store, collections } = fakeStore({
    restaurants: [{ _id: A, name: "Restaurant A", ownerEmail: "owner@example.com", ownerPhone: "+91 9876543210", subscriptionPlan: "starter" }],
    subscriptions: [],
    plans: [{ _id: "plan-a", name: "Starter", key: "starter", pricePaise: 3000 }],
    subscriptionPayments: [],
    auditLogs: [],
  });
  await withStore(store, async () => {
    const purchased = await purchaseTrialPass({ restaurantId: A, ownerEmail: "owner@example.com", ownerPhone: "+91 9876543210" });
    const passPayment = collections.get("subscriptionPayments")?.[0];
    assert.equal(passPayment?.amountPaise, 3000);
    assert.equal(passPayment?.status, "pending");
    assert.equal((collections.get("subscriptions")?.[0] as Row).status, "SUSPENDED");
    await assert.rejects(
      purchaseTrialPass({ restaurantId: A, ownerEmail: "owner@example.com", ownerPhone: "+91 9876543210" }),
      /already been used/
    );

    await store.subscriptionPayments.updateOne({ _id: purchased.paymentId }, { $set: { status: "claimed", utr: "TRIAL123456" } });
    await verifyPaymentByAdmin({ paymentId: purchased.paymentId, superAdminId: "super-admin", approved: true });
    const activated = collections.get("subscriptions")?.[0] as Row;
    assert.equal(activated.status, "TRIAL");
    assert.equal(activated.trialUsed, true);
    assert.equal(activated.trialPass, true);
    const activeForMs = new Date(activated.currentPeriodEnd).getTime() - new Date(activated.currentPeriodStart).getTime();
    assert.equal(activeForMs, 24 * 60 * 60 * 1000);
  });
});

test("trial pass use is also blocked for another restaurant with the same normalized owner email or phone", async () => {
  const other: Row = { _id: B, ownerEmail: "other-owner@example.com", ownerPhone: "9876543210" };
  const { store } = fakeStore({
    restaurants: [
      { _id: A, ownerEmail: "owner@example.com", ownerPhone: "+91 9876543210" },
      other,
    ],
    subscriptions: [{ _id: "used-sub", restaurantId: B, trialUsed: true, trialPass: true }],
    plans: [{ _id: "plan-a", name: "Starter", key: "starter", pricePaise: 3000 }],
    subscriptionPayments: [],
  });
  await withStore(store, async () => {
    await assert.rejects(
      purchaseTrialPass({ restaurantId: A, ownerEmail: "owner@example.com", ownerPhone: "+91 9876543210" }),
      /already been used with this owner/
    );
  });
});
