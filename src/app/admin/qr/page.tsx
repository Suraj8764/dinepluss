import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getStore } from "@/data";
import { resolveAppBaseUrl } from "@/lib/app-url";
import { getStaffSession } from "@/lib/auth";
import { hasPermission, normalizeRole } from "@/lib/permissions";
import { buildTableQrUrl, generateQrDataUrl, generateTableQrToken } from "@/lib/qr";
import { syncTableQrCodeRecord } from "@/lib/qr-session";
import { getTenantDb } from "@/lib/tenant-db";
import QRStudio from "@/components/admin/QRStudio";

export const dynamic = "force-dynamic";

export default async function QRPage({
  searchParams,
}: {
  searchParams: Promise<{ table?: string }>;
}) {
  const { table: selectedTableParam } = await searchParams;
  const session = await getStaffSession();
  if (!session) redirect("/login");
  if (session.role === "super_admin") redirect("/super-admin");

  const role = normalizeRole(session.role);
  if (!role || !hasPermission(role, "tables:read")) {
    redirect("/admin");
  }

  const hdrs = await headers();
  const baseUrl = resolveAppBaseUrl({ headers: hdrs });

  const [db, store] = await Promise.all([getTenantDb(session), getStore()]);
  const [restaurant, tables] = await Promise.all([
    store.restaurants.findById(db.restaurantId, {
      select: ["name", "slug", "isPublished", "status"],
    }),
    db.tables.find({}, { sort: { tableNumber: 1 } }),
  ]);

  if (!restaurant) redirect("/admin");

  const tablesWithQr = await Promise.all(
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
      let qrDataUrl = "";
      try {
        qrDataUrl = await generateQrDataUrl(qrUrl);
      } catch {}

      return {
        _id: t._id,
        number: t.tableNumber,
        label: t.label || undefined,
        zone: t.zone || undefined,
        status: t.status,
        isActive: Boolean(t.isActive),
        qrToken,
        qrUrl,
        qrDataUrl,
      };
    })
  );

  return (
    <QRStudio
      tables={tablesWithQr}
      restaurantSlug={restaurant.slug}
      restaurantName={restaurant.name}
      initialIsPublished={Boolean(restaurant.isPublished)}
      initialSelectedTableId={selectedTableParam}
      resolvedBaseUrl={baseUrl}
      canManageQr={hasPermission(role, "qr:manage")}
      canPublish={hasPermission(role, "menu:publish")}
    />
  );
}
