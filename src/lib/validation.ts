import { z } from "zod";
import { FEEDBACK_TAGS, GOOGLE_PLACE_ID_REGEX, UPI_ID_REGEX } from "@/lib/feedback";

export const loginSchema = z.object({
  email: z.string().email("Valid email required"),
  password: z.string().min(4, "Password required"),
});

export const registerTenantSchema = z.object({
  restaurantName: z.string().min(2).max(80),
  subtitle: z.string().min(2).max(120).optional(),
  cuisineType: z.string().min(2).max(80).optional(),
  ownerName: z.string().min(2).max(80),
  email: z.string().email(),
  password: z.string().min(6, "Minimum 6 characters"),
  currencySymbol: z.string().min(1).max(4).optional(),
  tableCount: z.number().int().min(1).max(40).optional(),
});

export const selectedCustomizationInputSchema = z.object({
  groupId: z.string().min(1),
  optionId: z.string().min(1),
});

export const placeOrderSchema = z.object({
  restaurantSlug: z.string().min(1),
  tableNumber: z.string().min(1).optional(),
  tableToken: z.string().min(1),
  idempotencyKey: z.string().min(8).max(120).optional(),
  guestSessionId: z.string().min(4).max(120),
  guestLabel: z.string().max(60).optional(),
  tipPercent: z.number().min(0).max(50).optional(),
  items: z
    .array(
      z.object({
        menuItemId: z.string().min(1),
        quantity: z.number().int().min(1).max(30),
        selectedCustomizations: z.array(selectedCustomizationInputSchema).default([]),
        addPairing: z.boolean().default(false),
        specialInstructions: z.string().max(240).optional(),
      })
    )
    .min(1, "Order must contain at least one item"),
});

export const updateOrderSchema = z.object({
  status: z
    .enum([
      "pending",
      "accepted",
      "preparing",
      "ready",
      "served",
      "completed",
      "rejected",
      "cancelled",
    ])
    .optional(),
  paymentStatus: z.enum(["unpaid", "bill_requested", "paid"]).optional(),
  paymentMethod: z.enum(["cash", "upi", "card_terminal"]).optional(),
  rejectionReason: z.string().max(240).optional(),
  assignedChef: z.string().max(80).optional(),
  assignedRunner: z.string().max(80).optional(),
  itemIndex: z.number().int().min(0).optional(),
  itemStatus: z.enum(["queued", "prepping", "plated", "done"]).optional(),
});

export const createServiceRequestSchema = z.object({
  restaurantSlug: z.string().min(1),
  tableNumber: z.string().min(1).optional(),
  tableToken: z.string().min(1),
  guestSessionId: z.string().max(120).optional(),
  type: z.enum(["waiter", "water", "bill", "sommelier", "turnover_clean"]),
  note: z.string().min(1).max(240),
});

export const updateServiceRequestSchema = z.object({
  status: z.enum(["active", "acknowledged", "in_progress", "resolved", "rejected"]),
  adminResponse: z.string().trim().min(1).max(500).optional(),
});

export const categorySchema = z.object({
  name: z.string().min(2).max(60),
  subtitle: z.string().max(140).optional(),
  sortOrder: z.number().int().min(0).max(999).optional(),
  isActive: z.boolean().optional(),
});

export const customizationGroupSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(60),
  required: z.boolean().default(false),
  multiSelect: z.boolean().default(false),
  options: z
    .array(
      z.object({
        id: z.string().min(1),
        label: z.string().min(1).max(80),
        priceDelta: z.number().min(0).max(500).default(0),
      })
    )
    .min(1),
});

export const menuItemSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(2).max(90),
  description: z.string().min(4).max(500),
  price: z.number().min(0).max(10000),
  imageUrl: z.string().min(1),
  originBadge: z.string().max(40).optional(),
  isVeg: z.boolean().default(false),
  dietaryTags: z.array(z.string()).default([]),
  badges: z.array(z.string()).default([]),
  highlightNote: z.string().max(80).optional(),
  pairingNote: z.string().max(100).optional(),
  pairingPrice: z.number().min(0).max(1000).optional(),
  isSpotlight: z.boolean().default(false),
  isAvailable: z.boolean().default(true),
  prepTimeMins: z.number().int().min(1).max(180).default(14),
  station: z.enum(["hot", "cold", "pasta", "grill", "bar", "pastry"]).default("hot"),
  customizations: z.array(customizationGroupSchema).default([]),
});

export const tableCreateSchema = z.object({
  tableNumber: z.string().min(1).max(12),
  label: z.string().min(1).max(40).optional(),
  zone: z.string().min(2).max(60),
  capacity: z.number().int().min(1).max(24).default(4),
});

export const tableUpdateSchema = z.object({
  label: z.string().min(1).max(40).optional(),
  zone: z.string().min(2).max(60).optional(),
  capacity: z.number().int().min(1).max(24).optional(),
  status: z
    .enum([
      "available",
      "occupied",
      "order_new",
      "preparing",
      "ready",
      "call_waiter",
      "bill_requested",
      "dirty",
    ])
    .optional(),
  isActive: z.boolean().optional(),
  regenerateQr: z.boolean().optional(),
  closeSession: z.boolean().optional(),
});

