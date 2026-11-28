"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  BellRing,
  CheckCircle2,
  Clock,
  Eye,
  History,
  ReceiptText,
  RefreshCw,
  Settings,
  Wallet,
  X,
  XCircle,
} from "lucide-react";
import { useStaffLive } from "@/lib/use-staff-live";
import type { BillDTO, BillStatus, OrderDTO } from "@/types/platform";

interface PaymentsDeskProps {
  initialBills: BillDTO[];
  initialNotRequestedOrders: OrderDTO[];
  initialUpiConfigured: boolean;
  currencySymbol: string;
  restaurantName: string;
  serverTime: string;
}

type FilterKey = "ALL" | BillStatus;

const STATUS_BADGES: Record<
  BillStatus,
  { label: string; bg: string; color: string }
> = {
  NOT_REQUESTED: {
    label: "NOT REQUESTED",
    bg: "#f0ede9",
    color: "#594139",
  },
  PAYMENT_REQUESTED: {
    label: "PAYMENT REQUESTED",
    bg: "#ffdea0",
    color: "#5c4301",
  },
  CUSTOMER_CLAIMED_PAID: {
    label: "CUSTOMER CLAIMED PAID",
    bg: "#ffdbcf",
    color: "#a43600",
  },
  PAYMENT_REJECTED: {
    label: "PAYMENT REJECTED",
    bg: "#ffdad6",
    color: "#ba1a1a",
  },
  PAID: {
    label: "PAID",
    bg: "#bceecb",
    color: "#1d442d",
  },
  CANCELLED: {
    label: "CANCELLED",
    bg: "#e5e2dd",
    color: "#615a54",
  },
};

