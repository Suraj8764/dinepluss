/**
 * Whitelist projections for data that leaves the server on public (no-login) routes.
 * Anything not listed here (owner contact, plan, MRR, tenant id, status, ...) must never reach a guest's browser.
 */

type Rec = Record<string, unknown>;

function pick(source: Rec | null | undefined, keys: readonly string[]): Rec {
  const out: Rec = {};
  if (!source) return out;
  for (const key of keys) if (source[key] !== undefined) out[key] = source[key];
  return out;
}

const RESTAURANT_KEYS = [
  "_id",
  "name",
  "slug",
  "subtitle",
  "branchCode",
  "monogram",
  "logoUrl",
  "cuisineType",
  "address",
  "phone",
  "currency",
  "currencySymbol",
  "taxRate",
  "serviceChargeRate",
  "isOpen",
  "activeServiceSession",
  "sommelierQuote",
  "sommelierCurator",
  "sommelierName",
  "heroTitle",
  "heroSubtitle",
  "heroImageUrl",
  "coverImageUrl",
] as const;

const SETTINGS_KEYS = [
  "_id",
  "restaurantId",
  "themePreset",
  "primaryColor",
  "surfaceColor",
  "botanicalColor",
  "cardFinish",
  "fontPairing",
  "cardRadius",
  "photoFormat",
  "headerMode",
  "embedMedallion",
  "includeWifiPasscode",
  "wifiSsid",
  "wifiPasscode",
  "enableSommelierPairings",
  "enableDietaryFilter",
  "enableWaiterBeacon",
  "enableVoiceServiceRequests",
  "enableSplitBill",
  "enableGratuity",
  "defaultDarkMode",
  "currency",
  "taxBps",
  "serviceChargeBps",
  "upiId",
  "upiAccountHolder",
  "upiQrImageUrl",
  "upiPaymentInstructions",
  "googlePlaceId",
  "enableFeedbackFlow",
  "paymentMethods",
] as const;

const BILL_KEYS = [
  "_id",
  "restaurantId",
  "tableId",
  "tableNumber",
  "orderIds",
  "billNumber",
  "billStatus",
  "customerSessionId",
  "items",
  "subtotal",
  "taxAmount",
  "serviceCharge",
  "discountAmount",
  "tipAmount",
  "totalAmount",
  "method",
  "status",
  "transactionRef",
  "requestedAt",
  "expiresAt",
  "reminderSentAt",
  "claimedPaidAt",
  "customerUtr",
  "customerScreenshotUrl",
  "verifiedAt",
  "rejectedAt",
  "rejectionReason",
  "upiIdSnapshot",
  "upiHolderSnapshot",
  "upiQrSnapshot",
  "upiInstructionsSnapshot",
  "paidAt",
  "createdAt",
  "updatedAt",
] as const;

const FEEDBACK_KEYS = [
  "_id",
  "restaurantId",
  "tableId",
  "tableNumber",
  "orderId",
  "billId",
  "billNumber",
  "customerSessionId",
  "rating",
  "comment",
  "tags",
  "googleReviewClicked",
  "submittedAt",
  "status",
  "createdAt",
] as const;

const TABLE_KEYS = [
  "_id",
  "restaurantId",
  "tableNumber",
  "label",
  "zone",
  "capacity",
  "status",
  "qrToken",
  "isActive",
] as const;

export const toPublicRestaurant = (r: unknown): Rec => pick(r as Rec, RESTAURANT_KEYS);
export const toPublicSettings = (s: unknown): Rec | null => (s ? pick(s as Rec, SETTINGS_KEYS) : null);
export const toPublicTable = (t: unknown): Rec => pick(t as Rec, TABLE_KEYS);
export const toPublicBill = (b: unknown): Rec | null => (b ? pick(b as Rec, BILL_KEYS) : null);
export const toPublicFeedback = (f: unknown): Rec | null => (f ? pick(f as Rec, FEEDBACK_KEYS) : null);