export const settingsUpdateSchema = z.object({
  restaurantName: z.string().min(2).max(80).optional(),
  subtitle: z.string().min(2).max(120).optional(),
  monogram: z.string().min(1).max(3).optional(),
  isOpen: z.boolean().optional(),
  isPublished: z.boolean().optional(),
  onboardingCompleted: z.boolean().optional(),
  onboardingStep: z.number().int().min(1).max(5).optional(),
  activeServiceSession: z.string().min(2).max(80).optional(),
  address: z.string().min(2).max(200).optional(),
  phone: z.string().min(5).max(30).optional(),
  taxRate: z.number().min(0).max(0.5).optional(),
  serviceChargeRate: z.number().min(0).max(0.3).optional(),
  currencySymbol: z.string().min(1).max(4).optional(),
  themePreset: z
    .enum(["veloute-ivory", "noir-charcoal", "tuscan-clay", "kyoto-minimal"])
    .optional(),
  primaryColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  surfaceColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  botanicalColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  cardFinish: z.enum(["pure-white", "subtle-cream", "warm-clay"]).optional(),
  fontPairing: z
    .enum(["playfair-jakarta", "grotesk-inter", "cinzel-outfit"])
    .optional(),
  cardRadius: z.enum(["sharp", "elegant", "pill"]).optional(),
  photoFormat: z.enum(["1-1", "16-9", "row-thumb"]).optional(),
  headerMode: z.enum(["icon-text", "wordmark", "minimal-crest"]).optional(),
  standMaterial: z.enum(["walnut", "brass", "frosted-glass"]).optional(),
  embedMedallion: z.boolean().optional(),
  sequentialNumbers: z.boolean().optional(),
  includeWifiPasscode: z.boolean().optional(),
  wifiSsid: z.string().max(60).optional(),
  wifiPasscode: z.string().max(60).optional(),
  enableSommelierPairings: z.boolean().optional(),
  enableDietaryFilter: z.boolean().optional(),
  enableWaiterBeacon: z.boolean().optional(),
  enableVoiceServiceRequests: z.boolean().optional(),
  enableSplitBill: z.boolean().optional(),
  enableGratuity: z.boolean().optional(),
  audioChimeEnabled: z.boolean().optional(),
  defaultDarkMode: z.boolean().optional(),
  upiId: z
    .string()
    .trim()
    .refine((v) => v === "" || UPI_ID_REGEX.test(v), {
      message: "Enter a valid UPI ID such as restaurant@upi or name@okicici",
    })
    .optional(),
  upiAccountHolder: z.string().trim().max(120).optional(),
  upiQrImageUrl: z.string().trim().max(2000).optional(),
  upiPaymentInstructions: z.string().trim().max(400).optional(),
  googlePlaceId: z
    .string()
    .trim()
    .refine((v) => v === "" || GOOGLE_PLACE_ID_REGEX.test(v), {
      message: "Enter a valid Google Place ID (letters, digits, _ or -)",
    })
    .optional(),
  enableFeedbackFlow: z.boolean().optional(),
  enableWaiterCall: z.boolean().optional(),
  enableBillRequest: z.boolean().optional(),
  enableSpecialInstructions: z.boolean().optional(),
  enableSommelierCall: z.boolean().optional(),
  enableTableReservation: z.boolean().optional(),
  enableLoyaltyPoints: z.boolean().optional(),
});

/** Staff-only: records a cash/UPI/card-terminal payment against one served order. */
export const markPaidSchema = z.object({
  method: z.enum(["cash", "upi", "card_terminal"]),
});

export const requestBillSchema = z
  .object({
    orderId: z.string().min(1).optional(),
    tableId: z.string().min(1).optional(),
    discountAmount: z.number().min(0).max(100000).optional(),
  })
  .refine((d) => Boolean(d.orderId || d.tableId), {
    message: "Either orderId or tableId is required",
  });

export const claimPaymentSchema = z.object({
  restaurantSlug: z.string().min(1),
  tableNumber: z.string().min(1).optional(),
  tableToken: z.string().min(1),
  guestSessionId: z.string().min(4).max(120),
  billId: z.string().min(1),
  utrNumber: z
    .string()
    .trim()
    .min(6, "Enter a valid UPI transaction ID / UTR reference (min 6 characters)")
    .max(64)
    .regex(/^[A-Za-z0-9\-_]+$/, "UTR reference can only contain letters, digits, or hyphens"),
  screenshotUrl: z.string().trim().max(1_500_000).optional(),
});

export const adminVerifyBillSchema = z.object({
  action: z.enum(["mark_paid", "reject", "remind", "cancel"]),
  reason: z.string().trim().max(300).optional(),
  method: z.enum(["upi", "cash", "card_terminal"]).optional(),
});

export const submitFeedbackSchema = z.object({
  restaurantSlug: z.string().min(1),
  tableNumber: z.string().min(1).optional(),
  tableToken: z.string().min(1),
  guestSessionId: z.string().min(4).max(120),
  billId: z.string().min(1),
  rating: z.number().int().min(1).max(5),
  comment: z.string().max(600).optional().default(""),
  tags: z
    .array(z.enum(FEEDBACK_TAGS))
    .max(4)
    .optional()
    .default([]),
  googleReviewClicked: z.boolean().optional(),
});

export const googleClickSchema = z.object({
  restaurantSlug: z.string().min(1),
  tableNumber: z.string().min(1).optional(),
  tableToken: z.string().min(1),
  guestSessionId: z.string().min(4).max(120),
  billId: z.string().min(1),
  rating: z.number().int().min(1).max(5).optional(),
});

export const resolveFeedbackSchema = z.object({
  status: z.enum(["new", "resolved"]),
});
