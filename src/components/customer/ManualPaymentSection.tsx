"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import QRCode from "qrcode";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Copy,
  Edit,
  Hourglass,
  Info,
  QrCode,
  Receipt,
  RefreshCw,
  Send,
  ShieldCheck,
  UploadCloud,
  X,
  XCircle,
} from "lucide-react";
import type {
  BillDTO,
  FeedbackDTO,
  RestaurantDTO,
  RestaurantSettingsDTO,
  ServiceRequestDTO,
  TableDTO,
} from "@/types/platform";
import { formatMoney } from "./format";
import { PostPaymentFeedback } from "./PostPaymentFeedback";

interface ManualPaymentSectionProps {
  bill: BillDTO;
  restaurant: RestaurantDTO;
  table: TableDTO;
  settings: RestaurantSettingsDTO | null;
  guestSessionId: string;
  serverTimeOffsetMs?: number;
  existingFeedback?: FeedbackDTO | null;
  onBillUpdated?: (bill: BillDTO) => void;
  onFeedbackSubmitted?: (feedback: FeedbackDTO) => void;
  onServiceAction?: (
    type: ServiceRequestDTO["type"],
    note: string,
    toastText: string
  ) => void;
  onClose?: () => void;
}

export function ManualPaymentSection({
  bill,
  restaurant,
  table,
  settings,
  guestSessionId,
  serverTimeOffsetMs = 0,
  existingFeedback = null,
  onBillUpdated,
  onFeedbackSubmitted,
  onServiceAction,
  onClose,
}: ManualPaymentSectionProps) {
  const [copied, setCopied] = useState(false);
  const [showItemized, setShowItemized] = useState(false);
  const [showClaimModal, setShowClaimModal] = useState(false);
  const [utrNumber, setUtrNumber] = useState("");
  const [screenshotFile, setScreenshotFile] = useState<File | null>(null);
  const [uploadingScreenshot, setUploadingScreenshot] = useState(false);
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [claimError, setClaimError] = useState<string | null>(null);
  const [qrFailed, setQrFailed] = useState(false);
  const [generatedQrDataUrl, setGeneratedQrDataUrl] = useState<string | null>(
    null
  );

  // Synchronized 3-minute timer countdown calculation
  const calculateRemainingSeconds = useCallback(() => {
    if (!bill.expiresAt) return 0;
    const expiresMs = new Date(bill.expiresAt).getTime();
    const effectiveNowMs = Date.now() + serverTimeOffsetMs;
    const diff = Math.max(0, Math.floor((expiresMs - effectiveNowMs) / 1000));
    return diff;
  }, [bill.expiresAt, serverTimeOffsetMs]);

  const [remainingSeconds, setRemainingSeconds] = useState<number>(
    calculateRemainingSeconds
  );

  useEffect(() => {
    const interval = setInterval(() => {
      setRemainingSeconds(calculateRemainingSeconds());
    }, 1000);
    return () => clearInterval(interval);
  }, [calculateRemainingSeconds]);

  const isExpired = remainingSeconds <= 0;
  const isClaimedPaid = bill.billStatus === "CUSTOMER_CLAIMED_PAID";
  const isRejected = bill.billStatus === "PAYMENT_REJECTED";
  const isPaid = bill.billStatus === "PAID" || bill.status === "completed";

  const effectiveUpiId = (
    bill.upiIdSnapshot ||
    settings?.upiId ||
    ""
  ).trim();

  const effectiveUpiHolder = (
    bill.upiHolderSnapshot ||
    settings?.upiAccountHolder ||
    restaurant.name
  ).trim();

  const effectiveQrImage = (
    bill.upiQrSnapshot ||
    settings?.upiQrImageUrl ||
    ""
  ).trim();

  const effectiveInstructions = (
    bill.upiInstructionsSnapshot ||
    settings?.upiPaymentInstructions ||
    ""
  ).trim();

  const isUpiMissing = !effectiveUpiId && !effectiveQrImage;

  // Standard UPI deep link specification
  const upiUri = useMemo(() => {
    if (!effectiveUpiId) return "";
    const params = new URLSearchParams({
      pa: effectiveUpiId,
      pn: effectiveUpiHolder,
      am: bill.totalAmount.toFixed(2),
      cu: "INR",
      tn: bill.billNumber || `Bill Table ${table.tableNumber}`,
    });
    return `upi://pay?${params.toString()}`;
  }, [effectiveUpiId, effectiveUpiHolder, bill.totalAmount, bill.billNumber, table.tableNumber]);

  // Generate fallback QR Data URL when no uploaded QR or when uploaded image fails
  useEffect(() => {
    let cancelled = false;
    if (upiUri) {
      QRCode.toDataURL(upiUri, {
        width: 280,
        margin: 2,
        color: {
          dark: "#1c1c19",
          light: "#ffffff",
        },
      })
        .then((url) => {
          if (!cancelled) setGeneratedQrDataUrl(url);
        })
        .catch(() => {
          if (!cancelled) setGeneratedQrDataUrl(null);
        });
    } else {
      Promise.resolve().then(() => {
        if (!cancelled) setGeneratedQrDataUrl(null);
      });
    }
    return () => {
      cancelled = true;
    };
  }, [upiUri]);

  const handleCopyUpi = () => {
    if (!effectiveUpiId) return;
    navigator.clipboard.writeText(effectiveUpiId).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.size > 8 * 1024 * 1024) {
        setClaimError("Screenshot must be under 8MB");
        return;
      }
      setScreenshotFile(file);
      setClaimError(null);
    }
  };

  const handlePasteUtr = async () => {
    try {
      const text = await navigator.clipboard.readText();
      const cleaned = text.trim().replace(/[^a-zA-Z0-9\-_]/g, "");
      if (cleaned) setUtrNumber(cleaned);
    } catch {
      // ignore
    }
  };

  const handleSubmitClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedUtr = utrNumber.trim();
    if (trimmedUtr.length < 6) {
      setClaimError("Enter a valid UTR / transaction reference (at least 6 characters)");
      return;
    }

    setSubmittingClaim(true);
    setClaimError(null);

    let screenshotUrl: string | undefined;

    try {
      if (screenshotFile) {
        setUploadingScreenshot(true);
        const formData = new FormData();
        formData.append("restaurantSlug", restaurant.slug);
        formData.append("tableNumber", table.tableNumber);
        formData.append("tableToken", table.qrToken);
        formData.append("guestSessionId", guestSessionId);
        formData.append("file", screenshotFile);

        const uploadRes = await fetch("/api/public/upload-receipt", {
          method: "POST",
          body: formData,
        });

        if (uploadRes.ok) {
          const uploadData = await uploadRes.json();
          screenshotUrl = uploadData.url;
        }
        setUploadingScreenshot(false);
      }

      const res = await fetch("/api/public/bills/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantSlug: restaurant.slug,
          tableNumber: table.tableNumber,
          tableToken: table.qrToken,
          guestSessionId,
          billId: bill._id,
          utrNumber: trimmedUtr,
          screenshotUrl,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setClaimError(data.error || "Unable to submit payment confirmation");
        return;
      }

      if (data.bill && onBillUpdated) {
        onBillUpdated(data.bill);
      }
      setShowClaimModal(false);
    } catch {
      setClaimError("Network error while submitting payment claim. Please retry.");
    } finally {
      setSubmittingClaim(false);
      setUploadingScreenshot(false);
    }
  };

  // If already paid, show the PostPaymentFeedback view directly
  if (isPaid) {
    return (
      <PostPaymentFeedback
        bill={bill}
        restaurant={restaurant}
        table={table}
        existingFeedback={existingFeedback}
        guestSessionId={guestSessionId}
        googlePlaceId={settings?.googlePlaceId}
        onFeedbackSubmitted={(fb) => onFeedbackSubmitted?.(fb)}
        onDismiss={onClose}
      />
    );
  }

  const formatCountdown = (secs: number) => {
    const mins = Math.floor(secs / 60);
    const s = secs % 60;
    return `${mins.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
  };

  const timerStrokeDashoffset = 125.6 * (1 - remainingSeconds / 180);

  return (
    <div className="w-full flex flex-col gap-space-md pb-space-xl lg:grid lg:grid-cols-[1fr_320px] lg:gap-8 lg:items-start">
      {/* Folio Context Header */}
      <div className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="font-label-sm uppercase tracking-widest text-primary font-bold">
              Settlement Folio
            </span>
            <span className="w-1 h-1 rounded-full bg-outline-variant" />
            <span className="font-label-md text-on-surface-variant font-medium">
              Table {table.tableNumber} · {table.zone}
            </span>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="p-1 text-on-surface-variant hover:text-on-surface rounded-full cursor-pointer"
              title="Close payment view"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        <div className="flex items-end justify-between pt-1">
          <div>
            <h1 className="font-headline-sm text-headline-sm text-on-surface font-semibold tracking-tight">
              {restaurant.name}
            </h1>
            <p className="font-label-md text-on-surface-variant mt-0.5 font-mono">
              {bill.billNumber || `Folio #${bill._id.slice(-6)}`}
            </p>
          </div>
          <div className="text-right">
            <span className="font-label-sm text-on-surface-variant uppercase tracking-wider block">
              Covers
            </span>
            <span className="font-label-lg font-bold text-on-surface">
              {table.capacity || 2} Guests
            </span>
          </div>
        </div>
      </div>

      {/* Missing UPI Settings Guard */}
      {isUpiMissing && (
        <div className="bg-secondary-container text-on-secondary-container rounded-2xl p-space-lg shadow-sm space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h2 className="font-headline-sm text-headline-sm font-bold text-on-secondary-container">
                Payment details not set
              </h2>
              <p className="font-body-md text-on-secondary-container/90 mt-1">
                {restaurant.name} has not configured their manual UPI QR yet.
                Please ask your waiter for tableside bill settlement.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() =>
              onServiceAction?.(
                "waiter",
                `Table ${table.tableNumber} requested waiter for bill settlement (UPI not set)`,
                `Waiter requested for Table ${table.tableNumber}`
              )
            }
            className="w-full h-12 rounded-full bg-primary text-on-primary font-label-lg font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <BellRing className="w-4 h-4" />
            <span>Call Waiter</span>
          </button>
        </div>
      )}

      {/* STATE: CUSTOMER CLAIMED PAID (Waiting for Staff Confirmation) */}
      {isClaimedPaid && (
        <div className="bg-surface-container-lowest rounded-2xl p-space-lg shadow-md flex flex-col items-center text-center gap-3 animate-in fade-in duration-300">
          <div className="relative w-16 h-16 flex items-center justify-center my-1">
            <span className="w-16 h-16 rounded-full bg-secondary-fixed/50 animate-ping absolute" />
            <div className="w-14 h-14 rounded-full bg-secondary-container text-on-secondary-container flex items-center justify-center relative shadow-sm">
              <Hourglass className="w-7 h-7 text-secondary animate-pulse" />
            </div>
          </div>
          <div>
            <span className="font-label-sm uppercase tracking-wider text-secondary font-bold">
              Synchronizing Terminal
            </span>
            <h2 className="font-headline-md text-headline-md text-on-surface font-bold mt-1">
              Payment Submitted
            </h2>
            <p className="font-body-md text-on-surface-variant mt-1.5 max-w-sm">
              Waiting for restaurant staff to verify your transaction reference.
            </p>
          </div>
          <div className="w-full bg-surface-container-low rounded-xl p-3.5 text-left flex flex-col gap-2 mt-2 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-on-surface-variant">Submitted UTR:</span>
              <span className="font-mono font-bold text-on-surface">
                {bill.customerUtr || "—"}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-on-surface-variant">Status:</span>
              <span className="font-semibold text-secondary inline-flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                Awaiting Staff Approval
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-on-surface-variant">Payable Amount:</span>
              <span className="font-bold text-on-surface font-mono">
                {formatMoney(
                  restaurant.currencySymbol,
                  bill.totalAmount,
                  restaurant.currency
                )}
              </span>
            </div>
          </div>
          <p className="text-xs text-on-surface-variant">
            You do not need to refresh. This screen will update automatically once verified.
          </p>
        </div>
      )}

      {/* STATE: PAYMENT REJECTED / DISCREPANCY */}
      {isRejected && (
        <div className="bg-surface-container-lowest rounded-2xl p-space-lg shadow-md flex flex-col items-center text-center gap-3 border border-error/30 animate-in fade-in duration-300">
          <div className="w-14 h-14 rounded-full bg-error-container text-on-error-container flex items-center justify-center shadow-inner">
            <XCircle className="w-8 h-8 text-error" />
          </div>
          <div>
            <span className="font-label-sm uppercase tracking-wider text-error font-bold">
              Reconciliation Notice
            </span>
            <h2 className="font-headline-md text-headline-md text-on-surface font-bold mt-1">
              Payment Not Received
            </h2>
            <p className="font-body-md text-on-surface-variant mt-1.5">
              UTR reference{" "}
              <span className="font-mono font-bold text-on-surface">
                #{bill.customerUtr || "Submitted"}
              </span>{" "}
              could not be verified by restaurant staff.
            </p>
          </div>
          {bill.rejectionReason && (
            <div className="w-full bg-error-container/40 text-on-error-container rounded-xl p-3.5 text-left text-xs space-y-1">
              <span className="font-bold uppercase tracking-wider block">
                Staff Note:
              </span>
              <p>{bill.rejectionReason}</p>
            </div>
          )}
          <div className="flex flex-col gap-2 w-full pt-1">
            <button
              type="button"
              onClick={() => {
                setUtrNumber(bill.customerUtr || "");
                setShowClaimModal(true);
              }}
              className="w-full h-12 rounded-full bg-primary text-on-primary font-label-md font-bold inline-flex items-center justify-center gap-2 shadow-sm cursor-pointer"
            >
              <Edit className="w-4 h-4" />
              <span>Submit Correct Details</span>
            </button>
            <button
              type="button"
              onClick={() =>
                onServiceAction?.(
                  "waiter",
                  `Table ${table.tableNumber} requested assistance regarding payment rejection`,
                  `Waiter requested for Table ${table.tableNumber}`
                )
              }
              className="w-full h-11 rounded-full bg-surface-container text-on-surface font-label-md font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <BellRing className="w-4 h-4 text-secondary" />
              <span>Ask Waiter for Help</span>
            </button>
          </div>
        </div>
      )}

      {/* ACTIVE BILL PRESENTATION (Always accessible) */}
      {!isUpiMissing && (
        <>
          {/* Server-Synchronized 3-Minute Countdown Banner */}
          <div className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="relative w-12 h-12 flex items-center justify-center shrink-0">
                <svg className="w-12 h-12 -rotate-90" viewBox="0 0 48 48">
                  <circle
                    className="text-surface-container stroke-current"
                    cx="24"
                    cy="24"
                    fill="transparent"
                    r="20"
                    strokeWidth="3.5"
                  />
                  <circle
                    className={`${
                      isExpired ? "text-error" : "text-primary"
                    } stroke-current transition-all duration-1000 ease-linear`}
                    cx="24"
                    cy="24"
                    fill="transparent"
                    r="20"
                    strokeDasharray="125.6"
                    strokeDashoffset={timerStrokeDashoffset}
                    strokeLinecap="round"
                    strokeWidth="3.5"
                  />
                </svg>
                <Hourglass className="w-4 h-4 text-primary absolute" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="font-price-headline text-price-headline text-on-surface tabular-nums">
                    {isExpired ? "00:00 min" : `${formatCountdown(remainingSeconds)} min left`}
                  </span>
                  <span
                    className={`inline-block w-2 h-2 rounded-full ${
                      isExpired ? "bg-error" : "bg-[#2e7d32] animate-pulse"
                    }`}
                  />
                </div>
                <p className="font-body-sm text-on-surface-variant text-xs">
                  {isExpired
                    ? "Payment Pending – Please ask your waiter"
                    : "Live tableside sync active · Rates locked"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setRemainingSeconds(calculateRemainingSeconds())}
              className="p-2 text-on-surface-variant hover:text-primary transition-colors rounded-full cursor-pointer"
              title="Resync countdown timer"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {/* Expired Reminder Notice Card (When timer expires, bill is NEVER closed/hidden) */}
          {isExpired && (
            <div className="bg-secondary-container text-on-secondary-container rounded-2xl p-space-md shadow-sm flex items-start gap-3">
              <Clock className="w-5 h-5 text-primary shrink-0 mt-0.5" />
              <div className="text-xs space-y-1">
                <p className="font-bold">Payment Pending – Please ask your waiter</p>
                <p className="text-on-secondary-container/90">
                  The initial 3-minute window has elapsed, but your bill remains open.
                  You can still complete your UPI transfer and submit the UTR below.
                </p>
              </div>
            </div>
          )}

          {/* Scannable UPI Canvas Card */}
          <div className="bg-surface-container-lowest rounded-2xl p-space-lg shadow-md flex flex-col items-center text-center relative overflow-hidden">
            <div className="w-full flex items-center justify-between text-xs text-on-surface-variant mb-2">
              <span className="inline-flex items-center gap-1 font-semibold">
                <ShieldCheck className="w-3.5 h-3.5 text-secondary" />
                Verified Merchant
              </span>
              <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-bold uppercase tracking-wider text-[10px]">
                Direct UPI 2.0
              </span>
            </div>

            <div className="my-2">
              <span className="font-label-sm text-secondary uppercase tracking-widest font-semibold text-xs">
                Total Payable Amount
              </span>
              <div className="font-headline-lg text-headline-lg text-primary font-bold tracking-tight mt-0.5">
                {formatMoney(
                  restaurant.currencySymbol,
                  bill.totalAmount,
                  restaurant.currency
                )}
              </div>
              <span className="font-body-sm text-on-surface-variant text-xs font-medium">
                Inclusive of taxes &amp; charges
              </span>
            </div>

            {/* High Contrast QR Container */}
            <div className="relative p-4 bg-white rounded-2xl shadow-inner mt-2 mb-3 flex flex-col items-center justify-center border border-outline-variant/40">
              <div className="w-60 h-60 rounded-xl flex items-center justify-center relative overflow-hidden bg-white">
                {effectiveQrImage && !qrFailed ? (
                  <Image
                    src={effectiveQrImage}
                    alt={`${restaurant.name} UPI QR`}
                    fill
                    sizes="240px"
                    className="object-contain p-2"
                    onError={() => setQrFailed(true)}
                  />
                ) : generatedQrDataUrl ? (
                  <Image
                    src={generatedQrDataUrl}
                    alt="Generated UPI QR"
                    fill
                    sizes="240px"
                    className="object-contain p-2"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-on-surface-variant text-xs p-4">
                    <QrCode className="w-10 h-10 text-outline-variant mb-2" />
                    <span>QR unavailable</span>
                    <span className="text-[11px] text-tertiary">
                      Use the UPI ID below to pay
                    </span>
                  </div>
                )}
              </div>
              <span className="font-label-sm text-on-surface-variant font-medium mt-2 text-xs">
                Scan using any UPI App
              </span>
            </div>

            {/* Verified Merchant & Copyable UPI ID Box */}
            <div className="w-full bg-surface-container-low rounded-xl p-3 flex flex-col items-center gap-2">
              <div className="flex items-center gap-1.5 text-xs">
                <CheckCircle2 className="w-4 h-4 text-[#2e7d32]" />
                <span className="font-bold text-on-surface">
                  {effectiveUpiHolder}
                </span>
              </div>

              {effectiveUpiId && (
                <div className="flex items-center justify-between w-full bg-surface-container-lowest px-3 py-2 rounded-xl border border-outline-variant/30 shadow-xs">
                  <span className="font-mono text-xs font-semibold text-on-surface truncate pr-2">
                    {effectiveUpiId}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary-fixed text-primary font-bold text-xs uppercase tracking-wider hover:opacity-90 active:scale-95 transition-all cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" />
                    <span>{copied ? "Copied!" : "Copy"}</span>
                  </button>
                </div>
              )}

              {effectiveInstructions && (
                <p className="text-[11px] text-on-surface-variant text-left w-full mt-1">
                  Note: {effectiveInstructions}
                </p>
              )}
            </div>

            {/* Supported App Badges */}
            <div className="flex items-center justify-center gap-1.5 mt-3 flex-wrap">
              {["Google Pay", "PhonePe", "Paytm", "CRED UPI", "BHIM"].map(
                (app) => (
                  <span
                    key={app}
                    className="px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-semibold"
                  >
                    {app}
                  </span>
                )
              )}
            </div>

            {/* 3-Step Protocol Guide */}
            <div className="w-full text-left mt-4 bg-surface-container-low rounded-xl p-3.5 text-xs text-on-surface-variant space-y-2">
              <span className="font-bold uppercase tracking-wider text-secondary block text-[11px]">
                3-Step Settlement Protocol
              </span>
              <ol className="space-y-1.5">
                <li className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-surface-container-highest text-on-surface font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>Open any UPI app (Google Pay, PhonePe, Paytm, etc.).</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-surface-container-highest text-on-surface font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Scan the QR above or pay{" "}
                    <strong>
                      {formatMoney(
                        restaurant.currencySymbol,
                        bill.totalAmount,
                        restaurant.currency
                      )}
                    </strong>{" "}
                    to the UPI ID.
                  </span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="w-4 h-4 rounded-full bg-surface-container-highest text-on-surface font-bold text-[10px] flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Tap <strong>&apos;I Have Paid&apos;</strong> below and enter the 12-digit
                    UTR reference number.
                  </span>
                </li>
              </ol>
            </div>

            {/* Primary Action Button */}
            {!isClaimedPaid && (
              <button
                type="button"
                onClick={() => setShowClaimModal(true)}
                className="w-full mt-4 h-12 bg-primary hover:bg-primary-container text-on-primary rounded-full font-label-lg font-bold flex items-center justify-center gap-2 shadow-md transition-all active:scale-[0.98] cursor-pointer"
              >
                <span>I Have Paid</span>
                <ArrowRight className="w-5 h-5" />
              </button>
            )}
          </div>
        </>
      )}

      {/* Itemized Check Accordion */}
      <div className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm">
        <button
          type="button"
          onClick={() => setShowItemized(!showItemized)}
          className="w-full flex items-center justify-between text-xs font-bold text-on-surface cursor-pointer"
        >
          <span className="inline-flex items-center gap-1.5">
            <Receipt className="w-4 h-4 text-primary" />
            Check Breakdown ({bill.items.length} items)
          </span>
          {showItemized ? (
            <ChevronUp className="w-4 h-4 text-on-surface-variant" />
          ) : (
            <ChevronDown className="w-4 h-4 text-on-surface-variant" />
          )}
        </button>

        {showItemized && (
          <div className="mt-3 pt-3 border-t border-outline-variant/40 space-y-2 text-xs">
            {bill.items.map((it, idx) => (
              <div key={idx} className="flex justify-between items-start gap-2">
                <div>
                  <span className="font-semibold text-on-surface">
                    {it.quantity}× {it.name}
                  </span>
                  {it.customizations && (
                    <p className="text-[11px] text-on-surface-variant">
                      {it.customizations}
                    </p>
                  )}
                </div>
                <span className="font-mono text-on-surface tabular-nums">
                  {formatMoney(
                    restaurant.currencySymbol,
                    it.lineTotal,
                    restaurant.currency
                  )}
                </span>
              </div>
            ))}
            <div className="border-t border-outline-variant/40 pt-2 space-y-1 text-on-surface-variant">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono text-on-surface">
                  {formatMoney(
                    restaurant.currencySymbol,
                    bill.subtotal,
                    restaurant.currency
                  )}
                </span>
              </div>
              {bill.serviceCharge > 0 && (
                <div className="flex justify-between">
                  <span>Service Charge</span>
                  <span className="font-mono text-on-surface">
                    {formatMoney(
                      restaurant.currencySymbol,
                      bill.serviceCharge,
                      restaurant.currency
                    )}
                  </span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Tax</span>
                <span className="font-mono text-on-surface">
                  {formatMoney(
                    restaurant.currencySymbol,
                    bill.taxAmount,
                    restaurant.currency
                  )}
                </span>
              </div>
              <div className="flex justify-between font-bold text-sm text-on-surface pt-1 border-t border-outline-variant/40">
                <span>Final Payable</span>
                <span className="font-mono text-primary">
                  {formatMoney(
                    restaurant.currencySymbol,
                    bill.totalAmount,
                    restaurant.currency
                  )}
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Modal / Sheet for "I Have Paid" (UTR Submission) */}
      {showClaimModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <form
            onSubmit={handleSubmitClaim}
            className="w-full max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl p-space-lg shadow-xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between pb-2 border-b border-outline-variant/40">
              <div>
                <span className="font-label-sm uppercase tracking-wider text-secondary font-bold text-xs">
                  Step 3 of Settlement
                </span>
                <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                  Confirm UPI Payment
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowClaimModal(false)}
                className="p-1 text-on-surface-variant hover:text-on-surface rounded-full cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="bg-surface-container-low rounded-xl p-3 flex items-center justify-between text-xs">
              <div>
                <span className="text-on-surface-variant block">Settlement Amount:</span>
                <span className="font-price-headline text-primary font-bold text-base">
                  {formatMoney(
                    restaurant.currencySymbol,
                    bill.totalAmount,
                    restaurant.currency
                  )}
                </span>
              </div>
              <div className="text-right">
                <span className="text-on-surface-variant block">Recipient:</span>
                <span className="font-semibold text-on-surface">
                  {effectiveUpiHolder}
                </span>
              </div>
            </div>

            {/* UTR Reference Input */}
            <div className="space-y-1.5">
              <label
                htmlFor="utr-input"
                className="flex items-center justify-between text-xs font-semibold text-on-surface"
              >
                <span>UPI Transaction ID / 12-Digit UTR</span>
                <span className="text-[11px] text-on-surface-variant font-normal">
                  From payment receipt
                </span>
              </label>
              <div className="relative flex items-center">
                <input
                  id="utr-input"
                  type="text"
                  required
                  maxLength={64}
                  value={utrNumber}
                  onChange={(e) => setUtrNumber(e.target.value)}
                  placeholder="e.g. 429104829104"
                  className="w-full h-12 bg-surface-container-low rounded-xl px-3.5 pr-16 font-mono text-sm text-on-surface placeholder:text-outline-variant focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handlePasteUtr}
                  className="absolute right-2 px-2.5 py-1 bg-surface-container-high rounded-lg text-xs font-semibold text-on-surface hover:bg-surface-container transition-colors cursor-pointer"
                >
                  Paste
                </button>
              </div>
              <p className="text-[11px] text-on-surface-variant flex items-center gap-1">
                <Info className="w-3.5 h-3.5 text-secondary shrink-0" />
                <span>Found as &apos;UPI Ref ID&apos;, &apos;UTR&apos; or &apos;Transaction ID&apos; in GPay, PhonePe, Paytm.</span>
              </p>
            </div>

            {/* Optional Screenshot Upload */}
            <div className="space-y-1.5">
              <span className="text-xs font-semibold text-on-surface block">
                Payment Screenshot (Optional)
              </span>
              <label className="w-full bg-surface-container-low hover:bg-surface-container rounded-xl p-3.5 flex flex-col items-center justify-center cursor-pointer transition-colors text-center border border-dashed border-outline-variant/60">
                <UploadCloud className="w-6 h-6 text-secondary mb-1" />
                <span className="text-xs font-semibold text-on-surface">
                  {screenshotFile ? screenshotFile.name : "Attach payment screenshot"}
                </span>
                <span className="text-[10px] text-on-surface-variant mt-0.5">
                  JPEG or PNG (up to 8MB)
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
            </div>

            {claimError && (
              <p className="text-xs font-medium text-error">{claimError}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowClaimModal(false)}
                className="px-4 py-2.5 rounded-full text-xs font-semibold border border-outline-variant text-on-surface hover:bg-surface-container cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submittingClaim || uploadingScreenshot || utrNumber.trim().length < 6}
                className="px-6 py-2.5 rounded-full text-xs font-bold bg-primary text-on-primary hover:opacity-95 disabled:opacity-50 inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                {submittingClaim || uploadingScreenshot ? "Submitting…" : "Submit Claim"}
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
