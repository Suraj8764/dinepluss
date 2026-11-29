import { setVapidDetails, sendNotification } from "web-push";
import { getEnv } from "./env";

export interface PushSubscriptionRecord {
  endpoint: string;
  p256dh: string;
  auth: string;
}

export async function sendRestaurantPush(
  subscriptions: PushSubscriptionRecord[],
  payload: { title: string; body: string; url: string; tag: string }
): Promise<{ sent: number; failed: number }> {
  const env = getEnv();
  if (!env.VAPID_PUBLIC_KEY || !env.VAPID_PRIVATE_KEY) return { sent: 0, failed: 0 };
  setVapidDetails(env.VAPID_SUBJECT || "mailto:support@dineplus.app", env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
  let sent = 0;
  let failed = 0;
  await Promise.all(subscriptions.map(async (subscription) => {
    try {
      await sendNotification(
        { endpoint: subscription.endpoint, keys: { p256dh: subscription.p256dh, auth: subscription.auth } },
        JSON.stringify({ title: payload.title, body: payload.body, url: payload.url, tag: payload.tag })
      );
      sent += 1;
    } catch {
      failed += 1;
    }
  }));
  return { sent, failed };
}
