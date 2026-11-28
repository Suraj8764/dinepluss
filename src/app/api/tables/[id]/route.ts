import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/data";
import { requirePermission, requireStaffSession } from "@/lib/auth";
import { resolveAppBaseUrl } from "@/lib/app-url";
import { handleApiError } from "@/lib/api-utils";
import { ForbiddenError, hasPermission, normalizeRole } from "@/lib/permissions";
import {
  buildTableQrUrl,
  generateQrDataUrl,
  generateQrSvg,
  generateTableQrToken,
} from "@/lib/qr";
import { syncTableQrCodeRecord } from "@/lib/qr-session";
import { emitTableUpdated } from "@/lib/realtime";
import { revokeTableSessions } from "@/lib/table-session";
import { getTenantDb } from "@/lib/tenant-db";
import { tableUpdateSchema } from "@/lib/validation";
import { writeAudit } from "@/server/services/audit";
import { assertRestaurantWritable } from "@/server/services/billing";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireStaffSession(["owner", "manager", "waiter"]);
    await assertRestaurantWritable(session.restaurantId);
    const role = normalizeRole(session.role);
    if (!role) throw new ForbiddenError();

    const { id } = await context.params;
    const body = await req.json();
    const parsed = tableUpdateSchema.parse(body);

    if (parsed.regenerateQr && !hasPermission(role, "qr:manage")) {
      throw new ForbiddenError("You do not have permission to regenerate QR codes");
    }

    const editsTableProps =
      parsed.label !== undefined ||
      parsed.zone !== undefined ||
      parsed.capacity !== undefined ||
      parsed.isActive !== undefined ||
      parsed.closeSession !== undefined;
    if (editsTableProps && !hasPermission(role, "tables:write")) {
      throw new ForbiddenError("You do not have permission to modify table settings");
    }

    const [db, store] = await Promise.all([getTenantDb(session), getStore()]);
    const [table, restaurant] = await Promise.all([
      db.tables.findById(id),
      store.restaurants.findById(db.restaurantId),
    ]);
    if (!table) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }
    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const patch: Record<string, unknown> = {};
    if (parsed.label !== undefined) patch.label = parsed.label.trim();
    if (parsed.zone !== undefined) patch.zone = parsed.zone.trim();
    if (parsed.capacity !== undefined) patch.capacity = parsed.capacity;
    if (parsed.status !== undefined) patch.status = parsed.status;
    if (typeof parsed.isActive === "boolean") patch.isActive = parsed.isActive;
    if (parsed.closeSession) {
      patch.status = parsed.status ?? "available";
      patch.currentGuestCount = 0;
    }

    let nextQrToken = table.qrToken;
    let qrRotated = false;
    if (parsed.regenerateQr || !nextQrToken) {
      nextQrToken = generateTableQrToken(restaurant.slug, table.tableNumber);
      patch.qrToken = nextQrToken;
      qrRotated = true;
    }

    const updatedTable =
      Object.keys(patch).length > 0
        ? (await db.tables.updateOne({ _id: table._id }, { $set: patch })) ?? table
        : table;

    await syncTableQrCodeRecord(db, updatedTable._id, updatedTable.qrToken, {
      rotate: qrRotated,
      active: updatedTable.isActive,
    });

    if (
      parsed.closeSession ||
      qrRotated ||
      parsed.isActive === false ||
      (parsed.status === "available" && table.status !== "available")
    ) {
      await revokeTableSessions(db, updatedTable._id);
    }

    if (qrRotated) {
      await writeAudit({
        action: "qr.regenerate",
        entityType: "table",
        entityId: updatedTable._id,
        restaurantId: restaurant._id,
        actor: { userId: session.userId, role: session.role },
        req,
        metadata: { tableNumber: updatedTable.tableNumber },
      });
    }

    const baseUrl = resolveAppBaseUrl({ requestUrl: req.url, headers: req.headers });
    const qrUrl = buildTableQrUrl(
      restaurant.slug,
      updatedTable.tableNumber,
      updatedTable.qrToken,
      baseUrl
    );
    const [qrSvg, qrDataUrl] = await Promise.all([
      generateQrSvg(qrUrl),
      generateQrDataUrl(qrUrl),
    ]);

    const enriched = { ...updatedTable, qrUrl, qrSvg, qrDataUrl };
    await emitTableUpdated(session.restaurantId, enriched);

    return NextResponse.json({ table: enriched });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("tables:write");
    const db = await getTenantDb(session);
    const { id } = await context.params;

    const deleted = await db.tables.deleteOne({ _id: id });
    if (!deleted) {
      return NextResponse.json({ error: "Table not found" }, { status: 404 });
    }
    await db.qrCodes.deleteMany({ tableId: id });

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
