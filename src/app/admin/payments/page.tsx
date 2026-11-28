import { redirect } from "next/navigation";
import { getStore } from "@/data";
import type { BillStatus } from "@/data/schema";
import { getStaffSession } from "@/lib/auth";
import { hasPermission, normalizeRole } from "@/lib/permissions";
import { getTenantDb } from "@/lib/tenant-db";
import PaymentsDesk from "@/components/admin/PaymentsDesk";
import type { BillDTO, OrderDTO } from "@/types/platform";

export const dynamic = "force-dynamic";

export default async function AdminPaymentsPage() {
  const session = await getStaffSession();
  if (!session) redirect("/admin/login");
  const role = normalizeRole(session.role);
  if (!role || !hasPermission(role, "bills:view")) {
    redirect("/admin");
  }

  const [db, store] = await Promise.all([getTenantDb(session), getStore()]);
  const [payments, openOrders, settings, restaurant] = await Promise.all([
    db.payments.find({}, { sort: { updatedAt: -1 }, limit: 150 }),
    db.orders.find(
      {
        paymentStatus: "unpaid",
        status: { $nin: ["cancelled", "rejected", "completed"] },
      },
      { sort: { createdAt: -1 }, limit: 100 }
    ),
    db.restaurantSettings.findOne({}),
    store.restaurants.findById(db.restaurantId),
  ]);

  const normalizedBills: BillDTO[] = payments.map((p) => {
    const billStatus: BillStatus =
      p.billStatus ?? (p.status === "completed" ? "PAID" : "PAYMENT_REQUESTED");
    return JSON.parse(
      JSON.stringify({
        ...p,
        billStatus,
      })
    );
  });

  const activeOrderIds = new Set<string>();
  for (const b of normalizedBills) {
    if (b.billStatus !== "CANCELLED") {
      for (const oid of b.orderIds || []) activeOrderIds.add(oid);
    }
  }

  const notRequestedOrders: OrderDTO[] = JSON.parse(
    JSON.stringify(openOrders.filter((o) => !activeOrderIds.has(o._id)))
  );

  return (
    <PaymentsDesk
      initialBills={normalizedBills}
      initialNotRequestedOrders={notRequestedOrders}
      initialUpiConfigured={Boolean(
        settings?.upiId?.trim() || settings?.upiQrImageUrl?.trim()
      )}
      currencySymbol={restaurant?.currencySymbol ?? "₹"}
      restaurantName={restaurant?.name ?? "Restaurant"}
      serverTime={new Date().toISOString()}
    />
  );
}
