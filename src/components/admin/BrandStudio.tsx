"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  ExternalLink,
  ImagePlus,
  Palette,
  QrCode,
  Save,
  Star,
  Trash2,
  Type,
  ToggleLeft,
  ToggleRight,
  Wallet,
} from "lucide-react";
import {
  buildGoogleReviewUrl,
  isValidGooglePlaceId,
  isValidUpiId,
} from "@/lib/feedback";

interface BrandSettings {
  primaryColor: string;
  accentColor: string;
  surfaceColor: string;
  fontPairing: string;
  borderRadius: string;
  cardStyle: string;
  enableWaiterCall: boolean;
  enableBillRequest: boolean;
  enableSpecialInstructions: boolean;
  enableTableReservation: boolean;
  enableLoyaltyPoints: boolean;
  enableSommelierCall: boolean;
  enableVoiceServiceRequests: boolean;
  upiId?: string;
  upiAccountHolder?: string;
  upiQrImageUrl?: string;
  upiPaymentInstructions?: string;
  googlePlaceId?: string;
  enableFeedbackFlow?: boolean;
}

interface BrandStudioProps {
  settings: BrandSettings | null;
  restaurantName: string;
  restaurantInfo?: {
    address: string;
    phone: string;
    taxRate: number;
    serviceChargeRate: number;
  };
}

const THEME_PRESETS = [
  {
    name: "Velouté Ivory",
    emoji: "🍶",
    primary: "#a03400",
    accent: "#346247",
    surface: "#fffbf9",
    description: "Warm terracotta & sage",
  },
  {
    name: "Noir Charcoal",
    emoji: "🌑",
    primary: "#e2632b",
    accent: "#4ade80",
    surface: "#121110",
    description: "Dark elegance",
  },
  {
    name: "Tuscan Clay",
    emoji: "🏺",
    primary: "#c24b18",
    accent: "#a0522d",
    surface: "#fdf8f4",
    description: "Mediterranean warmth",
  },
  {
    name: "Kyoto Minimal",
    emoji: "🌸",
    primary: "#8b4f71",
    accent: "#2e7d7d",
    surface: "#fafaf9",
    description: "Zen restraint",
  },
];

const FONT_PAIRINGS = [
  { value: "playfair-jakarta", label: "Playfair + Jakarta (Editorial)" },
  { value: "cinzel-outfit", label: "Cinzel + Outfit (Classical)" },
  { value: "grotesk-inter", label: "Inter + Inter (Modern Clean)" },
];

function normalizeFontPairing(raw?: string): string {
  if (raw === "playfair_jakarta") return "playfair-jakarta";
  if (raw === "cinzel_outfit") return "cinzel-outfit";
  if (raw === "inter_inter") return "grotesk-inter";
  return raw || "playfair-jakarta";
}

function Toggle({
  value,
  onChange,
  label,
  hint,
}: {
  value: boolean;
  onChange: (v: boolean) => void;
  label: string;
  hint?: string;
}) {
  return (
    <div
      className="flex items-center justify-between py-3 border-b last:border-0 gap-3"
      style={{ borderColor: "var(--stitch-outline-variant)" }}
    >
      <div>
        <span className="text-sm font-medium block" style={{ color: "var(--stitch-on-surface)" }}>
          {label}
        </span>
        {hint && (
          <span className="text-xs block mt-0.5" style={{ color: "var(--stitch-on-surface-variant)" }}>
            {hint}
          </span>
        )}
      </div>
      <button type="button" onClick={() => onChange(!value)} className="transition-colors shrink-0 cursor-pointer">
        {value ? (
          <ToggleRight className="w-8 h-8" style={{ color: "var(--stitch-primary)" }} />
        ) : (
          <ToggleLeft className="w-8 h-8" style={{ color: "var(--stitch-on-surface-variant)" }} />
        )}
      </button>
    </div>
  );
}

