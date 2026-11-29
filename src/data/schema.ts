import { defineEntity, f, type NewRow, type Row } from "./fields";

export type TenantStatus = "active" | "trial" | "suspended" | "inactive" | "pending_activation";
export type UserRole = "super_admin" | "restaurant_admin" | "owner" | "manager" | "kitchen" | "waiter" | "cashier";
export type ThemePreset = "veloute-ivory" | "noir-charcoal" | "tuscan-clay" | "kyoto-minimal";
export type TableStatus = "available" | "occupied" | "order_new" | "preparing" | "ready" | "call_waiter" | "bill_requested" | "dirty";
export type OrderStatus = "pending" | "accepted" | "preparing" | "ready" | "served" | "completed" | "rejected" | "cancelled";
export type PaymentStatus = "unpaid" | "bill_requested" | "paid";
export type BillStatus =
  | "NOT_REQUESTED"
  | "PAYMENT_REQUESTED"
  | "CUSTOMER_CLAIMED_PAID"
  | "PAYMENT_REJECTED"
  | "PAID"
  | "CANCELLED";
export type ItemPrepStatus = "queued" | "prepping" | "plated" | "done";
export type KitchenStation = "hot" | "cold" | "pasta" | "grill" | "bar" | "pastry";
export type PaymentMethod = "card_terminal" | "apple_pay" | "google_pay" | "upi" | "cash" | "split";
export type ServiceRequestType = "waiter" | "water" | "bill" | "sommelier" | "turnover_clean" | "custom";
export type SubscriptionStatus = "TRIAL" | "ACTIVE" | "DUE_SOON" | "PAST_DUE" | "SUSPENDED" | "CANCELLED";
export type InvoiceStatus = "pending" | "paid" | "overdue" | "cancelled";
export type SubscriptionPaymentStatus = "pending" | "claimed" | "paid" | "rejected";
export type SubscriptionPaymentMethod = "manual_upi" | "razorpay";
export type InvitePurpose = "owner_activation" | "staff_invite" | "password_reset";
export type AIScanStatus = "queued" | "processing" | "needs_review" | "completed" | "failed";

export interface BillLineItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  customizations?: string;
}

export interface BillHistoryEntry {
  event: string;
  actorRole: string;
  actorId?: string;
  actorName?: string;
  note?: string;
  timestamp: string;
}

export const AUDIT_ACTIONS = [
  "restaurant.create",
  "restaurant.update",
  "restaurant.suspend",
  "restaurant.activate",
  "restaurant.admin_reset",
  "user.role_change",
  "user.invite",
  "user.deactivate",
  "menu.price_change",
  "menu.publish",
  "payment.mark",
  "payment.claim",
  "payment.verify",
  "payment.reject",
  "subscription.reminder",
  "subscription.extend",
  "subscription.status_change",
  "bill.request",
  "bill.remind",
  "bill.cancel",
  "payment.razorpay",
  "feedback.submit",
  "feedback.resolve",
  "plan.change",
  "plan.edit",
  "qr.regenerate",
  "auth.login_failed",
  "auth.invite_accepted",
  "restaurant.impersonate",
] as const;
export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface PlanLimits {
  /** null means unlimited. */
  tables: number | null;
  staff: number | null;
  aiScanPages: number | null;
  branches: number | null;
}

export interface OpeningHours {
  day: number;
  open: string;
  close: string;
  closed: boolean;
}

export interface CustomizationOption {
  id: string;
  label: string;
  priceDelta: number;
}

export interface MenuCustomizationGroup {
  id: string;
  name: string;
  required: boolean;
  multiSelect: boolean;
  options: CustomizationOption[];
}

export interface SelectedCustomization {
  groupId: string;
  groupName: string;
  optionId: string;
  optionLabel: string;
  priceDelta: number;
}

/** Snapshot of what was ordered; later menu edits never change it. */
export interface OrderItem {
  menuItemId: string;
  name: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  selectedCustomizations: SelectedCustomization[];
  addPairing: boolean;
  pairingNote?: string;
  pairingPrice: number;
  specialInstructions?: string;
  station: string;
  itemStatus: ItemPrepStatus;
}

