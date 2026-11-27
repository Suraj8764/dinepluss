import { redirect } from "next/navigation";
import { getStaffSession } from "@/lib/auth";
import { hasPermission, normalizeRole } from "@/lib/permissions";
import { getTenantDb } from "@/lib/tenant-db";
import TableManager from "@/components/admin/TableManager";

export const dynamic = "force-dynamic";

export default async function TablesPage() {
  const session = await getStaffSession();
  if (!session) redirect("/login");
  if (session.role === "super_admin") redirect("/super-admin");

  const role = normalizeRole(session.role);
  if (!role || !hasPermission(role, "tables:read")) {
    redirect("/admin");
  }

  const db = await getTenantDb(session);

  const [tables, activeOrders] = await Promise.all([
    db.tables.find({}, { sort: { tableNumber: 1 } }),
    db.orders.find(
      { status: { $in: ["pending", "accepted", "preparing", "ready"] } },
      { select: ["tableNumber", "status"] }
    ),
  ]);

  const ordersByTable: Record<string, string> = {};
  for (const o of activeOrders) {
    if (!ordersByTable[o.tableNumber]) ordersByTable[o.tableNumber] = o.status;
  }

  const plainTables = tables.map((t) => ({
    _id: t._id,
    tableNumber: t.tableNumber ?? "",
    label: t.label ?? undefined,
    status: t.status ?? "available",
    capacity: Number(t.capacity ?? 4),
    zone: t.zone ?? undefined,
    isActive: Boolean(t.isActive ?? true),
    activeOrderStatus: ordersByTable[t.tableNumber] ?? undefined,
  }));

  return (
    <TableManager
      tables={plainTables}
      canManageTables={hasPermission(role, "tables:write")}
    />
  );
}
