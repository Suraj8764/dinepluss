import crypto from "crypto";
import QRCode from "qrcode";
import { resolveAppBaseUrl, validateAbsoluteHttpUrl, type ResolveBaseUrlOptions } from "./app-url";

function sanitizeSegment(input: string, fallback: string): string {
  const clean = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/(^-+|-+$)/g, "");
  return clean || fallback;
}

export function generateTableQrToken(restaurantSlug: string, tableNumber: string): string {
  const baseSlug = sanitizeSegment(restaurantSlug, "r");
  const baseTable = sanitizeSegment(tableNumber, "t");
  const random = crypto.randomBytes(12).toString("base64url");
  return `${baseSlug}-${baseTable}-${random}`;
}

export function buildTableQrUrl(
  restaurantSlug: string,
  tableNumber: string,
  qrToken: string,
  baseUrlOrOptions?: string | ResolveBaseUrlOptions
): string {
  const origin =
    typeof baseUrlOrOptions === "string"
      ? validateAbsoluteHttpUrl(baseUrlOrOptions, "Base URL").origin
      : resolveAppBaseUrl(baseUrlOrOptions);

  const cleanSlug = restaurantSlug.trim().toLowerCase();
  const cleanTable = tableNumber.trim();
  const cleanToken = qrToken.trim();
  if (!cleanSlug || !cleanTable || !cleanToken) {
    throw new Error("restaurantSlug, tableNumber, and qrToken are required to build QR URL");
  }

  const url = new URL(
    `/r/${encodeURIComponent(cleanSlug)}/table/${encodeURIComponent(cleanTable)}`,
    origin
  );
  url.searchParams.set("token", cleanToken);
  return url.toString();
}

export async function generateQrSvg(url: string): Promise<string> {
  const valid = validateAbsoluteHttpUrl(url, "QR destination URL").toString();
  return QRCode.toString(valid, {
    type: "svg",
    margin: 2,
    color: {
      dark: "#1d1b15",
      light: "#ffffff",
    },
    errorCorrectionLevel: "M",
  });
}

export async function generateQrDataUrl(url: string): Promise<string> {
  const valid = validateAbsoluteHttpUrl(url, "QR destination URL").toString();
  return QRCode.toDataURL(valid, {
    margin: 2,
    width: 400,
    color: {
      dark: "#1d1b15",
      light: "#ffffff",
    },
    errorCorrectionLevel: "M",
  });
}
