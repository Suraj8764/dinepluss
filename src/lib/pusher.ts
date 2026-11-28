/**
 * Pusher server-side client (singleton).
 * Server-only — never import this from "use client" components.
 *
 * Required env vars:
 *   PUSHER_APP_ID, PUSHER_KEY, PUSHER_SECRET, PUSHER_CLUSTER
 *
 * Public env vars (safe to expose to browsers):
 *   NEXT_PUBLIC_PUSHER_KEY, NEXT_PUBLIC_PUSHER_CLUSTER
 */
import Pusher from "pusher";
import { getEnv } from "./env";
import { toPublicBill, toPublicRestaurant, toPublicSettings } from "./public-dto";

declare global {
  var __dineplusPusher: Pusher | undefined;
}

export function getPusher(): Pusher | null {
  const env = getEnv();
  if (!env.PUSHER_APP_ID || !env.PUSHER_KEY || !env.PUSHER_SECRET || !env.PUSHER_CLUSTER) {
    return null; // Pusher not configured — realtime features gracefully fall back to polling
  }
  if (!globalThis.__dineplusPusher) {
    globalThis.__dineplusPusher = new Pusher({
      appId: env.PUSHER_APP_ID,
      key: env.PUSHER_KEY,
      secret: env.PUSHER_SECRET,
      cluster: env.PUSHER_CLUSTER,
      useTLS: true,
    });
  }
  return globalThis.__dineplusPusher;
}

/** Trigger an event on one or more Pusher channels (batches >10 channels automatically). */
export async function trigger(
  channels: string | string[],
  event: string,
  data: unknown
): Promise<void> {
  const pusher = getPusher();
  if (!pusher) return;
  try {
    const list = Array.isArray(channels) ? channels : [channels];
    // Pusher REST API allows at most 100 channels per trigger call.
    for (let i = 0; i < list.length; i += 100) {
      await pusher.trigger(list.slice(i, i + 100), event, data);
    }
  } catch (err) {
    console.error("[Pusher] trigger error:", err);
  }
}

// ---------------------------------------------------------------------------
// Channel name helpers — keep in sync with src/lib/pusher-client.ts
// ---------------------------------------------------------------------------

export const ch = {
  /** All staff of a restaurant (admin, manager, waiter, kitchen). */
  restaurant: (restaurantId: string) => `private-restaurant-${restaurantId}`,
  /** Kitchen display for a restaurant. */
  kitchen: (restaurantId: string) => `private-kitchen-${restaurantId}`,
  /** Waiter channel for a restaurant. */
  waiter: (restaurantId: string) => `private-waiter-${restaurantId}`,
  /** Public (unauthenticated) channel for a restaurant — used by customer ordering. */
  public: (restaurantId: string) => `restaurant-${restaurantId}-public`,
  /** Per-table channel for a customer. */
  table: (restaurantId: string, tableId: string) => `restaurant-${restaurantId}-table-${tableId}`,
  /** Support chat: super-admin global inbox notifications. */
  supportSuperAdmin: () => `private-support-superadmin`,
  /** Support chat: restaurant-specific conversation thread. */
  supportRestaurant: (restaurantId: string) => `private-support-${restaurantId}`,
};

// ---------------------------------------------------------------------------
// Realtime emit helpers
// ---------------------------------------------------------------------------

export async function emitOrderPlaced(restaurantId: string, tableId: string, order: unknown): Promise<void> {
  await Promise.all([
    trigger([ch.restaurant(restaurantId), ch.kitchen(restaurantId)], "order:new", order),
    trigger(ch.table(restaurantId, tableId), "order:updated", order),
  ]);
}

export async function emitOrderUpdated(
  restaurantId: string,
  tableId: string,
  order: unknown,
  options?: { notifyKitchen?: boolean; notifyWaiterReady?: boolean }
): Promise<void> {
  const tasks: Promise<void>[] = [
    trigger([ch.restaurant(restaurantId), ch.table(restaurantId, tableId)], "order:updated", order),
  ];

  if (options?.notifyKitchen) {
    tasks.push(trigger(ch.kitchen(restaurantId), "kitchen:order", order));
  } else {
    tasks.push(trigger(ch.kitchen(restaurantId), "order:updated", order));
  }

  if (options?.notifyWaiterReady) {
    tasks.push(
      trigger([ch.waiter(restaurantId), ch.restaurant(restaurantId)], "waiter:ready", order)
    );
  }

  await Promise.all(tasks);
}

export async function emitServiceRequest(
  restaurantId: string,
  tableId: string,
  event: "service:requested" | "service:updated",
  payload: unknown
): Promise<void> {
  await trigger(
    [ch.restaurant(restaurantId), ch.waiter(restaurantId), ch.table(restaurantId, tableId)],
    event,
    payload
  );
}

export async function emitTableUpdated(restaurantId: string, table: unknown): Promise<void> {
  // Strip large QR SVG / base64 strings so payloads always stay well below Pusher's 10KB limit.
  let compact = table;
  if (table && typeof table === "object") {
    const rec = { ...(table as Record<string, unknown>) };
    delete rec.qrSvg;
    delete rec.qrDataUrl;
    compact = rec;
  }
  await trigger([ch.restaurant(restaurantId), ch.waiter(restaurantId)], "table:updated", compact);
}

export async function emitSettingsUpdated(restaurantId: string, settings: unknown): Promise<void> {
  const payload = (settings ?? {}) as { restaurant?: unknown; settings?: unknown };
  await Promise.all([
    trigger(ch.restaurant(restaurantId), "settings:updated", settings),
    trigger(ch.public(restaurantId), "settings:updated", {
      restaurant: toPublicRestaurant(payload.restaurant),
      settings: toPublicSettings(payload.settings),
    }),
  ]);
}

export async function emitMenuUpdated(restaurantId: string): Promise<void> {
  await trigger([ch.public(restaurantId), ch.restaurant(restaurantId)], "menu:updated", {
    restaurantId,
  });
}

export async function emitBillUpdated(
  restaurantId: string,
  tableId: string,
  bill: unknown
): Promise<void> {
  const publicBill = toPublicBill(bill);
  await Promise.all([
    trigger([ch.restaurant(restaurantId), ch.waiter(restaurantId)], "bill:updated", bill),
    trigger(ch.table(restaurantId, tableId), "bill:updated", {
      bill: publicBill,
      serverTime: new Date().toISOString(),
    }),
  ]);
}

export async function emitFeedbackSubmitted(
  restaurantId: string,
  feedback: unknown
): Promise<void> {
  await trigger(ch.restaurant(restaurantId), "feedback:new", feedback);
}

export async function emitSupportMessage(restaurantId: string, message: unknown): Promise<void> {
  await Promise.all([
    trigger(ch.supportRestaurant(restaurantId), "support:message", { message }),
    trigger(ch.supportSuperAdmin(), "support:inbox_updated", { restaurantId, message }),
  ]);
}

export async function emitSupportRead(
  restaurantId: string,
  readerSide: "super_admin" | "restaurant"
): Promise<void> {
  await Promise.all([
    trigger(ch.supportRestaurant(restaurantId), "support:read", { restaurantId, readerSide }),
    trigger(ch.supportSuperAdmin(), "support:inbox_updated", { restaurantId, readerSide }),
  ]);
}
