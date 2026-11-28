"use client";

import React, { useState } from "react";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  MessageSquare,
  Receipt,
  Send,
  Sparkles,
  Star,
  X,
} from "lucide-react";
import { FEEDBACK_TAGS, buildGoogleReviewUrl } from "@/lib/feedback";
import type {
  BillDTO,
  FeedbackDTO,
  RestaurantDTO,
  TableDTO,
} from "@/types/platform";
import { formatMoney } from "./format";

interface PostPaymentFeedbackProps {
  bill: BillDTO;
  restaurant: RestaurantDTO;
  table: TableDTO;
  existingFeedback: FeedbackDTO | null;
  guestSessionId: string;
  googlePlaceId?: string;
  onFeedbackSubmitted: (feedback: FeedbackDTO) => void;
  onDismiss?: () => void;
}

export function PostPaymentFeedback({
  bill,
  restaurant,
  table,
  existingFeedback,
  guestSessionId,
  googlePlaceId,
  onFeedbackSubmitted,
  onDismiss,
}: PostPaymentFeedbackProps) {
  const [rating, setRating] = useState<number>(existingFeedback?.rating || 5);
  const [hoverRating, setHoverRating] = useState<number>(0);
  const [selectedTags, setSelectedTags] = useState<string[]>(
    existingFeedback?.tags || []
  );
  const [comment, setComment] = useState<string>(
    existingFeedback?.comment || ""
  );
  const [showReceipt, setShowReceipt] = useState(false);
  const [showPrivateSheet, setShowPrivateSheet] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<FeedbackDTO | null>(existingFeedback);
  const [googleClicked, setGoogleClicked] = useState<boolean>(
    Boolean(existingFeedback?.googleReviewClicked)
  );

  const isAlreadySubmitted = Boolean(feedback?.submittedAt);
  const effectiveRating = hoverRating || rating;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleGoogleReviewClick = async () => {
    setGoogleClicked(true);
    if (!googlePlaceId) return;

    const url = buildGoogleReviewUrl(googlePlaceId);
    if (!url) return;
    window.open(url, "_blank", "noopener,noreferrer");

    try {
      const res = await fetch("/api/public/feedback/google-click", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantSlug: restaurant.slug,
          tableNumber: table.tableNumber,
          tableToken: table.qrToken,
          guestSessionId,
          billId: bill._id,
          rating,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.feedback) {
          setFeedback(data.feedback);
        }
      }
    } catch {
      // Non-blocking telemetry
    }
  };

  const handleSubmitPrivateFeedback = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (isAlreadySubmitted || submitting) return;

    setSubmitting(true);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/public/feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantSlug: restaurant.slug,
          tableNumber: table.tableNumber,
          tableToken: table.qrToken,
          guestSessionId,
          billId: bill._id,
          rating,
          comment: comment.trim(),
          tags: selectedTags,
          googleReviewClicked: googleClicked,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Unable to submit feedback");
        return;
      }

      if (data.feedback) {
        setFeedback(data.feedback);
        onFeedbackSubmitted(data.feedback);
        setShowPrivateSheet(false);
      }
    } catch {
      setErrorMsg("Network error submitting feedback. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="w-full max-w-[560px] mx-auto flex flex-col gap-space-lg pb-space-xl">
      {/* 1. Payment Success Banner */}
      <section className="bg-surface-container-lowest rounded-2xl p-space-lg shadow-sm flex flex-col items-center text-center relative overflow-hidden">
        <div className="w-16 h-16 rounded-full bg-secondary-container flex items-center justify-center text-secondary mb-3 shadow-inner">
          <CheckCircle2 className="w-8 h-8 text-[#2e7d32] dark:text-[#51df96]" />
        </div>
        <span className="font-label-sm text-secondary uppercase tracking-widest font-bold">
          Settlement Confirmed
        </span>
        <h1 className="font-headline-lg text-headline-lg text-on-surface font-semibold tracking-tight mt-1">
          Payment Successful
        </h1>
        <div className="font-headline-lg text-headline-lg text-primary font-bold tracking-tight mt-2">
          {formatMoney(
            restaurant.currencySymbol,
            bill.totalAmount,
            restaurant.currency
          )}
        </div>
        <p className="font-body-sm text-on-surface-variant mt-1">
          Paid via UPI · {bill.customerUtr ? `Ref #${bill.customerUtr}` : "Verified by staff"}
        </p>

        {/* Folio Metadata Strip */}
        <div className="w-full mt-space-md pt-space-sm bg-surface-container-low rounded-xl px-space-md py-space-sm flex flex-wrap items-center justify-between gap-2 text-left text-xs text-on-surface-variant">
          <div>
            <span className="font-medium text-on-surface">Table {table.tableNumber}</span>
            <span> ({table.zone})</span>
          </div>
          <div className="font-mono text-on-surface">
            {bill.billNumber || `#BILL-${bill._id.slice(-6)}`}
          </div>
        </div>

        {/* Collapsible Itemized Receipt */}
        <div className="w-full mt-space-sm text-left">
          <button
            type="button"
            onClick={() => setShowReceipt(!showReceipt)}
            className="w-full py-2 px-3 rounded-lg bg-surface hover:bg-surface-container transition-colors flex items-center justify-between text-xs font-semibold text-on-surface cursor-pointer"
          >
            <span className="inline-flex items-center gap-1.5">
              <Receipt className="w-4 h-4 text-primary" />
              Itemized Receipt ({bill.items.length} items)
            </span>
            {showReceipt ? (
              <ChevronUp className="w-4 h-4 text-on-surface-variant" />
            ) : (
              <ChevronDown className="w-4 h-4 text-on-surface-variant" />
            )}
          </button>

          {showReceipt && (
            <div className="mt-2 bg-surface-container-low rounded-xl p-space-md space-y-2 text-xs">
              {bill.items.map((it, i) => (
                <div key={i} className="flex justify-between items-start gap-2">
                  <div className="min-w-0">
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
              <div className="border-t border-outline-variant pt-2 mt-2 space-y-1 text-on-surface-variant">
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
                <div className="flex justify-between font-bold text-sm text-on-surface pt-1 border-t border-outline-variant">
                  <span>Total Paid</span>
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
      </section>

      {/* 2. Feedback Experience Card */}
      <section className="bg-surface-container-lowest rounded-2xl p-space-lg shadow-sm flex flex-col items-center text-center">
        {isAlreadySubmitted ? (
          <div className="py-4 space-y-2">
            <div className="w-12 h-12 mx-auto rounded-full bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed shadow-sm">
              <Sparkles className="w-6 h-6 text-primary" />
            </div>
            <h2 className="font-headline-md text-headline-md text-on-surface font-semibold">
              Thank You for Your Feedback!
            </h2>
            <p className="font-body-sm text-on-surface-variant max-w-xs mx-auto">
              Your remarks have been shared with our team at {restaurant.name}.
            </p>
            <div className="flex items-center justify-center gap-1 pt-2">
              {[1, 2, 3, 4, 5].map((s) => (
                <Star
                  key={s}
                  className={`w-5 h-5 ${
                    s <= (feedback?.rating || 5)
                      ? "fill-primary text-primary"
                      : "text-outline-variant"
                  }`}
                />
              ))}
            </div>
            {onDismiss && (
              <button
                type="button"
                onClick={onDismiss}
                className="mt-4 px-6 py-2.5 rounded-full bg-surface-container-high hover:bg-surface-container text-on-surface font-label-md transition-colors cursor-pointer"
              >
                Return to Menu
              </button>
            )}
          </div>
        ) : (
          <>
            <span className="font-label-sm text-secondary uppercase tracking-widest font-bold">
              Guest Feedback
            </span>
            <h2 className="font-headline-md text-headline-md text-on-surface font-semibold tracking-tight mt-1">
              How was your experience?
            </h2>
            <p className="font-body-sm text-on-surface-variant mt-1">
              Tap a star to rate your dining at Table {table.tableNumber}
            </p>

            {/* 1-5 Animated Star Selector */}
            <div className="flex items-center justify-center gap-2 my-4">
              {[1, 2, 3, 4, 5].map((starVal) => {
                const filled = starVal <= effectiveRating;
                return (
                  <button
                    key={starVal}
                    type="button"
                    aria-label={`Rate ${starVal} out of 5 stars`}
                    onClick={() => {
                      setRating(starVal);
                      setShowPrivateSheet(true);
                    }}
                    onMouseEnter={() => setHoverRating(starVal)}
                    onMouseLeave={() => setHoverRating(0)}
                    className="p-1.5 transition-transform active:scale-125 hover:scale-110 cursor-pointer"
                  >
                    <Star
                      className={`w-9 h-9 transition-colors ${
                        filled
                          ? "fill-primary text-primary drop-shadow-sm"
                          : "text-outline-variant"
                      }`}
                    />
                  </button>
                );
              })}
            </div>

            {/* Review Options (ALWAYS visible for ALL ratings 1-5, no gating, no rewards) */}
            <div className="w-full flex flex-col gap-2.5 mt-2">
              {googlePlaceId && (
                <button
                  type="button"
                  onClick={handleGoogleReviewClick}
                  className="w-full min-h-[48px] py-3 px-4 rounded-xl border border-outline-variant hover:bg-surface-container-low font-label-md text-on-surface font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ExternalLink className="w-4 h-4 text-primary" />
                  <span>Share your experience on Google</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowPrivateSheet(true)}
                className="w-full min-h-[48px] py-3 px-4 rounded-xl bg-primary text-on-primary font-label-md font-semibold inline-flex items-center justify-center gap-2 shadow-sm transition-opacity hover:opacity-95 cursor-pointer"
              >
                <MessageSquare className="w-4 h-4" />
                <span>Send Private Feedback to Staff</span>
              </button>

              {onDismiss && (
                <button
                  type="button"
                  onClick={onDismiss}
                  className="py-2 text-xs text-on-surface-variant hover:text-on-surface cursor-pointer"
                >
                  Skip for now
                </button>
              )}
            </div>
          </>
        )}
      </section>

      {/* Private Feedback Drawer / Modal */}
      {showPrivateSheet && !isAlreadySubmitted && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-lg bg-surface-container-lowest rounded-t-3xl sm:rounded-2xl p-space-lg shadow-xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-2 border-b border-outline-variant">
              <div>
                <span className="font-label-sm text-secondary uppercase tracking-wider font-bold">
                  Private Feedback
                </span>
                <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                  Tell us about your visit
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrivateSheet(false)}
                className="p-1 rounded-full text-on-surface-variant hover:text-on-surface cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Selected Star Rating Indicator */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-on-surface-variant font-medium">Rating:</span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRating(s)}
                    className="cursor-pointer"
                  >
                    <Star
                      className={`w-5 h-5 ${
                        s <= rating
                          ? "fill-primary text-primary"
                          : "text-outline-variant"
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            {/* Category Tags */}
            <div>
              <label className="block text-xs font-semibold text-on-surface-variant mb-1.5">
                What stood out? (Optional tags)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {FEEDBACK_TAGS.map((tag) => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? "bg-primary text-on-primary shadow-xs"
                          : "bg-surface-container-high text-on-surface-variant hover:bg-surface-container"
                      }`}
                    >
                      {tag}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Comment Area */}
            <div>
              <div className="flex justify-between items-center mb-1 text-xs text-on-surface-variant">
                <span className="font-semibold">Your Comments</span>
                <span className="font-mono">{comment.length}/500</span>
              </div>
              <textarea
                rows={4}
                maxLength={500}
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share any thoughts on food quality, service pace, atmosphere..."
                className="w-full rounded-xl border border-outline-variant bg-surface-container-low p-3 text-sm text-on-surface placeholder:text-on-surface-variant/60 focus:bg-surface-container-lowest focus:ring-2 focus:ring-primary focus:outline-none"
              />
            </div>

            {errorMsg && (
              <p className="text-xs font-medium text-error">{errorMsg}</p>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPrivateSheet(false)}
                className="px-4 py-2.5 rounded-full text-xs font-semibold border border-outline-variant text-on-surface hover:bg-surface-container cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleSubmitPrivateFeedback()}
                className="px-6 py-2.5 rounded-full text-xs font-bold bg-primary text-on-primary hover:opacity-95 disabled:opacity-60 inline-flex items-center gap-1.5 shadow-sm cursor-pointer"
              >
                {submitting ? "Sending…" : "Submit Feedback"}
                <Send className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
