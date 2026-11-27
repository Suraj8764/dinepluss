"use client";

import { useState, useCallback } from "react";
import { Clock, CheckCircle, ChefHat, Bell, Truck, AlertTriangle } from "lucide-react";
import { useStaffLive } from "@/lib/use-staff-live";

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
  tableNumber: string;
  status: OrderStatus;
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
  createdAt: string;
}

interface DashboardProps {
  orders: DashboardOrder[];
  tables: DashboardTable[];
  serviceRequests: DashboardServiceReq[];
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
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

function OrderCard({
  order,
  currencySymbol,
  onStatusChange,
}: {
  order: DashboardOrder;
  currencySymbol: string;
  onStatusChange: (id: string, status: OrderStatus) => void;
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

  async function markPaid(method: "cash" | "upi" = "cash") {
    setLoading(true);
    try {
      const res = await fetch(`/api/orders/${order._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentStatus: "paid", paymentMethod: method }),
      });
      if (res.ok) onStatusChange(order._id, "completed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div
      className="rounded-2xl border p-5 flex flex-col gap-4"
      style={{
        background: "var(--stitch-surface-container-low)",
        borderColor: "var(--stitch-outline-variant)",
      }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 mb-1">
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
          <div className="flex items-center gap-2">
            <span
              className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold"
              style={{ background: cfg.bg, color: cfg.color }}
            >
              {cfg.label}
            </span>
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
          <div className="flex gap-2">
            <button
              onClick={() => markPaid("cash")}
              disabled={loading}
              className="flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold border cursor-pointer hover:bg-surface-container transition-colors"
              style={{
                borderColor: "var(--stitch-outline-variant)",
                color: "var(--stitch-on-surface)",
                background: "var(--stitch-surface-container-lowest)",
              }}
              title="Record cash received and close order"
            >
              💵 Cash Paid
            </button>
            <button
              onClick={() => markPaid("upi")}
              disabled={loading}
              className="flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold border cursor-pointer hover:bg-surface-container transition-colors"
              style={{
                borderColor: "var(--stitch-outline-variant)",
                color: "var(--stitch-on-surface)",
                background: "var(--stitch-surface-container-lowest)",
              }}
              title="Record Counter UPI received and close order"
            >
              📱 UPI Paid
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
  currencySymbol = "₹",
  session,
}: DashboardProps) {
  const [orders, setOrders] = useState<DashboardOrder[]>(initialOrders);
  // Re-sync local state whenever the server component delivers fresh data (realtime refresh).
  const [prevInitialOrders, setPrevInitialOrders] = useState(initialOrders);
  if (initialOrders !== prevInitialOrders) {
    setPrevInitialOrders(initialOrders);
    setOrders(initialOrders);
  }
  useStaffLive({ chimeOn: ["order:new"] });
  const serviceReqs = initialReqs;
  const [filter, setFilter] = useState<FilterKey>("all");

  const handleStatusChange = useCallback((id: string, status: OrderStatus) => {
    setOrders((prev) => prev.map((o) => (o._id === id ? { ...o, status } : o)));
  }, []);

  const filtered = filter === "all" ? orders : orders.filter((o) => o.status === filter);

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
      <div className="flex items-center justify-between">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-playfair)", color: "var(--stitch-on-surface)" }}
          >
            Live Orders — Active Floor
          </h1>
          <p className="text-sm mt-0.5" style={{ color: "var(--stitch-on-surface-variant)" }}>
            {session.restaurantName} · Dinner Service
          </p>
        </div>
        <span
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
          style={{ background: "var(--stitch-tertiary-container)", color: "var(--stitch-tertiary)" }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
          Live
        </span>
      </div>

      {/* Service Requests Banner */}
      {serviceReqs.length > 0 && (
        <div
          className="rounded-2xl border p-4 space-y-2"
          style={{ background: "var(--stitch-error-container)", borderColor: "var(--stitch-error)" }}
        >
          <p className="text-sm font-bold flex items-center gap-2" style={{ color: "var(--stitch-error)" }}>
            <AlertTriangle className="w-4 h-4" />
            {serviceReqs.length} Service Request{serviceReqs.length > 1 ? "s" : ""}
          </p>
          <div className="flex flex-wrap gap-2">
            {serviceReqs.map((r) => (
              <span
                key={r._id}
                className="px-3 py-1 rounded-full text-xs font-semibold"
                style={{ background: "var(--stitch-on-error)", color: "var(--stitch-error)" }}
              >
                Table {r.tableNumber} · {r.type.replace("_", " ")}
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
          { label: "Service Requests", value: serviceReqs.length, icon: AlertTriangle },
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
                  className="flex items-center gap-1.5 px-4 py-2 rounded-full text-sm font-semibold whitespace-nowrap transition-colors shrink-0"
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
              {filtered.map((order) => (
                <OrderCard
                  key={order._id}
                  order={order}
                  currencySymbol={currencySymbol}
                  onStatusChange={handleStatusChange}
                />
              ))}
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
    </div>
  );
}
