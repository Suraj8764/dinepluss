"use client";

import { useState, useCallback } from "react";
import { Bell, CheckCircle, Clock, Mic, Utensils } from "lucide-react";
import { useStaffLive } from "@/lib/use-staff-live";

interface WaiterOrder {
  _id: string;
  tableNumber: string;
  items: { name: string; quantity: number }[];
  total: number;
  updatedAt: string;
}

interface ServiceReq {
  _id: string;
  tableNumber: string;
  type: string;
  message?: string;
  source?: "voice" | "tap";
  transcript?: string;
  requestCount?: number;
  status?: "active" | "acknowledged" | "in_progress" | "resolved" | "rejected";
  audioPublicId?: string;
  adminResponse?: string;
  createdAt: string;
}

interface WaiterViewProps {
  readyOrders: WaiterOrder[];
  serviceRequests: ServiceReq[];
  currencySymbol?: string;
  restaurantName: string;
}

function timeAgo(iso: string) {
  const diff = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (diff < 60) return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  return `${Math.floor(diff / 3600)}h ago`;
}

const REQUEST_ICONS: Record<string, string> = {
  waiter: "🛎️",
  water: "💧",
  bill: "🧾",
  sommelier: "🍷",
  turnover_clean: "🧹",
  custom: "📝",
};

