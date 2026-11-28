"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ExternalLink,
  MessageSquareHeart,
  Search,
  Settings,
  Star,
} from "lucide-react";
import { useStaffLive } from "@/lib/use-staff-live";
import type { FeedbackDTO } from "@/types/platform";

interface FeedbackMetrics {
  averageRating: number;
  totalReviews: number;
  googleClickCount: number;
  needsAttentionCount: number;
  distribution: Record<number, number>;
}

interface FeedbackDashboardProps {
  initialFeedbacks: FeedbackDTO[];
  initialMetrics: FeedbackMetrics;
  tables: { _id: string; tableNumber: string; zone: string }[];
  settings: {
    googlePlaceId: string;
    googleReviewUrl: string | null;
    enableFeedbackFlow: boolean;
  };
  restaurantName: string;
}

export default function FeedbackDashboard({
  initialFeedbacks,
  initialMetrics,
  tables,
  settings,
  restaurantName,
}: FeedbackDashboardProps) {
  const [feedbacks, setFeedbacks] = useState<FeedbackDTO[]>(initialFeedbacks);
  const [metrics, setMetrics] = useState<FeedbackMetrics>(initialMetrics);
  const [ratingFilter, setRatingFilter] = useState<string>("all");
  const [dateRange, setDateRange] = useState<string>("all");
  const [tableFilter, setTableFilter] = useState<string>("all");
  const [search, setSearch] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  useStaffLive({ chimeOn: ["feedback:new"] });

  const fetchFiltered = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({
        rating: ratingFilter,
        dateRange,
        table: tableFilter,
        search,
      });
      const res = await fetch(`/api/feedback?${qs.toString()}`);
      if (!res.ok) return;
      const data = await res.json();
      setFeedbacks(data.feedbacks ?? []);
      if (data.metrics) setMetrics(data.metrics);
    } finally {
      setLoading(false);
    }
  }, [ratingFilter, dateRange, tableFilter, search]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchFiltered();
    }, 150);
    return () => clearTimeout(t);
  }, [fetchFiltered]);

  async function handleToggleResolve(fb: FeedbackDTO) {
    setResolvingId(fb._id);
    const nextStatus = fb.status === "resolved" ? "new" : "resolved";
    try {
      const res = await fetch(`/api/feedback/${fb._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      if (res.ok) {
        await fetchFiltered();
      }
    } finally {
      setResolvingId(null);
    }
  }

  return (
    <div
      className="p-6 max-w-7xl mx-auto space-y-6"
      style={{ background: "var(--stitch-surface)" }}
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1
              className="text-2xl font-bold"
              style={{
                fontFamily: "var(--font-playfair)",
                color: "var(--stitch-on-surface)",
              }}
            >
              Guest Feedback &amp; Reviews
            </h1>
            {metrics.needsAttentionCount > 0 && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-error-container text-on-error-container text-xs font-bold">
                <span className="w-2 h-2 rounded-full bg-error animate-ping" />
                {metrics.needsAttentionCount} Needs Attention
              </span>
            )}
          </div>
          <p
            className="text-sm mt-0.5"
            style={{ color: "var(--stitch-on-surface-variant)" }}
          >
            Verified post-payment guest ratings &amp; private feedback for {restaurantName}
          </p>
        </div>
        <Link
          href="/admin/settings"
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold border"
          style={{
            background: "var(--stitch-surface-container-lowest)",
            borderColor: "var(--stitch-outline-variant)",
            color: "var(--stitch-on-surface)",
          }}
        >
          <Settings className="w-4 h-4" />
          Google Place ID Settings
        </Link>
      </div>

      {/* Main 12-Col Bento */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-9 space-y-6">
          {/* 4 KPI Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div
              className="rounded-xl p-4 border shadow-xs"
              style={{
                background: "var(--stitch-surface-container-lowest)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            >
              <span className="text-xs uppercase font-bold tracking-wider opacity-70 block">
                Avg Guest Rating
              </span>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold">
                  {metrics.totalReviews > 0 ? metrics.averageRating.toFixed(1) : "—"}
                </span>
                <div className="flex items-center text-primary">
                  <Star className="w-4 h-4 fill-current" />
                </div>
              </div>
              <span className="text-xs opacity-70 mt-1 block">
                Based on {metrics.totalReviews} reviews
              </span>
            </div>

            <div
              className="rounded-xl p-4 border shadow-xs"
              style={{
                background: "var(--stitch-surface-container-lowest)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            >
              <span className="text-xs uppercase font-bold tracking-wider opacity-70 block">
                Total Reviews
              </span>
              <div className="mt-2 text-3xl font-extrabold">
                {metrics.totalReviews}
              </div>
              <span className="text-xs opacity-70 mt-1 block">
                Paid bill submissions
              </span>
            </div>

            <div
              className="rounded-xl p-4 border shadow-xs"
              style={{
                background: "var(--stitch-surface-container-lowest)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            >
              <span className="text-xs uppercase font-bold tracking-wider opacity-70 block">
                Google Review Clicks
              </span>
              <div className="mt-2 text-3xl font-extrabold">
                {metrics.googleClickCount}
              </div>
              <span className="text-xs opacity-70 mt-1 block">
                Customers redirected to Google
              </span>
            </div>

            <div
              className="rounded-xl p-4 border shadow-xs"
              style={{
                background:
                  metrics.needsAttentionCount > 0
                    ? "var(--stitch-error-container)"
                    : "var(--stitch-surface-container-lowest)",
                borderColor:
                  metrics.needsAttentionCount > 0
                    ? "var(--stitch-error)"
                    : "var(--stitch-outline-variant)",
              }}
            >
              <span
                className="text-xs uppercase font-bold tracking-wider block"
                style={{
                  color:
                    metrics.needsAttentionCount > 0
                      ? "var(--stitch-error)"
                      : "var(--stitch-on-surface-variant)",
                }}
              >
                Low Ratings (1–2 ★)
              </span>
              <div
                className="mt-2 text-3xl font-extrabold"
                style={{
                  color:
                    metrics.needsAttentionCount > 0
                      ? "var(--stitch-error)"
                      : "var(--stitch-on-surface)",
                }}
              >
                {metrics.needsAttentionCount}
              </div>
              <span className="text-xs opacity-80 mt-1 block">
                Unresolved follow-ups
              </span>
            </div>
          </div>

          {/* Rating Distribution */}
          <div
            className="rounded-xl p-5 border shadow-xs space-y-3"
            style={{
              background: "var(--stitch-surface-container-lowest)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <h2 className="text-base font-bold">Rating Distribution</h2>
            <div className="space-y-2">
              {[5, 4, 3, 2, 1].map((star) => {
                const count = metrics.distribution[star] || 0;
                const pct =
                  metrics.totalReviews > 0
                    ? Math.round((count / metrics.totalReviews) * 100)
                    : 0;
                const isLow = star <= 2;

                return (
                  <div
                    key={star}
                    className={`flex items-center gap-3 px-2 py-1 rounded-lg ${
                      isLow && count > 0 ? "bg-error-container/20" : ""
                    }`}
                  >
                    <span
                      className={`w-12 text-xs font-bold ${
                        isLow ? "text-error" : "text-on-surface"
                      }`}
                    >
                      {star} ★
                    </span>
                    <div className="flex-1 h-2.5 rounded-full bg-surface-container overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${pct}%`,
                          background: isLow ? "#ba1a1a" : "#1e7e4e",
                        }}
                      />
                    </div>
                    <span className="w-10 text-right text-xs font-bold tabular-nums">
                      {count}
                    </span>
                    <span className="w-10 text-right text-xs opacity-70 tabular-nums">
                      {pct}%
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Filter Bar */}
          <div
            className="rounded-xl p-4 border shadow-xs space-y-3"
            style={{
              background: "var(--stitch-surface-container-lowest)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <div className="flex flex-wrap items-center gap-1.5">
              {[
                { key: "all", label: "All Ratings" },
                { key: "5", label: "5 Stars" },
                { key: "4", label: "4 Stars" },
                { key: "3", label: "3 Stars" },
                { key: "low", label: "Needs Attention (1–2 Stars)" },
              ].map((pill) => {
                const active = ratingFilter === pill.key;
                const isLow = pill.key === "low";
                return (
                  <button
                    key={pill.key}
                    type="button"
                    onClick={() => setRatingFilter(pill.key)}
                    className="px-3 py-1.5 rounded-full text-xs font-semibold cursor-pointer transition-colors"
                    style={{
                      background: active
                        ? isLow
                          ? "#ba1a1a"
                          : "var(--stitch-primary)"
                        : isLow
                        ? "var(--stitch-error-container)"
                        : "var(--stitch-surface-container-low)",
                      color: active
                        ? "#ffffff"
                        : isLow
                        ? "var(--stitch-error)"
                        : "var(--stitch-on-surface)",
                    }}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <div className="sm:col-span-6 relative">
                <Search className="w-4 h-4 absolute left-3 top-2.5 opacity-50" />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search comments, tags, table, or bill..."
                  className="w-full rounded-full pl-9 pr-4 py-1.5 text-sm border"
                  style={{
                    background: "var(--stitch-surface-container-low)",
                    borderColor: "var(--stitch-outline-variant)",
                  }}
                />
              </div>
              <div className="sm:col-span-3">
                <select
                  value={tableFilter}
                  onChange={(e) => setTableFilter(e.target.value)}
                  className="w-full rounded-full px-3 py-1.5 text-xs font-semibold border"
                  style={{
                    background: "var(--stitch-surface-container-low)",
                    borderColor: "var(--stitch-outline-variant)",
                  }}
                >
                  <option value="all">All Tables</option>
                  {tables.map((t) => (
                    <option key={t._id} value={t.tableNumber}>
                      Table {t.tableNumber} ({t.zone})
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-3">
                <select
                  value={dateRange}
                  onChange={(e) => setDateRange(e.target.value)}
                  className="w-full rounded-full px-3 py-1.5 text-xs font-semibold border"
                  style={{
                    background: "var(--stitch-surface-container-low)",
                    borderColor: "var(--stitch-outline-variant)",
                  }}
                >
                  <option value="all">All Time</option>
                  <option value="today">Today</option>
                  <option value="7d">Last 7 Days</option>
                  <option value="30d">Last 30 Days</option>
                </select>
              </div>
            </div>
          </div>

          {/* Feedback Feed Table */}
          {loading && feedbacks.length === 0 ? (
            <div className="p-10 text-center text-sm opacity-70">
              Loading feedback records…
            </div>
          ) : feedbacks.length === 0 ? (
            <div
              className="rounded-xl border p-10 text-center space-y-2"
              style={{
                background: "var(--stitch-surface-container-lowest)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            >
              <MessageSquareHeart className="w-8 h-8 mx-auto opacity-40" />
              <p className="font-bold text-sm">No guest feedback records found</p>
              <p className="text-xs opacity-70">
                Feedback submitted by customers after paying their bill will appear here in real time.
              </p>
            </div>
          ) : (
            <div
              className="rounded-xl border overflow-hidden shadow-xs"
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
                      <th className="py-3 px-4">Table &amp; Bill</th>
                      <th className="py-3 px-4">Rating</th>
                      <th className="py-3 px-4 w-2/5">Comment &amp; Tags</th>
                      <th className="py-3 px-4">Channel</th>
                      <th className="py-3 px-4">Time</th>
                      <th className="py-3 px-4 text-right">Resolution</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {feedbacks.map((fb) => {
                      const isLow = fb.rating <= 2;
                      return (
                        <tr
                          key={fb._id}
                          style={{
                            background: isLow && fb.status !== "resolved"
                              ? "rgba(186, 26, 26, 0.06)"
                              : undefined,
                          }}
                        >
                          <td className="py-3.5 px-4 align-top">
                            <div className="font-bold">Table {fb.tableNumber}</div>
                            <div className="text-xs opacity-70">{fb.tableZone}</div>
                            {fb.billNumber && (
                              <div className="text-xs font-mono opacity-60">
                                {fb.billNumber}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            <div className="flex items-center gap-0.5">
                              {[1, 2, 3, 4, 5].map((n) => (
                                <Star
                                  key={n}
                                  className={`w-4 h-4 ${
                                    n <= fb.rating
                                      ? isLow
                                        ? "text-[#ba1a1a] fill-[#ba1a1a]"
                                        : "text-[#c94a12] fill-[#c94a12]"
                                      : "text-gray-300"
                                  }`}
                                />
                              ))}
                            </div>
                            <span
                              className={`text-xs font-bold block mt-1 ${
                                isLow ? "text-[#ba1a1a]" : "opacity-80"
                              }`}
                            >
                              {fb.rating}.0 ★
                            </span>
                          </td>
                          <td className="py-3.5 px-4 align-top space-y-1.5">
                            {fb.comment ? (
                              <p className="text-sm font-medium">“{fb.comment}”</p>
                            ) : (
                              <p className="text-xs italic opacity-60">
                                No written comment
                              </p>
                            )}
                            {fb.tags?.length > 0 && (
                              <div className="flex flex-wrap gap-1">
                                {fb.tags.map((tag) => (
                                  <span
                                    key={tag}
                                    className="px-2 py-0.5 rounded-full text-[11px] font-semibold"
                                    style={{
                                      background: isLow
                                        ? "#ffdad6"
                                        : "var(--stitch-surface-container)",
                                      color: isLow
                                        ? "#ba1a1a"
                                        : "var(--stitch-on-surface-variant)",
                                    }}
                                  >
                                    {tag}
                                  </span>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="py-3.5 px-4 align-top">
                            {fb.googleReviewClicked && (
                              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#bceecb] text-[#1d442d] text-[11px] font-semibold mb-1">
                                <ExternalLink className="w-3 h-3" />
                                Google Clicked
                              </span>
                            )}
                            {fb.submittedAt && (
                              <span className="block text-xs opacity-75">
                                Private Feedback
                              </span>
                            )}
                          </td>
                          <td className="py-3.5 px-4 align-top text-xs opacity-75 whitespace-nowrap">
                            {new Date(fb.createdAt).toLocaleString()}
                          </td>
                          <td className="py-3.5 px-4 align-top text-right">
                            {fb.status === "resolved" ? (
                              <div className="flex flex-col items-end gap-1">
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#bceecb] text-[#1d442d] text-xs font-semibold">
                                  <Check className="w-3.5 h-3.5" />
                                  Resolved
                                </span>
                                {fb.resolvedByName && (
                                  <span className="text-[11px] opacity-65">
                                    by {fb.resolvedByName}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="flex flex-col items-end gap-1.5">
                                {isLow && (
                                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#ba1a1a] text-white text-[11px] font-bold">
                                    <AlertTriangle className="w-3 h-3" /> Follow Up
                                  </span>
                                )}
                                <button
                                  type="button"
                                  disabled={resolvingId === fb._id}
                                  onClick={() => handleToggleResolve(fb)}
                                  className="px-3 py-1.5 rounded-full text-xs font-bold cursor-pointer disabled:opacity-50"
                                  style={{
                                    background: "var(--stitch-primary)",
                                    color: "var(--stitch-on-primary)",
                                  }}
                                >
                                  Mark Resolved
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Google Link Summary */}
        <div className="xl:col-span-3 space-y-4">
          <div
            className="rounded-xl p-5 border shadow-xs space-y-3"
            style={{
              background: "var(--stitch-surface-container-lowest)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-sm">Google Review Integration</h3>
              <span
                className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full"
                style={{
                  background: settings.enableFeedbackFlow ? "#bceecb" : "#e5e2dd",
                  color: settings.enableFeedbackFlow ? "#1d442d" : "#615a54",
                }}
              >
                <CheckCircle2 className="w-3 h-3" />
                {settings.enableFeedbackFlow ? "Active" : "Disabled"}
              </span>
            </div>

            <div className="text-xs space-y-1">
              <span className="uppercase font-semibold opacity-70 block">
                Google Place ID
              </span>
              <span className="font-mono break-all block bg-surface-container-low p-2 rounded-lg">
                {settings.googlePlaceId || "Not configured"}
              </span>
            </div>

            {settings.googleReviewUrl && (
              <a
                href={settings.googleReviewUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5"
                style={{
                  background: "var(--stitch-primary)",
                  color: "var(--stitch-on-primary)",
                }}
              >
                <ExternalLink className="w-3.5 h-3.5" />
                Open Google Review Link
              </a>
            )}

            <Link
              href="/admin/settings"
              className="w-full py-2 px-3 rounded-xl text-xs font-semibold border flex items-center justify-center gap-1.5"
            >
              Configure in Settings
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