export interface SubscriptionPaymentEntry {
  amountPaise: number;
  method: SubscriptionPaymentMethod;
  reference?: string;
  paidAt: Date | string;
  periodStart: Date | string;
  periodEnd: Date | string;
}

export interface AIScanFile {
  url: string;
  kind: "image" | "pdf";
  pages: number;
}

export interface GroupOption {
  id: string;
  label: string;
  priceDeltaPaise: number;
  isAvailable: boolean;
}

const rid = () => f.id().ref("restaurants");

export const restaurants = defineEntity({
  table: "restaurants",
  model: "Restaurant",
  fields: {
    name: f.str().trim(),
    slug: f.str().lower().trim().unique(),
    tenantId: f.str().upper().trim().unique(),
    subtitle: f.str().def(""),
    branchCode: f.str().def(""),
    monogram: f.str().def("DP"),
    logoUrl: f.str().opt(),
    cuisineType: f.str().def("Restaurant"),
    address: f.str().def(""),
    phone: f.str().def(""),
    ownerName: f.str().def(""),
    ownerEmail: f.str().def(""),
    ownerPhone: f.str().def(""),
    status: f.str<TenantStatus>().def("active"),
    subscriptionPlan: f.str().lower().trim().def("starter"),
    mrr: f.num().def(0),
    tableCount: f.int().def(0),
    onboardingCompleted: f.bool().def(false),
    onboardingStep: f.int().def(1),
    planId: f.id().ref("plans").opt(),
    coverImageUrl: f.str().opt(),
    isPublished: f.bool().def(false),
    currency: f.str().def("INR"),
    currencySymbol: f.str().def("₹"),
    taxRate: f.num().def(0.05),
    serviceChargeRate: f.num().def(0),
    isOpen: f.bool().def(true),
    activeServiceSession: f.str().def("Service"),
    sommelierQuote: f.str().def(""),
    sommelierCurator: f.str().def(""),
    sommelierName: f.str().def("Floor Concierge"),
    heroTitle: f.str().def(""),
    heroSubtitle: f.str().def(""),
    heroImageUrl: f.str().def(""),
  },
  indexes: [{ fields: ["status", "subscriptionPlan"] }, { fields: ["planId"] }],
});

export const restaurantSettings = defineEntity({
  table: "restaurant_settings",
  model: "RestaurantSettings",
  fields: {
    restaurantId: rid().unique(),
    themePreset: f.str<ThemePreset>().def("veloute-ivory"),
    primaryColor: f.str().def("#C24B18"),
    surfaceColor: f.str().def("#FFF9ED"),
    botanicalColor: f.str().def("#4D7B5E"),
    cardFinish: f.str<"pure-white" | "subtle-cream" | "warm-clay">().def("pure-white"),
    fontPairing: f.str<"playfair-jakarta" | "grotesk-inter" | "cinzel-outfit">().def("playfair-jakarta"),
    cardRadius: f.str<"sharp" | "elegant" | "pill">().def("elegant"),
    photoFormat: f.str<"1-1" | "16-9" | "row-thumb">().def("1-1"),
    headerMode: f.str<"icon-text" | "wordmark" | "minimal-crest">().def("icon-text"),
    standMaterial: f.str<"walnut" | "brass" | "frosted-glass">().def("walnut"),
    embedMedallion: f.bool().def(true),
    sequentialNumbers: f.bool().def(true),
    includeWifiPasscode: f.bool().def(false),
    wifiSsid: f.str().def(""),
    wifiPasscode: f.str().def(""),
    enableSommelierPairings: f.bool().def(false),
    enableDietaryFilter: f.bool().def(true),
    enableWaiterBeacon: f.bool().def(true),
    enableVoiceServiceRequests: f.bool().def(true),
    enableSplitBill: f.bool().def(false),
    enableGratuity: f.bool().def(true),
    audioChimeEnabled: f.bool().def(true),
    defaultDarkMode: f.bool().def(false),
    currency: f.str().def("INR"),
    /** GST and service charge in basis points (500 = 5%). */
    taxBps: f.int().def(500),
    serviceChargeBps: f.int().def(0),
    openingHours: f.json<OpeningHours[]>().def(() => []),
    upiId: f.str().trim().opt(),
    upiAccountHolder: f.str().trim().opt(),
    upiQrImageUrl: f.str().trim().opt(),
    upiPaymentInstructions: f.str().trim().opt(),
    googlePlaceId: f.str().trim().opt(),
    enableFeedbackFlow: f.bool().def(true),
    paymentMethods: f.json<("cash" | "upi" | "card" | "online")[]>().def(() => ["cash", "upi"]),
  },
});

