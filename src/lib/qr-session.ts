import { getStore } from "@/data";
import type { Restaurant, Table } from "@/data/schema";
import { getTenantDbFromVerifiedSession, type TenantDb } from "@/lib/tenant-db";

const UNAVAILABLE_STATUSES = new Set(["suspended", "inactive", "pending_activation"]);

export type QrValidationFailureReason =
  | "missing_token"
  | "restaurant_not_found"
  | "restaurant_unavailable"
  | "menu_unpublished"
  | "invalid_or_revoked_qr"
  | "table_inactive"
  | "table_mismatch";

export type QrValidationResult =
  | {
      ok: true;
      restaurant: Restaurant;
      table: Table;
      db: TenantDb;
    }
  | {
      ok: false;
      reason: QrValidationFailureReason;
      status: number;
      title: string;
      message: string;
    };

function fail(
  reason: QrValidationFailureReason,
  status: number,
  title: string,
  message: string
): QrValidationResult {
  return { ok: false, reason, status, title, message };
}

function safeDecode(raw: string): string {
  try {
    return decodeURIComponent(raw).trim();
  } catch {
    return raw.trim();
  }
}

/**
 * Ensures the QRCode collection tracks the table's active token without breaking legacy tables
 * created before QRCode versioning existed.
 */
export async function syncTableQrCodeRecord(
  db: TenantDb,
  tableId: string,
  qrToken: string,
  options: { rotate?: boolean; active?: boolean } = {}
): Promise<void> {
  const existingForToken = await db.qrCodes.findOne({ tableId, code: qrToken });
  const shouldBeActive = options.active !== false;

  if (options.rotate || (existingForToken && existingForToken.active !== shouldBeActive)) {
    await db.qrCodes.updateMany(
      { tableId, active: true },
      { $set: { active: false, deactivatedAt: new Date() } }
    );
  }

  if (!shouldBeActive) {
    return;
  }

  if (existingForToken) {
    if (!existingForToken.active) {
      await db.qrCodes.updateOne(
        { _id: existingForToken._id },
        { $set: { active: true }, $unset: { deactivatedAt: true } }
      );
    }
    return;
  }

  const previous = await db.qrCodes.find(
    { tableId },
    { sort: { version: -1 }, limit: 1 }
  );
  const nextVersion = (previous[0]?.version ?? 0) + 1;

  await db.qrCodes.updateMany(
    { tableId, active: true },
    { $set: { active: false, deactivatedAt: new Date() } }
  );
  await db.qrCodes.create({
    tableId,
    code: qrToken,
    version: nextVersion,
    active: true,
  });
}

/**
 * Validates a customer QR request strictly on the server:
 * - Requires a valid QR token (table number alone is never trusted).
 * - Verifies the restaurant exists, is active/trial, and has published its menu.
 * - Verifies the table belongs to that restaurant, is active, and matches any URL tableNumber.
 * - Verifies the QR code has not been revoked/rotated in QRCode history.
 */
export async function resolveValidatedTableContext(params: {
  restaurantSlug?: string | null;
  tableNumber?: string | null;
  token?: string | null;
}): Promise<QrValidationResult> {
  const token = typeof params.token === "string" ? params.token.trim() : "";
  if (!token) {
    return fail(
      "missing_token",
      401,
      "Invalid or Expired Table QR Code",
      "Please scan the physical QR stand at your table or ask your host for a fresh seat token."
    );
  }

  const store = await getStore();
  const slug =
    typeof params.restaurantSlug === "string" && params.restaurantSlug.trim() !== ""
      ? safeDecode(params.restaurantSlug).toLowerCase()
      : null;

  let restaurant: Restaurant | null = null;
  let table: Table | null = null;

  if (slug) {
    restaurant = await store.restaurants.findOne({ slug });
    if (!restaurant) {
      return fail(
        "restaurant_not_found",
        404,
        "Restaurant Not Found",
        "We could not locate this dining establishment."
      );
    }
  } else {
    const anyTable = await store.tables.findOne({ qrToken: token });
    if (!anyTable) {
      return fail(
        "invalid_or_revoked_qr",
        403,
        "QR Token Expired",
        "This table QR token is no longer active. Please scan the current tabletop stand."
      );
    }
    restaurant = await store.restaurants.findById(anyTable.restaurantId);
    if (!restaurant) {
      return fail(
        "restaurant_not_found",
        404,
        "Restaurant Not Found",
        "We could not locate this dining establishment."
      );
    }
  }

  if (UNAVAILABLE_STATUSES.has(restaurant.status)) {
    return fail(
      "restaurant_unavailable",
      503,
      "Temporarily Unavailable",
      "This restaurant is not accepting digital orders right now. Please ask your host for assistance."
    );
  }

  if (!restaurant.isPublished) {
    return fail(
      "menu_unpublished",
      403,
      "Digital Menu Coming Soon",
      "This restaurant's digital menu has not been published yet. Please ask your server for a printed menu."
    );
  }

  const db = await getTenantDbFromVerifiedSession(restaurant._id);

  // Check explicit revocation record first
  const qrRecord = await db.qrCodes.findOne({ code: token });
  if (qrRecord && !qrRecord.active) {
    return fail(
      "invalid_or_revoked_qr",
      403,
      "QR Code Deactivated",
      "This table QR code has been replaced or deactivated. Please scan the updated QR stand on your table."
    );
  }

  table = await db.tables.findOne({ qrToken: token });
  if (!table) {
    return fail(
      "invalid_or_revoked_qr",
      403,
      "Invalid or Expired Table QR Code",
      "This QR code does not match any table at this restaurant. Please scan the current QR stand at your table."
    );
  }

  if (!table.isActive) {
    return fail(
      "table_inactive",
      403,
      "Table Currently Inactive",
      `Table ${table.tableNumber} is currently closed for digital ordering. Please ask your host for assistance.`
    );
  }

  if (qrRecord && qrRecord.tableId !== table._id) {
    return fail(
      "invalid_or_revoked_qr",
      403,
      "QR Token Mismatch",
      "This QR token is no longer assigned to this table."
    );
  }

  if (typeof params.tableNumber === "string" && params.tableNumber.trim() !== "") {
    const requestedTableNumber = safeDecode(params.tableNumber);
    if (requestedTableNumber !== table.tableNumber) {
      return fail(
        "table_mismatch",
        403,
        "Table QR Mismatch",
        "The table number in this link does not match the scanned QR token. Please rescan the QR stand at your table."
      );
    }
  }

  return { ok: true, restaurant, table, db };
}
