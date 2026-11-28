import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getStaffSession } from "@/lib/auth";
import { Order, ServiceRequest, Restaurant } from "@/models";
import WaiterView from "@/components/admin/WaiterView";

export const dynamic = "force-dynamic";

export default async function WaiterPage() {
  const session = await getStaffSession();
  if (!session) redirect("/admin/login");

  await connectDB();

  const [readyOrders, pendingRequests, restaurant] = await Promise.all([
    Order.find({ restaurantId: session.restaurantId, status: "ready" })
      .sort({ updatedAt: -1 })
      .lean(),
    ServiceRequest.find({
      restaurantId: session.restaurantId,
      status: { $in: ["active", "acknowledged"] },
    })
      .sort({ createdAt: -1 })
      .lean(),
    Restaurant.findById(session.restaurantId).select("name currencySymbol").lean(),
  ]);

  const plainOrders = (readyOrders as unknown as Record<string, unknown>[]).map((o) => ({
    _id: String(o._id),
    tableNumber: String(o.tableNumber ?? ""),
    items: ((o.items as Record<string, unknown>[]) ?? []).map((it) => ({
      name: String(it.name ?? "Item"),
      quantity: Number(it.quantity ?? 1),
    })),
    total: Number(o.totalAmount ?? o.total ?? 0),
    updatedAt: o.updatedAt instanceof Date ? o.updatedAt.toISOString() : String(o.updatedAt),
  }));

  const plainRequests = (pendingRequests as unknown as Record<string, unknown>[]).map((r) => ({
    _id: String(r._id),
    tableNumber: String(r.tableNumber ?? ""),
    type: String(r.type ?? "waiter"),
    message: (r.note as string) ?? (r.message as string) ?? undefined,
    source: r.source === "voice" ? ("voice" as const) : ("tap" as const),
    transcript: (r.transcript as string) ?? undefined,
    requestCount: Number(r.requestCount ?? 1),
    status: String(r.status ?? "active") as "active" | "acknowledged",
    createdAt: r.createdAt instanceof Date ? r.createdAt.toISOString() : String(r.createdAt),
  }));

  return (
    <WaiterView
      readyOrders={plainOrders}
      serviceRequests={plainRequests}
      currencySymbol={(restaurant as { currencySymbol?: string } | null)?.currencySymbol ?? "₹"}
      restaurantName={(restaurant as { name?: string } | null)?.name ?? session.restaurantSlug}
    />
  );
}