export const users = defineEntity({
  table: "users",
  model: "User",
  fields: {
    restaurantId: rid().opt(),
    name: f.str().trim(),
    email: f.str().lower().trim().unique(),
    passwordHash: f.str(),
    role: f.str<UserRole>().def("manager"),
    title: f.str().def("Staff Member"),
    phone: f.str().opt(),
    station: f.str().opt(),
    avatarUrl: f.str().def(""),
    isActive: f.bool().def(true),
    activationToken: f.str().opt(),
    activationExpiresAt: f.date().opt(),
    isActivated: f.bool().def(true),
    lastLoginAt: f.date().opt(),
    sessionVersion: f.int().def(0),
  },
  indexes: [{ fields: ["restaurantId", "role"] }],
});

export const plans = defineEntity({
  table: "plans",
  model: "Plan",
  fields: {
    key: f.str().lower().trim().unique(),
    name: f.str().trim(),
    pricePaise: f.int(),
    billingCycle: f.str<"monthly" | "yearly">().def("monthly"),
    limits: f.json<PlanLimits>().def(() => ({ tables: null, staff: null, aiScanPages: null, branches: null })),
    features: f.strs().def(() => []),
    isCustomPricing: f.bool().def(false),
    isActive: f.bool().def(true),
    sortOrder: f.int().def(0),
  },
  indexes: [{ fields: ["isActive", "sortOrder"] }],
});

export const subscriptions = defineEntity({
  table: "subscriptions",
  model: "Subscription",
  fields: {
    restaurantId: rid().unique(),
    planId: f.id().ref("plans"),
    status: f.str<SubscriptionStatus>().def("TRIAL"),
    currentPeriodStart: f.date(),
    currentPeriodEnd: f.date(),
    graceEndsAt: f.date().opt(),
    trialUsed: f.bool().def(false),
    trialPass: f.bool().def(false),
    /** Price locked at signup time so a later plan edit does not change existing MRR. */
    priceAtSignup: f.int(),
    payments: f.json<SubscriptionPaymentEntry[]>().def(() => []),
  },
  indexes: [{ fields: ["planId"] }, { fields: ["status", "currentPeriodEnd"] }],
});

export const invoices = defineEntity({
  table: "invoices",
  model: "Invoice",
  fields: {
    restaurantId: rid(),
    subscriptionId: f.id().ref("subscriptions"),
    invoiceNumber: f.str().unique(),
    planId: f.id().ref("plans"),
    planName: f.str(),
    amountPaise: f.int(),
    taxPaise: f.int(),
    totalPaise: f.int(),
    currency: f.str().def("INR"),
    status: f.str<InvoiceStatus>().def("pending"),
    dueDate: f.date(),
    paidAt: f.date().opt(),
    paymentId: f.id().ref("subscription_payments").opt(),
    periodStart: f.date(),
    periodEnd: f.date(),
  },
  indexes: [{ fields: ["restaurantId", "status"] }, { fields: ["dueDate", "status"] }],
});

export const subscriptionPayments = defineEntity({
  table: "subscription_payments",
  model: "SubscriptionPayment",
  fields: {
    restaurantId: rid(),
    subscriptionId: f.id().ref("subscriptions"),
    invoiceId: f.id().ref("invoices").opt(),
    amountPaise: f.int(),
    method: f.str<SubscriptionPaymentMethod>(),
    status: f.str<SubscriptionPaymentStatus>().def("pending"),
    reference: f.str().opt(),
    utr: f.str().opt(),
    screenshotUrl: f.str().opt(),
    rejectionReason: f.str().opt(),
    verifiedBy: f.id().ref("users").opt(),
    verifiedAt: f.date().opt(),
    periodStart: f.date(),
    periodEnd: f.date(),
    metadata: f.json<Record<string, unknown>>().opt(),
  },
  indexes: [{ fields: ["restaurantId", "status"] }, { fields: ["utr"] }, { fields: ["status", "createdAt"] }],
});

