export interface CustomizationOptionDTO {
  id: string;
  label: string;
  priceDelta: number;
}

export interface CustomizationGroupDTO {
  id: string;
  name: string;
  required: boolean;
  multiSelect: boolean;
  options: CustomizationOptionDTO[];
}

export interface RestaurantDTO {
  _id: string;
  name: string;
  slug: string;
  subtitle: string;
  branchCode: string;
  monogram: string;
  logoUrl?: string;
  cuisineType: string;
  address: string;
  phone: string;
  currency: string;
  currencySymbol: string;
  taxRate: number;
  serviceChargeRate: number;
  isOpen: boolean;
  activeServiceSession: string;
  sommelierQuote: string;
  sommelierCurator: string;
  sommelierName: string;
  heroTitle: string;
  heroSubtitle: string;
  heroImageUrl: string;
}

export interface RestaurantSettingsDTO {
  _id: string;
  restaurantId: string;
  themePreset: "veloute-ivory" | "noir-charcoal" | "tuscan-clay" | "kyoto-minimal";
  primaryColor: string;
  surfaceColor: string;
  botanicalColor: string;
  cardFinish: "pure-white" | "subtle-cream" | "warm-clay";
  fontPairing: "playfair-jakarta" | "grotesk-inter" | "cinzel-outfit";
  cardRadius: "sharp" | "elegant" | "pill";
  photoFormat: "1-1" | "16-9" | "row-thumb";
  headerMode: "icon-text" | "wordmark" | "minimal-crest";
  standMaterial: "walnut" | "brass" | "frosted-glass";
  embedMedallion: boolean;
  sequentialNumbers: boolean;
  includeWifiPasscode: boolean;
  wifiSsid: string;
  wifiPasscode: string;
  enableSommelierPairings: boolean;
  enableDietaryFilter: boolean;
  enableWaiterBeacon: boolean;
  enableVoiceServiceRequests: boolean;
  enableSplitBill: boolean;
  enableGratuity: boolean;
  audioChimeEnabled: boolean;
  defaultDarkMode: boolean;
  upiId?: string;
  upiAccountHolder?: string;
  upiQrImageUrl?: string;
  upiPaymentInstructions?: string;
  googlePlaceId?: string;
  enableFeedbackFlow?: boolean;
  paymentMethods?: ("cash" | "upi" | "card" | "online")[];
}

export interface TableDTO {
  _id: string;
  restaurantId: string;
  tableNumber: string;
  label: string;
  zone: string;
  capacity: number;
  status:
    | "available"
    | "occupied"
    | "order_new"
    | "preparing"
    | "ready"
    | "call_waiter"
    | "bill_requested"
    | "dirty";
  qrToken: string;
  isActive: boolean;
  currentGuestCount: number;
  lastActiveAt?: string;
  qrUrl?: string;
  qrSvg?: string;
  qrDataUrl?: string;
}

export interface MenuCategoryDTO {
  _id: string;
  restaurantId: string;
  name: string;
  slug: string;
  subtitle: string;
  sortOrder: number;
  isActive: boolean;
}

export interface MenuItemDTO {
  _id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  imageUrl: string;
  originBadge?: string;
  isVeg: boolean;
  dietaryTags: string[];
  badges: string[];
  highlightNote?: string;
  pairingNote?: string;
  pairingPrice?: number;
  isSpotlight: boolean;
  isAvailable: boolean;
  prepTimeMins: number;
  station: "hot" | "cold" | "pasta" | "grill" | "bar" | "pastry";
  customizations: CustomizationGroupDTO[];
  sortOrder: number;
}

export interface OrderItemDTO {
  menuItemId: string;
  name: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  selectedCustomizations: {
    groupId: string;
    groupName: string;
    optionId: string;
    optionLabel: string;
    priceDelta: number;
  }[];
  addPairing: boolean;
  pairingNote?: string;
  pairingPrice: number;
  specialInstructions?: string;
  station: string;
  itemStatus: "queued" | "prepping" | "plated" | "done";
}

export interface OrderDTO {
  _id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  tableZone: string;
  orderNumber: string;
  guestSessionId: string;
  guestLabel: string;
  items: OrderItemDTO[];
  subtotal: number;
  taxAmount: number;
  serviceCharge: number;
  tipAmount: number;
  totalAmount: number;
  status:
    | "pending"
    | "accepted"
    | "preparing"
    | "ready"
    | "served"
    | "completed"
    | "rejected"
    | "cancelled";
  paymentStatus: "unpaid" | "bill_requested" | "paid";
  rejectionReason?: string;
  assignedChef?: string;
  assignedRunner?: string;
  courseBadge?: string;
  estimatedPrepMins: number;
  acceptedAt?: string;
  preparingAt?: string;
  readyAt?: string;
  servedAt?: string;
  completedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ServiceRequestDTO {
  _id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  tableZone: string;
  type: "waiter" | "water" | "bill" | "sommelier" | "turnover_clean" | "custom";
  note: string;
  status: "active" | "acknowledged" | "in_progress" | "resolved" | "rejected";
  source: "voice" | "tap";
  transcript?: string;
  language?: string;
  audioPublicId?: string;
  audioFormat?: string;
  adminResponse?: string;
  requestCount: number;
  lastRequestedAt?: string;
  acknowledgedBy?: string;
  createdAt: string;
}

export interface StaffUserDTO {
  _id: string;
  restaurantId: string;
  name: string;
  email: string;
  role: "owner" | "manager" | "kitchen" | "waiter";
  title: string;
  station?: string;
  avatarUrl?: string;
  isActive: boolean;
}

export type BillStatus =
  | "NOT_REQUESTED"
  | "PAYMENT_REQUESTED"
  | "CUSTOMER_CLAIMED_PAID"
  | "PAYMENT_REJECTED"
  | "PAID"
  | "CANCELLED";

export interface BillLineItemDTO {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  customizations?: string;
}

export interface BillHistoryEntryDTO {
  event: string;
  actorRole: string;
  actorId?: string;
  actorName?: string;
  note?: string;
  timestamp: string;
}

export interface BillDTO {
  _id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  orderIds: string[];
  billNumber?: string;
  billStatus: BillStatus;
  customerSessionId?: string;
  items: BillLineItemDTO[];
  subtotal: number;
  taxAmount: number;
  serviceCharge: number;
  discountAmount: number;
  tipAmount: number;
  totalAmount: number;
  method: string;
  status: "pending" | "completed" | "refunded";
  transactionRef?: string;
  requestedAt?: string;
  expiresAt?: string;
  reminderSentAt?: string;
  claimedPaidAt?: string;
  customerUtr?: string;
  customerScreenshotUrl?: string;
  verifiedByUserId?: string;
  verifiedByName?: string;
  verifiedAt?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  upiIdSnapshot?: string;
  upiHolderSnapshot?: string;
  upiQrSnapshot?: string;
  upiInstructionsSnapshot?: string;
  history: BillHistoryEntryDTO[];
  paidAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface FeedbackDTO {
  _id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  tableZone: string;
  orderId: string;
  billId: string;
  billNumber: string;
  customerSessionId: string;
  rating: number;
  comment: string;
  tags: string[];
  googleReviewClicked: boolean;
  googleReviewClickedAt?: string;
  submittedAt?: string;
  status: "new" | "resolved";
  resolvedByName?: string;
  resolvedAt?: string;
  createdAt: string;
}
