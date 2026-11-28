"use client";

import { useEffect, useState } from "react";
import { formatPaise } from "@/lib/money";

declare global {
  interface Window {
    Razorpay?: new (options: {
      key: string;
      amount: number;
      currency: string;
      order_id: string;
      name: string;
      description: string;
      handler: (response: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void;
      modal: { ondismiss: () => void };
    }) => { open: () => void };
  }
}

type BillingData = {
  subscription: null | { _id: string; status: string; daysLeft: number; nextDueDate: string | null; currentPeriodEnd: string; priceAtSignup: number; trialUsed: boolean; trialPass: boolean };
  currentPlan: null | { name: string; pricePaise: number };
  plans: Array<{ _id: string; key: string; name: string; pricePaise: number; isCustomPricing?: boolean; limits: Record<string, number | null> }>;
  payments: Array<{ _id: string; amountPaise: number; status: string; method: string; utr?: string; reference?: string; rejectionReason?: string; createdAt: string }>;
  invoices: Array<{ _id: string; invoiceNumber: string; planName: string; totalPaise: number; status: string; createdAt: string }>;
  paymentInstructions: { upiId: string; qrUrl: string; gatewayEnabled: boolean; manualUpiEnabled: boolean };
};

const statusStyles: Record<string, string> = {
  ACTIVE: "bg-emerald-100 text-emerald-800",
  TRIAL: "bg-sky-100 text-sky-800",
  DUE_SOON: "bg-amber-100 text-amber-800",
  PAST_DUE: "bg-orange-100 text-orange-800",
  SUSPENDED: "bg-red-100 text-red-800",
  CANCELLED: "bg-slate-100 text-slate-700",
};

function dateLabel(date?: string | null) {
  return date ? new Date(date).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "—";
}

export default function BillingPageClient() {
  const [data, setData] = useState<BillingData | null>(null);
  const [selectedPlan, setSelectedPlan] = useState("");
  const [pendingPayment, setPendingPayment] = useState<{ paymentId: string; amountPaise: number; reference: string } | null>(null);
  const [utr, setUtr] = useState("");
  const [screenshotUrl, setScreenshotUrl] = useState("");
  const [uploadingReceipt, setUploadingReceipt] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function load() {
    const response = await fetch("/api/admin/billing", { cache: "no-store" });
    const json = await response.json();
    if (response.ok) {
      setData(json as BillingData);
      if (!selectedPlan) setSelectedPlan(json.currentPlan?._id ?? json.plans?.[0]?._id ?? "");
    } else setMessage(json.error ?? "Could not load billing.");
  }

  useEffect(() => {
    const timer = window.setTimeout(() => void load(), 0);
    return () => window.clearTimeout(timer);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  async function startPayment(action: "start_payment" | "trial_pass", method: "manual_upi" | "razorpay" = "manual_upi") {
    setBusy(true);
    setMessage("");
    try {
      const body = action === "trial_pass"
        ? { action }
        : { action, planId: selectedPlan, method };
      const response = await fetch("/api/admin/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Could not start payment.");
      if (method === "razorpay") {
        const actionData = json.actionData as { keyId?: string; amount?: number; currency?: string; orderId?: string } | undefined;
        if (!actionData?.keyId || !actionData.orderId || !actionData.amount) throw new Error("Gateway checkout details are incomplete.");
        if (!window.Razorpay) {
          await new Promise<void>((resolve, reject) => {
            const script = document.createElement("script");
            script.src = "https://checkout.razorpay.com/v1/checkout.js";
            script.onload = () => resolve();
            script.onerror = () => reject(new Error("Could not load gateway checkout."));
            document.body.appendChild(script);
          });
        }
        if (!window.Razorpay) throw new Error("Gateway checkout is unavailable.");
        const checkout = new window.Razorpay({
          key: actionData.keyId,
          amount: actionData.amount,
          currency: actionData.currency ?? "INR",
          order_id: actionData.orderId,
          name: "DinePlus",
          description: "Restaurant subscription",
          handler: async (response) => {
            try {
              const verification = await fetch("/api/admin/billing", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                  action: "verify_razorpay",
                  paymentId: json.paymentId,
                  razorpay_order_id: response.razorpay_order_id,
                  razorpay_payment_id: response.razorpay_payment_id,
                  razorpay_signature: response.razorpay_signature,
                }),
              });
              const result = await verification.json();
              if (!verification.ok) throw new Error(result.error ?? "Payment verification failed.");
              setMessage("Payment verified. Your subscription is active and the invoice is ready.");
              await load();
            } catch (error) {
              setMessage(error instanceof Error ? error.message : "Payment verification failed. Retry from the billing page.");
            }
          },
          modal: { ondismiss: () => setMessage("Checkout closed. No payment was confirmed.") },
        });
        checkout.open();
        return;
      }
      setPendingPayment({ paymentId: json.paymentId, amountPaise: json.amountPaise, reference: json.reference });
      setUtr("");
      setMessage("Payment request ready. Complete the UPI transfer, then submit the UTR for verification.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not start payment.");
    } finally { setBusy(false); }
  }

  async function submitUtr(event: React.FormEvent) {
    event.preventDefault();
    if (!pendingPayment) return;
    setBusy(true);
    try {
      const response = await fetch("/api/admin/billing", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "claim", paymentId: pendingPayment.paymentId, utr, ...(screenshotUrl ? { screenshotUrl } : {}) }),
      });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Could not submit UTR.");
      setPendingPayment(null);
      setMessage("UTR submitted. DinePlus will verify it manually; access changes only after approval.");
      await load();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Could not submit UTR.");
    } finally { setBusy(false); }
  }

  async function uploadReceipt(file?: File) {
    if (!file) return;
    setUploadingReceipt(true);
    try {
      const body = new FormData();
      body.set("file", file);
      const response = await fetch("/api/admin/billing/receipt", { method: "POST", body });
      const json = await response.json();
      if (!response.ok) throw new Error(json.error ?? "Receipt upload failed.");
      setScreenshotUrl(json.url);
      setMessage("Payment receipt uploaded.");
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Receipt upload failed.");
    } finally { setUploadingReceipt(false); }
  }

  if (!data) return <div className="p-8 text-sm text-on-surface-variant">Loading billing…</div>;

  const subscription = data.subscription;
  const status = subscription?.status ?? "CANCELLED";
  const daysLeft = subscription?.daysLeft ?? 0;
  const dueText = status === "PAST_DUE"
    ? "Payment is overdue. Restaurant access remains available during the grace period."
    : status === "SUSPENDED"
      ? "Ordering is paused. Existing bills can still be settled. Submit payment to restore access."
      : status === "DUE_SOON" || (subscription && daysLeft <= 7)
        ? `Your plan renews on ${dateLabel(subscription?.currentPeriodEnd)}.`
        : "Your subscription is up to date.";

  return (
    <div className="mx-auto max-w-6xl space-y-7 pb-10">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Account</p>
        <h1 className="mt-2 text-3xl font-semibold">Billing</h1>
        <p className="mt-2 text-sm text-on-surface-variant">Manage your DinePlus subscription, renewals, payment claims, and invoices.</p>
      </header>

      {(status === "PAST_DUE" || status === "SUSPENDED" || (status === "DUE_SOON" && [0, 1, 3, 7].includes(daysLeft))) && (
        <section className={`rounded-2xl border p-4 ${status === "SUSPENDED" || status === "PAST_DUE" ? "border-red-300 bg-red-50 text-red-900" : "border-amber-300 bg-amber-50 text-amber-950"}`}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div><p className="font-semibold">{status === "PAST_DUE" ? "Payment overdue" : status === "SUSPENDED" ? "Ordering temporarily paused" : daysLeft === 0 ? "Payment due today" : "Upcoming renewal"}</p><p className="mt-1 text-sm">{dueText}</p></div>
            <a href="#choose-plan" className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary">Pay now</a>
          </div>
        </section>
      )}

      <section className="grid gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 md:col-span-2">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div><p className="text-sm text-on-surface-variant">Current plan</p><h2 className="mt-1 text-2xl font-semibold">{data.currentPlan?.name ?? "No plan selected"}</h2><p className="mt-2 text-sm">{formatPaise(subscription?.priceAtSignup ?? data.currentPlan?.pricePaise ?? 0)} + GST / 30 days</p></div>
            <span className={`rounded-full px-3 py-1 text-xs font-bold ${statusStyles[status] ?? statusStyles.CANCELLED}`}>{status.replaceAll("_", " ")}</span>
          </div>
          <p className="mt-5 text-sm text-on-surface-variant">{dueText}</p>
          <div className="mt-4 flex flex-wrap gap-6 text-sm"><span>Next due: <strong>{dateLabel(subscription?.currentPeriodEnd)}</strong></span><span>Days remaining: <strong>{status === "SUSPENDED" ? "—" : daysLeft}</strong></span></div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
          <p className="text-sm text-on-surface-variant">Payment provider</p><h3 className="mt-2 font-semibold">Razorpay</h3><p className="mt-2 text-sm text-on-surface-variant">Recommended for instant payment confirmation. Supports UPI, cards, and more.</p>
          {data.paymentInstructions.gatewayEnabled && <p className="mt-3 text-xs font-medium text-emerald-700">Razorpay subscription checkout is enabled.</p>}
          {data.paymentInstructions.manualUpiEnabled && <p className="mt-3 text-xs font-medium text-emerald-700">Manual UPI is enabled as a fallback payment method.</p>}
        </div>
      </section>

      <section id="choose-plan" className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5 sm:p-6">
        <div><h2 className="text-xl font-semibold">Choose a plan</h2><p className="mt-1 text-sm text-on-surface-variant">A plan change takes effect after payment is verified. Existing subscriptions retain their locked price until then.</p></div>
        <p className="mt-1 text-xs text-on-surface-variant">Plan prices are before 18% GST; UPI checkout shows the total including GST. The ₹30 trial pass is a GST-inclusive one-time price.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.plans.map((plan) => <label key={plan._id} className={`${plan.isCustomPricing ? "cursor-default opacity-75" : "cursor-pointer"} rounded-xl border p-4 ${selectedPlan === plan._id ? "border-primary bg-primary-container/30" : "border-outline-variant"}`}>
            <div className="flex items-start gap-3"><input type="radio" name="plan" value={plan._id} disabled={plan.isCustomPricing} checked={selectedPlan === plan._id} onChange={() => setSelectedPlan(plan._id)} className="mt-1 accent-primary" /><span><span className="block font-semibold">{plan.name}</span><span className="mt-1 block text-sm text-on-surface-variant">{plan.isCustomPricing ? "Contact sales" : `${formatPaise(plan.pricePaise)} + GST / 30 days`}</span></span></div>
          </label>)}
        </div>
        <div className="mt-5 flex flex-wrap gap-3">
          {data.paymentInstructions.gatewayEnabled && <button type="button" disabled={busy || !selectedPlan} onClick={() => void startPayment("start_payment", "razorpay")} className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary disabled:opacity-50">{busy ? "Please wait…" : "Pay now with Razorpay"}</button>}
          {data.paymentInstructions.manualUpiEnabled && <button type="button" disabled={busy || !selectedPlan} onClick={() => void startPayment("start_payment", "manual_upi")} className="rounded-full border border-outline-variant px-5 py-2.5 text-sm font-bold disabled:opacity-50">Pay by UPI QR instead</button>}
          {!data.paymentInstructions.gatewayEnabled && !data.paymentInstructions.manualUpiEnabled && <a href="mailto:support@dineplus.app" className="rounded-full bg-primary px-5 py-2.5 text-sm font-bold text-on-primary">Payment unavailable — Contact Support</a>}
        </div>
        {!subscription?.trialUsed && !subscription?.trialPass && <button type="button" disabled={busy} onClick={() => void startPayment("trial_pass")} className="mt-3 rounded-full border border-primary px-5 py-2.5 text-sm font-bold text-primary disabled:opacity-50">Buy 1-Day Trial Pass · ₹30</button>}
        {!subscription?.trialUsed && !subscription?.trialPass && <p className="mt-2 text-xs text-on-surface-variant">One-time purchase per restaurant, owner email, and phone. Provides Starter access for 24 hours after manual payment approval. Not free and no auto-charge.</p>}
      </section>

      {pendingPayment && <section className="rounded-2xl border border-primary/30 bg-primary-container/20 p-5">
        <h2 className="text-lg font-semibold">Complete UPI payment</h2><p className="mt-1 text-sm">Amount: <strong>{formatPaise(pendingPayment.amountPaise)}</strong> · Reference: {pendingPayment.reference}</p>
        <div className="mt-4 flex flex-wrap items-center gap-5">
          {data.paymentInstructions.qrUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={data.paymentInstructions.qrUrl} alt="DinePlus UPI QR code" className="h-36 w-36 rounded-xl border bg-white object-contain p-2" />
          )}
          {data.paymentInstructions.upiId && <p className="text-sm">DinePlus UPI ID<br /><strong className="select-all">{data.paymentInstructions.upiId}</strong></p>}
          {!data.paymentInstructions.qrUrl && !data.paymentInstructions.upiId && <p className="text-sm text-error">DinePlus UPI payment details are not configured. Contact support before transferring.</p>}
        </div>
        <form onSubmit={submitUtr} className="mt-5 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <input required minLength={6} maxLength={64} value={utr} onChange={(e) => setUtr(e.target.value)} placeholder="UPI UTR / transaction reference" className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-sm" />
          <label className="rounded-lg border border-outline-variant bg-surface px-3 py-2 text-sm">{uploadingReceipt ? "Uploading receipt…" : screenshotUrl ? "Receipt uploaded" : "Optional payment screenshot"}<input type="file" accept="image/jpeg,image/png,image/webp,image/avif" disabled={uploadingReceipt} onChange={(e) => void uploadReceipt(e.target.files?.[0])} className="mt-1 block w-full text-xs" /></label>
          <button disabled={busy || uploadingReceipt} className="rounded-full bg-primary px-4 py-2 text-sm font-bold text-on-primary disabled:opacity-50">Submit UTR</button>
        </form>
      </section>}
      {message && <p role="status" className="text-sm text-on-surface-variant">{message}</p>}

      <section className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
          <h2 className="text-lg font-semibold">Payment history</h2>
          <div className="mt-4 divide-y divide-outline-variant">{data.payments.length ? data.payments.map((payment) => <div key={payment._id} className="py-3 first:pt-0"><div className="flex items-center justify-between gap-2"><span className="font-medium">{formatPaise(payment.amountPaise)}</span><span className="text-xs font-bold uppercase text-on-surface-variant">{payment.status}</span></div><p className="mt-1 text-xs text-on-surface-variant">{dateLabel(payment.createdAt)} · {payment.method.toUpperCase()}{payment.utr ? ` · UTR ${payment.utr}` : ""}</p>{payment.rejectionReason && <p className="mt-1 text-xs text-error">Rejected: {payment.rejectionReason}</p>}</div>) : <p className="py-4 text-sm text-on-surface-variant">No subscription payments yet.</p>}</div>
        </div>
        <div className="rounded-2xl border border-outline-variant bg-surface-container-lowest p-5">
          <h2 className="text-lg font-semibold">Invoices</h2>
          <div className="mt-4 divide-y divide-outline-variant">{data.invoices.length ? data.invoices.map((invoice) => <div key={invoice._id} className="flex items-center justify-between gap-3 py-3 first:pt-0"><div><p className="font-medium">{invoice.invoiceNumber}</p><p className="mt-1 text-xs text-on-surface-variant">{invoice.planName} · {dateLabel(invoice.createdAt)} · {formatPaise(invoice.totalPaise)}</p></div><a href={`/api/admin/billing/invoices/${invoice._id}`} className="shrink-0 rounded-full border border-outline-variant px-3 py-1.5 text-xs font-bold">Download PDF</a></div>) : <p className="py-4 text-sm text-on-surface-variant">Invoices appear after payment approval.</p>}</div>
        </div>
      </section>
    </div>
  );
}