export const branches = defineEntity({
  table: "branches",
  model: "Branch",
  fields: {
    restaurantId: rid(),
    name: f.str().trim(),
    code: f.str().upper().trim(),
    address: f.str().def(""),
    isActive: f.bool().def(true),
  },
  indexes: [{ fields: ["restaurantId", "code"], unique: true }],
});

export const tables = defineEntity({
  table: "tables",
  model: "Table",
  fields: {
    restaurantId: rid(),
    tableNumber: f.str().trim(),
    label: f.str().trim(),
    zone: f.str().def("Main Hall"),
    capacity: f.int().def(4),
    status: f.str<TableStatus>().def("available"),
    qrToken: f.str().unique(),
    isActive: f.bool().def(true),
    currentGuestCount: f.int().def(0),
    lastActiveAt: f.date().opt(),
  },
  indexes: [{ fields: ["restaurantId", "tableNumber"], unique: true }],
});

export const qrCodes = defineEntity({
  table: "qr_codes",
  model: "QRCode",
  fields: {
    restaurantId: rid(),
    tableId: f.id().ref("tables"),
    /** Unguessable URL-safe token used in /r/{slug}/t/{code}; independent of menu or price data. */
    code: f.str().unique(),
    version: f.int().def(1),
    active: f.bool().def(true),
    deactivatedAt: f.date().opt(),
  },
  indexes: [
    { fields: ["restaurantId", "tableId", "active"] },
    // A table can have only one live code; regenerating deactivates the previous one.
    { fields: ["tableId"], unique: true, where: { active: true } },
  ],
});

export const menuCategories = defineEntity({
  table: "menu_categories",
  model: "MenuCategory",
  fields: {
    restaurantId: rid(),
    name: f.str().trim(),
    slug: f.str().lower().trim(),
    subtitle: f.str().def(""),
    sortOrder: f.int().def(0),
    isActive: f.bool().def(true),
  },
  indexes: [{ fields: ["restaurantId", "slug"], unique: true }],
});

export const menuItems = defineEntity({
  table: "menu_items",
  model: "MenuItem",
  fields: {
    restaurantId: rid(),
    categoryId: f.id().ref("menu_categories"),
    name: f.str().trim(),
    slug: f.str().lower().trim(),
    description: f.str().def(""),
    price: f.num(),
    imageUrl: f.str().def(""),
    originBadge: f.str().opt(),
    isVeg: f.bool().def(false),
    dietaryTags: f.strs().def(() => []),
    badges: f.strs().def(() => []),
    highlightNote: f.str().opt(),
    pairingNote: f.str().opt(),
    pairingPrice: f.num().opt(),
    isSpotlight: f.bool().def(false),
    isAvailable: f.bool().def(true),
    prepTimeMins: f.int().def(14),
    station: f.str<KitchenStation>().def("hot"),
    customizations: f.json<MenuCustomizationGroup[]>().def(() => []),
    sortOrder: f.int().def(0),
  },
  indexes: [{ fields: ["restaurantId", "categoryId", "sortOrder"] }, { fields: ["restaurantId", "slug"], unique: true }],
});

export const menuVariants = defineEntity({
  table: "menu_variants",
  model: "MenuVariant",
  fields: {
    restaurantId: rid(),
    itemId: f.id().ref("menu_items"),
    label: f.str().trim(),
    pricePaise: f.int(),
    isDefault: f.bool().def(false),
    isAvailable: f.bool().def(true),
    sortOrder: f.int().def(0),
  },
  indexes: [{ fields: ["restaurantId", "itemId", "sortOrder"] }],
});

export const customizationGroups = defineEntity({
  table: "customization_groups",
  model: "CustomizationGroup",
  fields: {
    restaurantId: rid(),
    name: f.str().trim(),
    required: f.bool().def(false),
    minSelect: f.int().def(0),
    maxSelect: f.int().def(1),
    options: f.json<GroupOption[]>().def(() => []),
    sortOrder: f.int().def(0),
  },
  indexes: [{ fields: ["restaurantId", "sortOrder"] }],
});

