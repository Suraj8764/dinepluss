import crypto from "crypto";
import { SignJWT, jwtVerify } from "jose";
import type { CustomerSession, QRCodeRow, Table } from "@/data/schema";
import { getEnv } from "@/lib/env";
import { HttpError } from "@/lib/errors";
import { syncTableQrCodeRecord } from "@/lib/qr-session";
import type { TenantDb } from "@/lib/tenant-db";

export const TABLE_SESSION_TTL_SECONDS = 60 * 60 * 8; // 8 hours

export function tableSessionCookieName(tableId: string): string {
  return `dineplus_ts_${tableId}`;
}

export interface SignedTableSessionPayload {
  sid: string;
  rid: string;
  tid: string;
  qid: string;
}

function getTableSessionSecret(): Uint8Array {
  return new TextEncoder().encode(getEnv().TABLE_SESSION_SECRET);
}

export async function signTableSessionToken(payload: SignedTableSessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${TABLE_SESSION_TTL_SECONDS}s`)
    .sign(getTableSessionSecret());
}

export async function verifyTableSessionToken(token: string): Promise<SignedTableSessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getTableSessionSecret());
    if (
      typeof payload.sid !== "string" ||
      typeof payload.rid !== "string" ||
      typeof payload.tid !== "string" ||
      typeof payload.qid !== "string"
    ) {
      return null;
    }
    return {
      sid: payload.sid,
      rid: payload.rid,
      tid: payload.tid,
      qid: payload.qid,
    };
  } catch {
    return null;
  }
}

async function ensureActiveQrCode(db: TenantDb, table: Table): Promise<QRCodeRow> {
  let qrCode = await db.qrCodes.findOne({
    tableId: table._id,
    code: table.qrToken,
    active: true,
  });
  if (!qrCode) {
    await syncTableQrCodeRecord(db, table._id, table.qrToken, { active: table.isActive });
    qrCode = await db.qrCodes.findOne({
      tableId: table._id,
      code: table.qrToken,
      active: true,
    });
  }
  if (!qrCode) {
    throw new HttpError(403, "Table QR code is not active");
  }
  return qrCode;
}

function isSessionExpiredOrRevoked(session: CustomerSession, now = new Date()): boolean {
  if (session.revokedAt) return true;
  const expiresAt = session.expiresAt instanceof Date ? session.expiresAt : new Date(session.expiresAt);
  return Number.isNaN(expiresAt.getTime()) || expiresAt.getTime() <= now.getTime();
}

export interface StartSessionResult {
  ok: true;
  session: CustomerSession;
  cookieToken: string;
  expiresAt: string;
}

export interface ClosedSessionResult {
  ok: false;
  reason: "session_closed" | "invalid_or_revoked_qr";
  message: string;
}

/**
 * Starts a fresh customer session at a table or resumes a valid non-revoked session.
 * Multiple guests at the same table each maintain an independent sessionId tied to the active QRCode.
 */
export async function startOrResumeCustomerSession(
  db: TenantDb,
  params: {
    table: Table;
    guestSessionId?: string | null;
    startFresh?: boolean;
    cookieToken?: string | null;
  }
): Promise<StartSessionResult | ClosedSessionResult> {
  const qrCode = await ensureActiveQrCode(db, params.table);

  if (!params.startFresh) {
    let candidateSessionId =
      typeof params.guestSessionId === "string" && params.guestSessionId.trim().length >= 4
        ? params.guestSessionId.trim()
        : null;

    if (!candidateSessionId && params.cookieToken) {
      const verified = await verifyTableSessionToken(params.cookieToken);
      if (verified && verified.rid === db.restaurantId && verified.tid === params.table._id) {
        candidateSessionId = verified.sid;
      }
    }

    if (candidateSessionId) {
      const existing = await db.customerSessions.findOne({ sessionId: candidateSessionId });
      if (existing) {
        if (existing.tableId !== params.table._id) {
          return {
            ok: false,
            reason: "session_closed",
            message: "This session belongs to another table. Please start a fresh session for this table.",
          };
        }
        if (existing.qrCodeId !== qrCode._id) {
          return {
            ok: false,
            reason: "session_closed",
            message: "The table QR code has been regenerated. Please start a new dining session.",
          };
        }
        if (isSessionExpiredOrRevoked(existing)) {
          return {
            ok: false,
            reason: "session_closed",
            message: "Your previous table session has ended. Start a new session to place orders.",
          };
        }

        const cookieToken = await signTableSessionToken({
          sid: existing.sessionId,
          rid: db.restaurantId,
          tid: params.table._id,
          qid: qrCode._id,
        });
        return {
          ok: true,
          session: existing,
          cookieToken,
          expiresAt: new Date(existing.expiresAt).toISOString(),
        };
      }
    }
  }

  const sessionId = `cs_${crypto.randomBytes(12).toString("base64url")}`;
  const expiresAt = new Date(Date.now() + TABLE_SESSION_TTL_SECONDS * 1000);
  const created = await db.customerSessions.create({
    tableId: params.table._id,
    qrCodeId: qrCode._id,
    sessionId,
    expiresAt,
  });

  const cookieToken = await signTableSessionToken({
    sid: created.sessionId,
    rid: db.restaurantId,
    tid: params.table._id,
    qid: qrCode._id,
  });

  return {
    ok: true,
    session: created,
    cookieToken,
    expiresAt: expiresAt.toISOString(),
  };
}

/**
 * Validates that an order or service request belongs to an active, non-revoked customer session
 * matching this restaurant, table, and current QR code version.
 * Throws HttpError(403) when a stale, revoked, expired, or cross-table session is presented.
 */
export async function validateOrEnsureCustomerSession(
  db: TenantDb,
  params: {
    table: Table;
    guestSessionId: string;
    cookieToken?: string | null;
  }
): Promise<CustomerSession> {
  const qrCode = await ensureActiveQrCode(db, params.table);
  const now = new Date();

  if (params.cookieToken) {
    const verified = await verifyTableSessionToken(params.cookieToken);
    if (!verified || verified.rid !== db.restaurantId || verified.tid !== params.table._id) {
      throw new HttpError(403, "Table session cookie is invalid for this table. Please rescan the QR code.");
    }
    if (verified.qid !== qrCode._id) {
      throw new HttpError(403, "This QR code has been replaced. Please scan the updated QR stand on your table.");
    }
    const cookieSession = await db.customerSessions.findOne({ sessionId: verified.sid });
    if (!cookieSession || cookieSession.tableId !== params.table._id || isSessionExpiredOrRevoked(cookieSession, now)) {
      throw new HttpError(403, "This table session has closed. Please scan the table QR code to start a new session.");
    }
  }

  const cleanGuestId = params.guestSessionId.trim();
  const existing = await db.customerSessions.findOne({ sessionId: cleanGuestId });
  if (existing) {
    if (existing.tableId !== params.table._id) {
      throw new HttpError(403, "Table session mismatch. Please scan the QR code at your current table.");
    }
    if (existing.qrCodeId !== qrCode._id) {
      throw new HttpError(403, "This QR code has been rotated. Please scan the current QR code at your table.");
    }
    if (isSessionExpiredOrRevoked(existing, now)) {
      throw new HttpError(403, "This table session has ended. Please scan the table QR code to start a new session.");
    }
    return existing;
  }

  const expiresAt = new Date(Date.now() + TABLE_SESSION_TTL_SECONDS * 1000);
  return db.customerSessions.create({
    tableId: params.table._id,
    qrCodeId: qrCode._id,
    sessionId: cleanGuestId,
    expiresAt,
  });
}

/**
 * Revokes all active CustomerSessions at a table (on session close, table reset, deactivation, or QR rotation).
 */
export async function revokeTableSessions(db: TenantDb, tableId: string): Promise<number> {
  const sessions = await db.customerSessions.find({ tableId });
  const activeIds = sessions.filter((s) => !s.revokedAt).map((s) => s._id);
  if (activeIds.length === 0) return 0;
  return db.customerSessions.updateMany(
    { _id: { $in: activeIds } },
    { $set: { revokedAt: new Date() } }
  );
}

/**
 * Returns the latest session close timestamp on a table so orders from previous closed sittings
 * are excluded from subsequent guests' table history.
 */
export async function getLatestTableSessionResetAt(db: TenantDb, tableId: string): Promise<Date | null> {
  const revoked = await db.customerSessions.find({ tableId });
  let latest: Date | null = null;
  for (const s of revoked) {
    if (!s.revokedAt) continue;
    const d = s.revokedAt instanceof Date ? s.revokedAt : new Date(s.revokedAt);
    if (!Number.isNaN(d.getTime()) && (!latest || d.getTime() > latest.getTime())) {
      latest = d;
    }
  }
  return latest;
}
