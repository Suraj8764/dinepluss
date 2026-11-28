import { test } from "node:test";
import assert from "node:assert/strict";
import { deriveSubscriptionStatus } from "./billing";
import { getSubscriptionReminderMilestone } from "./subscription-cron";

const DAY = 86_400_000;
const now = new Date("2026-11-28T12:00:00.000Z");

function subscription(days: number, patch: Partial<Parameters<typeof deriveSubscriptionStatus>[0]> = {}) {
  return {
    status: "ACTIVE" as const,
    currentPeriodEnd: new Date(Date.UTC(2026, 10, 28 + days, 0, 0, 0)),
    graceEndsAt: undefined,
    trialPass: false,
    ...patch,
  };
}

test("server-time status derives all renewal warning milestones", () => {
  for (const days of [7, 3, 1]) {
    const result = deriveSubscriptionStatus(subscription(days), now);
    assert.equal(result.status, "DUE_SOON");
    assert.equal(result.daysLeft, days);
  }
  assert.equal(deriveSubscriptionStatus(subscription(8), now).status, "ACTIVE");
});

test("due day enters the three-day grace period and then suspends", () => {
  const due = new Date("2026-11-28T00:00:00.000Z");
  assert.equal(deriveSubscriptionStatus(subscription(0), due).status, "PAST_DUE");
  assert.equal(deriveSubscriptionStatus(subscription(0), new Date("2026-11-28T23:59:59.000Z")).status, "PAST_DUE");
  assert.equal(deriveSubscriptionStatus(subscription(0), new Date(due.getTime() + 2 * DAY)).status, "PAST_DUE");
  assert.equal(deriveSubscriptionStatus(subscription(0), new Date(due.getTime() + 3 * DAY)).status, "SUSPENDED");
});

test("one-day pass suspends at its exact server-side 24-hour end without grace", () => {
  const end = new Date("2026-11-29T00:30:00.000Z");
  const pass = { status: "TRIAL" as const, currentPeriodEnd: end, graceEndsAt: undefined, trialPass: true };
  assert.equal(deriveSubscriptionStatus(pass, new Date(end.getTime() - 1)).status, "TRIAL");
  assert.equal(deriveSubscriptionStatus(pass, new Date("2026-11-28T23:59:59.000Z")).status, "TRIAL");
  assert.equal(deriveSubscriptionStatus(pass, end).status, "SUSPENDED");
});

test("cancelled subscriptions are never reactivated by date derivation", () => {
  assert.equal(deriveSubscriptionStatus(subscription(30, { status: "CANCELLED" }), now).status, "CANCELLED");
});

test("renewal reminders select the 7, 3, 1, and due-day milestones exactly once per date", () => {
  for (const days of [7, 3, 1, 0]) {
    const sub = {
      ...subscription(days),
      _id: "sub",
      restaurantId: "restaurant",
      planId: "plan",
      currentPeriodStart: now,
      priceAtSignup: 0,
      trialUsed: false,
      payments: [],
      createdAt: now,
      updatedAt: now,
    };
    assert.equal(getSubscriptionReminderMilestone(sub, now), days);
  }
  const pastDue = {
    ...subscription(-1),
    _id: "sub",
    restaurantId: "restaurant",
    planId: "plan",
    currentPeriodStart: now,
    priceAtSignup: 0,
    trialUsed: false,
    payments: [],
    createdAt: now,
    updatedAt: now,
  };
  assert.equal(getSubscriptionReminderMilestone(pastDue, now), null);
  assert.equal(getSubscriptionReminderMilestone({ ...pastDue, trialPass: true }, now), null);
});