export default function PaymentsDesk({
  initialBills,
  initialNotRequestedOrders,
  initialUpiConfigured,
  currencySymbol,
  restaurantName,
  serverTime: initialServerTime,
}: PaymentsDeskProps) {
  const [bills, setBills] = useState<BillDTO[]>(initialBills);
  const [openOrders, setOpenOrders] = useState<OrderDTO[]>(
    initialNotRequestedOrders
  );
  const [upiConfigured, setUpiConfigured] = useState(initialUpiConfigured);
  const [filter, setFilter] = useState<FilterKey>("ALL");
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [rejectModalBill, setRejectModalBill] = useState<BillDTO | null>(null);
  const [rejectReason, setRejectReason] = useState(
    "Payment not yet credited in restaurant UPI app"
  );
  const [previewImg, setPreviewImg] = useState<string | null>(null);
  const [historyBill, setHistoryBill] = useState<BillDTO | null>(null);
  const [clockTick, setClockTick] = useState(() => Date.parse(initialServerTime));

  useStaffLive({ chimeOn: ["bill:updated", "order:new"] });

  const refreshData = useCallback(async () => {
    try {
      const res = await fetch("/api/bills");
      if (!res.ok) return;
      const data = await res.json();
      setBills(data.bills ?? []);
      setOpenOrders(data.notRequestedOrders ?? []);
      if (typeof data.upiConfigured === "boolean") {
        setUpiConfigured(data.upiConfigured);
      }
      if (data.serverTime) setClockTick(Date.parse(data.serverTime));
    } catch {
      // ignore transient poll error
    }
  }, []);

  // Re-sync local state when server component delivers fresh initial props
  const [prevInitialBills, setPrevInitialBills] = useState(initialBills);
  if (initialBills !== prevInitialBills) {
    setPrevInitialBills(initialBills);
    setBills(initialBills);
    setOpenOrders(initialNotRequestedOrders);
    setUpiConfigured(initialUpiConfigured);
  }

  useEffect(() => {
    const id = setInterval(() => {
      setClockTick((t) => t + 1000);
    }, 1000);
    return () => clearInterval(id);
  }, []);

  async function handleRequestBill(orderId: string) {
    setLoadingId(orderId);
    setFeedbackBanner(null);
    try {
      const res = await fetch("/api/bills/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({
          type: "err",
          text: data.error || "Failed to request bill",
        });
        return;
      }
      setFeedbackBanner({
        type: "ok",
        text: `Bill ${data.bill?.billNumber ?? ""} requested and pushed to customer's table screen`,
      });
      await refreshData();
    } catch {
      setFeedbackBanner({ type: "err", text: "Network error requesting bill" });
    } finally {
      setLoadingId(null);
    }
  }

  async function handleBillAction(
    billId: string,
    action: "mark_paid" | "reject" | "remind" | "cancel",
    extra?: { reason?: string; method?: "upi" | "cash" | "card_terminal" }
  ) {
    setLoadingId(billId);
    setFeedbackBanner(null);
    try {
      const res = await fetch(`/api/bills/${billId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ...extra }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedbackBanner({
          type: "err",
          text: data.error || "Action failed",
        });
        return;
      }
      setRejectModalBill(null);
      setFeedbackBanner({
        type: "ok",
        text:
          action === "mark_paid"
            ? `Payment verified for ${data.bill?.billNumber || "bill"}`
            : action === "reject"
            ? "Payment claim rejected and customer notified"
            : action === "remind"
            ? "Payment reminder resent to table"
            : "Bill request cancelled",
      });
      await refreshData();
    } catch {
      setFeedbackBanner({ type: "err", text: "Network error performing action" });
    } finally {
      setLoadingId(null);
    }
  }

  const counts = {
    ALL: bills.length + openOrders.length,
    NOT_REQUESTED: openOrders.length,
    PAYMENT_REQUESTED: bills.filter(
      (b) => b.billStatus === "PAYMENT_REQUESTED"
    ).length,
    CUSTOMER_CLAIMED_PAID: bills.filter(
      (b) => b.billStatus === "CUSTOMER_CLAIMED_PAID"
    ).length,
    PAYMENT_REJECTED: bills.filter(
      (b) => b.billStatus === "PAYMENT_REJECTED"
    ).length,
    PAID: bills.filter((b) => b.billStatus === "PAID").length,
    CANCELLED: bills.filter((b) => b.billStatus === "CANCELLED").length,
  };

  const claimedBills = bills.filter(
    (b) => b.billStatus === "CUSTOMER_CLAIMED_PAID"
  );
  const visibleBills =
    filter === "NOT_REQUESTED"
      ? []
      : filter === "ALL"
      ? bills
      : bills.filter((b) => b.billStatus === filter);
  const visibleOpenOrders =
    filter === "ALL" || filter === "NOT_REQUESTED" ? openOrders : [];

  return (
    <div
      className="p-6 max-w-7xl mx-auto space-y-6"
      style={{ background: "var(--stitch-surface)" }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{
              fontFamily: "var(--font-playfair)",
              color: "var(--stitch-on-surface)",
            }}
          >
            Payments &amp; Manual UPI Verification
          </h1>
          <p
            className="text-sm mt-0.5"
            style={{ color: "var(--stitch-on-surface-variant)" }}
          >
            {restaurantName} · Request customer bills and manually verify UPI / UTR receipts
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/settings"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border"
            style={{
              borderColor: "var(--stitch-outline-variant)",
              background: "var(--stitch-surface-container-lowest)",
              color: "var(--stitch-on-surface)",
            }}
          >
            <Settings className="w-4 h-4" />
            UPI Settings
          </Link>
          <button
            type="button"
            onClick={refreshData}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            style={{
              background: "var(--stitch-primary)",
              color: "var(--stitch-on-primary)",
            }}
          >
            <RefreshCw className="w-4 h-4" />
            Refresh
          </button>
        </div>
      </div>

      {!upiConfigured && (
        <div
          className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3"
          style={{
            background: "var(--stitch-error-container)",
            borderColor: "var(--stitch-error)",
            color: "var(--stitch-error)",
          }}
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            <AlertTriangle className="w-5 h-5 shrink-0" />
            <span>
              Restaurant UPI ID / QR code is not configured yet. Set it up in Settings so customers see your UPI QR when you request a bill.
            </span>
          </div>
          <Link
            href="/admin/settings"
            className="px-4 py-2 rounded-full text-xs font-bold"
            style={{ background: "#ba1a1a", color: "#fff" }}
          >
            Configure UPI Now
          </Link>
        </div>
      )}

      {feedbackBanner && (
        <div
          className="rounded-xl border p-3.5 text-sm font-medium flex items-center justify-between"
          style={{
            background:
              feedbackBanner.type === "ok"
                ? "#bceecb"
                : "var(--stitch-error-container)",
            color:
              feedbackBanner.type === "ok" ? "#1d442d" : "var(--stitch-error)",
          }}
        >
          <span>{feedbackBanner.text}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            className="p-1 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Prominent Claims Pending Verification */}
      {claimedBills.length > 0 && (
        <section
          className="rounded-2xl border p-5 space-y-3"
          style={{
            background: "#fff5f0",
            borderColor: "#c94a12",
          }}
        >
          <div className="flex items-center gap-2">
            <BellRing className="w-5 h-5 text-[#c94a12] animate-bounce" />
            <h2 className="text-base font-bold text-[#a43600]">
              {claimedBills.length} Customer UPI Claim
              {claimedBills.length > 1 ? "s" : ""} Awaiting Manual Verification
            </h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {claimedBills.map((bill) => (
              <div
                key={bill._id}
                className="rounded-xl bg-white p-4 border border-[#e1bfb4] flex flex-col gap-3 shadow-xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="font-bold text-sm text-[#1c1c19]">
                      Table {bill.tableNumber} · {bill.billNumber || bill._id.slice(-6)}
                    </p>
                    <p className="text-xs text-[#594139] mt-0.5">
                      UTR: <span className="font-mono font-bold">{bill.customerUtr || bill.transactionRef}</span>
                    </p>
                    {bill.claimedPaidAt && (
                      <p className="text-[11px] text-[#594139]">
                        Submitted {new Date(bill.claimedPaidAt).toLocaleTimeString()}
                      </p>
                    )}
                  </div>
                  <span className="text-lg font-bold text-[#a43600]">
                    {currencySymbol}
                    {bill.totalAmount.toFixed(2)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {bill.customerScreenshotUrl && (
                    <button
                      type="button"
                      onClick={() => setPreviewImg(bill.customerScreenshotUrl!)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold border border-[#e1bfb4] flex items-center gap-1 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Proof
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={loadingId === bill._id}
                    onClick={() =>
                      handleBillAction(bill._id, "mark_paid", { method: "upi" })
                    }
                    className="flex-1 py-2 px-3 rounded-xl text-xs font-bold text-white bg-[#1e7e4e] hover:opacity-90 cursor-pointer disabled:opacity-50"
                  >
                    ✓ Verify &amp; Mark as Paid
                  </button>
                  <button
                    type="button"
                    disabled={loadingId === bill._id}
                    onClick={() => setRejectModalBill(bill)}
                    className="py-2 px-3 rounded-xl text-xs font-bold bg-[#ffdad6] text-[#ba1a1a] cursor-pointer disabled:opacity-50"
                  >
                    Not Received
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* KPI Bento */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: "Ready to Request Bill",
            value: counts.NOT_REQUESTED,
            icon: ReceiptText,
          },
          {
            label: "Payment Requested",
            value: counts.PAYMENT_REQUESTED,
            icon: Clock,
          },
          {
            label: "Claims to Verify",
            value: counts.CUSTOMER_CLAIMED_PAID,
            icon: Wallet,
          },
          {
            label: "Verified Paid",
            value: counts.PAID,
            icon: CheckCircle2,
          },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-2xl border p-4"
            style={{
              background: "var(--stitch-surface-container-low)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <div className="flex items-center justify-between mb-1">
              <span
                className="text-xs font-semibold uppercase tracking-wider"
                style={{ color: "var(--stitch-on-surface-variant)" }}
              >
                {card.label}
              </span>
              <card.icon
                className="w-4 h-4"
                style={{ color: "var(--stitch-primary)" }}
              />
            </div>
            <p
              className="text-2xl font-bold"
              style={{
                color: "var(--stitch-on-surface)",
                fontFamily: "var(--font-playfair)",
              }}
            >
              {card.value}
            </p>
          </div>
        ))}
      </div>

      {/* Status Filter Pills */}
      <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
        {(
          [
            "ALL",
            "NOT_REQUESTED",
            "PAYMENT_REQUESTED",
            "CUSTOMER_CLAIMED_PAID",
            "PAYMENT_REJECTED",
            "PAID",
            "CANCELLED",
          ] as FilterKey[]
        ).map((key) => {
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className="px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              style={{
                background: active
                  ? "var(--stitch-primary)"
                  : "var(--stitch-surface-container)",
                color: active
                  ? "var(--stitch-on-primary)"
                  : "var(--stitch-on-surface-variant)",
              }}
            >
              {key.replace(/_/g, " ")} ({counts[key]})
            </button>
          );
        })}
      </div>

      {/* Unpaid Orders (NOT_REQUESTED) */}
      {visibleOpenOrders.length > 0 && (
        <section className="space-y-3">
          <h2
            className="text-sm font-bold uppercase tracking-wider"
            style={{ color: "var(--stitch-on-surface-variant)" }}
          >
            Open Table Orders Ready for Bill Request ({visibleOpenOrders.length})
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleOpenOrders.map((order) => (
              <div
                key={order._id}
                className="rounded-2xl border p-4 flex flex-col justify-between gap-3"
                style={{
                  background: "var(--stitch-surface-container-lowest)",
                  borderColor: "var(--stitch-outline-variant)",
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-base">
                        Table {order.tableNumber}
                      </span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-surface-container">
                        {order.orderNumber}
                      </span>
                    </div>
                    <span
                      className="inline-block mt-1 px-2 py-0.5 rounded-full text-[11px] font-semibold uppercase"
                      style={{
                        background: STATUS_BADGES.NOT_REQUESTED.bg,
                        color: STATUS_BADGES.NOT_REQUESTED.color,
                      }}
                    >
                      NOT_REQUESTED · Order {order.status}
                    </span>
                  </div>
                  <span
                    className="font-bold text-base"
                    style={{ color: "var(--stitch-primary)" }}
                  >
                    {currencySymbol}
                    {order.totalAmount.toFixed(2)}
                  </span>
                </div>

                <ul className="text-xs space-y-1 text-on-surface-variant">
                  {order.items.slice(0, 3).map((it, idx) => (
                    <li key={idx}>
                      {it.quantity}× {it.name}
                    </li>
                  ))}
                  {order.items.length > 3 && (
                    <li>+{order.items.length - 3} more items</li>
                  )}
                </ul>

                <button
                  type="button"
                  disabled={loadingId === order._id}
                  onClick={() => handleRequestBill(order._id)}
                  className="w-full py-2.5 rounded-xl text-xs font-bold cursor-pointer disabled:opacity-50"
                  style={{
                    background: "var(--stitch-primary)",
                    color: "var(--stitch-on-primary)",
                  }}
                >
                  {loadingId === order._id ? "Sending Bill…" : "Request Bill"}
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Bill Records Table */}
      <section className="space-y-3">
        <h2
          className="text-sm font-bold uppercase tracking-wider"
          style={{ color: "var(--stitch-on-surface-variant)" }}
        >
          Bills &amp; Verification Queue ({visibleBills.length})
        </h2>

        {visibleBills.length === 0 ? (
          <div
            className="rounded-2xl border p-10 text-center text-sm"
            style={{
              background: "var(--stitch-surface-container-low)",
              borderColor: "var(--stitch-outline-variant)",
              color: "var(--stitch-on-surface-variant)",
            }}
          >
            No bills match this status filter.
          </div>
        ) : (
          <div
            className="rounded-2xl border overflow-hidden"
            style={{
              background: "var(--stitch-surface-container-lowest)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr
                    className="text-xs uppercase tracking-wider border-b"
                    style={{
                      background: "var(--stitch-surface-container-low)",
                      borderColor: "var(--stitch-outline-variant)",
                      color: "var(--stitch-on-surface-variant)",
                    }}
                  >
                    <th className="py-3 px-4">Bill &amp; Table</th>
                    <th className="py-3 px-4">Amount</th>
                    <th className="py-3 px-4">Status &amp; Timer</th>
                    <th className="py-3 px-4">UTR / Proof</th>
                    <th className="py-3 px-4">Timestamps</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {visibleBills.map((bill) => {
                    const st = STATUS_BADGES[bill.billStatus] ?? STATUS_BADGES.PAID;
                    const expiresMs = bill.expiresAt
                      ? Date.parse(bill.expiresAt)
                      : 0;
                    const remainingSecs = Math.max(
                      0,
                      Math.floor((expiresMs - clockTick) / 1000)
                    );
                    const isExpired =
                      bill.billStatus === "PAYMENT_REQUESTED" &&
                      expiresMs > 0 &&
                      remainingSecs === 0;
                    const canVerify =
                      bill.billStatus === "PAYMENT_REQUESTED" ||
                      bill.billStatus === "CUSTOMER_CLAIMED_PAID" ||
                      bill.billStatus === "PAYMENT_REJECTED";

                    return (
                      <tr key={bill._id} className="hover:bg-surface-container-low/50">
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-bold">
                            Table {bill.tableNumber}
                          </div>
                          <div className="text-xs font-mono opacity-75">
                            {bill.billNumber || bill._id.slice(-8)}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 align-top font-bold">
                          {currencySymbol}
                          {bill.totalAmount.toFixed(2)}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <span
                            className="inline-block px-2.5 py-0.5 rounded-full text-[11px] font-bold"
                            style={{ background: st.bg, color: st.color }}
                          >
                            {st.label}
                          </span>
                          {bill.billStatus === "PAYMENT_REQUESTED" && expiresMs > 0 && (
                            <p className="text-xs mt-1 font-mono">
                              {isExpired
                                ? "3-min timer expired (Pending waiter)"
                                : `${Math.floor(remainingSecs / 60)}m ${String(
                                    remainingSecs % 60
                                  ).padStart(2, "0")}s left`}
                            </p>
                          )}
                          {bill.rejectionReason && (
                            <p className="text-xs text-[#ba1a1a] mt-1">
                              Reason: {bill.rejectionReason}
                            </p>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          {bill.customerUtr || bill.transactionRef ? (
                            <span className="font-mono text-xs font-semibold block">
                              {bill.customerUtr || bill.transactionRef}
                            </span>
                          ) : (
                            <span className="text-xs opacity-60">—</span>
                          )}
                          {bill.customerScreenshotUrl && (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewImg(bill.customerScreenshotUrl!)
                              }
                              className="mt-1 inline-flex items-center gap-1 text-xs underline text-primary cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" /> Screenshot
                            </button>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top text-xs opacity-80 space-y-0.5">
                          {bill.requestedAt && (
                            <div>
                              Req:{" "}
                              {new Date(bill.requestedAt).toLocaleTimeString()}
                            </div>
                          )}
                          {bill.claimedPaidAt && (
                            <div>
                              Claimed:{" "}
                              {new Date(bill.claimedPaidAt).toLocaleTimeString()}
                            </div>
                          )}
                          {bill.verifiedAt && (
                            <div>
                              Verified:{" "}
                              {new Date(bill.verifiedAt).toLocaleTimeString()} (
                              {bill.verifiedByName})
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4 align-top text-right">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            {canVerify && (
                              <>
                                <button
                                  type="button"
                                  disabled={loadingId === bill._id}
                                  onClick={() =>
                                    handleBillAction(bill._id, "mark_paid", {
                                      method: "upi",
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg text-xs font-bold bg-[#1e7e4e] text-white cursor-pointer disabled:opacity-50"
                                >
                                  Mark as Paid
                                </button>
                                <button
                                  type="button"
                                  disabled={loadingId === bill._id}
                                  onClick={() => setRejectModalBill(bill)}
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-[#ffdad6] text-[#ba1a1a] cursor-pointer"
                                >
                                  Reject
                                </button>
                                <button
                                  type="button"
                                  disabled={loadingId === bill._id}
                                  onClick={() =>
                                    handleBillAction(bill._id, "remind")
                                  }
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                                >
                                  Remind
                                </button>
                                <button
                                  type="button"
                                  disabled={loadingId === bill._id}
                                  onClick={() =>
                                    handleBillAction(bill._id, "cancel")
                                  }
                                  className="px-2.5 py-1.5 rounded-lg text-xs font-semibold opacity-70 hover:opacity-100 cursor-pointer"
                                >
                                  Cancel
                                </button>
                              </>
                            )}
                            <button
                              type="button"
                              onClick={() => setHistoryBill(bill)}
                              className="px-2.5 py-1.5 rounded-lg text-xs font-semibold border inline-flex items-center gap-1 cursor-pointer"
                              title="View Audit History"
                            >
                              <History className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* Reject Reason Modal */}
      {rejectModalBill && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setRejectModalBill(null)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-white p-6 space-y-4 shadow-xl text-[#1c1c19]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg flex items-center gap-2 text-[#ba1a1a]">
                <XCircle className="w-5 h-5" />
                Payment Not Received
              </h3>
              <button
                type="button"
                onClick={() => setRejectModalBill(null)}
                className="p-1 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-[#594139]">
              Reject UPI claim for Table {rejectModalBill.tableNumber} ({rejectModalBill.billNumber}, UTR{" "}
              <span className="font-mono font-bold">
                {rejectModalBill.customerUtr || "N/A"}
              </span>
              ). The customer will see this reason and can resubmit correct transaction details.
            </p>
            <textarea
              rows={3}
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="Reason why payment was not verified..."
              className="w-full rounded-xl border border-[#e1bfb4] p-3 text-sm"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRejectModalBill(null)}
                className="px-4 py-2 rounded-xl text-sm border cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!rejectReason.trim() || loadingId === rejectModalBill._id}
                onClick={() =>
                  handleBillAction(rejectModalBill._id, "reject", {
                    reason: rejectReason.trim(),
                  })
                }
                className="px-4 py-2 rounded-xl text-sm font-bold bg-[#ba1a1a] text-white cursor-pointer disabled:opacity-50"
              >
                Confirm Rejection
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Screenshot Preview Modal */}
      {previewImg && (
        <div
          className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
          onClick={() => setPreviewImg(null)}
        >
          <div
            className="max-w-lg w-full rounded-2xl bg-white p-4 space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <span className="font-bold text-sm text-[#1c1c19]">
                Customer Payment Screenshot
              </span>
              <button
                type="button"
                onClick={() => setPreviewImg(null)}
                className="p-1 cursor-pointer"
              >
                <X className="w-5 h-5 text-[#1c1c19]" />
              </button>
            </div>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewImg}
              alt="Customer payment proof"
              className="w-full max-h-[70vh] object-contain rounded-xl bg-black/5"
            />
          </div>
        </div>
      )}

      {/* Audit History Modal */}
      {historyBill && (
        <div
          className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4"
          onClick={() => setHistoryBill(null)}
        >
          <div
            className="max-w-md w-full rounded-2xl bg-white p-5 space-y-3 text-[#1c1c19]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base">
                Audit History · {historyBill.billNumber || historyBill._id.slice(-6)}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryBill(null)}
                className="p-1 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2 max-h-80 overflow-y-auto">
              {(historyBill.history ?? []).length === 0 ? (
                <p className="text-xs text-[#594139]">No events recorded.</p>
              ) : (
                historyBill.history.map((h, i) => (
                  <div
                    key={i}
                    className="p-2.5 rounded-xl bg-[#f6f3ee] text-xs space-y-0.5"
                  >
                    <div className="flex items-center justify-between font-bold">
                      <span>{h.event}</span>
                      <span className="opacity-70">
                        {new Date(h.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-[#594139]">
                      {h.actorName || h.actorRole}
                      {h.note ? ` · ${h.note}` : ""}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
