"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  Globe,
  QrCode,
  RefreshCw,
} from "lucide-react";

export interface TableQr {
  _id: string;
  number: string;
  label?: string;
  zone?: string;
  status: string;
  isActive: boolean;
  qrToken: string;
  qrUrl: string;
  qrDataUrl: string;
}

interface QRStudioProps {
  tables: TableQr[];
  restaurantSlug: string;
  restaurantName: string;
  initialIsPublished: boolean;
  initialSelectedTableId?: string;
  resolvedBaseUrl: string;
  canManageQr: boolean;
  canPublish: boolean;
}

async function copyTextSafe(text: string): Promise<boolean> {
  try {
    if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback below for non-HTTPS LAN contexts
  }

  try {
    const textarea = document.createElement("textarea");
    textarea.value = text;
    textarea.setAttribute("readonly", "");
    textarea.style.position = "fixed";
    textarea.style.opacity = "0";
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand("copy");
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function QRStudio({
  tables: initialTables,
  restaurantName,
  initialIsPublished,
  initialSelectedTableId,
  resolvedBaseUrl,
  canManageQr,
  canPublish,
}: QRStudioProps) {
  const router = useRouter();
  const [tables, setTables] = useState<TableQr[]>(initialTables);
  const [selectedId, setSelectedId] = useState<string | null>(
    () =>
      initialTables.find((t) => t._id === initialSelectedTableId)?._id ??
      initialTables[0]?._id ??
      null
  );
  const [regenerating, setRegenerating] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [isPublished, setIsPublished] = useState(initialIsPublished);
  const [publishing, setPublishing] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    message: string;
  } | null>(null);

  const selected = tables.find((t) => t._id === selectedId) ?? tables[0] ?? null;

  async function handleCopyUrl(table: TableQr) {
    const ok = await copyTextSafe(table.qrUrl);
    if (ok) {
      setCopiedId(table._id);
      setFeedback({
        type: "success",
        message: `Copied absolute customer URL for Table ${table.number}.`,
      });
      setTimeout(() => {
        setCopiedId((curr) => (curr === table._id ? null : curr));
      }, 2200);
    } else {
      setFeedback({
        type: "error",
        message: "Clipboard unavailable. Select and copy the URL text directly.",
      });
    }
  }

  async function handlePublishMenu() {
    setPublishing(true);
    setFeedback(null);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublished: true }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({
          type: "error",
          message: data.error || "Could not publish menu.",
        });
        return;
      }
      setIsPublished(true);
      setFeedback({
        type: "success",
        message: "Digital menu is now published and live for QR scans.",
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while publishing menu.",
      });
    } finally {
      setPublishing(false);
    }
  }

  async function regenerate(tableId: string) {
    setRegenerating(tableId);
    setFeedback(null);
    try {
      const res = await fetch(`/api/tables/${tableId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ regenerateQr: true }),
      });
      const data = await res.json();
      if (!res.ok || !data.table) {
        setFeedback({
          type: "error",
          message: data.error || "Failed to regenerate QR code.",
        });
        return;
      }

      const updated = data.table;
      setTables((prev) =>
        prev.map((t) =>
          t._id === tableId
            ? {
                ...t,
                qrToken: updated.qrToken,
                qrUrl: updated.qrUrl,
                qrDataUrl: updated.qrDataUrl,
                isActive: Boolean(updated.isActive),
                status: updated.status,
              }
            : t
        )
      );
      setFeedback({
        type: "success",
        message: `Generated a new QR code for Table ${updated.number ?? updated.tableNumber} and revoked the previous token.`,
      });
      router.refresh();
    } catch {
      setFeedback({
        type: "error",
        message: "Network error while regenerating QR code.",
      });
    } finally {
      setRegenerating(null);
    }
  }

  function downloadQr(table: TableQr) {
    if (!table.qrDataUrl) return;
    const a = document.createElement("a");
    a.href = table.qrDataUrl;
    a.download = `table-${table.number}-qr.png`;
    a.click();
  }

  function handlePrintAll() {
    window.print();
  }

  const isLocalhostOrigin =
    resolvedBaseUrl.includes("://localhost") ||
    resolvedBaseUrl.includes("://127.0.0.1");

  return (
    <>
      <div
        className="p-6 max-w-6xl mx-auto space-y-5 print:hidden"
        style={{ background: "var(--stitch-surface)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1
              className="text-2xl font-bold"
              style={{
                fontFamily: "var(--font-playfair)",
                color: "var(--stitch-on-surface)",
              }}
            >
              QR Code Studio
            </h1>
            <p
              className="text-sm mt-1"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Generate, verify, download and print tabletop QR codes for{" "}
              {restaurantName}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border"
              style={{
                background: "var(--stitch-surface-container-low)",
                borderColor: "var(--stitch-outline-variant)",
                color: "var(--stitch-on-surface-variant)",
              }}
              title="Canonical base URL encoded inside all generated QR codes"
            >
              <Globe className="w-3.5 h-3.5" style={{ color: "var(--stitch-primary)" }} />
              {resolvedBaseUrl}
            </span>
            <button
              type="button"
              onClick={handlePrintAll}
              disabled={tables.length === 0}
              className="flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold text-white shadow-sm hover:brightness-105 cursor-pointer transition-all disabled:opacity-50"
              style={{ background: "var(--stitch-primary)" }}
              title="Open print preview to print or Save as PDF"
            >
              <span className="material-symbols-outlined text-[18px]">print</span>
              Print / Save QR Stands (PDF)
            </button>
          </div>
        </div>

        {!isPublished && (
          <div
            className="rounded-2xl border p-4 flex flex-wrap items-center justify-between gap-3"
            style={{
              background: "#fff5e8",
              borderColor: "#e6a23c",
              color: "#7a4400",
            }}
          >
            <div className="flex items-center gap-2.5 text-sm">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>
                <strong>Menu is currently in Draft mode.</strong> Customers who
                scan these QR codes will see a &ldquo;Coming Soon&rdquo; screen
                until you publish your menu.
              </span>
            </div>
            {canPublish && (
              <button
                type="button"
                onClick={handlePublishMenu}
                disabled={publishing}
                className="px-4 py-2 rounded-full text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                style={{ background: "var(--stitch-primary)" }}
              >
                {publishing ? "Publishing…" : "Publish Menu Now"}
              </button>
            )}
          </div>
        )}

        {isLocalhostOrigin && (
          <div
            className="rounded-2xl border p-4 flex items-center gap-2.5 text-xs"
            style={{
              background: "var(--stitch-error-container)",
              borderColor: "var(--stitch-error)",
              color: "var(--stitch-error)",
            }}
          >
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Current QR destination uses <code>{resolvedBaseUrl}</code>, which
              is only reachable on this device. Connect to Wi-Fi or set{" "}
              <code>NEXT_PUBLIC_APP_URL</code> to a LAN IP or tunnel URL for
              mobile scanning.
            </span>
          </div>
        )}

        {feedback && (
          <div
            className="rounded-xl border px-4 py-2.5 text-xs font-medium"
            style={{
              background:
                feedback.type === "success"
                  ? "#bceecb"
                  : "var(--stitch-error-container)",
              borderColor:
                feedback.type === "success"
                  ? "#346247"
                  : "var(--stitch-error)",
              color:
                feedback.type === "success" ? "#1d442d" : "var(--stitch-error)",
            }}
          >
            {feedback.message}
          </div>
        )}

        {tables.length === 0 ? (
          <div
            className="rounded-2xl border p-12 text-center space-y-3"
            style={{
              background: "var(--stitch-surface-container-low)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <QrCode
              className="w-12 h-12 mx-auto"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            />
            <p
              className="text-base font-semibold"
              style={{ color: "var(--stitch-on-surface)" }}
            >
              No dining tables configured yet
            </p>
            <p
              className="text-sm"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Create tables in Table Management to automatically generate secure
              QR stands.
            </p>
            <Link
              href="/admin/tables"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-semibold text-white"
              style={{ background: "var(--stitch-primary)" }}
            >
              Go to Table Management
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Table list */}
            <div
              className="rounded-2xl border overflow-hidden"
              style={{
                background: "var(--stitch-surface-container-low)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            >
              <div
                className="px-4 py-3 border-b text-xs font-bold uppercase tracking-widest"
                style={{
                  borderColor: "var(--stitch-outline-variant)",
                  color: "var(--stitch-on-surface-variant)",
                }}
              >
                All Tables ({tables.length})
              </div>
              <ul
                className="divide-y"
                style={{ borderColor: "var(--stitch-outline-variant)" }}
              >
                {tables.map((table) => (
                  <li key={table._id}>
                    <button
                      type="button"
                      onClick={() => setSelectedId(table._id)}
                      className="w-full px-4 py-3 flex items-center justify-between text-left transition-colors cursor-pointer"
                      style={{
                        background:
                          selected?._id === table._id
                            ? "var(--stitch-primary-container)"
                            : "transparent",
                      }}
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p
                            className="text-sm font-semibold"
                            style={{
                              color:
                                selected?._id === table._id
                                  ? "var(--stitch-on-primary-container)"
                                  : "var(--stitch-on-surface)",
                            }}
                          >
                            Table {table.number}
                          </p>
                          {!table.isActive && (
                            <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-red-100 text-red-700">
                              Inactive
                            </span>
                          )}
                        </div>
                        {table.label && (
                          <p
                            className="text-xs"
                            style={{ color: "var(--stitch-on-surface-variant)" }}
                          >
                            {table.label}
                          </p>
                        )}
                      </div>
                      <QrCode
                        className="w-4 h-4 shrink-0"
                        style={{ color: "var(--stitch-primary)" }}
                      />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* QR Preview */}
            <div className="lg:col-span-2">
              {selected ? (
                <div
                  className="rounded-2xl border p-6 flex flex-col items-center gap-5"
                  style={{
                    background: "var(--stitch-surface-container-low)",
                    borderColor: "var(--stitch-outline-variant)",
                  }}
                >
                  <div className="text-center">
                    <h2
                      className="text-xl font-bold"
                      style={{
                        fontFamily: "var(--font-playfair)",
                        color: "var(--stitch-on-surface)",
                      }}
                    >
                      Table {selected.number}
                      {selected.label &&
                      selected.label !== `Table ${selected.number}`
                        ? ` — ${selected.label}`
                        : ""}
                    </h2>
                    <p
                      className="text-xs mt-1"
                      style={{ color: "var(--stitch-on-surface-variant)" }}
                    >
                      {selected.zone || "Dining Hall"} · Token{" "}
                      <span className="font-mono">{selected.qrToken}</span>
                    </p>
                  </div>

                  {!selected.isActive && (
                    <div
                      className="w-full rounded-xl px-4 py-2.5 text-xs font-medium text-center border"
                      style={{
                        background: "var(--stitch-error-container)",
                        borderColor: "var(--stitch-error)",
                        color: "var(--stitch-error)",
                      }}
                    >
                      This table is currently deactivated. Re-enable it in Table
                      Management before seating guests.
                    </div>
                  )}

                  {/* QR image */}
                  <div
                    className="p-6 rounded-2xl border shadow-xs"
                    style={{
                      background: "white",
                      borderColor: "var(--stitch-outline-variant)",
                    }}
                  >
                    {selected.qrDataUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={selected.qrDataUrl}
                        alt={`QR code for table ${selected.number}`}
                        className="w-52 h-52"
                      />
                    ) : (
                      <div
                        className="w-52 h-52 flex items-center justify-center rounded-xl"
                        style={{ background: "var(--stitch-surface-container)" }}
                      >
                        <QrCode
                          className="w-16 h-16"
                          style={{ color: "var(--stitch-on-surface-variant)" }}
                        />
                      </div>
                    )}
                  </div>

                  {/* Canonical Destination URL */}
                  <div className="w-full space-y-1.5">
                    <p
                      className="text-[11px] font-semibold uppercase tracking-wider text-center"
                      style={{ color: "var(--stitch-on-surface-variant)" }}
                    >
                      Customer QR Destination URL (Encoded &amp; Shareable)
                    </p>
                    <div
                      data-testid="qr-destination-url"
                      className="w-full rounded-xl p-3 text-center text-xs font-mono break-all select-all border"
                      style={{
                        background: "var(--stitch-surface-container)",
                        borderColor: "var(--stitch-outline-variant)",
                        color: "var(--stitch-on-surface)",
                      }}
                    >
                      {selected.qrUrl}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 w-full">
                    <button
                      type="button"
                      onClick={() => handleCopyUrl(selected)}
                      className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold border cursor-pointer transition-colors"
                      style={{
                        background: "var(--stitch-surface-container-lowest)",
                        borderColor: "var(--stitch-outline-variant)",
                        color: "var(--stitch-on-surface)",
                      }}
                    >
                      {copiedId === selected._id ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" />
                          Copied URL
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          Copy URL
                        </>
                      )}
                    </button>

                    <a
                      href={selected.qrUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold border transition-colors"
                      style={{
                        background: "var(--stitch-surface-container-lowest)",
                        borderColor: "var(--stitch-outline-variant)",
                        color: "var(--stitch-on-surface)",
                      }}
                    >
                      <ExternalLink className="w-4 h-4" /> Open Menu
                    </a>

                    <button
                      type="button"
                      onClick={() => downloadQr(selected)}
                      disabled={!selected.qrDataUrl}
                      className="flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-sm font-semibold cursor-pointer disabled:opacity-50"
                      style={{
                        background: "var(--stitch-primary)",
                        color: "var(--stitch-on-primary)",
                      }}
                    >
                      <Download className="w-4 h-4" /> Download PNG
                    </button>

                    <button
                      type="button"
                      onClick={() => regenerate(selected._id)}
                      disabled={!canManageQr || regenerating === selected._id}
                      className="flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-opacity disabled:opacity-60 cursor-pointer"
                      style={{
                        background: "var(--stitch-surface-container-high)",
                        color: "var(--stitch-on-surface)",
                      }}
                    >
                      <RefreshCw
                        className={`w-4 h-4 ${
                          regenerating === selected._id ? "animate-spin" : ""
                        }`}
                      />
                      {selected.qrDataUrl ? "Regenerate QR" : "Generate QR"}
                    </button>
                  </div>
                </div>
              ) : null}
            </div>
          </div>
        )}
      </div>

      {/* Print-Only Table Stands Sheet (A4 layout with 2x2 cards) */}
      <div className="hidden print:grid grid-cols-2 gap-8 p-6 bg-white text-black min-h-screen">
        {tables.map((table) => (
          <div
            key={table._id}
            className="border-2 border-dashed border-neutral-400 p-6 rounded-2xl flex flex-col items-center justify-between text-center"
            style={{ minHeight: "380px", pageBreakInside: "avoid" }}
          >
            <div>
              <p className="text-xs uppercase tracking-widest font-bold text-neutral-500 mb-1">
                {restaurantName} · Digital Menu
              </p>
              <h2 className="text-2xl font-bold">Table {table.number}</h2>
              {table.label && table.label !== `Table ${table.number}` && (
                <p className="text-xs text-neutral-600">{table.label}</p>
              )}
            </div>

            <div className="my-2 p-3 bg-white border border-neutral-300 rounded-xl shadow-xs">
              {table.qrDataUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={table.qrDataUrl}
                  alt={`Table ${table.number} QR`}
                  className="w-44 h-44 object-contain"
                />
              )}
            </div>

            <div className="space-y-1 max-w-full">
              <p className="text-sm font-semibold text-neutral-800">
                Scan with Phone Camera to Order
              </p>
              <p className="text-[9px] text-neutral-500 font-mono break-all">
                {table.qrUrl}
              </p>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
