"use client";

import { useState, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  CheckCircle,
  ChefHat,
  Bell,
  Truck,
  AlertTriangle,
  ReceiptText,
  Wallet,
  XCircle,
  CheckCircle2,
  ArrowRight,
  Mic,
  X,
} from "lucide-react";
import { useStaffLive } from "@/lib/use-staff-live";
import type { BillDTO } from "@/types/platform";

type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "rejected"
  | "cancelled";

interface OrderItem {
  name: string;
  quantity: number;
  unitPrice: number;
  customizations?: { label: string; choice: string }[];
  specialInstructions?: string;
}

export interface DashboardOrder {
  _id: string;
  orderNumber?: string;
  tableId?: string;
  tableNumber: string;
  status: OrderStatus;
  paymentStatus?: "unpaid" | "bill_requested" | "paid";
  guestSessionId?: string;
  items: OrderItem[];
  subtotal: number;
  total: number;
  guestName?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardTable {
  _id: string;
  number: string;
  label?: string;
  status: string;
  capacity: number;
}

export interface DashboardServiceReq {
  _id: string;
  tableNumber: string;
  type: string;
  message?: string;
  source?: "voice" | "tap";
  transcript?: string;
  requestCount?: number;
  status?: "active" | "acknowledged" | "in_progress" | "resolved" | "rejected";
  createdAt: string;
}

interface DashboardProps {
  orders: DashboardOrder[];
  tables: DashboardTable[];
  serviceRequests: DashboardServiceReq[];
  activeBills?: BillDTO[];
  upiConfigured?: boolean;
  serverTime?: string;
  currencySymbol?: string;
  session: {
    restaurantName: string;
    name: string;
    role: string;
  };
}

const STATUS_CONFIG: Record<
  string,
  { label: string; color: string; bg: string; next?: OrderStatus; nextLabel?: string }
> = {
  pending: { label: "New", color: "#a03400", bg: "#ffdbcf", next: "accepted", nextLabel: "Accept & Fire" },
  accepted: { label: "Accepted", color: "#346247", bg: "#bceecb", next: "preparing", nextLabel: "Start Cooking" },
  preparing: { label: "Preparing", color: "#c24b18", bg: "#ffb59b", next: "ready", nextLabel: "Mark Ready" },
  ready: { label: "Ready", color: "#346247", bg: "#a0d2b0", next: "served", nextLabel: "Confirm Served" },
  served: { label: "Served", color: "#635d5c", bg: "#e6dedc" },
  completed: { label: "Completed", color: "#635d5c", bg: "#e6dedc" },
  cancelled: { label: "Cancelled", color: "#ba1a1a", bg: "#ffdad6" },
  rejected: { label: "Rejected", color: "#ba1a1a", bg: "#ffdad6" },
};

function timeAgo(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return `${Math.max(0, diff)}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

function OrderCard({
  order,
  linkedBill,
  currencySymbol,
  onStatusChange,
  onBillCreated,
  onNotify,
}: {
  order: DashboardOrder;
  linkedBill?: BillDTO;
  currencySymbol: string;
  onStatusChange: (
    id: string,
    status: OrderStatus,
    paymentStatus?: DashboardOrder["paymentStatus"]
  ) => void;
  onBillCreated: (bill: BillDTO) => void;
  onNotify: (msg: string, isError?: boolean) => void;
}) {
  const cfg = STATUS_CONFIG[order.status] ?? STATUS_CONFIG.pending;
  const [loading, setLoading] = useState(false);

  async function advance() {
    if (!cfg.next) return;
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${order._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: cfg.next }),
      });
      if (res.ok) onStatusChange(order._id, cfg.next);
    } finally {
      setLoading(false);
    }
  }

  async function reject() {
    setLoading(true);
    try {
      await fetch(`/api/orders/${order._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "cancelled" }),
      });
      onStatusChange(order._id, "cancelled");
    } finally {
      setLoading(false);
    }
  }

  async function requestBill() {
    setLoading(true);
    try {
      const res = await fetch("/api/bills/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: order._id }),
      });
      const data = await res.json();
      if (!res.ok) {
        onNotify(data.error || "Unable to request bill", true);
        return;
      }
      if (data.bill) {
        onBillCreated(data.bill);
        onStatusChange(order._id, order.status, "bill_requested");
        onNotify(
          `Bill ${data.bill.billNumber || ""} sent to Table ${order.tableNumber} with 3-min timer`
        );
      }
    } catch {
      onNotify("Network error while requesting bill", true);
    } finally {
      setLoading(false);
    }
  }

  async function markPaid(method: "cash" | "upi" = "cash") {
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${order._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: "paid", paymentMethod: method }),
      });
      if (res.ok) onStatusChange(order._id, "completed", "paid");
    } finally {
      setLoading(false);
    }
  }

  const billBadge =
    linkedBill?.billStatus === "CUSTOMER_CLAIMED_PAID"
      ? { label: "Claimed Paid · Verify", bg: "#ffdbcf", color: "#a03400" }
      : linkedBill?.billStatus === "PAYMENT_REJECTED"
      ? { label: "Claim Rejected", bg: "#ffdad6", color: "#ba1a1a" }
      : linkedBill?.billStatus === "PAYMENT_REQUESTED" ||
        order.paymentStatus === "bill_requested"
      ? { label: "Bill Requested", bg: "#ffdea0", color: "#5c4301" }
      : null;

  return (
    <div
      className="rounded-2xl border p-5 flex flex-col gap-4"
      style={{
        background: "var(--stitch-surface-container-low)",
        borderColor:
          linkedBill?.billStatus === "CUSTOMER_CLAIMED_PAID"
            ? "#c24b18"
            : "var(--stitch-outline-variant)",
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span
              className="text-lg font-bold"
              style={{ color: "var(--stitch-on-surface)", fontFamily: "var(--font-playfair)" }}
            >
              Table {order.tableNumber}
            </span>
            {order.orderNumber && (
              <span
                className="text-xs font-mono px-1.5 py-0.5 rounded"
                style={{
                  background: "var(--stitch-surface-container-high)",
                  color: "var(--stitch-on-surface-variant)",
                }}
              >
                {order.orderNumber}
              </span>
            )}
            {order.guestName && (
              <span className="text-xs" style={{ color: "var(--stitch-on-surface-variant)" }}>
                · {order.guestName}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
              style={{ background: cfg.bg, color: cfg.color }}
            >
              {cfg.label}
            </span>
            {billBadge && (
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
                style={{ background: billBadge.bg, color: billBadge.color }}
              >
                {billBadge.label}
              </span>
            )}
            <span className="text-xs" style={{ color: "var(--stitch-on-surface-variant)" }}>
              <Clock className="w-3 h-3 inline mr-1" />
              {timeAgo(order.createdAt)}
            </span>
          </div>
        </div>
        <span className="text-base font-semibold" style={{ color: "var(--stitch-primary)" }}>
          {currencySymbol}
          {order.total?.toFixed(2)}
        </span>
      </div>

      {/* Items */}
      <ul className="space-y-1.5">
        {order.items?.map((item, i) => (
          <li key={i} className="text-sm">
            <div className="flex justify-between">
              <span style={{ color: "var(--stitch-on-surface)" }}>
                <span className="font-semibold">{item.quantity}×</span> {item.name}
              </span>
              <span style={{ color: "var(--stitch-on-surface-variant)" }}>
                {currencySymbol}
                {(item.unitPrice * item.quantity).toFixed(2)}
              </span>
            </div>
            {item.customizations && item.customizations.length > 0 && (
              <p className="text-xs" style={{ color: "var(--stitch-on-surface-variant)" }}>
                {item.customizations.map((c) => `${c.label}: ${c.choice}`).join(" • ")}
              </p>
            )}
            {item.specialInstructions && (
              <p className="text-xs italic" style={{ color: "var(--stitch-primary)" }}>
                Note: {item.specialInstructions}
              </p>
            )}
          </li>
        ))}
      </ul>

      {/* Actions */}
      <div className="flex flex-col gap-2 pt-2 border-t" style={{ borderColor: "var(--stitch-outline-variant)" }}>
        {order.status !== "served" && order.status !== "completed" && order.status !== "cancelled" && (
          <div className="flex gap-2">
            {cfg.next && (
              <button
                onClick={advance}
                disabled={loading}
                className="flex-1 py-2 rounded-xl text-sm font-semibold transition-opacity disabled:opacity-60 cursor-pointer"
                style={{ background: "var(--stitch-primary)", color: "var(--stitch-on-primary)" }}
              >
                {loading ? "…" : cfg.nextLabel}
              </button>
            )}
            {order.status === "pending" && (
              <button
                onClick={reject}
                disabled={loading}
                className="py-2 px-4 rounded-xl text-sm font-semibold transition-opacity disabled:opacity-60 cursor-pointer"
                style={{
                  background: "var(--stitch-error-container)",
                  color: "var(--stitch-error)",
                }}
              >
                Reject
              </button>
            )}
          </div>
        )}

        {order.status !== "completed" && order.status !== "cancelled" && order.status !== "rejected" && (
          <div className="flex flex-wrap gap-2">
            {!linkedBill && order.paymentStatus === "unpaid" ? (
              <button
                onClick={requestBill}
                disabled={loading}
                className="flex-1 min-w-[140px] py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-opacity disabled:opacity-60 cursor-pointer"
                style={{
                  background:
                    order.status === "served"
                      ? "var(--stitch-primary)"
                      : "var(--stitch-secondary-container)",
                  color:
                    order.status === "served"
                      ? "var(--stitch-on-primary)"
                      : "var(--stitch-on-secondary-container)",
                }}
              >
                <ReceiptText className="w-3.5 h-3.5" />
                Request Bill (UPI)
              </button>
            ) : (
              <Link
                href="/admin/payments"
                className="flex-1 min-w-[140px] py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5"
                style={{
                  background: "var(--stitch-secondary-container)",
                  color: "var(--stitch-on-secondary-container)",
                }}
              >
                <Wallet className="w-3.5 h-3.5" />
                Manage Bill
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            )}
            <button
              onClick={() => markPaid("cash")}
              disabled={loading}
              className="py-2 px-3 rounded-xl text-xs font-semibold transition-opacity disabled:opacity-60 cursor-pointer"
              style={{
                background: "var(--stitch-tertiary-container)",
                color: "var(--stitch-tertiary)",
              }}
            >
              Paid · Cash
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

type FilterKey = "all" | OrderStatus;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: "all", label: "All Orders" },
  { key: "pending", label: "New Incoming" },
  { key: "accepted", label: "Accepted" },
  { key: "preparing", label: "Preparing" },
  { key: "ready", label: "Ready" },
  { key: "served", label: "Served" },
];

export default function AdminDashboard({
  orders: initialOrders,
  tables,
  serviceRequests: initialReqs,
  activeBills: initialBills = [],
  upiConfigured = false,
  currencySymbol = "₹",
  session,
}: DashboardProps) {
  const router = useRouter();
  const [orders, setOrders] = useState<DashboardOrder[]>(initialOrders);
  const [bills, setBills] = useState<BillDTO[]>(initialBills);

  // Re-sync local state whenever the server component delivers fresh data (realtime refresh).
  const [prevInitialOrders, setPrevInitialOrders] = useState(initialOrders);
  if (initialOrders !== prevInitialOrders) {
    setPrevInitialOrders(initialOrders);
    setOrders(initialOrders);
  }
  const [prevInitialBills, setPrevInitialBills] = useState(initialBills);
  if (initialBills !== prevInitialBills) {
    setPrevInitialBills(initialBills);
    setBills(initialBills);
  }

  useStaffLive({ chimeOn: ["order:new", "bill:updated", "service:requested"] });
  const serviceReqs = initialReqs;
  const groupedServiceReqs = Array.from(
    serviceReqs.reduce((groups, request) => {
      const key = `${request.tableNumber}:${request.type}`;
      const current = groups.get(key);
      if (current) current.count += request.requestCount ?? 1;
      else groups.set(key, { ...request, count: request.requestCount ?? 1 });
      return groups;
    }, new Map<string, DashboardServiceReq & { count: number }>()).values()
  );
  const [filter, setFilter] = useState<FilterKey>("all");
  const [bannerMsg, setBannerMsg] = useState<{ text: string; isError?: boolean } | null>(null);
  const [billActionId, setBillActionId] = useState<string | null>(null);
  const [rejectingBill, setRejectingBill] = useState<BillDTO | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const notify = useCallback((text: string, isError?: boolean) => {
    setBannerMsg({ text, isError });
  }, []);

  const handleStatusChange = useCallback(
    (
      id: string,
      status: OrderStatus,
      paymentStatus?: DashboardOrder["paymentStatus"]
    ) => {
      setOrders((prev) =>
        prev.map((o) =>
          o._id === id
            ? { ...o, status, ...(paymentStatus ? { paymentStatus } : {}) }
            : o
        )
      );
    },
    []
  );

  const handleBillCreated = useCallback(
    (bill: BillDTO) => {
      setBills((prev) => {
        const withoutOld = prev.filter((b) => b._id !== bill._id);
        return [bill, ...withoutOld];
      });
      router.refresh();
    },
    [router]
  );

  async function handleQuickVerify(bill: BillDTO) {
    setBillActionId(bill._id);
    try {
      const res = await fetch(`/api/bills/${bill._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "mark_paid" }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Unable to verify payment", true);
        return;
      }
      setBills((prev) => prev.filter((b) => b._id !== bill._id));
      setOrders((prev) =>
        prev.filter((o) => !(bill.orderIds || []).includes(o._id))
      );
      notify(`Bill ${bill.billNumber || ""} verified and marked PAID`);
      router.refresh();
    } catch {
      notify("Network error verifying bill", true);
    } finally {
      setBillActionId(null);
    }
  }

  async function handleQuickReject(e: React.FormEvent) {
    e.preventDefault();
    if (!rejectingBill || !rejectReason.trim()) return;
    setBillActionId(rejectingBill._id);
    try {
      const res = await fetch(`/api/bills/${rejectingBill._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reject",
          reason: rejectReason.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        notify(data.error || "Unable to reject payment claim", true);
        return;
      }
      if (data.bill) {
        setBills((prev) =>
          prev.map((b) => (b._id === data.bill._id ? data.bill : b))
        );
      }
      notify(
        `Rejected payment claim for Table ${rejectingBill.tableNumber}. Customer notified.`
      );
      setRejectingBill(null);
      setRejectReason("");
      router.refresh();
    } catch {
      notify("Network error rejecting claim", true);
    } finally {
      setBillActionId(null);
    }
  }

  const filtered = filter === "all" ? orders : orders.filter((o) => o.status === filter);

  const claimedBills = bills.filter(
    (b) => b.billStatus === "CUSTOMER_CLAIMED_PAID"
  );
  const requestedOrRejectedBills = bills.filter(
    (b) =>
      b.billStatus === "PAYMENT_REQUESTED" || b.billStatus === "PAYMENT_REJECTED"
  );

  const kpi = {
    active: orders.filter((o) => ["pending", "accepted", "preparing"].includes(o.status)).length,
    occupied: tables.filter((t) => t.status === "occupied" || t.status === "order_new" || t.status === "preparing").length,
    total: tables.length,
    revenue: orders
      .filter((o) => o.status !== "cancelled" && o.status !== "rejected")
      .reduce((sum, o) => sum + (o.total ?? 0), 0),
  };

  const tableStatusColor = (status: string) => {
    switch (status) {
      case "occupied":
      case "order_new":
        return { bg: "#ffdbcf", color: "#a03400" };
      case "available":
        return { bg: "#bceecb", color: "#346247" };
      case "call_waiter":
      case "bill_requested":
      case "dirty":
        return { bg: "#ffdad6", color: "#ba1a1a" };
      default:
        return { bg: "var(--stitch-surface-container-high)", color: "var(--stitch-on-surface-variant)" };
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-playfair)", color: "var(--stitch-on-surface)" }}
          >
            Live Orders — Active Floor
          </h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--stitch-on-surface-variant)" }}>
            {session.restaurantName} · Service Floor
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {!upiConfigured && (
            <Link
              href="/admin/settings"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
              style={{ background: "#ffdea0", color: "#5c4301" }}
            >
              <AlertTriangle className="w-3.5 h-3.5" />
              Configure Manual UPI
            </Link>
          )}
          <Link
            href="/admin/payments"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold border"
            style={{
              background: "var(--stitch-surface-container-low)",
              borderColor: "var(--stitch-outline-variant)",
              color: "var(--stitch-on-surface)",
            }}
          >
            <Wallet className="w-3.5 h-3.5" />
            Payments Desk
            {bills.length > 0 && (
              <span
                className="px-1.5 py-0.5 rounded-full text-[10px] font-bold"
                style={{ background: "#ffdbcf", color: "#a03400" }}
              >
                {bills.length}
              </span>
            )}
          </Link>
          <span
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ background: "var(--stitch-tertiary-container)", color: "var(--stitch-tertiary)" }}
          >
            <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
            Live
          </span>
        </div>
      </div>

      {/* Action feedback toast/banner */}
      {bannerMsg && (
        <div
          className="rounded-xl px-4 py-3 flex items-center justify-between gap-3 text-sm font-medium border"
          style={{
            background: bannerMsg.isError
              ? "var(--stitch-error-container)"
              : "#e8f5e9",
            color: bannerMsg.isError ? "var(--stitch-error)" : "#1d442d",
            borderColor: bannerMsg.isError
              ? "var(--stitch-error)"
              : "#a0d2b0",
          }}
        >
          <span>{bannerMsg.text}</span>
          <button
            type="button"
            onClick={() => setBannerMsg(null)}
            className="p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Prominent UPI Payment Verification Claims */}
      {claimedBills.length > 0 && (
        <div
          className="rounded-2xl border p-4 space-y-3"
          style={{
            background: "#fff5f0",
            borderColor: "#c24b18",
          }}
        >
          <div className="flex items-center justify-between flex-wrap gap-2">
            <p className="text-sm font-bold flex items-center gap-2" style={{ color: "#a03400" }}>
              <Wallet className="w-4 h-4" />
              {claimedBills.length} Customer UPI Payment Claim
              {claimedBills.length > 1 ? "s" : ""} Awaiting Verification
            </p>
            <Link
              href="/admin/payments"
              className="text-xs font-bold underline"
              style={{ color: "#a03400" }}
            >
              Open Full Verification Queue
            </Link>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {claimedBills.map((bill) => (
              <div
                key={bill._id}
                className="rounded-xl border p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white"
                style={{ borderColor: "#ffd0bd" }}
              >
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-sm" style={{ color: "#1c1c19" }}>
                      Table {bill.tableNumber}
                    </span>
                    <span className="text-xs font-mono text-stone-600">
                      {bill.billNumber || bill._id.slice(-6)}
                    </span>
                    <span className="font-bold text-sm" style={{ color: "#a03400" }}>
                      {currencySymbol}
                      {bill.totalAmount.toFixed(2)}
                    </span>
                  </div>
                  <p className="text-xs text-stone-600 truncate">
                    UTR: <span className="font-mono font-bold text-stone-900">{bill.customerUtr || "—"}</span>
                    {bill.claimedPaidAt ? ` · Claimed ${timeAgo(bill.claimedPaidAt)}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={billActionId === bill._id}
                    onClick={() => handleQuickVerify(bill)}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    style={{ background: "#1d442d", color: "#ffffff" }}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Mark as Paid
                  </button>
                  <button
                    type="button"
                    disabled={billActionId === bill._id}
                    onClick={() => {
                      setRejectingBill(bill);
                      setRejectReason("");
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    style={{ background: "#ffdad6", color: "#ba1a1a" }}
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Not Received
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Pending / Rejected Active Bill Summary Bar */}
      {requestedOrRejectedBills.length > 0 && (
        <div
          className="rounded-2xl border p-3.5 flex flex-wrap items-center justify-between gap-2"
          style={{
            background: "var(--stitch-surface-container)",
            borderColor: "var(--stitch-outline-variant)",
          }}
        >
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "#5c4301" }}>
              Active Unpaid Bills:
            </span>
            {requestedOrRejectedBills.map((bill) => (
              <Link
                key={bill._id}
                href="/admin/payments"
                className="px-3 py-1 rounded-full text-xs font-semibold"
                style={{
                  background: bill.billStatus === "PAYMENT_REJECTED" ? "#ffdad6" : "#ffdea0",
                  color: bill.billStatus === "PAYMENT_REJECTED" ? "#ba1a1a" : "#5c4301",
                }}
              >
                Table {bill.tableNumber} · {currencySymbol}
                {bill.totalAmount.toFixed(0)} ·{" "}
                {bill.billStatus === "PAYMENT_REJECTED" ? "Rejected" : "Awaiting UPI"}
              </Link>
            ))}
          </div>
          <Link
            href="/admin/payments"
            className="text-xs font-semibold inline-flex items-center gap-1"
            style={{ color: "var(--stitch-primary)" }}
          >
            View all bills <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      )}

      {/* Service Requests Banner */}
      {serviceReqs.length > 0 && (
        <div
          className="rounded-2xl border p-4 space-y-2"
          style={{ background: "var(--stitch-error-container)", borderColor: "var(--stitch-error)" }}
        >
          <p className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--stitch-error)" }}>
            <AlertTriangle className="w-4 h-4" />
            {groupedServiceReqs.length} Active Service Request{groupedServiceReqs.length > 1 ? " Types" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {groupedServiceReqs.map((r) => (
              <span
                key={r._id}
                className="px-3 py-1 rounded-full text-xs font-semibold"
                style={{ background: "var(--stitch-on-error)", color: "var(--stitch-error)" }}
              >
                Table {r.tableNumber} · {r.type.replace("_", " ")}{r.count > 1 ? ` x${r.count}` : ""}
                {r.source === "voice" && (
                  <span className="ml-1 inline-flex items-center gap-1">
                    <Mic className="h-3 w-3" aria-label="Voice request" />
                    Voice
                  </span>
                )}
                {r.type === "custom" && (r.transcript || r.message) && (
                  <span className="ml-1 block max-w-60 truncate font-normal">
                    “{r.transcript || r.message}”
                  </span>
                )}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: "Active Orders", value: kpi.active, icon: ChefHat },
          { label: "Table Occupancy", value: `${kpi.occupied}/${kpi.total}`, icon: Bell },
          { label: "Session Revenue", value: `${currencySymbol}${kpi.revenue.toFixed(0)}`, icon: Truck },
          { label: "Pending Bills", value: bills.length, icon: Wallet },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border p-5"
            style={{
              background: "var(--stitch-surface-container)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <div className="flex items-center justify-between mb-2">
              <p
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--stitch-on-surface-variant)" }}
              >
                {card.label}
              </p>
              <card.icon className="w-4 h-4" style={{ color: "var(--stitch-primary)" }} />
            </div>
            <p
              className="text-2xl font-bold"
              style={{ color: "var(--stitch-on-surface)", fontFamily: "var(--font-playfair)" }}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Orders Column */}
        <div className="xl:col-span-2 space-y-4">
          {/* Filter bar */}
          <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
            {FILTERS.map((f) => {
              const count = f.key === "all" ? orders.length : orders.filter((o) => o.status === f.key).length;
              return (
                <button
                  key={f.key}
                  onClick={() => setFilter(f.key)}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-colors shrink-0 cursor-pointer"
                  style={{
                    background: filter === f.key ? "var(--stitch-primary)" : "var(--stitch-surface-container)",
                    color: filter === f.key ? "var(--stitch-on-primary)" : "var(--stitch-on-surface-variant)",
                  }}
                >
                  {f.label}
                  {count > 0 && (
                    <span
                      className="px-1.5 py-0.5 rounded-full text-xs"
                      style={{
                        background:
                          filter === f.key ? "rgba(255,255,255,0.3)" : "var(--stitch-surface-container-high)",
                        color: filter === f.key ? "white" : "var(--stitch-on-surface)",
                      }}
                    >
                      {count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Order cards */}
          {filtered.length === 0 ? (
            <div
              className="rounded-2xl border p-10 text-center"
              style={{
                background: "var(--stitch-surface-container)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            >
              <CheckCircle className="w-10 h-10 mx-auto mb-3" style={{ color: "var(--stitch-tertiary)" }} />
              <p className="text-sm" style={{ color: "var(--stitch-on-surface-variant)" }}>
                No orders in this category
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filtered.map((order) => {
                const linkedBill = bills.find((b) =>
                  (b.orderIds || []).includes(order._id)
                );
                return (
                  <OrderCard
                    key={order._id}
                    order={order}
                    linkedBill={linkedBill}
                    currencySymbol={currencySymbol}
                    onStatusChange={handleStatusChange}
                    onBillCreated={handleBillCreated}
                    onNotify={notify}
                  />
                );
              })}
            </div>
          )}
        </div>

        {/* Floor Grid */}
        <div
          className="rounded-2xl border p-5"
          style={{
            background: "var(--stitch-surface-container-low)",
            borderColor: "var(--stitch-outline-variant)",
          }}
        >
          <h2
            className="text-base font-bold mb-4"
            style={{ color: "var(--stitch-on-surface)", fontFamily: "var(--font-playfair)" }}
          >
            Floor Status
          </h2>
          <div className="grid grid-cols-4 gap-2">
            {tables.slice(0, 24).map((table) => {
              const { bg, color } = tableStatusColor(table.status);
              return (
                <div
                  key={table._id}
                  className="aspect-square rounded-xl flex flex-col items-center justify-center text-xs font-bold"
                  style={{ background: bg, color }}
                >
                  <span>{table.number}</span>
                </div>
              );
            })}
          </div>
          {/* Legend */}
          <div className="mt-4 space-y-1.5">
            {[
              { status: "available", label: "Available" },
              { status: "occupied", label: "Occupied" },
              { status: "dirty", label: "Action Needed / Dirty" },
            ].map(({ status, label }) => {
              const { bg } = tableStatusColor(status);
              return (
                <div key={status} className="flex items-center gap-2 text-xs">
                  <div className="w-3 h-3 rounded-sm" style={{ background: bg }} />
                  <span style={{ color: "var(--stitch-on-surface-variant)" }}>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Reject Payment Claim Modal */}
      {rejectingBill && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleQuickReject}
            className="bg-white rounded-2xl max-w-md w-full p-5 space-y-4 shadow-xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold" style={{ fontFamily: "var(--font-playfair)" }}>
                Reject Payment Claim · Table {rejectingBill.tableNumber}
              </h3>
              <button
                type="button"
                onClick={() => setRejectingBill(null)}
                className="p-1 text-stone-500 hover:text-stone-900 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-xs text-stone-600">
              Bill {rejectingBill.billNumber || rejectingBill._id.slice(-6)} · UTR:{" "}
              <span className="font-mono font-semibold">{rejectingBill.customerUtr}</span>
            </p>
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Reason for Customer (required)
              </label>
              <textarea
                required
                rows={3}
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Transaction not reflected in bank statement yet. Please verify UTR or check with waiter."
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-orange-600"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectingBill(null)}
                className="px-4 py-2 rounded-xl text-xs font-semibold border border-stone-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={billActionId === rejectingBill._id || !rejectReason.trim()}
                className="px-4 py-2 rounded-xl text-xs font-bold bg-red-600 text-white disabled:opacity-50 cursor-pointer"
              >
                {billActionId === rejectingBill._id ? "Saving…" : "Confirm Payment Not Received"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