export const orders = defineEntity({
  table: "orders",
  model: "Order",
  fields: {
    restaurantId: rid(),
    tableId: f.id().ref("tables"),
    tableNumber: f.str(),
    tableZone: f.str(),
    orderNumber: f.str(),
    idempotencyKey: f.str().opt(),
    guestSessionId: f.str(),
    guestLabel: f.str().def("Guest"),
    items: f.json<OrderItem[]>(),
    subtotal: f.num(),
    taxAmount: f.num(),
    serviceCharge: f.num().def(0),
    tipAmount: f.num().def(0),
    totalAmount: f.num(),
    status: f.str<OrderStatus>().def("pending"),
    paymentStatus: f.str<PaymentStatus>().def("unpaid"),
    rejectionReason: f.str().opt(),
    assignedChef: f.str().opt(),
    assignedRunner: f.str().opt(),
    courseBadge: f.str().opt(),
    estimatedPrepMins: f.int().def(15),
    acceptedAt: f.date().opt(),
    preparingAt: f.date().opt(),
    readyAt: f.date().opt(),
    servedAt: f.date().opt(),
    completedAt: f.date().opt(),
  },
  indexes: [
    { fields: ["restaurantId", "status", "createdAt"] },
    { fields: ["restaurantId", "tableId", "createdAt"] },
    { fields: ["guestSessionId"] },
  ],
});

export const payments = defineEntity({
  table: "payments",
  model: "Payment",
  fields: {
    restaurantId: rid(),
    tableId: f.id().ref("tables"),
    tableNumber: f.str(),
    orderIds: f.ids(),
    billNumber: f.str().opt(),
    billStatus: f.str<BillStatus>().def("PAID"),
    customerSessionId: f.str().opt(),
    items: f.json<BillLineItem[]>().def(() => []),
    subtotal: f.num(),
    taxAmount: f.num(),
    serviceCharge: f.num().def(0),
    discountAmount: f.num().def(0),
    tipAmount: f.num().def(0),
    totalAmount: f.num(),
    method: f.str<PaymentMethod>().def("card_terminal"),
    status: f.str<"pending" | "completed" | "refunded">().def("pending"),
    splitCount: f.int().def(1),
    transactionRef: f.str().def(""),
    requestedAt: f.date().opt(),
    expiresAt: f.date().opt(),
    reminderSentAt: f.date().opt(),
    claimedPaidAt: f.date().opt(),
    customerUtr: f.str().opt(),
    customerScreenshotUrl: f.str().opt(),
    verifiedByUserId: f.id().ref("users").opt(),
    verifiedByName: f.str().opt(),
    verifiedAt: f.date().opt(),
    rejectedAt: f.date().opt(),
    rejectionReason: f.str().opt(),
    upiIdSnapshot: f.str().opt(),
    upiHolderSnapshot: f.str().opt(),
    upiQrSnapshot: f.str().opt(),
    upiInstructionsSnapshot: f.str().opt(),
    history: f.json<BillHistoryEntry[]>().def(() => []),
    paidAt: f.date().opt(),
  },
  indexes: [
    { fields: ["restaurantId", "createdAt"] },
    { fields: ["restaurantId", "billStatus", "createdAt"] },
    { fields: ["restaurantId", "tableId", "billStatus"] },
  ],
});

export const serviceRequests = defineEntity({
  table: "service_requests",
  model: "ServiceRequest",
  fields: {
    restaurantId: rid(),
    tableId: f.id().ref("tables"),
    tableNumber: f.str(),
    tableZone: f.str(),
    guestSessionId: f.str().opt(),
    type: f.str<ServiceRequestType>(),
    note: f.str(),
    status: f.str<"active" | "acknowledged" | "in_progress" | "resolved" | "rejected">().def("active"),
    acknowledgedBy: f.str().opt(),
    resolvedAt: f.date().opt(),
    source: f.str<"voice" | "tap">().def("tap"),
    transcript: f.str().opt(),
    language: f.str().opt(),
    audioPublicId: f.str().opt(),
    audioFormat: f.str().opt(),
    adminResponse: f.str().opt(),
    requestCount: f.int().def(1),
    lastRequestedAt: f.date().opt(),
  },
  indexes: [{ fields: ["restaurantId", "status", "createdAt"] }],
});

