import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getStaffSession } from "@/lib/auth";
import { Order, Restaurant } from "@/models";
import KitchenDisplay from "@/components/admin/KitchenDisplay";

export const dynamic = "force-dynamic";

export default async function KitchenRoutePage() {
  const session = await getStaffSession();
  if (!session) redirect("/admin/login");

  await connectDB();

  const [orders, restaurant] = await Promise.all([
    Order.find({
      restaurantId: session.restaurantId,
      status: { $in: ["pending", "accepted", "preparing"] },
    })
      .sort({ createdAt: 1 })
      .lean(),
    Restaurant.findById(session.restaurantId).select("name").lean(),
  ]);

  const plainOrders = (orders as unknown as Record<string, unknown>[]).map((o) => ({
    _id: String(o._id),
    orderNumber: (o.orderNumber as string) ?? undefined,
    tableNumber: String(o.tableNumber ?? ""),
    status: String(o.status ?? "pending"),
    items: ((o.items as Record<string, unknown>[]) ?? []).map((it) => ({
      name: String(it.name ?? "Item"),
      quantity: Number(it.quantity ?? 1),
      prepStatus: String(it.itemStatus ?? "queued"),
      specialInstructions: (it.specialInstructions as string) ?? undefined,
      customizations: Array.isArray(it.selectedCustomizations)
        ? (it.selectedCustomizations as Record<string, unknown>[]).map((c) => ({
            label: String(c.groupName ?? c.label ?? "Option"),
            choice: String(c.optionLabel ?? c.choice ?? ""),
          }))
        : undefined,
    })),
    createdAt: o.createdAt instanceof Date ? o.createdAt.toISOString() : String(o.createdAt),
    guestName: (o.guestLabel as string) ?? (o.guestName as string) ?? undefined,
  }));

  return (
    <KitchenDisplay
      orders={plainOrders}
      restaurantName={(restaurant as { name?: string } | null)?.name ?? session.restaurantSlug}
    />
  );
}
