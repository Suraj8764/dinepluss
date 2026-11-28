import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/data";
import { requirePermission } from "@/lib/auth";
import { resolveAppBaseUrl } from "@/lib/app-url";
import { handleApiError } from "@/lib/api-utils";
import {
  buildTableQrUrl,
  generateQrDataUrl,
  generateQrSvg,
  generateTableQrToken,
} from "@/lib/qr";
import { syncTableQrCodeRecord } from "@/lib/qr-session";
import { emitTableUpdated } from "@/lib/realtime";
import { getTenantDb } from "@/lib/tenant-db";
import { tableCreateSchema } from "@/lib/validation";
import { assertPlanLimit } from "@/server/services/billing";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("tables:read");
    const [db, store] = await Promise.all([getTenantDb(session), getStore()]);

    const [restaurant, tables] = await Promise.all([
      store.restaurants.findById(db.restaurantId),
      db.tables.find({}, { sort: { tableNumber: 1 } }),
    ]);

    if (!restaurant) {
      return NextResponse.json(
        { error: "Restaurant not found" },
        { status: 404 }
      );
    }

    const baseUrl = resolveAppBaseUrl({ requestUrl: req.url, headers: req.headers });

    const enriched = await Promise.all(
      tables.map(async (t) => {
        let qrToken = t.qrToken;
        if (!qrToken) {
          qrToken = generateTableQrToken(restaurant.slug, t.tableNumber);
          await db.tables.updateOne({ _id: t._id }, { $set: { qrToken } });
        }
        await syncTableQrCodeRecord(db, t._id, qrToken, { active: t.isActive });

        const qrUrl = buildTableQrUrl(
          restaurant.slug,
          t.tableNumber,
          qrToken,
          baseUrl
        );
        const [qrSvg, qrDataUrl] = await Promise.all([
          generateQrSvg(qrUrl),
          generateQrDataUrl(qrUrl),
        ]);
        return {
          ...t,
          qrToken,
          qrUrl,
          qrSvg,
          qrDataUrl,
        };
      })
    );

    return NextResponse.json({ tables: enriched, baseUrl });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requirePermission("tables:write");
    const [db, store] = await Promise.all([getTenantDb(session), getStore()]);

    const body = await req.json();
    const parsed = tableCreateSchema.parse(body);

    const padded = parsed.tableNumber.trim().padStart(2, "0");
    const existing = await db.tables.findOne({ tableNumber: padded });
    if (existing) {
      return NextResponse.json(
        { error: `Table ${padded} already exists` },
        { status: 409 }
      );
    }

    await assertPlanLimit(session.restaurantId, "tables");

    const restaurant = await store.restaurants.findById(db.restaurantId);
    if (!restaurant) {
      return NextResponse.json({ error: "Restaurant not found" }, { status: 404 });
    }

    const qrToken = generateTableQrToken(restaurant.slug, padded);
    const table = await db.tables.create({
      tableNumber: padded,
      label: parsed.label?.trim() || `Table ${padded}`,
      zone: parsed.zone,
      capacity: parsed.capacity,
      status: "available",
      qrToken,
      isActive: true,
    });

    await syncTableQrCodeRecord(db, table._id, qrToken, { active: true });

    const baseUrl = resolveAppBaseUrl({ requestUrl: req.url, headers: req.headers });
    const qrUrl = buildTableQrUrl(
      restaurant.slug,
      table.tableNumber,
      table.qrToken,
      baseUrl
    );
    const [qrSvg, qrDataUrl] = await Promise.all([
      generateQrSvg(qrUrl),
      generateQrDataUrl(qrUrl),
    ]);

    const enriched = { ...table, qrUrl, qrSvg, qrDataUrl };
    await emitTableUpdated(session.restaurantId, enriched);

    return NextResponse.json({ table: enriched }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