export default function WaiterView({ readyOrders: initial, serviceRequests: initialReqs, currencySymbol = "₹", restaurantName }: WaiterViewProps) {
  const [orders, setOrders] = useState<WaiterOrder[]>(initial);
  const [requests, setRequests] = useState<ServiceReq[]>(initialReqs);
  const [serviceError, setServiceError] = useState<string | null>(null);
  const [prevInitial, setPrevInitial] = useState(initial);
  const [prevInitialReqs, setPrevInitialReqs] = useState(initialReqs);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setOrders(initial);
  }
  if (initialReqs !== prevInitialReqs) {
    setPrevInitialReqs(initialReqs);
    setRequests(initialReqs);
  }
  useStaffLive({ chimeOn: ["waiter:ready", "service:requested"] });

  const confirmServed = useCallback(async (orderId: string) => {
    await fetch(`/api/orders/${orderId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "served" }),
    });
    setOrders((prev) => prev.filter((o) => o._id !== orderId));
  }, []);

  const updateRequest = useCallback(async (
    reqId: string,
    status: "acknowledged" | "in_progress" | "resolved" | "rejected",
    adminResponse?: string
  ) => {
    try {
      const response = await fetch(`/api/service-requests/${reqId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, adminResponse }),
      });
      if (!response.ok) {
        setServiceError("Could not update this service request. Please try again.");
        return;
      }
      setServiceError(null);
      if (status === "resolved") {
        setRequests((prev) => prev.filter((r) => r._id !== reqId));
      } else {
        setRequests((prev) => prev.map((r) => r._id === reqId ? { ...r, status } : r));
      }
    } catch {
      setServiceError("Connection problem updating this service request.");
    }
  }, []);

  return (
    <div className="min-h-screen p-4 max-w-2xl mx-auto space-y-6" style={{ background: "var(--stitch-surface)" }}>
      {/* Header */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{ fontFamily: "var(--font-playfair)", color: "var(--stitch-on-surface)" }}
          >
            Waiter Station
          </h1>
          <p className="text-sm" style={{ color: "var(--stitch-on-surface-variant)" }}>
            {restaurantName}
          </p>
        </div>
        <div className="flex gap-3">
          <span
            className="px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ background: "var(--stitch-primary-container)", color: "var(--stitch-primary)" }}
          >
            {orders.length} Ready
          </span>
          <span
            className="px-3 py-1.5 rounded-full text-xs font-semibold"
            style={{ background: "var(--stitch-error-container)", color: "var(--stitch-error)" }}
          >
            {requests.length} Requests
          </span>
        </div>
      </div>

      {/* Service Requests */}
      {requests.length > 0 && (
        <section>
          <h2
            className="text-sm font-bold uppercase tracking-widest mb-3 flex items-center gap-2"
            style={{ color: "var(--stitch-error)" }}
          >
            <Bell className="w-4 h-4" /> Service Requests
          </h2>
          <div className="space-y-2">
            {serviceError && (
              <p role="alert" className="rounded-xl px-3 py-2 text-sm" style={{ background: "var(--stitch-error-container)", color: "var(--stitch-error)" }}>
                {serviceError}
              </p>
            )}
            {requests.map((req) => (
              <div
                key={req._id}
                className="rounded-2xl border p-4 flex items-center justify-between gap-3"
                style={{
                  background: "var(--stitch-error-container)",
                  borderColor: "var(--stitch-error)",
                }}
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">{REQUEST_ICONS[req.type] ?? "🛎️"}</span>
                  <div>
                    <p className="text-sm font-semibold" style={{ color: "var(--stitch-on-surface)" }}>
                      Table {req.tableNumber} · {req.type.replace("_", " ")}
                      {(req.requestCount ?? 1) > 1 ? ` x${req.requestCount}` : ""}
                    </p>
                    {req.source === "voice" && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide" style={{ color: "var(--stitch-primary)" }}>
                        <Mic className="h-3 w-3" /> Voice
                      </span>
                    )}
                    {req.type === "custom" && (req.transcript || req.message) && (
                      <p className="text-xs" style={{ color: "var(--stitch-on-surface-variant)" }}>
                        “{req.transcript || req.message}”
                      </p>
                    )}
                    {req.status === "acknowledged" && (
                      <p className="text-xs font-semibold" style={{ color: "var(--stitch-primary)" }}>
                        On the way
                      </p>
                    )}
                    {req.message && !(req.type === "custom" && req.source === "voice") && (
                      <p className="text-xs" style={{ color: "var(--stitch-on-surface-variant)" }}>
                        {req.message}
                      </p>
                    )}
                    <p className="text-xs" style={{ color: "var(--stitch-on-surface-variant)" }}>
                      <Clock className="w-3 h-3 inline mr-1" />
                      {timeAgo(req.createdAt)}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                  {req.audioPublicId && (
                    <button
                      onClick={async () => {
                        const response = await fetch(`/api/service-requests/${req._id}/audio`, { cache: "no-store" });
                        const data = await response.json() as { url?: string };
                        if (response.ok && data.url) {
                          const audio = new Audio(data.url);
                          await audio.play().catch(() => setServiceError("Could not play this voice recording."));
                        } else {
                          setServiceError("Voice recording is unavailable.");
                        }
                      }}
                      className="px-3 py-1.5 rounded-xl text-xs font-semibold border"
                    >
                      <Mic className="inline h-3 w-3 mr-1" /> Play voice
                    </button>
                  )}
                  {req.status === "active" && (
                    <button onClick={() => void updateRequest(req._id, "acknowledged", "Your request has been accepted. Our staff will assist you shortly.")} className="px-3 py-1.5 rounded-xl text-xs font-semibold" style={{ background: "var(--stitch-secondary-container)", color: "var(--stitch-on-secondary-container)" }}>Accept</button>
                  )}
                  {req.status === "acknowledged" && (
                    <button onClick={() => void updateRequest(req._id, "in_progress", "A staff member is attending to your request.")} className="px-3 py-1.5 rounded-xl text-xs font-semibold border">In progress</button>
                  )}
                  {req.status !== "resolved" && req.status !== "rejected" && (
                    <button onClick={() => void updateRequest(req._id, "resolved", "Your request is completed.")} className="px-3 py-1.5 rounded-xl text-xs font-semibold" style={{ background: "var(--stitch-primary)", color: "var(--stitch-on-primary)" }}>Complete</button>
                  )}
                  {req.status !== "resolved" && req.status !== "rejected" && (
                    <button onClick={() => void updateRequest(req._id, "rejected", "We could not complete this request. Please speak with staff.")} className="px-3 py-1.5 rounded-xl text-xs font-semibold border text-error">Reject</button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Ready Orders */}
      <section>
        <h2
          className="text-sm font-bold uppercase tracking-widest mb-3 flex items-center gap-2"
          style={{ color: "var(--stitch-tertiary)" }}
        >
          <Utensils className="w-4 h-4" /> Ready to Serve
        </h2>
        {orders.length === 0 ? (
          <div
            className="rounded-2xl border p-10 text-center"
            style={{ background: "var(--stitch-surface-container)", borderColor: "var(--stitch-outline-variant)" }}
          >
            <CheckCircle className="w-10 h-10 mx-auto mb-3" style={{ color: "var(--stitch-tertiary)" }} />
            <p className="text-sm" style={{ color: "var(--stitch-on-surface-variant)" }}>
              No orders ready to serve
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {orders.map((order) => (
              <div
                key={order._id}
                className="rounded-2xl border p-5"
                style={{
                  background: "var(--stitch-surface-container-low)",
                  borderColor: "var(--stitch-tertiary)",
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <span
                    className="text-xl font-bold"
                    style={{ color: "var(--stitch-on-surface)", fontFamily: "var(--font-playfair)" }}
                  >
                    Table {order.tableNumber}
                  </span>
                  <span className="text-sm font-semibold" style={{ color: "var(--stitch-primary)" }}>
                    {currencySymbol}{order.total?.toFixed(2)}
                  </span>
                </div>
                <ul className="space-y-1 mb-4">
                  {order.items.slice(0, 4).map((item, i) => (
                    <li key={i} className="text-sm" style={{ color: "var(--stitch-on-surface-variant)" }}>
                      {item.quantity}× {item.name}
                    </li>
                  ))}
                  {order.items.length > 4 && (
                    <li className="text-xs" style={{ color: "var(--stitch-on-surface-variant)" }}>
                      +{order.items.length - 4} more items
                    </li>
                  )}
                </ul>
                <div className="flex gap-2">
                  <button
                    onClick={() => confirmServed(order._id)}
                    className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                    style={{ background: "var(--stitch-tertiary)", color: "var(--stitch-on-primary)" }}
                  >
                    ✓ Confirm Served
                  </button>
                </div>
                <p className="text-xs mt-2" style={{ color: "var(--stitch-on-surface-variant)" }}>
                  Ready {timeAgo(order.updatedAt)}
                </p>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
