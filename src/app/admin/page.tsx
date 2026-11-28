import { redirect } from "next/navigation";
import { getStore } from "@/data";
import type { BillStatus } from "@/data/schema";
import { getStaffSession } from "@/lib/auth";
import { getTenantDb } from "@/lib/tenant-db";
import AdminDashboard, {
  DashboardOrder,
  DashboardTable,
  DashboardServiceReq,
} from "@/components/admin/AdminDashboard";
import type { BillDTO } from "@/types/platform";

export const dynamic = "force-dynamic";

export default async function AdminOrdersPage() {
  const session = await getStaffSession();
  if (!session) redirect("/admin/login");

  const [db, store] = await Promise.all([getTenantDb(session), getStore()]);

  const [orders, tables, serviceRequests, payments, settings, restaurant] =
    await Promise.all([
      db.orders.find(
        {
          status: {
            $in: ["pending", "accepted", "preparing", "ready", "served"],
          },
        },
        { sort: { createdAt: -1 } }
      ),
      db.tables.find({}),
      db.serviceRequests.find({ status: { $in: ["active", "acknowledged"] } }),
      db.payments.find({}, { sort: { updatedAt: -1 }, limit: 80 }),
      db.restaurantSettings.findOne({}),
      store.restaurants.findById(db.restaurantId),
    ]);

  const plainOrders: DashboardOrder[] = orders.map((o) => ({
    _id: String(o._id),
    orderNumber: o.orderNumber ? String(o.orderNumber) : undefined,
    tableId: String(o.tableId ?? ""),
    tableNumber: String(o.tableNumber ?? ""),
    status: (o.status as DashboardOrder["status"]) ?? "pending",
    paymentStatus: (o.paymentStatus as DashboardOrder["paymentStatus"]) ?? "unpaid",
    guestSessionId: o.guestSessionId ? String(o.guestSessionId) : undefined,
    items: (o.items ?? []).map((it) => ({
      name: String(it.name ?? "Item"),
      quantity: Number(it.quantity ?? 1),
      unitPrice: Number(it.unitPrice ?? 0),
      customizations: Array.isArray(it.selectedCustomizations)
        ? it.selectedCustomizations.map((c) => ({
            label: String(c.groupName ?? "Option"),
            choice: String(c.optionLabel ?? ""),
          }))
        : undefined,
      specialInstructions: it.specialInstructions ?? undefined,
    })),
    subtotal: Number(o.subtotal ?? 0),
    total: Number(o.totalAmount ?? 0),
    guestName: o.guestLabel ?? undefined,
    createdAt:
      o.createdAt instanceof Date
        ? o.createdAt.toISOString()
        : String(o.createdAt),
    updatedAt:
      o.updatedAt instanceof Date
        ? o.updatedAt.toISOString()
        : String(o.updatedAt),
  }));

  const plainTables: DashboardTable[] = tables.map((t) => ({
    _id: String(t._id),
    number: String(t.tableNumber ?? ""),
    label: t.label ?? undefined,
    status: String(t.status ?? "available"),
    capacity: Number(t.capacity ?? 4),
  }));

  const plainRequests: DashboardServiceReq[] = serviceRequests.map((r) => ({
    _id: String(r._id),
    tableNumber: String(r.tableNumber ?? ""),
    type: String(r.type ?? "waiter"),
    message: r.note ?? undefined,
    source: r.source ?? "tap",
    transcript: r.transcript ?? undefined,
    requestCount: r.requestCount ?? 1,
    status: r.status,
    createdAt:
      r.createdAt instanceof Date
        ? r.createdAt.toISOString()
        : String(r.createdAt),
  }));

  const normalizedBills: BillDTO[] = payments
    .map((p) => {
      const billStatus: BillStatus =
        p.billStatus ?? (p.status === "completed" ? "PAID" : "PAYMENT_REQUESTED");
      return JSON.parse(
        JSON.stringify({
          ...p,
          billStatus,
        })
      ) as BillDTO;
    })
    .filter((b) =>
      ["PAYMENT_REQUESTED", "CUSTOMER_CLAIMED_PAID", "PAYMENT_REJECTED"].includes(
        b.billStatus
      )
    );

  return (
    <AdminDashboard
      orders={plainOrders}
      tables={plainTables}
      serviceRequests={plainRequests}
      activeBills={normalizedBills}
      upiConfigured={Boolean(
        settings?.upiId?.trim() || settings?.upiQrImageUrl?.trim()
      )}
      serverTime={new Date().toISOString()}
      currencySymbol={restaurant?.currencySymbol ?? "₹"}
      session={{
        ...session,
        restaurantName: restaurant?.name ?? session.restaurantSlug,
      }}
    />
  );
}
