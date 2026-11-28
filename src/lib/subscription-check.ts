import type { SubscriptionStatus } from "@/data/schema";
import { getSubscriptionStatus } from "@/server/services/billing";

/**
 * Check if a restaurant is suspended and throw an error if write operations are not allowed
 * Used in API routes to enforce suspension behavior
 */
export async function requireActiveSubscription(restaurantId: string): Promise<{
  status: SubscriptionStatus;
  isSuspended: boolean;
  canAcceptNewOrders: boolean;
  billingPageOnly: boolean;
}> {
  const { subscription, status } = await getSubscriptionStatus(restaurantId);

  if (!subscription) {
    return {
      status: "CANCELLED",
      isSuspended: true,
      canAcceptNewOrders: false,
      billingPageOnly: true,
    };
  }

  const isSuspended = status === "SUSPENDED" || status === "CANCELLED";
  const canAcceptNewOrders = !isSuspended;
  const billingPageOnly = isSuspended;

  return {
    status,
    isSuspended,
    canAcceptNewOrders,
    billingPageOnly,
  };
}

/**
 * Middleware-like check for restaurant admin operations
 * Returns true if operation is allowed, false if read-only
 */
export async function checkRestaurantAdminAccess(
  restaurantId: string,
  requestedPath: string
): Promise<{ allowed: boolean; reason?: string }> {
  const check = await requireActiveSubscription(restaurantId);

  // Billing page is always accessible
  if (requestedPath.startsWith("/admin/billing") || requestedPath.startsWith("/api/admin/billing")) {
    return { allowed: true };
  }

  // If suspended, only billing page is accessible
  if (check.billingPageOnly) {
    return {
      allowed: false,
      reason: "Your subscription is suspended. Please visit the Billing page to restore access.",
    };
  }

  return { allowed: true };
}
