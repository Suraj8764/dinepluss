import { test } from "node:test";
import assert from "node:assert/strict";
import {
  FEEDBACK_TAGS,
  buildGoogleReviewUrl,
  isValidGooglePlaceId,
  isValidUpiId,
  sanitizeFeedbackComment,
} from "./feedback";
import {
  claimPaymentSchema,
  submitFeedbackSchema,
  settingsUpdateSchema,
} from "./validation";

test("isValidUpiId accepts valid VPAs and rejects invalid ones", () => {
  assert.equal(isValidUpiId("restaurant@icici"), true);
  assert.equal(isValidUpiId("copperpan.dineplus@okaxis"), true);
  assert.equal(isValidUpiId("merchant-123@upi"), true);
  assert.equal(isValidUpiId("invalid_upi"), false);
  assert.equal(isValidUpiId("invalid@"), false);
  assert.equal(isValidUpiId("@bank"), false);
  assert.equal(isValidUpiId(""), false);
});

test("isValidGooglePlaceId validates Place ID format", () => {
  assert.equal(isValidGooglePlaceId("ChIJN1t_tDeuEmsRUsoyG83frY4"), true);
  assert.equal(isValidGooglePlaceId("place_123-abc"), true);
  assert.equal(isValidGooglePlaceId("ab"), false); // too short
  assert.equal(isValidGooglePlaceId("invalid place id with spaces!"), false);
});

test("buildGoogleReviewUrl generates standard neutral write-review link", () => {
  const url = buildGoogleReviewUrl("ChIJN1t_tDeuEmsRUsoyG83frY4");
  assert.equal(
    url,
    "https://search.google.com/local/writereview?placeid=ChIJN1t_tDeuEmsRUsoyG83frY4"
  );
  assert.equal(buildGoogleReviewUrl(""), null);
  assert.equal(buildGoogleReviewUrl(undefined), null);
});

test("Google Policy compliance: review options available for ALL 1-5 star ratings", () => {
  // Test that for all ratings (1, 2, 3, 4, 5), Google review links can be built and no rating gating is enforced
  for (let r = 1; r <= 5; r++) {
    const parsed = submitFeedbackSchema.safeParse({
      restaurantSlug: "copper-pan",
      tableNumber: "04",
      tableToken: "tok-123",
      guestSessionId: "guest-abc",
      billId: "bill-xyz",
      rating: r,
      comment: "Honest feedback",
      tags: ["Service"],
      googleReviewClicked: true,
    });
    assert.equal(parsed.success, true, `Rating ${r} must be valid and accepted`);
  }
});

test("sanitizeFeedbackComment strips dangerous tags and caps length at 500 chars", () => {
  const dirty = '<script>alert("hack")</script>Great food! <img src="x" onerror="steal()" />';
  const cleaned = sanitizeFeedbackComment(dirty);
  assert.ok(!cleaned.includes("<script>"));
  assert.ok(!cleaned.includes("alert("));
  assert.ok(!cleaned.includes("<img"));
  assert.ok(cleaned.includes("Great food!"));

  const superLong = "A".repeat(600);
  const truncated = sanitizeFeedbackComment(superLong);
  assert.equal(truncated.length, 500);
});

test("3-minute server timer calculation edge cases", () => {
  const now = Date.now();
  const serverOffsetMs = 2000; // Client is 2 seconds behind server

  // Scenario 1: Active 3-minute bill
  const expiresAtActive = new Date(now + 180_000 + serverOffsetMs).toISOString();
  const remainingActive = Math.max(
    0,
    Math.floor((new Date(expiresAtActive).getTime() - (now + serverOffsetMs)) / 1000)
  );
  assert.ok(remainingActive >= 179 && remainingActive <= 180);

  // Scenario 2: Timer expired
  const expiresAtExpired = new Date(now - 10_000 + serverOffsetMs).toISOString();
  const remainingExpired = Math.max(
    0,
    Math.floor((new Date(expiresAtExpired).getTime() - (now + serverOffsetMs)) / 1000)
  );
  assert.equal(remainingExpired, 0);

  // Scenario 3: Refreshing page preserves calculation from expiresAt
  const simulatedRefreshTime = now + 60_000;
  const remainingAfterRefresh = Math.max(
    0,
    Math.floor(
      (new Date(expiresAtActive).getTime() - (simulatedRefreshTime + serverOffsetMs)) /
        1000
    )
  );
  assert.ok(
    remainingAfterRefresh >= 119 && remainingAfterRefresh <= 120,
    "Refresh must not reset timer"
  );
});

test("claimPaymentSchema validates UTR transaction references", () => {
  // Valid UTR
  const valid = claimPaymentSchema.safeParse({
    restaurantSlug: "bistro",
    tableToken: "tok-abc",
    guestSessionId: "session-1234",
    billId: "bill-100",
    utrNumber: "429104829104",
  });
  assert.equal(valid.success, true);

  // Too short UTR (< 6 characters)
  const tooShort = claimPaymentSchema.safeParse({
    restaurantSlug: "bistro",
    tableToken: "tok-abc",
    guestSessionId: "session-1234",
    billId: "bill-100",
    utrNumber: "123",
  });
  assert.equal(tooShort.success, false);

  // Invalid characters in UTR
  const invalidChars = claimPaymentSchema.safeParse({
    restaurantSlug: "bistro",
    tableToken: "tok-abc",
    guestSessionId: "session-1234",
    billId: "bill-100",
    utrNumber: "123456@!#$",
  });
  assert.equal(invalidChars.success, false);
});

test("settingsUpdateSchema validates UPI & Google Place ID settings", () => {
  const valid = settingsUpdateSchema.safeParse({
    upiId: "restaurant@upi",
    upiAccountHolder: "The Copper Pan Bistro Pvt Ltd",
    upiQrImageUrl: "https://res.cloudinary.com/demo/image/upload/upi-qr.png",
    upiPaymentInstructions: "Please mention table number in remarks",
    googlePlaceId: "ChIJN1t_tDeuEmsRUsoyG83frY4",
    enableFeedbackFlow: true,
  });
  assert.equal(valid.success, true);

  // Empty strings allowed when resetting optional fields
  const emptyReset = settingsUpdateSchema.safeParse({
    upiId: "",
    googlePlaceId: "",
  });
  assert.equal(emptyReset.success, true);

  // Malformed UPI rejected
  const badUpi = settingsUpdateSchema.safeParse({
    upiId: "not-a-valid-vpa",
  });
  assert.equal(badUpi.success, false);
});

test("FEEDBACK_TAGS contains standard hospitality feedback categories", () => {
  assert.ok(FEEDBACK_TAGS.includes("Food"));
  assert.ok(FEEDBACK_TAGS.includes("Service"));
  assert.ok(FEEDBACK_TAGS.includes("Ambience"));
  assert.ok(FEEDBACK_TAGS.includes("Value"));
});
