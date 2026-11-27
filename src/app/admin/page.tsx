import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getStaffSession } from "@/lib/auth";
import { Order, Table, ServiceRequest, Restaurant } from "@/models";
import AdminDashboard, {
  DashboardOrder,
  DashboardTable,
  DashboardServiceReq,
} from "@/components/admin/AdminDashboard";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const session = await getStaffSession();
  if (!session) {
    redirect("/admin/login");
  }

  await connectDB();

  const [orders, tables, serviceRequests, restaurant] = await Promise.all([
    Order.find({
      restaurantId: session.restaurantId,
      status: { $in: ["pending", "accepted", "preparing", "ready"] },
    })
      .sort({ createdAt: -1 })
      .lean(),
    Table.find({ restaurantId: session.restaurantId }).lean(),
    ServiceRequest.find({ restaurantId: session.restaurantId, status: "active" }).lean(),
    Restaurant.findById(session.restaurantId).select("name currencySymbol").lean(),
  ]);

  const plainOrders: DashboardOrder[] = (orders as unknown as Record<string, unknown>[]).map((o) => ({
    _id: String(o._id),
    orderNumber: (o.orderNumber as string) ?? undefined,
    tableNumber: String(o.tableNumber ?? ""),
    status: (o.status as DashboardOrder["status"]) ?? "pending",
    items: ((o.items as Record<string, unknown>[]) ?? []).map((it) => ({
      name: String(it.name ?? "Item"),
      quantity: Number(it.quantity ?? 1),
      unitPrice: Number(it.unitPrice ?? 0),
      customizations: Array.isArray(it.selectedCustomizations)
        ? (it.selectedCustomizations as Record<string, unknown>[]).map((c) => ({
            label: String(c.groupName ?? c.label ?? "Option"),
            choice: String(c.optionLabel ?? c.choice ?? ""),
          }))
        : undefined,
      specialInstructions: (it.specialInstructions as string) ?? undefined,
    })),
    subtotal: Number(o.subtotal ?? 0),
    total: Number(o.totalAmount ?? o.total ?? 0),
    guestName: (o.guestLabel as string) ?? (o.guestName as string) ?? undefined,
    createdAt: o.createdAt instanceof Date ? o.createdAt.toISOString() : String(o.createdAt),
    updatedAt: o.updatedAt instanceof Date ? o.updatedAt.toISOString() : String(o.updatedAt),
  }));

  const plainTables: DashboardTable[] = (tables as unknown as Record<string, unknown>[]).map((t) => ({
    _id: String(t._id),
    number: String(t.tableNumber ?? t.number ?? ""),
    label: (t.label as string) ?? undefined,
    status: (t.status as string) ?? "available",
    capacity: Number(t.capacity ?? 4),
  }));

  const plainRequests: DashboardServiceReq[] = (serviceRequests as unknown as Record<string, unknown>[]).map((r) => ({
    _id: String(r._id),
    tableNumber: String(r.tableNumber ?? ""),
    type: String(r.type ?? "waiter"),
    message: (r.note as string) ?? (r.message as string) ?? undefined,
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  }));

  return (
    <AdminDashboard
      orders={plainOrders}
      tables={plainTables}
      serviceRequests={plainRequests}
      currencySymbol={(restaurant as { currencySymbol?: string } | null)?.currencySymbol ?? "₹"}
      session={{
        ...session,
        restaurantName: (restaurant as { name?: string } | null)?.name ?? session.restaurantSlug,
      }}
    />
  );
}
