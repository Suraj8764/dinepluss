"use client";

import { useEffect, useMemo, useState } from "react";
import { formatPaise } from "@/lib/money";

type Payment = { _id: string; restaurantName: string; ownerEmail: string; planName: string; amountPaise: number; status: string; method: string; utr?: string; screenshotUrl?: string; rejectionReason?: string; reference?: string; createdAt: string; metadata?: Record<string, unknown> };
type Attention = { id: string; restaurantId: string; restaurantName: string; ownerEmail: string; status: string; planName: string; periodEnd: string; graceEndsAt?: string };
const filters = ["All", "claimed", "pending", "rejected", "paid"];

export default function SubscriptionBillingManager() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [attention, setAttention] = useState<Attention[]>([]);
  const [filter, setFilter] = useState("All");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState("");

  async function load() {
    const response = await fetch("/api/super-admin/billing", { cache: "no-store" });
    const json = await response.json();
    if (response.ok) { setPayments(json.payments ?? []); setAttention(json.attention ?? []); }
    else setNotice(json.error ?? "Could not load billing data.");
  }
  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, []);

  const visible = useMemo(() => filter === "All" ? payments : payments.filter((payment) => payment.status === filter), [payments, filter]);
  const dueSoon = attention.filter((item) => item.status === "DUE_SOON");
  const pastDue = attention.filter((item) => item.status === "PAST_DUE");
  const suspended = attention.filter((item) => item.status === "SUSPENDED");

  async function act(payload: Record<string, unknown>, key: string) {
    setBusy(key); setNotice("");
    try {
      const response = await fetch("/api/super-admin/billing", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Action failed.");
      setNotice("Saved."); await load();
    } catch (error) { setNotice(error instanceof Error ? error.message : "Action failed."); }
    finally { setBusy(""); }
  }

  function reject(paymentId: string) {
    const reason = window.prompt("Reason for rejecting this UPI claim:");
    if (reason?.trim()) void act({ action: "verify", paymentId, approved: false, rejectionReason: reason.trim() }, paymentId);
  }

  function extend(subscriptionId: string) {
    const value = Number(window.prompt("How many days should access be extended?", "30"));
    if (Number.isInteger(value) && value > 0 && value <= 365) void act({ action: "extend", subscriptionId, days: value }, subscriptionId);
  }

  return (
    <div className="space-y-7">
      <header><p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Platform revenue</p><h1 className="mt-2 text-3xl font-semibold">Subscription billing</h1><p className="mt-2 text-sm text-on-surface-variant">Manual UPI claims are reviewed by a person. No claim is automatically marked paid.</p></header>
      {notice && <p role="status" className="rounded-xl bg-surface-container-low p-3 text-sm">{notice}</p>}

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { title: "Expiring in 7 days", rows: dueSoon },
          { title: "Past due · grace period", rows: pastDue },
          { title: "Suspended", rows: suspended },
        ].map((group) => <div key={group.title} className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-4">
          <div className="flex items-center justify-between"><h2 className="font-semibold">{group.title}</h2><span className="rounded-full bg-surface-container-low px-2.5 py-1 text-xs font-bold">{group.rows.length}</span></div>
          <div className="mt-3 max-h-60 space-y-3 overflow-y-auto">{group.rows.length ? group.rows.map((item) => <div key={item.id} className="border-t border-outline-variant pt-3 first:border-0 first:pt-0"><p className="font-medium">{item.restaurantName}</p><p className="text-xs text-on-surface-variant">{item.planName} · due {new Date(item.periodEnd).toLocaleDateString("en-IN", { day: "2-digit", month: "short" })}</p><div className="mt-2 flex gap-2"><button disabled={busy === item.id} onClick={() => void act({ action: "remind", subscriptionId: item.id }, item.id)} className="rounded-full border border-outline-variant px-3 py-1 text-xs font-semibold">Send reminder</button><button onClick={() => extend(item.id)} className="rounded-full bg-primary-container px-3 py-1 text-xs font-semibold text-on-primary-container">Extend</button></div></div>) : <p className="pt-3 text-xs text-on-surface-variant">No restaurants in this list.</p>}</div>
        </div>)}
      </section>

      <section className="overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-lowest">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant p-4 sm:p-5"><div><h2 className="text-xl font-semibold">Payment verification queue</h2><p className="mt-1 text-sm text-on-surface-variant">Review UTRs and optional proof before marking a payment paid.</p></div><div className="flex flex-wrap gap-1 rounded-xl bg-surface-container-low p-1">{filters.map((item) => <button key={item} onClick={() => setFilter(item)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold capitalize ${filter === item ? "bg-surface-container-lowest shadow-sm" : "text-on-surface-variant"}`}>{item}</button>)}</div></div>
        <div className="divide-y divide-outline-variant">{visible.length ? visible.map((payment) => <article key={payment._id} className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[1.4fr_1fr_auto] lg:items-center">
          <div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{payment.restaurantName}</h3><span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase ${payment.status === "paid" ? "bg-emerald-100 text-emerald-800" : payment.status === "rejected" ? "bg-red-100 text-red-800" : payment.status === "claimed" ? "bg-amber-100 text-amber-900" : "bg-slate-100 text-slate-700"}`}>{payment.status}</span></div><p className="mt-1 break-all text-xs text-on-surface-variant">{payment.ownerEmail} · {payment.planName} · {new Date(payment.createdAt).toLocaleString("en-IN")}</p>{payment.utr && <p className="mt-2 text-sm">UTR: <strong className="select-all">{payment.utr}</strong></p>}{payment.rejectionReason && <p className="mt-1 text-xs text-error">Rejection: {payment.rejectionReason}</p>}</div>
          <div><p className="font-semibold">{formatPaise(payment.amountPaise)}</p><p className="text-xs text-on-surface-variant">{payment.method.toUpperCase()}{payment.metadata?.type === "trial_pass" ? " · 1-day pass" : ""}</p>{payment.screenshotUrl && <a className="mt-1 inline-block text-xs font-semibold text-primary underline" href={payment.screenshotUrl} target="_blank" rel="noreferrer">View payment proof</a>}</div>
          {payment.status === "claimed" ? <div className="flex flex-wrap gap-2"><button disabled={busy === payment._id} onClick={() => void act({ action: "verify", paymentId: payment._id, approved: true }, payment._id)} className="rounded-full bg-emerald-700 px-4 py-2 text-xs font-bold text-white disabled:opacity-50">Mark as paid</button><button disabled={busy === payment._id} onClick={() => reject(payment._id)} className="rounded-full border border-red-300 px-4 py-2 text-xs font-bold text-red-800 disabled:opacity-50">Reject</button></div> : <span className="text-xs text-on-surface-variant">{payment.reference ?? "—"}</span>}
        </article>) : <p className="p-8 text-center text-sm text-on-surface-variant">No payments in this queue.</p>}</div>
      </section>
    </div>
  );
}
