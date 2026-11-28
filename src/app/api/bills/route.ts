import { NextRequest, NextResponse } from "next/server";
import type { BillStatus } from "@/data/schema";
import { handleApiError } from "@/lib/api-utils";
import { requirePermission } from "@/lib/auth";
import { getTenantDb } from "@/lib/tenant-db";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("bills:view");
    const db = await getTenantDb(session);

    const { searchParams } = new URL(req.url);
    const statusFilter = searchParams.get("status")?.trim().toUpperCase() || "ALL";

    const [payments, openOrders, settings] = await Promise.all([
      db.payments.find({}, { sort: { updatedAt: -1 }, limit: 150 }),
      db.orders.find(
        {
          paymentStatus: "unpaid",
          status: { $nin: ["cancelled", "rejected", "completed"] },
        },
        { sort: { createdAt: -1 }, limit: 100 }
      ),
      db.restaurantSettings.findOne({}),
    ]);

    const normalizedBills = payments.map((p) => {
      const effectiveStatus: BillStatus =
        p.billStatus ?? (p.status === "completed" ? "PAID" : "PAYMENT_REQUESTED");
      return {
        ...p,
        billStatus: effectiveStatus,
      };
    });

    const activeClaimedOrderIds = new Set<string>();
    for (const b of normalizedBills) {
      if (b.billStatus !== "CANCELLED") {
        for (const oid of b.orderIds || []) activeClaimedOrderIds.add(oid);
      }
    }

    const notRequestedOrders = openOrders.filter(
      (o) => !activeClaimedOrderIds.has(o._id)
    );

    const filteredBills =
      statusFilter === "ALL" || statusFilter === "NOT_REQUESTED"
        ? statusFilter === "NOT_REQUESTED"
          ? []
          : normalizedBills
        : normalizedBills.filter((b) => b.billStatus === statusFilter);

    const counts = {
      ALL: normalizedBills.length,
      NOT_REQUESTED: notRequestedOrders.length,
      PAYMENT_REQUESTED: normalizedBills.filter(
        (b) => b.billStatus === "PAYMENT_REQUESTED"
      ).length,
      CUSTOMER_CLAIMED_PAID: normalizedBills.filter(
        (b) => b.billStatus === "CUSTOMER_CLAIMED_PAID"
      ).length,
      PAYMENT_REJECTED: normalizedBills.filter(
        (b) => b.billStatus === "PAYMENT_REJECTED"
      ).length,
      PAID: normalizedBills.filter((b) => b.billStatus === "PAID").length,
      CANCELLED: normalizedBills.filter((b) => b.billStatus === "CANCELLED").length,
    };

    return NextResponse.json({
      bills: filteredBills,
      notRequestedOrders,
      counts,
      upiConfigured: Boolean(settings?.upiId?.trim() || settings?.upiQrImageUrl?.trim()),
      serverTime: new Date().toISOString(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}
