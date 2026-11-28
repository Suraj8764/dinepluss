export const FEEDBACK_TAGS = ["Food", "Service", "Ambience", "Value"] as const;
export type FeedbackTag = (typeof FEEDBACK_TAGS)[number];

/** Strips HTML/script tags and control characters from guest feedback notes and caps length at 500 characters. */
export function sanitizeFeedbackComment(raw: string): string {
  return raw
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "")
    .trim()
    .slice(0, 500);
}

/** Validates Google Place ID format cleanly. */
export const GOOGLE_PLACE_ID_REGEX = /^[A-Za-z0-9_-]{6,140}$/;

export function isValidGooglePlaceId(value: string): boolean {
  return GOOGLE_PLACE_ID_REGEX.test(value.trim());
}

/** Builds the canonical Google write-review link for a Place ID. */
export function buildGoogleReviewUrl(placeId?: string | null): string | null {
  const clean = typeof placeId === "string" ? placeId.trim() : "";
  if (!clean) return null;
  return `https://search.google.com/local/writereview?placeid=${encodeURIComponent(clean)}`;
}

/** Validates UPI Virtual Payment Address format (e.g., merchant@upi, name@okicici). */
export const UPI_ID_REGEX = /^[a-zA-Z0-9._-]{2,256}@[a-zA-Z0-9]{2,64}$/;

export function isValidUpiId(value: string): boolean {
  return UPI_ID_REGEX.test(value.trim());
}
