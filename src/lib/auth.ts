import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import type { UserRole } from "@/data/schema";
import { getEnv } from "@/lib/env";
import { getStore } from "@/data";
import { ForbiddenError, hasPermission, normalizeRole, type Permission } from "@/lib/permissions";

export const SESSION_COOKIE = "dineplus_session";
const SESSION_TTL_SECONDS = 60 * 60 * 12;
const BLOCKED_TENANT_STATUSES = new Set(["suspended", "inactive"]);

function getAuthSecret(): Uint8Array {
  return new TextEncoder().encode(getEnv().AUTH_SECRET);
}

export interface StaffSession {
  userId: string;
  restaurantId: string;
  restaurantSlug: string;
  role: UserRole;
  name: string;
  title: string;
  email: string;
  avatarUrl: string;
  /** Matches User.sessionVersion; bumping it signs the user out everywhere. */
  sv?: number;
  impersonatedBy?: string;
}

export async function hashPassword(plain: string): Promise<string> {
  return bcrypt.hash(plain, 12);
}

export async function verifyPassword(plain: string, hash: string): Promise<boolean> {
  return bcrypt.compare(plain, hash);
}

export async function signStaffToken(payload: StaffSession): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(getAuthSecret());
}

export async function verifyStaffToken(token: string): Promise<StaffSession | null> {
  try {
    const { payload } = await jwtVerify(token, getAuthSecret());
    if (
      typeof payload.userId !== "string" ||
      typeof payload.restaurantId !== "string" ||
      typeof payload.role !== "string"
    ) {
      return null;
    }
    return {
      userId: payload.userId,
      restaurantId: payload.restaurantId,
      restaurantSlug: String(payload.restaurantSlug ?? ""),
      role: payload.role as UserRole,
      name: String(payload.name ?? ""),
      title: String(payload.title ?? ""),
      email: String(payload.email ?? ""),
      avatarUrl: String(payload.avatarUrl ?? "/images/stitch/claire-avatar.jpg"),
      sv: typeof payload.sv === "number" ? payload.sv : 0,
      impersonatedBy: typeof payload.impersonatedBy === "string" ? payload.impersonatedBy : undefined,
    };
  } catch {
    return null;
  }
}

export async function setStaffSessionCookie(session: StaffSession): Promise<void> {
  const token = await signStaffToken(session);
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

export async function clearStaffSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE);
}

/** Verifies the cookie and re-checks the user and tenant in the database, so deactivation or suspension takes effect immediately. */
export async function getStaffSession(): Promise<StaffSession | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await verifyStaffToken(token);
  if (!session) return null;

  const store = await getStore();
  const user = await store.users.findById(session.userId, {
    select: ["isActive", "isActivated", "role", "restaurantId", "sessionVersion"],
  });
  if (!user || !user.isActive || !user.isActivated) return null;
  if ((user.sessionVersion ?? 0) !== (session.sv ?? 0)) return null;

  if (session.role === "super_admin") {
    return user.role === "super_admin" ? session : null;
  }

  if (!user.restaurantId || user.restaurantId !== session.restaurantId) return null;
  if (normalizeRole(user.role) !== normalizeRole(session.role)) return null;
  const restaurant = await store.restaurants.findById(user.restaurantId, { select: ["status"] });
  if (!restaurant || BLOCKED_TENANT_STATUSES.has(restaurant.status)) return null;
  return session;
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function requireStaffSession(
  allowedRoles?: UserRole[]
): Promise<StaffSession> {
  const session = await getStaffSession();
  if (!session) {
    throw new AuthError("Authentication required", 401);
  }
  if (allowedRoles) {
    const role = normalizeRole(session.role);
    const allowed = allowedRoles.map((r) => normalizeRole(r));
    if (!role || !allowed.includes(role)) {
      throw new AuthError("Insufficient role permissions", 403);
    }
  }
  return session;
}

/** Preferred guard for new code: checks the permission map instead of a role list. */
export async function requirePermission(permission: Permission): Promise<StaffSession> {
  const session = await getStaffSession();
  if (!session) throw new AuthError("Authentication required", 401);
  const role = normalizeRole(session.role);
  if (!role || !hasPermission(role, permission)) throw new ForbiddenError();
  if (
    session.role !== "super_admin" &&
    permission !== "subscription:view" &&
    permission !== "bills:view" &&
    permission !== "payments:mark"
  ) {
    const store = await getStore();
    const subscription = await store.subscriptions.findOne({ restaurantId: session.restaurantId });
    const now = Date.now();
    const periodEnd = subscription ? new Date(subscription.currentPeriodEnd).getTime() : 0;
    const graceEnd = subscription
      ? subscription.graceEndsAt
        ? new Date(subscription.graceEndsAt).getTime()
        : periodEnd + 3 * 24 * 60 * 60 * 1000
      : 0;
    const locked = !subscription || subscription.status === "CANCELLED" || subscription.status === "SUSPENDED" ||
      (periodEnd <= now && (subscription.trialPass || !graceEnd || graceEnd <= now));
    if (locked) throw new ForbiddenError("Subscription suspended. Restaurant access is read-only; visit Billing to restore service.");
  }
  return session;
}