export const staffAssignments = defineEntity({
  table: "staff_assignments",
  model: "StaffAssignment",
  fields: {
    restaurantId: rid(),
    userId: f.id().ref("users"),
    branchId: f.id().ref("branches").opt(),
    tableIds: f.ids().def(() => []),
    isActive: f.bool().def(true),
  },
  indexes: [{ fields: ["restaurantId", "userId"], unique: true }],
});

export const customerSessions = defineEntity({
  table: "customer_sessions",
  model: "CustomerSession",
  timestamps: "created",
  fields: {
    restaurantId: rid(),
    tableId: f.id().ref("tables"),
    qrCodeId: f.id().ref("qr_codes"),
    /** Random id embedded in the signed cookie; lets a session be revoked server-side. */
    sessionId: f.str().unique(),
    expiresAt: f.date(),
    revokedAt: f.date().opt(),
  },
  indexes: [{ fields: ["restaurantId", "tableId", "expiresAt"] }, { fields: ["expiresAt"] }],
});

export const reviews = defineEntity({
  table: "reviews",
  model: "Review",
  timestamps: "created",
  fields: {
    restaurantId: rid(),
    orderId: f.id().ref("orders"),
    tableId: f.id().ref("tables").opt(),
    rating: f.int(),
    comment: f.str().def(""),
  },
  indexes: [{ fields: ["restaurantId", "createdAt"] }, { fields: ["restaurantId", "orderId"], unique: true }],
});

export const feedbacks = defineEntity({
  table: "feedbacks",
  model: "Feedback",
  fields: {
    restaurantId: rid(),
    tableId: f.id().ref("tables"),
    tableNumber: f.str(),
    tableZone: f.str().def("Main Hall"),
    orderId: f.id().ref("orders"),
    billId: f.id().ref("payments"),
    billNumber: f.str().def(""),
    customerSessionId: f.str(),
    rating: f.int(),
    comment: f.str().def(""),
    tags: f.strs().def(() => []),
    googleReviewClicked: f.bool().def(false),
    googleReviewClickedAt: f.date().opt(),
    submittedAt: f.date().opt(),
    status: f.str<"new" | "resolved">().def("new"),
    resolvedByUserId: f.id().ref("users").opt(),
    resolvedByName: f.str().opt(),
    resolvedAt: f.date().opt(),
  },
  indexes: [
    { fields: ["restaurantId", "createdAt"] },
    { fields: ["restaurantId", "rating"] },
    { fields: ["restaurantId", "billId"], unique: true },
  ],
});

export const notifications = defineEntity({
  table: "notifications",
  model: "Notification",
  timestamps: "created",
  fields: {
    restaurantId: rid(),
    /** Absent targets every user holding one of targetRoles. */
    userId: f.id().ref("users").opt(),
    targetRoles: f.strs().def(() => []),
    type: f.str<"order_new" | "order_ready" | "service_request" | "payment" | "system">(),
    title: f.str(),
    body: f.str().def(""),
    data: f.json<Record<string, unknown>>().opt(),
    readAt: f.date().opt(),
  },
  indexes: [{ fields: ["restaurantId", "createdAt"] }, { fields: ["restaurantId", "userId", "readAt"] }],
});

export const pushSubscriptions = defineEntity({
  table: "push_subscriptions",
  model: "PushSubscription",
  fields: {
    restaurantId: rid(),
    userId: f.id().ref("users"),
    endpoint: f.str(),
    p256dh: f.str(),
    auth: f.str(),
  },
  indexes: [{ fields: ["restaurantId", "userId"] }, { fields: ["endpoint"], unique: true }],
});

export const auditLogs = defineEntity({
  table: "audit_logs",
  model: "AuditLog",
  timestamps: "created",
  fields: {
    /** Absent for platform-level actions. */
    restaurantId: rid().opt(),
    actorId: f.id().ref("users").opt(),
    actorRole: f.str().opt(),
    action: f.str<AuditAction>(),
    entityType: f.str(),
    entityId: f.str().opt(),
    metadata: f.json<Record<string, unknown>>().opt(),
    ip: f.str().opt(),
  },
  indexes: [{ fields: ["restaurantId", "createdAt"] }, { fields: ["action", "createdAt"] }],
});

