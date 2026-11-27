import { getStore } from "@/data";
import type { InvitePurpose, InviteToken } from "@/data/schema";
import { generateToken, hashToken } from "@/lib/tokens";
import { resolveAppBaseUrl } from "@/lib/app-url";

export const OWNER_INVITE_TTL_HOURS = 48;

export function buildInviteUrl(rawToken: string): string {
  const base = resolveAppBaseUrl();
  return `${base}/accept-invite/${rawToken}`;
}

/** Replaces any earlier unused invite for the user; the raw token is returned once and never stored. */
export async function createInvite(params: {
  userId: string;
  restaurantId?: string;
  purpose: InvitePurpose;
  ttlHours?: number;
}): Promise<{ rawToken: string; expiresAt: Date; url: string }> {
  const store = await getStore();
  await store.inviteTokens.deleteMany({ userId: params.userId, purpose: params.purpose, usedAt: null });
  const rawToken = generateToken();
  const expiresAt = new Date(Date.now() + (params.ttlHours ?? OWNER_INVITE_TTL_HOURS) * 3600 * 1000);
  await store.inviteTokens.create({
    userId: params.userId,
    restaurantId: params.restaurantId,
    purpose: params.purpose,
    tokenHash: hashToken(rawToken),
    expiresAt,
  });
  return { rawToken, expiresAt, url: buildInviteUrl(rawToken) };
}

/** Read-only lookup for rendering the accept page; does not consume the token. */
export async function findValidInvite(rawToken: string): Promise<InviteToken | null> {
  const store = await getStore();
  return store.inviteTokens.findOne({ tokenHash: hashToken(rawToken), usedAt: null, expiresAt: { $gt: new Date() } });
}

/** Atomic one-time consumption: of two concurrent requests, only one gets the token. */
export async function consumeInvite(rawToken: string): Promise<InviteToken | null> {
  const store = await getStore();
  return store.inviteTokens.updateOne(
    { tokenHash: hashToken(rawToken), usedAt: null, expiresAt: { $gt: new Date() } },
    { $set: { usedAt: new Date() } }
  );
}
