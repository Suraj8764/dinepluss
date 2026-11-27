"use client";

import { useState, useCallback } from "react";
import { Clock, ChefHat, CheckCircle } from "lucide-react";
import { useStaffLive } from "@/lib/use-staff-live";

interface OrderItem {
  name: string;
  quantity: number;
  prepStatus?: string;
  specialInstructions?: string;
  customizations?: { label: string; choice: string }[];
}

interface KitchenOrder {
  _id: string;
  orderNumber?: string;
  tableNumber: string;
  status: string;
  items: OrderItem[];
  createdAt: string;
  guestName?: string;
}

interface KitchenDisplayProps {
  orders: KitchenOrder[];
  restaurantName: string;
}

function elapsed(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  const mins = Math.floor(diff / 60);
  const urgent = mins > 15;
  return { label: `${mins}:${String(diff % 60).padStart(2, "0")}`, urgent };
}

export default function KitchenDisplay({ orders: initialOrders, restaurantName }: KitchenDisplayProps) {
  const [orders, setOrders] = useState<KitchenOrder[]>(initialOrders);
  const [prevInitialOrders, setPrevInitialOrders] = useState(initialOrders);
  if (initialOrders !== prevInitialOrders) {
    setPrevInitialOrders(initialOrders);
    setOrders(initialOrders);
  }
  useStaffLive({ chimeOn: ["order:new"], pollMs: 10000 });

  const advance = useCallback(async (orderId: string, currentStatus: string) => {
    const nextStatus =
      currentStatus === "pending" ? "accepted" : currentStatus === "accepted" ? "preparing" : "ready";
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      if (nextStatus === "ready") {
        setOrders((prev) => prev.filter((o) => o._id !== orderId));
      } else {
        setOrders((prev) =>
          prev.map((o) => (o._id === orderId ? { ...o, status: nextStatus } : o))
        );
      }
    }
  }, []);

  const reject = useCallback(async (orderId: string) => {
    const res = await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "rejected", rejectionReason: "Rejected by kitchen" }),
    });
    if (res.ok) setOrders((prev) => prev.filter((o) => o._id !== orderId));
  }, []);

  return (
    <div
      className="min-h-screen p-4"
      style={{ background: "var(--stitch-surface)" }}
    >
      {/* Header */}
      <div
        className="rounded-2xl border p-4 mb-6 flex items-center justify-between"
        style={{
          background: "var(--stitch-surface-container-low)",
          borderColor: "var(--stitch-outline-variant)",
        }}
      >
        <div className="flex items-center gap-3">
          <ChefHat className="w-6 h-6" style={{ color: "var(--stitch-primary)" }} />
          <div>
            <h1
              className="text-xl font-bold"
              style={{ fontFamily: "var(--font-playfair)", color: "var(--stitch-on-surface)" }}
            >
              Kitchen Display
            </h1>
            <p className="text-xs" style={{ color: "var(--stitch-on-surface-variant)" }}>
              {restaurantName} · {orders.length} active ticket{orders.length !== 1 ? "s" : ""}
            </p>
          </div>
        </div>
        <span
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold"
          style={{ background: "var(--stitch-tertiary-container)", color: "var(--stitch-tertiary)" }}
        >
          <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse" />
          Live
        </span>
      </div>

      {orders.length === 0 ? (
        <div
          className="rounded-2xl border p-16 text-center"
          style={{ background: "var(--stitch-surface-container)", borderColor: "var(--stitch-outline-variant)" }}
        >
          <CheckCircle className="w-12 h-12 mx-auto mb-4" style={{ color: "var(--stitch-tertiary)" }} />
          <p className="text-lg font-semibold" style={{ color: "var(--stitch-on-surface)" }}>
            All caught up!
          </p>
          <p className="text-sm mt-1" style={{ color: "var(--stitch-on-surface-variant)" }}>
            No tickets in the queue
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {orders.map((order) => {
            const { label: timer, urgent } = elapsed(order.createdAt);
            const isPreparing = order.status === "preparing";

            return (
              <div
                key={order._id}
                className="rounded-2xl border overflow-hidden"
                style={{
                  background: "var(--stitch-surface-container-low)",
                  borderColor: urgent ? "var(--stitch-error)" : "var(--stitch-outline-variant)",
                }}
              >
                {/* Ticket header */}
                <div
                  className="px-5 py-3 flex items-center justify-between border-b"
                  style={{
                    background: isPreparing ? "var(--stitch-primary-container)" : "var(--stitch-surface-container)",
                    borderColor: "var(--stitch-outline-variant)",
                  }}
                >
                  <div>
                    <span
                      className="text-lg font-bold"
                      style={{ color: isPreparing ? "var(--stitch-on-primary-container)" : "var(--stitch-on-surface)", fontFamily: "var(--font-playfair)" }}
                    >
                      Table {order.tableNumber}
                    </span>
                    {order.orderNumber && (
                      <span className="text-xs font-mono ml-2 opacity-80">
                        {order.orderNumber}
                      </span>
                    )}
                    {order.guestName && (
                      <span className="text-xs ml-2" style={{ color: "var(--stitch-on-surface-variant)" }}>
                        {order.guestName}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className="text-sm font-mono font-bold"
                      style={{ color: urgent ? "var(--stitch-error)" : "var(--stitch-on-surface-variant)" }}
                    >
                      <Clock className="w-3.5 h-3.5 inline mr-1" />
                      {timer}
                    </span>
                    <span
                      className="px-2.5 py-0.5 rounded-full text-xs font-semibold"
                      style={{
                        background: isPreparing ? "var(--stitch-primary)" : "var(--stitch-surface-container-high)",
                        color: isPreparing ? "var(--stitch-on-primary)" : "var(--stitch-on-surface-variant)",
                      }}
                    >
                      {order.status === "pending" ? "New" : isPreparing ? "Preparing" : "Accepted"}
                    </span>
                  </div>
                </div>

                {/* Items */}
                <div className="p-4 space-y-3">
                  {order.items.map((item, i) => (
                    <div key={i} className="flex items-start gap-3">
                      <span
                        className="w-6 h-6 rounded-lg flex items-center justify-center text-xs font-bold shrink-0 mt-0.5"
                        style={{ background: "var(--stitch-primary)", color: "var(--stitch-on-primary)" }}
                      >
                        {item.quantity}
                      </span>
                      <div className="flex-1">
                        <p className="text-sm font-semibold" style={{ color: "var(--stitch-on-surface)" }}>
                          {item.name}
                        </p>
                        {item.customizations?.map((c, ci) => (
                          <p key={ci} className="text-xs" style={{ color: "var(--stitch-on-surface-variant)" }}>
                            {c.label}: {c.choice}
                          </p>
                        ))}
                        {item.specialInstructions && (
                          <p className="text-xs italic mt-0.5" style={{ color: "var(--stitch-primary)" }}>
                            {item.specialInstructions}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                {/* Action */}
                <div className="px-4 pb-4 flex gap-2">
                  <button
                    onClick={() => advance(order._id, order.status)}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold transition-opacity cursor-pointer"
                    style={{
                      background: isPreparing ? "var(--stitch-tertiary)" : "var(--stitch-primary)",
                      color: "var(--stitch-on-primary)",
                    }}
                  >
                    {order.status === "pending"
                      ? "Accept Order"
                      : isPreparing
                        ? "✓ Mark Ready for Runner"
                        : "Start Cooking"}
                  </button>
                  {order.status === "pending" && (
                    <button
                      onClick={() => reject(order._id)}
                      className="px-4 py-2.5 rounded-xl text-sm font-semibold cursor-pointer"
                      style={{ background: "var(--stitch-error-container)", color: "var(--stitch-error)" }}
                    >
                      Reject
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