export const inviteTokens = defineEntity({
  table: "invite_tokens",
  model: "InviteToken",
  timestamps: "created",
  fields: {
    restaurantId: rid().opt(),
    userId: f.id().ref("users"),
    purpose: f.str<InvitePurpose>(),
    /** SHA-256 of the raw token; the raw token is only ever shown or sent once. */
    tokenHash: f.str().unique(),
    expiresAt: f.date(),
    usedAt: f.date().opt(),
  },
  indexes: [{ fields: ["userId", "purpose"] }, { fields: ["expiresAt"] }],
});

export const aiScanJobs = defineEntity({
  table: "ai_scan_jobs",
  model: "AIScanJob",
  fields: {
    restaurantId: rid(),
    createdBy: f.id().ref("users"),
    status: f.str<AIScanStatus>().def("queued"),
    files: f.json<AIScanFile[]>().def(() => []),
    pageCount: f.int().def(0),
    /** Zod-validated draft items; never published without explicit owner approval. */
    draftItems: f.json<unknown[]>().def(() => []),
    error: f.str().opt(),
    completedAt: f.date().opt(),
  },
  indexes: [{ fields: ["restaurantId", "createdAt"] }],
});

export const counters = defineEntity({
  table: "counters",
  model: "Counter",
  timestamps: "none",
  fields: {
    restaurantId: rid(),
    key: f.str(),
    seq: f.int().def(0),
  },
  indexes: [{ fields: ["restaurantId", "key"], unique: true }],
});

export type SupportSenderSide = "restaurant" | "super_admin";

export const supportMessages = defineEntity({
  table: "support_messages",
  model: "SupportMessage",
  fields: {
    restaurantId: rid(),
    senderId: f.id().ref("users"),
    senderName: f.str().trim(),
    senderRole: f.str(),
    senderSide: f.str<SupportSenderSide>(),
    message: f.str().trim(),
    readBySuperAdmin: f.bool().def(false),
    readByAdmin: f.bool().def(false),
  },
  indexes: [
    { fields: ["restaurantId", "createdAt"] },
    { fields: ["senderSide", "readBySuperAdmin"] },
  ],
});

export const entities = {
  restaurants,
  restaurantSettings,
  users,
  plans,
  subscriptions,
  invoices,
  subscriptionPayments,
  branches,
  tables,
  qrCodes,
  menuCategories,
  menuItems,
  menuVariants,
  customizationGroups,
  orders,
  payments,
  serviceRequests,
  staffAssignments,
  customerSessions,
  reviews,
  feedbacks,
  notifications,
  pushSubscriptions,
  auditLogs,
  inviteTokens,
  aiScanJobs,
  counters,
  supportMessages,
} as const;

export type Entities = typeof entities;
export type EntityName = keyof Entities;

export type Restaurant = Row<typeof restaurants>;
export type RestaurantSettings = Row<typeof restaurantSettings>;
export type User = Row<typeof users>;
export type Plan = Row<typeof plans>;
export type Subscription = Row<typeof subscriptions>;
export type Invoice = Row<typeof invoices>;
export type SubscriptionPayment = Row<typeof subscriptionPayments>;
export type Branch = Row<typeof branches>;
export type Table = Row<typeof tables>;
export type QRCodeRow = Row<typeof qrCodes>;
export type MenuCategory = Row<typeof menuCategories>;
export type MenuItem = Row<typeof menuItems>;
export type MenuVariant = Row<typeof menuVariants>;
export type CustomizationGroup = Row<typeof customizationGroups>;
export type Order = Row<typeof orders>;
export type Payment = Row<typeof payments>;
export type ServiceRequest = Row<typeof serviceRequests>;
export type StaffAssignment = Row<typeof staffAssignments>;
export type CustomerSession = Row<typeof customerSessions>;
export type Review = Row<typeof reviews>;
export type FeedbackRow = Row<typeof feedbacks>;
export type Notification = Row<typeof notifications>;
export type AuditLog = Row<typeof auditLogs>;
export type InviteToken = Row<typeof inviteTokens>;
export type AIScanJob = Row<typeof aiScanJobs>;
export type Counter = Row<typeof counters>;
export type SupportMessageRow = Row<typeof supportMessages>;

export type NewUser = NewRow<typeof users>;
export type NewPlan = NewRow<typeof plans>;