export default function BrandStudio({
  settings,
  restaurantName,
  restaurantInfo,
}: BrandStudioProps) {
  const defaults: BrandSettings = {
    primaryColor: "#a03400",
    accentColor: "#346247",
    surfaceColor: "#fffbf9",
    fontPairing: "playfair-jakarta",
    borderRadius: "rounded",
    cardStyle: "elevated",
    enableWaiterCall: true,
    enableBillRequest: true,
    enableSpecialInstructions: true,
    enableTableReservation: false,
    enableLoyaltyPoints: false,
    enableSommelierCall: false,
    enableVoiceServiceRequests: true,
    upiId: "",
    upiAccountHolder: restaurantName,
    upiQrImageUrl: "",
    upiPaymentInstructions: "",
    googlePlaceId: "",
    enableFeedbackFlow: true,
  };

  const [form, setForm] = useState<BrandSettings>(() => ({
    ...defaults,
    ...(settings ?? {}),
    fontPairing: normalizeFontPairing(settings?.fontPairing),
    upiId: settings?.upiId ?? "",
    upiAccountHolder: settings?.upiAccountHolder ?? restaurantName,
    upiQrImageUrl: settings?.upiQrImageUrl ?? "",
    upiPaymentInstructions: settings?.upiPaymentInstructions ?? "",
    googlePlaceId: settings?.googlePlaceId ?? "",
    enableFeedbackFlow: settings?.enableFeedbackFlow ?? true,
    enableVoiceServiceRequests: settings?.enableVoiceServiceRequests ?? true,
  }));

  const [address, setAddress] = useState(restaurantInfo?.address ?? "");
  const [phone, setPhone] = useState(restaurantInfo?.phone ?? "");
  const [taxPercent, setTaxPercent] = useState(
    String((restaurantInfo?.taxRate ?? 0.05) * 100)
  );
  const [serviceChargePercent, setServiceChargePercent] = useState(
    String((restaurantInfo?.serviceChargeRate ?? 0) * 100)
  );

  const [uploadingQr, setUploadingQr] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedLink, setCopiedLink] = useState(false);

  function applyPreset(preset: (typeof THEME_PRESETS)[0]) {
    setForm((prev) => ({
      ...prev,
      primaryColor: preset.primary,
      accentColor: preset.accent,
      surfaceColor: preset.surface,
    }));
  }

  async function handleQrUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingQr(true);
    setErrorMsg(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("folder", "upi-qr");
      const res = await fetch("/api/upload/image", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Failed to upload UPI QR image");
        return;
      }
      setForm((prev) => ({ ...prev, upiQrImageUrl: data.url }));
    } catch {
      setErrorMsg("Network error uploading UPI QR image");
    } finally {
      setUploadingQr(false);
      e.target.value = "";
    }
  }

  async function handleSave() {
    setErrorMsg(null);
    const cleanUpi = (form.upiId ?? "").trim();
    if (cleanUpi && !isValidUpiId(cleanUpi)) {
      setErrorMsg("Invalid UPI ID format. Example: restaurant@upi or business@okicici");
      return;
    }
    const cleanPlaceId = (form.googlePlaceId ?? "").trim();
    if (cleanPlaceId && !isValidGooglePlaceId(cleanPlaceId)) {
      setErrorMsg("Invalid Google Place ID format.");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          primaryColor: form.primaryColor,
          botanicalColor: form.accentColor,
          surfaceColor: form.surfaceColor,
          fontPairing: normalizeFontPairing(form.fontPairing) as
            | "playfair-jakarta"
            | "grotesk-inter"
            | "cinzel-outfit",
          enableWaiterCall: form.enableWaiterCall,
          enableBillRequest: form.enableBillRequest,
          enableSpecialInstructions: form.enableSpecialInstructions,
          enableSommelierCall: form.enableSommelierCall,
          enableVoiceServiceRequests: form.enableVoiceServiceRequests,
          upiId: cleanUpi,
          upiAccountHolder: (form.upiAccountHolder ?? "").trim(),
          upiQrImageUrl: (form.upiQrImageUrl ?? "").trim(),
          upiPaymentInstructions: (form.upiPaymentInstructions ?? "").trim(),
          googlePlaceId: cleanPlaceId,
          enableFeedbackFlow: form.enableFeedbackFlow !== false,
          ...(address.trim().length >= 2 ? { address: address.trim() } : {}),
          ...(phone.trim().length >= 5 ? { phone: phone.trim() } : {}),
          taxRate: Math.max(0, Math.min(0.5, (parseFloat(taxPercent) || 0) / 100)),
          serviceChargeRate: Math.max(
            0,
            Math.min(0.3, (parseFloat(serviceChargePercent) || 0) / 100)
          ),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || "Could not save settings");
        return;
      }
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch {
      setErrorMsg("Network error saving settings");
    } finally {
      setSaving(false);
    }
  }

  const googleReviewUrl = buildGoogleReviewUrl(form.googlePlaceId);
  const upiInvalid =
    Boolean((form.upiId ?? "").trim()) && !isValidUpiId(form.upiId ?? "");

  return (
    <div
      className="p-6 max-w-5xl mx-auto space-y-8"
      style={{ background: "var(--stitch-surface)" }}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1
            className="text-2xl font-bold"
            style={{
              fontFamily: "var(--font-playfair)",
              color: "var(--stitch-on-surface)",
            }}
          >
            Settings, UPI Payments &amp; Brand Studio
          </h1>
          <p
            className="text-sm mt-1"
            style={{ color: "var(--stitch-on-surface-variant)" }}
          >
            Configure {restaurantName}&apos;s manual UPI billing, Google reviews, and guest experience
          </p>
        </div>
        <button
          type="button"
          onClick={handleSave}
          disabled={saving}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-semibold disabled:opacity-60 cursor-pointer"
          style={{
            background: saved
              ? "var(--stitch-tertiary)"
              : "var(--stitch-primary)",
            color: "var(--stitch-on-primary)",
          }}
        >
          <Save className="w-4 h-4" />
          {saving ? "Saving…" : saved ? "Saved ✓" : "Save & Publish"}
        </button>
      </div>

      {errorMsg && (
        <div
          className="rounded-xl border p-3.5 text-sm font-medium"
          style={{
            background: "var(--stitch-error-container)",
            borderColor: "var(--stitch-error)",
            color: "var(--stitch-error)",
          }}
        >
          {errorMsg}
        </div>
      )}

      {/* Payment Settings & Google Review Side-by-Side Section */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Manual UPI Payment Settings */}
        <section
          className="rounded-2xl border p-6 space-y-4"
          style={{
            background: "var(--stitch-surface-container-low)",
            borderColor: "var(--stitch-outline-variant)",
          }}
        >
          <div className="flex items-center justify-between">
            <h2
              className="text-base font-bold flex items-center gap-2"
              style={{
                color: "var(--stitch-on-surface)",
                fontFamily: "var(--font-playfair)",
              }}
            >
              <Wallet
                className="w-5 h-5"
                style={{ color: "var(--stitch-primary)" }}
              />
              Payment Settings (Manual UPI)
            </h2>
            <span
              className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full"
              style={{
                background: form.upiId || form.upiQrImageUrl ? "#bceecb" : "#ffdad6",
                color: form.upiId || form.upiQrImageUrl ? "#1d442d" : "#ba1a1a",
              }}
            >
              {form.upiId || form.upiQrImageUrl ? "Configured" : "Setup Needed"}
            </span>
          </div>

          <div>
            <label
              className="block text-xs font-semibold mb-1 uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Restaurant UPI ID (VPA)
            </label>
            <input
              value={form.upiId ?? ""}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, upiId: e.target.value }))
              }
              placeholder="e.g. restaurant@upi or name@okicici"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono"
              style={{
                background: "var(--stitch-surface-container)",
                borderColor: upiInvalid
                  ? "var(--stitch-error)"
                  : "var(--stitch-outline-variant)",
                color: "var(--stitch-on-surface)",
              }}
            />
            {upiInvalid && (
              <p className="text-xs mt-1" style={{ color: "var(--stitch-error)" }}>
                Enter a valid UPI ID (example: merchant@okhdfcbank)
              </p>
            )}
          </div>

          <div>
            <label
              className="block text-xs font-semibold mb-1 uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Account / Beneficiary Name
            </label>
            <input
              value={form.upiAccountHolder ?? ""}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, upiAccountHolder: e.target.value }))
              }
              placeholder={restaurantName}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{
                background: "var(--stitch-surface-container)",
                borderColor: "var(--stitch-outline-variant)",
                color: "var(--stitch-on-surface)",
              }}
            />
          </div>

          <div>
            <label
              className="block text-xs font-semibold mb-1.5 uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              UPI QR Code Image
            </label>
            {form.upiQrImageUrl ? (
              <div
                className="p-3 rounded-xl border flex items-center gap-4"
                style={{
                  background: "var(--stitch-surface-container-lowest)",
                  borderColor: "var(--stitch-outline-variant)",
                }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={form.upiQrImageUrl}
                  alt="UPI QR Preview"
                  className="w-24 h-24 rounded-lg object-contain border bg-white p-1"
                />
                <div className="flex flex-col gap-2 flex-1">
                  <label className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer hover:opacity-80">
                    <ImagePlus className="w-3.5 h-3.5" />
                    {uploadingQr ? "Uploading…" : "Replace QR Image"}
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={handleQrUpload}
                      disabled={uploadingQr}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm((prev) => ({ ...prev, upiQrImageUrl: "" }))
                    }
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer"
                    style={{
                      background: "var(--stitch-error-container)",
                      color: "var(--stitch-error)",
                    }}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Remove QR
                  </button>
                </div>
              </div>
            ) : (
              <label
                className="flex flex-col items-center justify-center gap-2 p-5 rounded-xl border border-dashed cursor-pointer hover:opacity-90 transition-opacity text-center"
                style={{
                  background: "var(--stitch-surface-container-lowest)",
                  borderColor: "var(--stitch-outline-variant)",
                }}
              >
                <QrCode
                  className="w-7 h-7"
                  style={{ color: "var(--stitch-primary)" }}
                />
                <span className="text-xs font-semibold">
                  {uploadingQr
                    ? "Uploading QR Code…"
                    : "Upload Restaurant UPI QR Image (PNG / JPG)"}
                </span>
                <span
                  className="text-[11px]"
                  style={{ color: "var(--stitch-on-surface-variant)" }}
                >
                  Customers scan this exact QR when settling bills at their table
                </span>
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={handleQrUpload}
                  disabled={uploadingQr}
                />
              </label>
            )}
          </div>

          <div>
            <label
              className="block text-xs font-semibold mb-1 uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Payment Instructions (Optional)
            </label>
            <textarea
              rows={2}
              value={form.upiPaymentInstructions ?? ""}
              onChange={(e) =>
                setForm((prev) => ({
                  ...prev,
                  upiPaymentInstructions: e.target.value,
                }))
              }
              placeholder="e.g. Scan with any UPI app and share your 12-digit UTR reference."
              className="w-full px-3.5 py-2 rounded-xl border text-sm"
              style={{
                background: "var(--stitch-surface-container)",
                borderColor: "var(--stitch-outline-variant)",
                color: "var(--stitch-on-surface)",
              }}
            />
          </div>
        </section>

        {/* Post-Payment Feedback & Google Review Settings */}
        <section
          className="rounded-2xl border p-6 space-y-4"
          style={{
            background: "var(--stitch-surface-container-low)",
            borderColor: "var(--stitch-outline-variant)",
          }}
        >
          <div className="flex items-center justify-between">
            <h2
              className="text-base font-bold flex items-center gap-2"
              style={{
                color: "var(--stitch-on-surface)",
                fontFamily: "var(--font-playfair)",
              }}
            >
              <Star
                className="w-5 h-5"
                style={{ color: "var(--stitch-primary)" }}
              />
              Post-Payment Feedback &amp; Google Reviews
            </h2>
          </div>

          <Toggle
            value={form.enableFeedbackFlow !== false}
            onChange={(v) =>
              setForm((prev) => ({ ...prev, enableFeedbackFlow: v }))
            }
            label="Enable Post-Payment Experience Feedback"
            hint="Shows 1–5 star rating, private feedback, and optional Google review link after bill is PAID"
          />

          <div>
            <label
              className="block text-xs font-semibold mb-1 uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Google Place ID (Optional)
            </label>
            <input
              value={form.googlePlaceId ?? ""}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, googlePlaceId: e.target.value }))
              }
              placeholder="e.g. ChIJN1t_tDeuEmsRUsoyG83frY4"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm font-mono"
              style={{
                background: "var(--stitch-surface-container)",
                borderColor: "var(--stitch-outline-variant)",
                color: "var(--stitch-on-surface)",
              }}
            />
            <span
              className="text-[11px] block mt-1"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Leave blank to hide the Google button and collect private feedback only.
            </span>
          </div>

          <div
            className="rounded-xl p-3.5 border space-y-2"
            style={{
              background: "var(--stitch-surface-container-lowest)",
              borderColor: "var(--stitch-outline-variant)",
            }}
          >
            <span
              className="block text-[11px] font-semibold uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Auto-Generated Google Review Link
            </span>
            <p
              className="text-xs font-mono break-all"
              style={{ color: "var(--stitch-on-surface)" }}
            >
              {googleReviewUrl ||
                "https://search.google.com/local/writereview?placeid=PLACE_ID"}
            </p>
            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                disabled={!googleReviewUrl}
                onClick={() => {
                  if (!googleReviewUrl) return;
                  navigator.clipboard?.writeText(googleReviewUrl);
                  setCopiedLink(true);
                  setTimeout(() => setCopiedLink(false), 2000);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border disabled:opacity-50 cursor-pointer"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                {copiedLink ? "Copied" : "Copy Link"}
              </button>
              {googleReviewUrl ? (
                <a
                  href={googleReviewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold"
                  style={{
                    background: "var(--stitch-primary)",
                    color: "var(--stitch-on-primary)",
                  }}
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Preview / Test Link
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold opacity-40"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Preview / Test Link
                </button>
              )}
            </div>
          </div>

          <p
            className="text-xs rounded-xl p-3"
            style={{
              background: "var(--stitch-surface-container)",
              color: "var(--stitch-on-surface-variant)",
            }}
          >
            Policy Note: Google review links are shown equally for all ratings (1–5 stars) with neutral wording and without incentives.
          </p>
        </section>
      </div>

      {/* Restaurant Profile & Tax Configuration */}
      <section
        className="rounded-2xl border p-6 space-y-4"
        style={{
          background: "var(--stitch-surface-container-low)",
          borderColor: "var(--stitch-outline-variant)",
        }}
      >
        <h2
          className="text-base font-bold flex items-center gap-2"
          style={{
            color: "var(--stitch-on-surface)",
            fontFamily: "var(--font-playfair)",
          }}
        >
          Restaurant Profile &amp; Taxation
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label
              className="block text-xs font-semibold mb-1 uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Physical Address
            </label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Restaurant street address"
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{
                background: "var(--stitch-surface-container)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            />
          </div>
          <div>
            <label
              className="block text-xs font-semibold mb-1 uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Contact Phone Number
            </label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91 ..."
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{
                background: "var(--stitch-surface-container)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            />
          </div>
          <div>
            <label
              className="block text-xs font-semibold mb-1 uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              GST Tax Percentage (%)
            </label>
            <input
              type="number"
              min="0"
              max="28"
              step="0.1"
              value={taxPercent}
              onChange={(e) => setTaxPercent(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{
                background: "var(--stitch-surface-container)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            />
          </div>
          <div>
            <label
              className="block text-xs font-semibold mb-1 uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Service Charge Percentage (%)
            </label>
            <input
              type="number"
              min="0"
              max="20"
              step="0.5"
              value={serviceChargePercent}
              onChange={(e) => setServiceChargePercent(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl border text-sm"
              style={{
                background: "var(--stitch-surface-container)",
                borderColor: "var(--stitch-outline-variant)",
              }}
            />
          </div>
        </div>
      </section>

      {/* Theme presets */}
      <section
        className="rounded-2xl border p-6"
        style={{
          background: "var(--stitch-surface-container-low)",
          borderColor: "var(--stitch-outline-variant)",
        }}
      >
        <h2
          className="text-base font-bold mb-4 flex items-center gap-2"
          style={{
            color: "var(--stitch-on-surface)",
            fontFamily: "var(--font-playfair)",
          }}
        >
          <Palette className="w-5 h-5" style={{ color: "var(--stitch-primary)" }} />
          Theme Archetypes
        </h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {THEME_PRESETS.map((preset) => (
            <button
              type="button"
              key={preset.name}
              onClick={() => applyPreset(preset)}
              className="rounded-xl border p-3 text-left transition-all hover:scale-[1.02] cursor-pointer"
              style={{ background: preset.surface, borderColor: preset.primary }}
            >
              <span className="text-2xl block mb-1">{preset.emoji}</span>
              <p className="text-xs font-bold" style={{ color: preset.primary }}>
                {preset.name}
              </p>
              <p className="text-xs" style={{ color: "#635d5c" }}>
                {preset.description}
              </p>
              <div className="flex gap-1 mt-2">
                <div
                  className="w-4 h-4 rounded-full"
                  style={{ background: preset.primary }}
                />
                <div
                  className="w-4 h-4 rounded-full"
                  style={{ background: preset.accent }}
                />
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* Colors & Typography */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section
          className="rounded-2xl border p-6 space-y-4"
          style={{
            background: "var(--stitch-surface-container-low)",
            borderColor: "var(--stitch-outline-variant)",
          }}
        >
          <h2
            className="text-base font-bold"
            style={{
              color: "var(--stitch-on-surface)",
              fontFamily: "var(--font-playfair)",
            }}
          >
            Color Architecture
          </h2>
          <div className="space-y-3">
            {[
              { label: "Primary Brand Color", key: "primaryColor" as const },
              { label: "Accent / Success Color", key: "accentColor" as const },
              { label: "Surface / Background", key: "surfaceColor" as const },
            ].map(({ label, key }) => (
              <div key={key}>
                <label
                  className="block text-xs font-semibold mb-1 uppercase tracking-wider"
                  style={{ color: "var(--stitch-on-surface-variant)" }}
                >
                  {label}
                </label>
                <div className="flex gap-2 items-center">
                  <input
                    type="color"
                    value={form[key]}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    className="w-10 h-10 rounded-lg border cursor-pointer"
                    style={{ borderColor: "var(--stitch-outline-variant)" }}
                  />
                  <input
                    type="text"
                    value={form[key]}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, [key]: e.target.value }))
                    }
                    className="flex-1 px-3 py-2 rounded-xl border text-sm font-mono"
                    style={{
                      background: "var(--stitch-surface-container)",
                      borderColor: "var(--stitch-outline-variant)",
                      color: "var(--stitch-on-surface)",
                    }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section
          className="rounded-2xl border p-6 space-y-4"
          style={{
            background: "var(--stitch-surface-container-low)",
            borderColor: "var(--stitch-outline-variant)",
          }}
        >
          <h2
            className="text-base font-bold flex items-center gap-2"
            style={{
              color: "var(--stitch-on-surface)",
              fontFamily: "var(--font-playfair)",
            }}
          >
            <Type className="w-5 h-5" style={{ color: "var(--stitch-primary)" }} />
            Typography &amp; Modules
          </h2>
          <div>
            <label
              className="block text-xs font-semibold mb-1.5 uppercase tracking-wider"
              style={{ color: "var(--stitch-on-surface-variant)" }}
            >
              Font Pairing
            </label>
            <select
              value={form.fontPairing}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, fontPairing: e.target.value }))
              }
              className="w-full px-3 py-2.5 rounded-xl border text-sm"
              style={{
                background: "var(--stitch-surface-container)",
                borderColor: "var(--stitch-outline-variant)",
                color: "var(--stitch-on-surface)",
              }}
            >
              {FONT_PAIRINGS.map((fp) => (
                <option key={fp.value} value={fp.value}>
                  {fp.label}
                </option>
              ))}
            </select>
          </div>
          <div className="pt-2">
            <Toggle
              value={form.enableWaiterCall}
              onChange={(v) =>
                setForm((p) => ({ ...p, enableWaiterCall: v }))
              }
              label="Waiter Call Button"
            />
            <Toggle
              value={form.enableBillRequest}
              onChange={(v) =>
                setForm((p) => ({ ...p, enableBillRequest: v }))
              }
              label="Bill Request"
            />
            <Toggle
              value={form.enableSommelierCall}
              onChange={(v) =>
                setForm((p) => ({ ...p, enableSommelierCall: v }))
              }
              label="Beverage / Sommelier Call"
            />
            <Toggle
              value={form.enableVoiceServiceRequests}
              onChange={(v) =>
                setForm((p) => ({ ...p, enableVoiceServiceRequests: v }))
              }
              label="Voice Service Requests"
              hint="Allow guests to speak requests to staff."
            />
          </div>
        </section>
      </div>
    </div>
  );
}
