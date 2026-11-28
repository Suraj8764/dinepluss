export type SupportedLanguage = "en" | "hi" | "or" | "kn" | "te" | "mr";

export interface LanguageOption {
  code: SupportedLanguage;
  nativeName: string;
  englishName: string;
  shortLabel: string;
}

export const SUPPORTED_LANGUAGES: readonly LanguageOption[] = [
  { code: "en", nativeName: "English", englishName: "English", shortLabel: "EN" },
  { code: "hi", nativeName: "हिन्दी", englishName: "Hindi", shortLabel: "हिन्दी" },
  { code: "or", nativeName: "ଓଡ଼ିଆ", englishName: "Odia", shortLabel: "ଓଡ଼ିଆ" },
  { code: "kn", nativeName: "ಕನ್ನಡ", englishName: "Kannada", shortLabel: "ಕನ್ನಡ" },
  { code: "te", nativeName: "తెలుగు", englishName: "Telugu", shortLabel: "తెలుగు" },
  { code: "mr", nativeName: "मराठी", englishName: "Marathi", shortLabel: "मराठी" },
] as const;

export const LANGUAGE_STORAGE_KEY = "dineplus_lang";

export function isSupportedLanguage(value: unknown): value is SupportedLanguage {
  return (
    value === "en" ||
    value === "hi" ||
    value === "or" ||
    value === "kn" ||
    value === "te" ||
    value === "mr"
  );
}

export interface UiDictionary {
  // Header & Common
  tableLabel: string;
  open: string;
  liveService: string;
  orderingPaused: string;
  toggleAmbience: string;
  languageLabel: string;
  translatingMenu: string;
  available: string;
  soldOut: string;
  minsSuffix: string;
  itemSingular: string;
  itemPlural: string;

  // Navigation & Sticky Pill
  navMenu: string;
  navKitchenLive: string;
  navCellar: string;
  navService: string;
  tableOrder: string;
  readyToSendSingular: string;
  readyToSendPlural: string;

  // Session & Restaurant Banners
  sessionEndedTitle: string;
  sessionEndedDesc: string;
  startNewSession: string;
  startingSession: string;
  startedNewSessionToast: string;
  unableStartSessionToast: string;
  networkErrorSessionToast: string;
  orderingPausedBanner: string;

  // Menu Tab
  searchPlaceholder: string;
  clearSearch: string;
  allItems: string;
  vegFriendly: string;
  nonVeg: string;
  vegShort: string;
  nonVegShort: string;
  gfShort: string;
  gfFriendly: string;
  chefSpecials: string;
  chefSpecialBadge: string;
  allCategories: string;
  addBtn: string;
  customizeBtn: string;
  noMatchingDishes: string;
  noDishesPublished: string;
  tryClearingFilters: string;
  resetFilters: string;
  pairingNoteTitle: string;
  requestPairing: string;
  tableAssistanceTitle: string;
  tableAssistanceDesc: string;
  callHost: string;

  // Dish Detail Sheet
  closeDishDetails: string;
  requiredLabel: string;
  optionalMultiLabel: string;
  optionalLabel: string;
  suggestedPairingLabel: string;
  specialInstructionsLabel: string;
  specialInstructionsPlaceholder: string;
  addToOrder: string;
  updateItem: string;

  // Cart Sheet
  tableOrderReview: string;
  closeOrderReview: string;
  cartEmptyTitle: string;
  cartEmptyDesc: string;
  notePrefix: string;
  pairingPrefix: string;
  editBtn: string;
  removeBtn: string;
  staffGratuityOptional: string;
  subtotalLabel: string;
  serviceChargeLabel: string;
  taxLabel: string;
  gratuityLabel: string;
  estimatedTotalLabel: string;
  verifiedOnServerNote: string;
  sendingToKitchen: string;
  placeOrder: string;

  // Kitchen Live Tab
  liveKitchenTracking: string;
  tableOrdersTitle: string;
  activeCountSuffix: string;
  noOrdersYetTitle: string;
  noOrdersYetDesc: string;
  exploreMenu: string;
  orderConfirmedTitle: string;
  orderConfirmedDesc: string;
  orderLabel: string;
  placedAtLabel: string;
  estArrivalLabel: string;
  progressLabel: string;
  prepEstSuffix: string;
  atTableLabel: string;
  platedLabel: string;
  readyLabel: string;
  servedLabel: string;
  orderTotalLabel: string;
  orderProgressionLabel: string;
  kitchenTicketFallback: string;
  stepOfLabel: string;
  activeNowBadge: string;
  stagePlaced: string;
  stageAccepted: string;
  stagePreparing: string;
  stageReady: string;
  stageServed: string;
  stagePlacedDetail: string;
  stageAcceptedByDetail: string;
  stageAcceptedFallbackDetail: string;
  stagePreparingStationDetail: string;
  stagePreparingFallbackDetail: string;
  stageReadyRunnerDetail: string;
  stageReadyFallbackDetail: string;
  stageServedDetail: string;
  platesInMotion: string;
  itemsTracked: string;
  stationStatusLabel: string;
  stationSuffix: string;
  reasonPrefix: string;
  needAnythingElse: string;
  needAnythingDesc: string;
  addItemsBtn: string;
  checkBtn: string;
  statusReceived: string;
  statusQueued: string;
  statusFiring: string;
  statusReadyToServe: string;
  statusServed: string;
  statusCompleted: string;
  statusRejected: string;
  statusCancelled: string;
  paymentUnpaid: string;
  paymentBillRequested: string;
  paymentPaid: string;

  // Cellar Tab
  beveragesCellarEyebrow: string;
  cellarHeadingSuffix: string;
  cellarDefaultSubtitle: string;
  beverageConciergeLabel: string;
  pairingConsultationTitle: string;
  pairingConsultationDesc: string;
  conciergeEnRoute: string;
  conciergeNotified: string;
  reNotifyTable: string;
  requestPairingAtTable: string;
  cellarCategoriesLabel: string;
  selectionSingular: string;
  selectionPlural: string;
  allFilter: string;
  featuredPour: string;
  tastingPairingNoteLabel: string;
  selectAndCustomize: string;
  noBeveragesTitle: string;
  noBeveragesDesc: string;
  browseFullMenu: string;
  askServer: string;

  // Service & Bill Tab
  serviceRequestSent: string;
  callWaiter: string;
  tapToNotifyStaff: string;
  onTheWay: string;
  sentLabel: string;
  tableWater: string;
  requestWaterRefill: string;
  guestWifi: string;
  passcodeLabel: string;
  serviceRequestsHeading: string;
  requestSingular: string;
  requestPlural: string;
  noServiceRequestsDesc: string;
  tableFolioEyebrow: string;
  finalCheckTitle: string;
  settledBadge: string;
  billRequestedBadge: string;
  unsettledBadge: string;
  openOrderSingular: string;
  openOrderPlural: string;
  inThisSessionSuffix: string;
  noUnpaidOrders: string;
  staffGratuityEstimate: string;
  addedSuffix: string;
  totalBalanceDue: string;
  inclTaxesNote: string;
  inclTaxesAndTipNote: string;
  requestBillAndSettlement: string;
  payCash: string;
  payUpi: string;
  payCard: string;
  payOnline: string;
  settledWithStaffNote: string;
  splitCheckTitle: string;
  perGuestLabel: string;
  waySingular: string;
  wayPlural: string;

  // Toasts
  toastItemUpdated: string;
  toastItemAdded: string;
  toastItemSoldOut: string;
  toastOrderSent: string;
  toastOrderAccepted: string;
  toastOrderPreparing: string;
  toastOrderReady: string;
  toastOrderServed: string;
  toastWaiterRequested: string;
  toastWaterRequested: string;
  toastBillRequested: string;
  toastSommelierRequested: string;
  toastRequestFailed: string;
  toastConnectionError: string;
  toastOrderNetworkError: string;
}

const EN: UiDictionary = {
  tableLabel: "Table",
  open: "Open",
  liveService: "Live Service",
  orderingPaused: "Ordering Paused",
  toggleAmbience: "Toggle Ambience Mode",
  languageLabel: "Language",
  translatingMenu: "Translating menu…",
  available: "Available",
  soldOut: "Sold Out",
  minsSuffix: "mins",
  itemSingular: "Item",
  itemPlural: "Items",

  navMenu: "Menu",
  navKitchenLive: "Kitchen Live",
  navCellar: "Cellar",
  navService: "Service",
  tableOrder: "Table Order",
  readyToSendSingular: "item ready to send",
  readyToSendPlural: "items ready to send",

  sessionEndedTitle: "Table {table} Session Ended",
  sessionEndedDesc: "Your previous table session was closed. Start a new session to place orders.",
  startNewSession: "Start New Session",
  startingSession: "Starting...",
  startedNewSessionToast: "Started new dining session at Table {table}",
  unableStartSessionToast: "Unable to start a new table session",
  networkErrorSessionToast: "Network error starting new session",
  orderingPausedBanner: "Ordering is currently paused by {restaurant}. You can still browse the menu.",

  searchPlaceholder: "Search dishes, ingredients, dietary options...",
  clearSearch: "Clear search",
  allItems: "All Items",
  vegFriendly: "Veg Friendly",
  nonVeg: "Non-Veg",
  vegShort: "Veg",
  nonVegShort: "Non-Veg",
  gfShort: "GF",
  gfFriendly: "GF Friendly",
  chefSpecials: "Chef Specials",
  chefSpecialBadge: "Chef Special",
  allCategories: "All",
  addBtn: "Add",
  customizeBtn: "Customize",
  noMatchingDishes: "No matching dishes found",
  noDishesPublished: "{restaurant} has not published dishes yet.",
  tryClearingFilters: "Try clearing your dietary filters or search keywords.",
  resetFilters: "Reset Filters",
  pairingNoteTitle: "Pairing Note",
  requestPairing: "Request Pairing",
  tableAssistanceTitle: "Table Assistance",
  tableAssistanceDesc: "Notify our team at Table {table} anytime",
  callHost: "Call Host",

  closeDishDetails: "Close dish details",
  requiredLabel: "Required",
  optionalMultiLabel: "Optional · Multi",
  optionalLabel: "Optional",
  suggestedPairingLabel: "Suggested Pairing",
  specialInstructionsLabel: "Special Instructions & Allergies",
  specialInstructionsPlaceholder: "Any spice preference, allergies, or preparation notes...",
  addToOrder: "Add to Order",
  updateItem: "Update Item",

  tableOrderReview: "Table Order Review",
  closeOrderReview: "Close order review",
  cartEmptyTitle: "Your order tray is empty",
  cartEmptyDesc: "Select dishes from the menu to send directly to the kitchen.",
  notePrefix: "Note",
  pairingPrefix: "+ Pairing",
  editBtn: "Edit",
  removeBtn: "Remove",
  staffGratuityOptional: "Staff Gratuity (Optional)",
  subtotalLabel: "Subtotal",
  serviceChargeLabel: "Service Charge",
  taxLabel: "Tax",
  gratuityLabel: "Gratuity",
  estimatedTotalLabel: "Estimated Total",
  verifiedOnServerNote: "Verified on server at checkout",
  sendingToKitchen: "Sending to Kitchen...",
  placeOrder: "Place Order",

  liveKitchenTracking: "Live Kitchen Tracking",
  tableOrdersTitle: "Table {table} Orders",
  activeCountSuffix: "Active",
  noOrdersYetTitle: "No orders placed yet for Table {table}",
  noOrdersYetDesc: "Explore the menu, customize your dishes, and place an order to track kitchen progress in real time.",
  exploreMenu: "Explore Menu",
  orderConfirmedTitle: "Order Confirmed · {order}",
  orderConfirmedDesc: "Sent to {restaurant}'s kitchen for Table {table}. Status updates automatically below.",
  orderLabel: "Order",
  placedAtLabel: "Placed at",
  estArrivalLabel: "Est. Arrival",
  progressLabel: "Progress",
  prepEstSuffix: "prep",
  atTableLabel: "At table",
  platedLabel: "Plated",
  readyLabel: "Ready",
  servedLabel: "Served",
  orderTotalLabel: "Order Total",
  orderProgressionLabel: "Order Progression",
  kitchenTicketFallback: "Table {table} Kitchen Ticket",
  stepOfLabel: "Step {current} of {total}",
  activeNowBadge: "Active Now",
  stagePlaced: "Order Placed",
  stageAccepted: "Kitchen Accepted",
  stagePreparing: "In Preparation",
  stageReady: "Ready for Table",
  stageServed: "Served",
  stagePlacedDetail: "Sent directly from Table {table}",
  stageAcceptedByDetail: "Accepted by {chef}",
  stageAcceptedFallbackDetail: "Kitchen host received your ticket",
  stagePreparingStationDetail: "Preparing across {stations} station",
  stagePreparingFallbackDetail: "Kitchen is preparing your order",
  stageReadyRunnerDetail: "Plated for runner {runner}",
  stageReadyFallbackDetail: "Final plating and quality check",
  stageServedDetail: "Delivered to Table {table}",
  platesInMotion: "Plates in Motion",
  itemsTracked: "Tracked",
  stationStatusLabel: "Station status",
  stationSuffix: "station",
  reasonPrefix: "Reason",
  needAnythingElse: "Need Anything Else?",
  needAnythingDesc: "Add another round of dishes, notify your table host, or review your check anytime.",
  addItemsBtn: "Add Items",
  checkBtn: "Check",
  statusReceived: "Order Received",
  statusQueued: "Kitchen Queued",
  statusFiring: "Kitchen Firing",
  statusReadyToServe: "Ready to Serve",
  statusServed: "Served",
  statusCompleted: "Completed",
  statusRejected: "Rejected",
  statusCancelled: "Cancelled",
  paymentUnpaid: "Unpaid",
  paymentBillRequested: "Bill Requested",
  paymentPaid: "Paid",

  beveragesCellarEyebrow: "Beverages & Cellar Selection",
  cellarHeadingSuffix: "Cellar",
  cellarDefaultSubtitle: "Curated drinks, cellar selections, and pairings prepared for Table {table}.",
  beverageConciergeLabel: "Beverage Concierge",
  pairingConsultationTitle: "Pairing Consultation",
  pairingConsultationDesc: "Ask our floor team for beverage pairing suggestions, non-alcoholic craft options, or tasting notes at your table.",
  conciergeEnRoute: "{staff} · En route",
  conciergeNotified: "Concierge notified for Table {table}",
  reNotifyTable: "Re-notify for Table {table}",
  requestPairingAtTable: "Request Pairing at Table {table}",
  cellarCategoriesLabel: "Cellar Categories",
  selectionSingular: "Selection",
  selectionPlural: "Selections",
  allFilter: "All",
  featuredPour: "Featured Pour",
  tastingPairingNoteLabel: "Tasting & Pairing Note",
  selectAndCustomize: "Select & Customize",
  noBeveragesTitle: "No Dedicated Beverage Listings Yet",
  noBeveragesDesc: "{restaurant} lists its offerings in the main menu, or you can ask our staff for available beverages at Table {table}.",
  browseFullMenu: "Browse Full Menu",
  askServer: "Ask Server",

  serviceRequestSent: "Service request sent",
  callWaiter: "Call Waiter",
  tapToNotifyStaff: "Tap to notify table staff",
  onTheWay: "On the way",
  sentLabel: "Sent",
  tableWater: "Table Water",
  requestWaterRefill: "Request water refill",
  guestWifi: "Guest Wi-Fi",
  passcodeLabel: "Passcode",
  serviceRequestsHeading: "Service Requests",
  requestSingular: "Request",
  requestPlural: "Requests",
  noServiceRequestsDesc: "No active service requests for Table {table}.",
  tableFolioEyebrow: "Table Folio",
  finalCheckTitle: "FINAL CHECK",
  settledBadge: "Settled",
  billRequestedBadge: "Bill Requested",
  unsettledBadge: "Unsettled",
  openOrderSingular: "order",
  openOrderPlural: "orders",
  inThisSessionSuffix: "open in this session",
  noUnpaidOrders: "No unpaid orders on Table {table} right now.",
  staffGratuityEstimate: "Staff Gratuity Estimate",
  addedSuffix: "added",
  totalBalanceDue: "Total Balance Due",
  inclTaxesNote: "Incl. taxes",
  inclTaxesAndTipNote: "Incl. taxes & gratuity preview",
  requestBillAndSettlement: "Request Bill & Settlement",
  payCash: "Cash Settlement",
  payUpi: "Instant UPI QR",
  payCard: "Credit / Debit Card",
  payOnline: "Digital Payment",
  settledWithStaffNote: "Your check is settled directly with {restaurant} staff at Table {table}.",
  splitCheckTitle: "Split Check",
  perGuestLabel: "per guest",
  waySingular: "way",
  wayPlural: "ways",

  toastItemUpdated: "Updated {item}",
  toastItemAdded: "{item} ({price}) added",
  toastItemSoldOut: "{item} is currently sold out",
  toastOrderSent: "Order {order} sent to kitchen!",
  toastOrderAccepted: "{order} accepted by kitchen",
  toastOrderPreparing: "{order} is now preparing",
  toastOrderReady: "{order} is ready for Table {table}",
  toastOrderServed: "{order} served at Table {table}",
  toastWaiterRequested: "Staff notified for Table {table}",
  toastWaterRequested: "Water service requested for Table {table}",
  toastBillRequested: "Bill requested for Table {table}",
  toastSommelierRequested: "Beverage consultation requested for Table {table}",
  toastRequestFailed: "Unable to send request",
  toastConnectionError: "Connection error sending request",
  toastOrderNetworkError: "Network error placing order. Please retry.",
};

const HI: UiDictionary = {
  tableLabel: "टेबल",
  open: "खुला है",
  liveService: "लाइव सेवा",
  orderingPaused: "ऑर्डर रुका है",
  toggleAmbience: "लाइट/डार्क मोड बदलें",
  languageLabel: "भाषा",
  translatingMenu: "मेनू अनुवाद हो रहा है…",
  available: "उपलब्ध",
  soldOut: "समाप्त",
  minsSuffix: "मिनट",
  itemSingular: "आइटम",
  itemPlural: "आइटम",

  navMenu: "मेनू",
  navKitchenLive: "किचन लाइव",
  navCellar: "पेय व बार",
  navService: "सेवा व बिल",
  tableOrder: "टेबल ऑर्डर",
  readyToSendSingular: "आइटम भेजने के लिए तैयार",
  readyToSendPlural: "आइटम भेजने के लिए तैयार",

  sessionEndedTitle: "टेबल {table} का सेशन समाप्त",
  sessionEndedDesc: "आपका पिछला टेबल सेशन बंद हो गया था। नया ऑर्डर देने के लिए नया सेशन शुरू करें।",
  startNewSession: "नया सेशन शुरू करें",
  startingSession: "शुरू हो रहा है...",
  startedNewSessionToast: "टेबल {table} पर नया सेशन शुरू हुआ",
  unableStartSessionToast: "नया टेबल सेशन शुरू नहीं हो सका",
  networkErrorSessionToast: "सेशन शुरू करने में नेटवर्क त्रुटि",
  orderingPausedBanner: "{restaurant} द्वारा अभी ऑर्डर लेना रोका गया है। आप फिर भी मेनू देख सकते हैं।",

  searchPlaceholder: "डिश, सामग्री या स्वाद खोजें...",
  clearSearch: "खोज साफ करें",
  allItems: "सभी व्यंजन",
  vegFriendly: "शाकाहारी",
  nonVeg: "मांसाहारी",
  vegShort: "शाकाहारी",
  nonVegShort: "नॉन-वेज",
  gfShort: "GF",
  gfFriendly: "ग्लूटेन-फ्री",
  chefSpecials: "शेफ स्पेशल",
  chefSpecialBadge: "शेफ स्पेशल",
  allCategories: "सभी",
  addBtn: "जोड़ें",
  customizeBtn: "कस्टमाइज़",
  noMatchingDishes: "कोई मिलता-जुलता व्यंजन नहीं मिला",
  noDishesPublished: "{restaurant} ने अभी तक मेनू प्रकाशित नहीं किया है।",
  tryClearingFilters: "कृपया फ़िल्टर या खोज शब्द हटाकर देखें।",
  resetFilters: "फ़िल्टर रीसेट करें",
  pairingNoteTitle: "पेयरिंग सुझाव",
  requestPairing: "पेयरिंग मांगें",
  tableAssistanceTitle: "टेबल सहायता",
  tableAssistanceDesc: "टेबल {table} पर कभी भी हमारे स्टाफ को बुलाएं",
  callHost: "स्टाफ बुलाएं",

  closeDishDetails: "विवरण बंद करें",
  requiredLabel: "आवश्यक",
  optionalMultiLabel: "वैकल्पिक · एक से अधिक",
  optionalLabel: "वैकल्पिक",
  suggestedPairingLabel: "सुझाया गया पेय",
  specialInstructionsLabel: "विशेष निर्देश व एलर्जी",
  specialInstructionsPlaceholder: "कम तीखा, कोई एलर्जी या बनाने संबंधी निर्देश...",
  addToOrder: "ऑर्डर में जोड़ें",
  updateItem: "अपडेट करें",

  tableOrderReview: "ऑर्डर समीक्षा",
  closeOrderReview: "ऑर्डर समीक्षा बंद करें",
  cartEmptyTitle: "आपकी ऑर्डर ट्रे खाली है",
  cartEmptyDesc: "सीधे किचन को भेजने के लिए मेनू से व्यंजन चुनें।",
  notePrefix: "नोट",
  pairingPrefix: "+ पेयरिंग",
  editBtn: "बदलें",
  removeBtn: "हटाएं",
  staffGratuityOptional: "स्टाफ टिप (वैकल्पिक)",
  subtotalLabel: "उप-योग",
  serviceChargeLabel: "सर्विस चार्ज",
  taxLabel: "टैक्स (GST)",
  gratuityLabel: "टिप",
  estimatedTotalLabel: "अनुमानित कुल",
  verifiedOnServerNote: "चेकआउट पर सर्वर द्वारा सत्यापित",
  sendingToKitchen: "किचन को भेजा जा रहा है...",
  placeOrder: "ऑर्डर दें",

  liveKitchenTracking: "लाइव किचन ट्रैकिंग",
  tableOrdersTitle: "टेबल {table} के ऑर्डर",
  activeCountSuffix: "सक्रिय",
  noOrdersYetTitle: "टेबल {table} के लिए अभी कोई ऑर्डर नहीं है",
  noOrdersYetDesc: "मेनू देखें, अपनी पसंद चुनें और किचन की लाइव स्थिति देखने के लिए ऑर्डर दें।",
  exploreMenu: "मेनू देखें",
  orderConfirmedTitle: "ऑर्डर कन्फर्म · {order}",
  orderConfirmedDesc: "टेबल {table} के लिए {restaurant} के किचन में भेजा गया। नीचे लाइव स्थिति देखें।",
  orderLabel: "ऑर्डर",
  placedAtLabel: "समय",
  estArrivalLabel: "अनुमानित समय",
  progressLabel: "प्रगति",
  prepEstSuffix: "तैयारी",
  atTableLabel: "टेबल पर",
  platedLabel: "तैयार",
  readyLabel: "तैयार",
  servedLabel: "परोसा गया",
  orderTotalLabel: "कुल राशि",
  orderProgressionLabel: "ऑर्डर की स्थिति",
  kitchenTicketFallback: "टेबल {table} किचन टिकट",
  stepOfLabel: "चरण {current} / {total}",
  activeNowBadge: "अभी सक्रिय",
  stagePlaced: "ऑर्डर प्राप्त",
  stageAccepted: "किचन ने स्वीकार किया",
  stagePreparing: "पकवान बन रहा है",
  stageReady: "परोसने के लिए तैयार",
  stageServed: "परोसा गया",
  stagePlacedDetail: "टेबल {table} से सीधे भेजा गया",
  stageAcceptedByDetail: "{chef} द्वारा स्वीकार किया गया",
  stageAcceptedFallbackDetail: "किचन होस्ट को आपका ऑर्डर मिल गया",
  stagePreparingStationDetail: "{stations} स्टेशन पर तैयार हो रहा है",
  stagePreparingFallbackDetail: "किचन आपका ऑर्डर बना रहा है",
  stageReadyRunnerDetail: "{runner} द्वारा परोसने के लिए तैयार",
  stageReadyFallbackDetail: "अंतिम प्लेटिंग और जांच",
  stageServedDetail: "टेबल {table} पर परोसा गया",
  platesInMotion: "बन रहे व्यंजन",
  itemsTracked: "ट्रैक किए गए",
  stationStatusLabel: "स्टेशन स्थिति",
  stationSuffix: "स्टेशन",
  reasonPrefix: "कारण",
  needAnythingElse: "कुछ और चाहिए?",
  needAnythingDesc: "और व्यंजन जोड़ें, स्टाफ को बुलाएं या अपना बिल देखें।",
  addItemsBtn: "और जोड़ें",
  checkBtn: "बिल",
  statusReceived: "ऑर्डर मिला",
  statusQueued: "कतार में",
  statusFiring: "किचन में तैयार",
  statusReadyToServe: "परोसने को तैयार",
  statusServed: "परोसा गया",
  statusCompleted: "पूर्ण",
  statusRejected: "अस्वीकृत",
  statusCancelled: "रद्द",
  paymentUnpaid: "बकाया",
  paymentBillRequested: "बिल माँगा गया",
  paymentPaid: "भुगतान हो गया",

  beveragesCellarEyebrow: "पेय और विशेष चयन",
  cellarHeadingSuffix: "पेय व बार",
  cellarDefaultSubtitle: "टेबल {table} के लिए तैयार पेय पदार्थ और खास चयन।",
  beverageConciergeLabel: "पेय सहायता",
  pairingConsultationTitle: "पेयरिंग सलाह",
  pairingConsultationDesc: "अपने भोजन के साथ पेय के सुझाव के लिए हमारे स्टाफ से पूछें।",
  conciergeEnRoute: "{staff} · आ रहे हैं",
  conciergeNotified: "टेबल {table} के लिए सूचना भेजी गई",
  reNotifyTable: "टेबल {table} के लिए फिर से सूचित करें",
  requestPairingAtTable: "टेबल {table} पर सलाह मांगें",
  cellarCategoriesLabel: "पेय श्रेणियाँ",
  selectionSingular: "विकल्प",
  selectionPlural: "विकल्प",
  allFilter: "सभी",
  featuredPour: "विशेष पेय",
  tastingPairingNoteLabel: "स्वाद व पेयरिंग नोट",
  selectAndCustomize: "चुनें व कस्टमाइज़ करें",
  noBeveragesTitle: "अभी अलग से पेय सूची नहीं है",
  noBeveragesDesc: "{restaurant} के पेय मुख्य मेनू में हैं, या आप टेबल {table} पर स्टाफ से पूछ सकते हैं।",
  browseFullMenu: "पूरा मेनू देखें",
  askServer: "स्टाफ से पूछें",

  serviceRequestSent: "सेवा अनुरोध भेजा गया",
  callWaiter: "वेटर बुलाएं",
  tapToNotifyStaff: "स्टाफ को सूचित करने के लिए टैप करें",
  onTheWay: "आ रहे हैं",
  sentLabel: "भेजा गया",
  tableWater: "टेबल पानी",
  requestWaterRefill: "पानी के लिए अनुरोध करें",
  guestWifi: "अतिथि वाई-फाई",
  passcodeLabel: "पासवर्ड",
  serviceRequestsHeading: "सेवा अनुरोध",
  requestSingular: "अनुरोध",
  requestPlural: "अनुरोध",
  noServiceRequestsDesc: "टेबल {table} के लिए कोई सक्रिय सेवा अनुरोध नहीं है।",
  tableFolioEyebrow: "टेबल बिल",
  finalCheckTitle: "कुल बिल",
  settledBadge: "भुगतान पूर्ण",
  billRequestedBadge: "बिल माँगा गया",
  unsettledBadge: "भुगतान बाकी",
  openOrderSingular: "ऑर्डर",
  openOrderPlural: "ऑर्डर",
  inThisSessionSuffix: "इस सेशन में खुले हैं",
  noUnpaidOrders: "टेबल {table} पर अभी कोई बकाया ऑर्डर नहीं है।",
  staffGratuityEstimate: "स्टाफ टिप अनुमान",
  addedSuffix: "जोड़ा गया",
  totalBalanceDue: "कुल देय राशि",
  inclTaxesNote: "टैक्स सहित",
  inclTaxesAndTipNote: "टैक्स और टिप अनुमान सहित",
  requestBillAndSettlement: "बिल और भुगतान का अनुरोध करें",
  payCash: "नकद भुगतान",
  payUpi: "तुरंत UPI QR",
  payCard: "क्रेडिट / डेबिट कार्ड",
  payOnline: "डिजिटल भुगतान",
  settledWithStaffNote: "आपका बिल टेबल {table} पर {restaurant} के स्टाफ के साथ चुकाया जाता है।",
  splitCheckTitle: "बिल विभाजित करें",
  perGuestLabel: "प्रति व्यक्ति",
  waySingular: "हिस्सा",
  wayPlural: "हिस्से",

  toastItemUpdated: "{item} अपडेट किया गया",
  toastItemAdded: "{item} ({price}) जोड़ा गया",
  toastItemSoldOut: "{item} अभी समाप्त हो गया है",
  toastOrderSent: "ऑर्डर {order} किचन में भेजा गया!",
  toastOrderAccepted: "{order} किचन ने स्वीकार किया",
  toastOrderPreparing: "{order} तैयार हो रहा है",
  toastOrderReady: "{order} टेबल {table} के लिए तैयार है",
  toastOrderServed: "{order} टेबल {table} पर परोसा गया",
  toastWaiterRequested: "टेबल {table} के लिए स्टाफ को सूचित किया गया",
  toastWaterRequested: "टेबल {table} के लिए पानी का अनुरोध भेजा गया",
  toastBillRequested: "टेबल {table} के लिए बिल माँगा गया",
  toastSommelierRequested: "टेबल {table} के लिए पेय सलाह भेजी गई",
  toastRequestFailed: "अनुरोध नहीं भेजा जा सका",
  toastConnectionError: "अनुरोध भेजने में कनेक्शन त्रुटि",
  toastOrderNetworkError: "ऑर्डर देने में नेटवर्क त्रुटि। कृपया पुनः प्रयास करें।",
};

const OR: UiDictionary = {
  tableLabel: "ଟେବୁଲ୍",
  open: "ଖୋଲା ଅଛି",
  liveService: "ଲାଇଭ୍ ସେବା",
  orderingPaused: "ଅର୍ଡର ବନ୍ଦ ଅଛି",
  toggleAmbience: "ଲାଇଟ୍/ଡାର୍କ ମୋଡ୍ ବଦଳାନ୍ତୁ",
  languageLabel: "ଭାଷା",
  translatingMenu: "ମେନୁ ଅନୁବାଦ ହେଉଛି…",
  available: "ଉପଲବ୍ଧ",
  soldOut: "ଶେଷ ହୋଇଛି",
  minsSuffix: "ମିନିଟ୍",
  itemSingular: "ଆଇଟମ୍",
  itemPlural: "ଆଇଟମ୍",

  navMenu: "ମେନୁ",
  navKitchenLive: "କିଚେନ୍ ଲାଇଭ୍",
  navCellar: "ପାନୀୟ",
  navService: "ସେବା ଓ ବିଲ୍",
  tableOrder: "ଟେବୁଲ୍ ଅର୍ଡର",
  readyToSendSingular: "ଆଇଟମ୍ ପଠାଇବାକୁ ପ୍ରସ୍ତୁତ",
  readyToSendPlural: "ଆଇଟମ୍ ପଠାଇବାକୁ ପ୍ରସ୍ତୁତ",

  sessionEndedTitle: "ଟେବୁଲ୍ {table} ସେସନ୍ ଶେଷ ହୋଇଛି",
  sessionEndedDesc: "ଆପଣଙ୍କ ପୂର୍ବ ଟେବୁଲ୍ ସେସନ୍ ବନ୍ଦ ହୋଇଛି। ନୂଆ ଅର୍ଡର ଦେବାକୁ ନୂଆ ସେସନ୍ ଆରମ୍ଭ କରନ୍ତୁ।",
  startNewSession: "ନୂଆ ସେସନ୍ ଆରମ୍ଭ କରନ୍ତୁ",
  startingSession: "ଆରମ୍ଭ ହେଉଛି...",
  startedNewSessionToast: "ଟେବୁଲ୍ {table} ରେ ନୂଆ ସେସନ୍ ଆରମ୍ଭ ହେଲା",
  unableStartSessionToast: "ନୂଆ ଟେବୁଲ୍ ସେସନ୍ ଆରମ୍ଭ ହୋଇପାରିଲା ନାହିଁ",
  networkErrorSessionToast: "ସେସନ୍ ଆରମ୍ଭ କରିବାରେ ନେଟୱାର୍କ ତ୍ରୁଟି",
  orderingPausedBanner: "{restaurant} ଦ୍ୱାରା ଅର୍ଡର ବର୍ତ୍ତମାନ ବନ୍ଦ ଅଛି। ଆପଣ ମେନୁ ଦେଖିପାରିବେ।",

  searchPlaceholder: "ଖାଦ୍ୟ, ସାମଗ୍ରୀ ବା ପସନ୍ଦ ଖୋଜନ୍ତୁ...",
  clearSearch: "ସନ୍ଧାନ ସଫା କରନ୍ତୁ",
  allItems: "ସବୁ ଖାଦ୍ୟ",
  vegFriendly: "ଶାକାହାରୀ",
  nonVeg: "ଆମିଷ",
  vegShort: "ଶାକାହାରୀ",
  nonVegShort: "ଆମିଷ",
  gfShort: "GF",
  gfFriendly: "ଗ୍ଲୁଟେନ୍-ଫ୍ରି",
  chefSpecials: "ଶେଫ୍ ସ୍ପେଶାଲ୍",
  chefSpecialBadge: "ଶେଫ୍ ସ୍ପେଶାଲ୍",
  allCategories: "ସବୁ",
  addBtn: "ଯୋଗ କରନ୍ତୁ",
  customizeBtn: "କଷ୍ଟମାଇଜ୍",
  noMatchingDishes: "କୌଣସି ଖାଦ୍ୟ ମିଳିଲା ନାହିଁ",
  noDishesPublished: "{restaurant} ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ଖାଦ୍ୟ ପ୍ରକାଶ କରିନାହାଁନ୍ତି।",
  tryClearingFilters: "ଦୟାକରି ଫିଲ୍ଟର କିମ୍ବା ସନ୍ଧାନ ଶବ୍ଦ ହଟାଇ ଚେଷ୍ଟା କରନ୍ତୁ।",
  resetFilters: "ଫିଲ୍ଟର ରିସେଟ୍ କରନ୍ତୁ",
  pairingNoteTitle: "ପେୟରିଂ ସୂଚନା",
  requestPairing: "ପେୟରିଂ ମାଗନ୍ତୁ",
  tableAssistanceTitle: "ଟେବୁଲ୍ ସହାୟତା",
  tableAssistanceDesc: "ଟେବୁଲ୍ {table} ରେ ଯେକୌଣସି ସମୟରେ ଆମ ଟିମ୍‌କୁ ଡାକନ୍ତୁ",
  callHost: "ଷ୍ଟାଫ୍ ଡାକନ୍ତୁ",

  closeDishDetails: "ବିବରଣୀ ବନ୍ଦ କରନ୍ତୁ",
  requiredLabel: "ଆବଶ୍ୟକ",
  optionalMultiLabel: "ବୈକଳ୍ପିକ · ଏକାଧିକ",
  optionalLabel: "ବୈକଳ୍ପିକ",
  suggestedPairingLabel: "ପରାମର୍ଶିତ ପାନୀୟ",
  specialInstructionsLabel: "ବିଶେଷ ନିର୍ଦ୍ଦେଶ ଓ ଆଲର୍ଜି",
  specialInstructionsPlaceholder: "କମ୍ ରାଗ, ଆଲର୍ଜି ବା ପ୍ରସ୍ତୁତି ସମ୍ବନ୍ଧୀୟ ସୂଚନା...",
  addToOrder: "ଅର୍ଡରରେ ଯୋଗ କରନ୍ତୁ",
  updateItem: "ଅପଡେଟ୍ କରନ୍ତୁ",

  tableOrderReview: "ଅର୍ଡର ସମୀକ୍ଷା",
  closeOrderReview: "ସମୀକ୍ଷା ବନ୍ଦ କରନ୍ତୁ",
  cartEmptyTitle: "ଆପଣଙ୍କ ଅର୍ଡର ଟ୍ରେ ଖାଲି ଅଛି",
  cartEmptyDesc: "କିଚେନ୍‌କୁ ପଠାଇବାକୁ ମେନୁରୁ ଖାଦ୍ୟ ବାଛନ୍ତୁ।",
  notePrefix: "ନୋଟ୍",
  pairingPrefix: "+ ପେୟରିଂ",
  editBtn: "ବଦଳାନ୍ତୁ",
  removeBtn: "ହଟାନ୍ତୁ",
  staffGratuityOptional: "ଷ୍ଟାଫ୍ ଟିପ୍ (ଇଚ୍ଛାଧୀନ)",
  subtotalLabel: "ମୋଟ ମୂଲ୍ୟ",
  serviceChargeLabel: "ସର୍ଭିସ୍ ଚାର୍ଜ",
  taxLabel: "ଟ୍ୟାକ୍ସ (GST)",
  gratuityLabel: "ଟିପ୍",
  estimatedTotalLabel: "ଆନୁମାନିକ ମୋଟ",
  verifiedOnServerNote: "ଚେକ୍‌ଆଉଟ୍ ସମୟରେ ସର୍ଭରରେ ଯାଞ୍ଚ ହେବ",
  sendingToKitchen: "କିଚେନ୍‌କୁ ପଠାଯାଉଛି...",
  placeOrder: "ଅର୍ଡର ଦିଅନ୍ତୁ",

  liveKitchenTracking: "ଲାଇଭ୍ କିଚେନ୍ ଟ୍ରାକିଂ",
  tableOrdersTitle: "ଟେବୁଲ୍ {table} ଅର୍ଡର",
  activeCountSuffix: "ସକ୍ରିୟ",
  noOrdersYetTitle: "ଟେବୁଲ୍ {table} ପାଇଁ ଏପର୍ଯ୍ୟନ୍ତ କୌଣସି ଅର୍ଡର ନାହିଁ",
  noOrdersYetDesc: "ମେନୁ ଦେଖନ୍ତୁ, ପସନ୍ଦ ବାଛନ୍ତୁ ଏବଂ କିଚେନ୍‌ର ଲାଇଭ୍ ସ୍ଥିତି ଦେଖିବାକୁ ଅର୍ଡର ଦିଅନ୍ତୁ।",
  exploreMenu: "ମେନୁ ଦେଖନ୍ତୁ",
  orderConfirmedTitle: "ଅର୍ଡର ନିଶ୍ଚିତ · {order}",
  orderConfirmedDesc: "ଟେବୁଲ୍ {table} ପାଇଁ {restaurant} କିଚେନ୍‌କୁ ପଠାଯାଇଛି। ତଳେ ସ୍ଥିତି ସ୍ୱୟଂଚାଳିତ ଭାବେ ଅପଡେଟ୍ ହେବ।",
  orderLabel: "ଅର୍ଡର",
  placedAtLabel: "ସମୟ",
  estArrivalLabel: "ଆନୁମାନିକ ସମୟ",
  progressLabel: "ପ୍ରଗତି",
  prepEstSuffix: "ପ୍ରସ୍ତୁତି",
  atTableLabel: "ଟେବୁଲ୍‌ରେ",
  platedLabel: "ପ୍ରସ୍ତୁତ",
  readyLabel: "ପ୍ରସ୍ତୁତ",
  servedLabel: "ପରିବେଷିତ",
  orderTotalLabel: "ମୋଟ ଅର୍ଡର ମୂଲ୍ୟ",
  orderProgressionLabel: "ଅର୍ଡର ପ୍ରଗତି",
  kitchenTicketFallback: "ଟେବୁଲ୍ {table} କିଚେନ୍ ଟିକେଟ୍",
  stepOfLabel: "ଧାପ {current} / {total}",
  activeNowBadge: "ଏବେ ଚାଲୁଛି",
  stagePlaced: "ଅର୍ଡର ଗ୍ରହଣ",
  stageAccepted: "କିଚେନ୍ ଗ୍ରହଣ କଲା",
  stagePreparing: "ରନ୍ଧା ଚାଲିଛି",
  stageReady: "ଟେବୁଲ୍ ପାଇଁ ପ୍ରସ୍ତୁତ",
  stageServed: "ପରିବେଷଣ ହେଲା",
  stagePlacedDetail: "ଟେବୁଲ୍ {table} ରୁ ସିଧାସଳଖ ପଠାଯାଇଛି",
  stageAcceptedByDetail: "{chef} ଙ୍କ ଦ୍ୱାରା ଗୃହୀତ",
  stageAcceptedFallbackDetail: "କିଚେନ୍ ଆପଣଙ୍କ ଅର୍ଡର ଗ୍ରହଣ କରିଛି",
  stagePreparingStationDetail: "{stations} ଷ୍ଟେସନ୍‌ରେ ପ୍ରସ୍ତୁତ ହେଉଛି",
  stagePreparingFallbackDetail: "କିଚେନ୍ ଆପଣଙ୍କ ଖାଦ୍ୟ ପ୍ରସ୍ତୁତ କରୁଛି",
  stageReadyRunnerDetail: "{runner} ପରିବେଷଣ ପାଇଁ ପ୍ରସ୍ତୁତ",
  stageReadyFallbackDetail: "ଅନ୍ତିମ ଯାଞ୍ଚ ଓ ପ୍ଲେଟିଂ",
  stageServedDetail: "ଟେବୁଲ୍ {table} ରେ ପରିବେଷିତ",
  platesInMotion: "ପ୍ରସ୍ତୁତ ହେଉଥିବା ଖାଦ୍ୟ",
  itemsTracked: "ଟ୍ରାକ୍ ହୋଇଛି",
  stationStatusLabel: "ଷ୍ଟେସନ୍ ସ୍ଥିତି",
  stationSuffix: "ଷ୍ଟେସନ୍",
  reasonPrefix: "କାରଣ",
  needAnythingElse: "ଆଉ କିଛି ଦରକାର କି?",
  needAnythingDesc: "ଆଉ ଖାଦ୍ୟ ଯୋଗ କରନ୍ତୁ, ଷ୍ଟାଫ୍‌ଙ୍କୁ ଡାକନ୍ତୁ କିମ୍ବା ବିଲ୍ ଦେଖନ୍ତୁ।",
  addItemsBtn: "ଆଇଟମ୍ ଯୋଗ କରନ୍ତୁ",
  checkBtn: "ବିଲ୍",
  statusReceived: "ଅର୍ଡର ମିଳିଲା",
  statusQueued: "ଧାଡ଼ିରେ ଅଛି",
  statusFiring: "ରନ୍ଧା ଚାଲିଛି",
  statusReadyToServe: "ପରିବେଷଣ ପାଇଁ ପ୍ରସ୍ତୁତ",
  statusServed: "ପରିବେଷିତ",
  statusCompleted: "ସମ୍ପୂର୍ଣ୍ଣ",
  statusRejected: "ପ୍ରତ୍ୟାଖ୍ୟାତ",
  statusCancelled: "ବାତିଲ୍",
  paymentUnpaid: "ବାକି ଅଛି",
  paymentBillRequested: "ବିଲ୍ ମଗାଯାଇଛି",
  paymentPaid: "ପୈଠ ହୋଇଛି",

  beveragesCellarEyebrow: "ପାନୀୟ ଓ ସ୍ୱତନ୍ତ୍ର ସଂଗ୍ରହ",
  cellarHeadingSuffix: "ପାନୀୟ",
  cellarDefaultSubtitle: "ଟେବୁଲ୍ {table} ପାଇଁ ପ୍ରସ୍ତୁତ ପାନୀୟ ଓ ବିଶେଷ ଚୟନ।",
  beverageConciergeLabel: "ପାନୀୟ ସହାୟତା",
  pairingConsultationTitle: "ପେୟରିଂ ପରାମର୍ଶ",
  pairingConsultationDesc: "ଆପଣଙ୍କ ଖାଦ୍ୟ ସହିତ ପାନୀୟ ପରାମର୍ଶ ପାଇଁ ଆମ ଷ୍ଟାଫ୍‌ଙ୍କୁ ପଚାରନ୍ତୁ।",
  conciergeEnRoute: "{staff} · ଆସୁଛନ୍ତି",
  conciergeNotified: "ଟେବୁଲ୍ {table} ପାଇଁ ସୂଚନା ପଠାଯାଇଛି",
  reNotifyTable: "ଟେବୁଲ୍ {table} ପାଇଁ ପୁଣି ଜଣାନ୍ତୁ",
  requestPairingAtTable: "ଟେବୁଲ୍ {table} ରେ ପରାମର୍ଶ ମାଗନ୍ତୁ",
  cellarCategoriesLabel: "ପାନୀୟ ବିଭାଗ",
  selectionSingular: "ଚୟନ",
  selectionPlural: "ଚୟନ",
  allFilter: "ସବୁ",
  featuredPour: "ବିଶେଷ ପାନୀୟ",
  tastingPairingNoteLabel: "ସ୍ୱାଦ ଓ ପେୟରିଂ ନୋଟ୍",
  selectAndCustomize: "ବାଛନ୍ତୁ ଓ କଷ୍ଟମାଇଜ୍ କରନ୍ତୁ",
  noBeveragesTitle: "ଏପର୍ଯ୍ୟନ୍ତ ଅଲଗା ପାନୀୟ ତାଲିକା ନାହିଁ",
  noBeveragesDesc: "{restaurant} ର ପାନୀୟ ମୁଖ୍ୟ ମେନୁରେ ଅଛି, କିମ୍ବା ଟେବୁଲ୍ {table} ରେ ଷ୍ଟାଫ୍‌ଙ୍କୁ ପଚାରନ୍ତୁ।",
  browseFullMenu: "ସମ୍ପୂର୍ଣ୍ଣ ମେନୁ ଦେଖନ୍ତୁ",
  askServer: "ଷ୍ଟାଫ୍‌ଙ୍କୁ ପଚାରନ୍ତୁ",

  serviceRequestSent: "ସେବା ଅନୁରୋଧ ପଠାଯାଇଛି",
  callWaiter: "ୱେଟର୍ ଡାକନ୍ତୁ",
  tapToNotifyStaff: "ଷ୍ଟାଫ୍‌ଙ୍କୁ ଜଣାଇବାକୁ ଟ୍ୟାପ୍ କରନ୍ତୁ",
  onTheWay: "ଆସୁଛନ୍ତି",
  sentLabel: "ପଠାଯାଇଛି",
  tableWater: "ଟେବୁଲ୍ ପାଣି",
  requestWaterRefill: "ପାଣି ପାଇଁ ଅନୁରୋଧ କରନ୍ତୁ",
  guestWifi: "ଅତିଥି ୱାଇ-ଫାଇ",
  passcodeLabel: "ପାସ୍‌କୋଡ୍",
  serviceRequestsHeading: "ସେବା ଅନୁରୋଧ",
  requestSingular: "ଅନୁରୋଧ",
  requestPlural: "ଅନୁରୋଧ",
  noServiceRequestsDesc: "ଟେବୁଲ୍ {table} ପାଇଁ କୌଣସି ସକ୍ରିୟ ସେବା ଅନୁରୋଧ ନାହିଁ।",
  tableFolioEyebrow: "ଟେବୁଲ୍ ବିଲ୍",
  finalCheckTitle: "ଚୂଡ଼ାନ୍ତ ବିଲ୍",
  settledBadge: "ପୈଠ ହୋଇଛି",
  billRequestedBadge: "ବିଲ୍ ମଗାଯାଇଛି",
  unsettledBadge: "ବାକି ଅଛି",
  openOrderSingular: "ଅର୍ଡର",
  openOrderPlural: "ଅର୍ଡର",
  inThisSessionSuffix: "ଏହି ସେସନ୍‌ରେ ଖୋଲା ଅଛି",
  noUnpaidOrders: "ଟେବୁଲ୍ {table} ରେ ବର୍ତ୍ତମାନ କୌଣସି ବାକି ଅର୍ଡର ନାହିଁ।",
  staffGratuityEstimate: "ଷ୍ଟାଫ୍ ଟିପ୍ ଆକଳନ",
  addedSuffix: "ଯୋଗ ହୋଇଛି",
  totalBalanceDue: "ମୋଟ ଦେୟ ରାଶି",
  inclTaxesNote: "ଟ୍ୟାକ୍ସ ସହିତ",
  inclTaxesAndTipNote: "ଟ୍ୟାକ୍ସ ଓ ଟିପ୍ ଆକଳନ ସହିତ",
  requestBillAndSettlement: "ବିଲ୍ ଓ ପେମେଣ୍ଟ୍ ଅନୁରୋଧ କରନ୍ତୁ",
  payCash: "ନଗଦ ପେମେଣ୍ଟ୍",
  payUpi: "UPI QR",
  payCard: "କ୍ରେଡିଟ୍ / ଡେବିଟ୍ କାର୍ଡ",
  payOnline: "ଡିଜିଟାଲ୍ ପେମେଣ୍ଟ୍",
  settledWithStaffNote: "ଆପଣଙ୍କ ବିଲ୍ ଟେବୁଲ୍ {table} ରେ {restaurant} ଷ୍ଟାଫ୍‌ଙ୍କ ସହ ପୈଠ କରାଯାଏ।",
  splitCheckTitle: "ବିଲ୍ ଭାଗ କରନ୍ତୁ",
  perGuestLabel: "ପ୍ରତି ଅତିଥି",
  waySingular: "ଭାଗ",
  wayPlural: "ଭାଗ",

  toastItemUpdated: "{item} ଅପଡେଟ୍ ହେଲା",
  toastItemAdded: "{item} ({price}) ଯୋଗ ହେଲା",
  toastItemSoldOut: "{item} ବର୍ତ୍ତମାନ ଶେଷ ହୋଇଯାଇଛି",
  toastOrderSent: "ଅର୍ଡର {order} କିଚେନ୍‌କୁ ପଠାଗଲା!",
  toastOrderAccepted: "{order} କିଚେନ୍ ଗ୍ରହଣ କଲା",
  toastOrderPreparing: "{order} ଏବେ ପ୍ରସ୍ତୁତ ହେଉଛି",
  toastOrderReady: "{order} ଟେବୁଲ୍ {table} ପାଇଁ ପ୍ରସ୍ତୁତ",
  toastOrderServed: "{order} ଟେବୁଲ୍ {table} ରେ ପରିବେଷିତ ହେଲା",
  toastWaiterRequested: "ଟେବୁଲ୍ {table} ପାଇଁ ଷ୍ଟାଫ୍‌ଙ୍କୁ ଜଣାଗଲା",
  toastWaterRequested: "ଟେବୁଲ୍ {table} ପାଇଁ ପାଣି ଅନୁରୋଧ ପଠାଗଲା",
  toastBillRequested: "ଟେବୁଲ୍ {table} ପାଇଁ ବିଲ୍ ମଗାଗଲା",
  toastSommelierRequested: "ଟେବୁଲ୍ {table} ପାଇଁ ପାନୀୟ ପରାମର୍ଶ ପଠାଗଲା",
  toastRequestFailed: "ଅନୁରୋଧ ପଠାଯାଇପାରିଲା ନାହିଁ",
  toastConnectionError: "ଅନୁରୋଧ ପଠାଇବାରେ ସଂଯୋଗ ତ୍ରୁଟି",
  toastOrderNetworkError: "ଅର୍ଡର ଦେବାରେ ନେଟୱାର୍କ ତ୍ରୁଟି। ପୁଣି ଚେଷ୍ଟା କରନ୍ତୁ।",
};

const KN: UiDictionary = {
  tableLabel: "ಟೇಬಲ್",
  open: "ತೆರೆದಿದೆ",
  liveService: "ಲೈವ್ ಸೇವೆ",
  orderingPaused: "ಆರ್ಡರ್ ನಿಲ್ಲಿಸಲಾಗಿದೆ",
  toggleAmbience: "ಥೀಮ್ ಬದಲಿಸಿ",
  languageLabel: "ಭಾಷೆ",
  translatingMenu: "ಮೆನು ಅನುವಾದಿಸಲಾಗುತ್ತಿದೆ…",
  available: "ಲಭ್ಯವಿದೆ",
  soldOut: "ಖಾಲಿಯಾಗಿದೆ",
  minsSuffix: "ನಿಮಿಷ",
  itemSingular: "ಐಟಂ",
  itemPlural: "ಐಟಂಗಳು",

  navMenu: "ಮೆನು",
  navKitchenLive: "ಕಿಚನ್ ಲೈವ್",
  navCellar: "ಪಾನೀಯ",
  navService: "ಸೇವೆ ಮತ್ತು ಬಿಲ್",
  tableOrder: "ಟೇಬಲ್ ಆರ್ಡರ್",
  readyToSendSingular: "ಐಟಂ ಕಳುಹಿಸಲು ಸಿದ್ಧವಾಗಿದೆ",
  readyToSendPlural: "ಐಟಂಗಳು ಕಳುಹಿಸಲು ಸಿದ್ಧವಾಗಿವೆ",

  sessionEndedTitle: "ಟೇಬಲ್ {table} ಸೆಷನ್ ಮುಕ್ತಾಯವಾಗಿದೆ",
  sessionEndedDesc: "ನಿಮ್ಮ ಹಿಂದಿನ ಟೇಬಲ್ ಸೆಷನ್ ಮುಚ್ಚಲಾಗಿದೆ. ಆರ್ಡರ್ ಮಾಡಲು ಹೊಸ ಸೆಷನ್ ಪ್ರಾರಂಭಿಸಿ.",
  startNewSession: "ಹೊಸ ಸೆಷನ್ ಪ್ರಾರಂಭಿಸಿ",
  startingSession: "ಪ್ರಾರಂಭವಾಗುತ್ತಿದೆ...",
  startedNewSessionToast: "ಟೇಬಲ್ {table} ನಲ್ಲಿ ಹೊಸ ಸೆಷನ್ ಪ್ರಾರಂಭವಾಯಿತು",
  unableStartSessionToast: "ಹೊಸ ಟೇಬಲ್ ಸೆಷನ್ ಪ್ರಾರಂಭಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ",
  networkErrorSessionToast: "ಸೆಷನ್ ಪ್ರಾರಂಭಿಸುವಲ್ಲಿ ನೆಟ್‌ವರ್ಕ್ ದೋಷ",
  orderingPausedBanner: "{restaurant} ಪ್ರಸ್ತುತ ಆರ್ಡರ್‌ಗಳನ್ನು ತಾತ್ಕಾಲಿಕವಾಗಿ ನಿಲ್ಲಿಸಿದೆ. ನೀವು ಮೆನು ನೋಡಬಹುದು.",

  searchPlaceholder: "ಭಕ್ಷ್ಯಗಳು, ಪದಾರ್ಥಗಳನ್ನು ಹುಡುಕಿ...",
  clearSearch: "ಹುಡುಕಾಟ ತೆರವುಗೊಳಿಸಿ",
  allItems: "ಎಲ್ಲಾ ಭಕ್ಷ್ಯಗಳು",
  vegFriendly: "ಸಸ್ಯಾಹಾರಿ",
  nonVeg: "ಮಾಂಸಾಹಾರಿ",
  vegShort: "ಸಸ್ಯಾಹಾರಿ",
  nonVegShort: "ನಾನ್-ವೆಜ್",
  gfShort: "GF",
  gfFriendly: "ಗ್ಲುಟನ್-ಫ್ರೀ",
  chefSpecials: "ಶೆಫ್ ವಿಶೇಷ",
  chefSpecialBadge: "ಶೆಫ್ ವಿಶೇಷ",
  allCategories: "ಎಲ್ಲಾ",
  addBtn: "ಸೇರಿಸಿ",
  customizeBtn: "ಕಸ್ಟಮೈಸ್",
  noMatchingDishes: "ಹೊಂದಿಕೆಯಾಗುವ ಭಕ್ಷ್ಯಗಳು ಕಂಡುಬಂದಿಲ್ಲ",
  noDishesPublished: "{restaurant} ಇನ್ನೂ ಯಾವುದೇ ಭಕ್ಷ್ಯಗಳನ್ನು ಪ್ರಕಟಿಸಿಲ್ಲ.",
  tryClearingFilters: "ದಯವಿಟ್ಟು ನಿಮ್ಮ ಫಿಲ್ಟರ್‌ಗಳು ಅಥವಾ ಹುಡುಕಾಟ ಪದಗಳನ್ನು ತೆರವುಗೊಳಿಸಿ.",
  resetFilters: "ಫಿಲ್ಟರ್ ಮರುಹೊಂದಿಸಿ",
  pairingNoteTitle: "ಪೇಯರಿಂಗ್ ಸೂಚನೆ",
  requestPairing: "ಪೇಯರಿಂಗ್ ಕೇಳಿ",
  tableAssistanceTitle: "ಟೇಬಲ್ ಸಹಾಯ",
  tableAssistanceDesc: "ಟೇಬಲ್ {table} ನಲ್ಲಿ ಯಾವುದೇ ಸಮಯದಲ್ಲಿ ನಮ್ಮ ಸಿಬ್ಬಂದಿಯನ್ನು ಕರೆಯಿರಿ",
  callHost: "ಸಿಬ್ಬಂದಿ ಕರೆಯಿರಿ",

  closeDishDetails: "ವಿವರ ಮುಚ್ಚಿ",
  requiredLabel: "ಅಗತ್ಯ",
  optionalMultiLabel: "ಐಚ್ಛಿಕ · ಹಲವು",
  optionalLabel: "ಐಚ್ಛಿಕ",
  suggestedPairingLabel: "ಸೂಚಿಸಿದ ಪಾನೀಯ",
  specialInstructionsLabel: "ವಿಶೇಷ ಸೂಚನೆಗಳು ಮತ್ತು ಅಲರ್ಜಿ",
  specialInstructionsPlaceholder: "ಕಡಿಮೆ ಖಾರ, ಅಲರ್ಜಿ ಅಥವಾ ತಯಾರಿಕೆ ಸೂಚನೆಗಳು...",
  addToOrder: "ಆರ್ಡರ್‌ಗೆ ಸೇರಿಸಿ",
  updateItem: "ನವೀಕರಿಸಿ",

  tableOrderReview: "ಆರ್ಡರ್ ಪರಿಶೀಲನೆ",
  closeOrderReview: "ಪರಿಶೀಲನೆ ಮುಚ್ಚಿ",
  cartEmptyTitle: "ನಿಮ್ಮ ಆರ್ಡರ್ ಟ್ರೇ ಖಾಲಿಯಾಗಿದೆ",
  cartEmptyDesc: "ನೇರವಾಗಿ ಅಡುಗೆಮನೆಗೆ ಕಳುಹಿಸಲು ಮೆನುವಿನಿಂದ ಭಕ್ಷ್ಯಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ.",
  notePrefix: "ಸೂಚನೆ",
  pairingPrefix: "+ ಪೇಯರಿಂಗ್",
  editBtn: "ಬದಲಿಸಿ",
  removeBtn: "ತೆಗೆದುಹಾಕಿ",
  staffGratuityOptional: "ಸಿಬ್ಬಂದಿ ಟಿಪ್ (ಐಚ್ಛಿಕ)",
  subtotalLabel: "ಉಪ-ಮೊತ್ತ",
  serviceChargeLabel: "ಸೇವಾ ಶುಲ್ಕ",
  taxLabel: "ತೆರಿಗೆ (GST)",
  gratuityLabel: "ಟಿಪ್",
  estimatedTotalLabel: "ಅಂದಾಜು ಮೊತ್ತ",
  verifiedOnServerNote: "ಚೆಕ್‌ಔಟ್ ಸಮಯದಲ್ಲಿ ಸರ್ವರ್‌ನಲ್ಲಿ ಪರಿಶೀಲಿಸಲಾಗುತ್ತದೆ",
  sendingToKitchen: "ಅಡುಗೆಮನೆಗೆ ಕಳುಹಿಸಲಾಗುತ್ತಿದೆ...",
  placeOrder: "ಆರ್ಡರ್ ಮಾಡಿ",

  liveKitchenTracking: "ಲೈವ್ ಕಿಚನ್ ಟ್ರ್ಯಾಕಿಂಗ್",
  tableOrdersTitle: "ಟೇಬಲ್ {table} ಆರ್ಡರ್‌ಗಳು",
  activeCountSuffix: "ಸಕ್ರಿಯ",
  noOrdersYetTitle: "ಟೇಬಲ್ {table} ಗೆ ಇನ್ನೂ ಯಾವುದೇ ಆರ್ಡರ್ ಇಲ್ಲ",
  noOrdersYetDesc: "ಮೆನು ನೋಡಿ, ಭಕ್ಷ್ಯಗಳನ್ನು ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಲೈವ್ ಸ್ಥಿತಿ ನೋಡಲು ಆರ್ಡರ್ ಮಾಡಿ.",
  exploreMenu: "ಮೆನು ನೋಡಿ",
  orderConfirmedTitle: "ಆರ್ಡರ್ ದೃಢೀಕರಿಸಲಾಗಿದೆ · {order}",
  orderConfirmedDesc: "ಟೇಬಲ್ {table} ಗಾಗಿ {restaurant} ಅಡುಗೆಮನೆಗೆ ಕಳುಹಿಸಲಾಗಿದೆ.",
  orderLabel: "ಆರ್ಡರ್",
  placedAtLabel: "ಸಮಯ",
  estArrivalLabel: "ಅಂದಾಜು ಸಮಯ",
  progressLabel: "ಪ್ರಗತಿ",
  prepEstSuffix: "ತಯಾರಿ",
  atTableLabel: "ಟೇಬಲ್‌ನಲ್ಲಿ",
  platedLabel: "ಸಿದ್ಧವಾಗಿದೆ",
  readyLabel: "ಸಿದ್ಧ",
  servedLabel: "ಬಡಿಸಲಾಗಿದೆ",
  orderTotalLabel: "ಒಟ್ಟು ಮೊತ್ತ",
  orderProgressionLabel: "ಆರ್ಡರ್ ಹಂತಗಳು",
  kitchenTicketFallback: "ಟೇಬಲ್ {table} ಕಿಚನ್ ಟಿಕೆಟ್",
  stepOfLabel: "ಹಂತ {current} / {total}",
  activeNowBadge: "ಈಗ ಸಕ್ರಿಯ",
  stagePlaced: "ಆರ್ಡರ್ ಸ್ವೀಕರಿಸಲಾಗಿದೆ",
  stageAccepted: "ಅಡುಗೆಮನೆ ಒಪ್ಪಿಕೊಂಡಿದೆ",
  stagePreparing: "ತಯಾರಿಸಲಾಗುತ್ತಿದೆ",
  stageReady: "ಬಡಿಸಲು ಸಿದ್ಧ",
  stageServed: "ಬಡಿಸಲಾಗಿದೆ",
  stagePlacedDetail: "ಟೇಬಲ್ {table} ನಿಂದ ನೇರವಾಗಿ ಕಳುಹಿಸಲಾಗಿದೆ",
  stageAcceptedByDetail: "{chef} ಅವರಿಂದ ಸ್ವೀಕರಿಸಲ್ಪಟ್ಟಿದೆ",
  stageAcceptedFallbackDetail: "ಅಡುಗೆಮನೆಗೆ ನಿಮ್ಮ ಆರ್ಡರ್ ತಲುಪಿದೆ",
  stagePreparingStationDetail: "{stations} ವಿಭಾಗದಲ್ಲಿ ತಯಾರಾಗುತ್ತಿದೆ",
  stagePreparingFallbackDetail: "ನಿಮ್ಮ ಆರ್ಡರ್ ತಯಾರಾಗುತ್ತಿದೆ",
  stageReadyRunnerDetail: "{runner} ಬಡಿಸಲು ಸಿದ್ಧವಾಗಿದೆ",
  stageReadyFallbackDetail: "ಅಂತಿಮ ಪರಿಶೀಲನೆ",
  stageServedDetail: "ಟೇಬಲ್ {table} ಗೆ ಬಡಿಸಲಾಗಿದೆ",
  platesInMotion: "ತಯಾರಾಗುತ್ತಿರುವ ಭಕ್ಷ್ಯಗಳು",
  itemsTracked: "ಟ್ರ್ಯಾಕ್ ಮಾಡಲಾಗಿದೆ",
  stationStatusLabel: "ವಿಭಾಗದ ಸ್ಥಿತಿ",
  stationSuffix: "ವಿಭಾಗ",
  reasonPrefix: "ಕಾರಣ",
  needAnythingElse: "ಇನ್ನೇನಾದರೂ ಬೇಕೇ?",
  needAnythingDesc: "ಹೆಚ್ಚುವರಿ ಭಕ್ಷ್ಯಗಳನ್ನು ಸೇರಿಸಿ, ಸಿಬ್ಬಂದಿಯನ್ನು ಕರೆಯಿರಿ ಅಥವಾ ಬಿಲ್ ನೋಡಿ.",
  addItemsBtn: "ಐಟಂ ಸೇರಿಸಿ",
  checkBtn: "ಬಿಲ್",
  statusReceived: "ಆರ್ಡರ್ ಸ್ವೀಕರಿಸಿದೆ",
  statusQueued: "ಸರದಿಯಲ್ಲಿದೆ",
  statusFiring: "ತಯಾರಾಗುತ್ತಿದೆ",
  statusReadyToServe: "ಬಡಿಸಲು ಸಿದ್ಧ",
  statusServed: "ಬಡಿಸಲಾಗಿದೆ",
  statusCompleted: "ಪೂರ್ಣಗೊಂಡಿದೆ",
  statusRejected: "ನಿರಾಕರಿಸಲಾಗಿದೆ",
  statusCancelled: "ರದ್ದುಮಾಡಲಾಗಿದೆ",
  paymentUnpaid: "ಬಾಕಿ ಇದೆ",
  paymentBillRequested: "ಬಿಲ್ ಕೇಳಲಾಗಿದೆ",
  paymentPaid: "ಪಾವತಿಸಲಾಗಿದೆ",

  beveragesCellarEyebrow: "ಪಾನೀಯ ಮತ್ತು ವಿಶೇಷ ಸಂಗ್ರಹ",
  cellarHeadingSuffix: "ಪಾನೀಯಗಳು",
  cellarDefaultSubtitle: "ಟೇಬಲ್ {table} ಗಾಗಿ ಆಯ್ದ ಪಾನೀಯಗಳು.",
  beverageConciergeLabel: "ಪಾನೀಯ ಸಹಾಯ",
  pairingConsultationTitle: "ಪೇಯರಿಂಗ್ ಸಲಹೆ",
  pairingConsultationDesc: "ಪಾನೀಯ ಆಯ್ಕೆಗಳ ಬಗ್ಗೆ ನಮ್ಮ ಸಿಬ್ಬಂದಿಯನ್ನು ಕೇಳಿ.",
  conciergeEnRoute: "{staff} · ಬರುತ್ತಿದ್ದಾರೆ",
  conciergeNotified: "ಟೇಬಲ್ {table} ಗೆ ಮಾಹಿತಿ ಕಳುಹಿಸಲಾಗಿದೆ",
  reNotifyTable: "ಟೇಬಲ್ {table} ಗಾಗಿ ಮತ್ತೆ ತಿಳಿಸಿ",
  requestPairingAtTable: "ಟೇಬಲ್ {table} ನಲ್ಲಿ ಸಲಹೆ ಕೇಳಿ",
  cellarCategoriesLabel: "ಪಾನೀಯ ವರ್ಗಗಳು",
  selectionSingular: "ಆಯ್ಕೆ",
  selectionPlural: "ಆಯ್ಕೆಗಳು",
  allFilter: "ಎಲ್ಲಾ",
  featuredPour: "ವಿಶೇಷ ಪಾನೀಯ",
  tastingPairingNoteLabel: "ರುಚಿ ಸೂಚನೆ",
  selectAndCustomize: "ಆಯ್ಕೆಮಾಡಿ ಮತ್ತು ಕಸ್ಟಮೈಸ್ ಮಾಡಿ",
  noBeveragesTitle: "ಪ್ರತ್ಯೇಕ ಪಾನೀಯ ಪಟ್ಟಿ ಇನ್ನೂ ಇಲ್ಲ",
  noBeveragesDesc: "{restaurant} ಪಾನೀಯಗಳು ಮುಖ್ಯ ಮೆನುವಿನಲ್ಲಿವೆ, ಅಥವಾ ಟೇಬಲ್ {table} ನಲ್ಲಿ ಸಿಬ್ಬಂದಿಯನ್ನು ಕೇಳಿ.",
  browseFullMenu: "ಪೂರ್ಣ ಮೆನು ನೋಡಿ",
  askServer: "ಸಿಬ್ಬಂದಿಯನ್ನು ಕೇಳಿ",

  serviceRequestSent: "ಸೇವಾ ವಿನಂತಿ ಕಳುಹಿಸಲಾಗಿದೆ",
  callWaiter: "ವೇಟರ್ ಕರೆಯಿರಿ",
  tapToNotifyStaff: "ಸಿಬ್ಬಂದಿಗೆ ತಿಳಿಸಲು ಟ್ಯಾಪ್ ಮಾಡಿ",
  onTheWay: "ಬರುತ್ತಿದ್ದಾರೆ",
  sentLabel: "ಕಳುಹಿಸಲಾಗಿದೆ",
  tableWater: "ಕುಡಿಯುವ ನೀರು",
  requestWaterRefill: "ನೀರಿಗಾಗಿ ವಿನಂತಿಸಿ",
  guestWifi: "ಅತಿಥಿ ವೈ-ಫೈ",
  passcodeLabel: "ಪಾಸ್‌ವರ್ಡ್",
  serviceRequestsHeading: "ಸೇವಾ ವಿನಂತಿಗಳು",
  requestSingular: "ವಿನಂತಿ",
  requestPlural: "ವಿನಂತಿಗಳು",
  noServiceRequestsDesc: "ಟೇಬಲ್ {table} ಗಾಗಿ ಯಾವುದೇ ಸಕ್ರಿಯ ವಿನಂತಿಗಳಿಲ್ಲ.",
  tableFolioEyebrow: "ಟೇಬಲ್ ಬಿಲ್",
  finalCheckTitle: "ಅಂತಿಮ ಬಿಲ್",
  settledBadge: "ಪಾವತಿಸಲಾಗಿದೆ",
  billRequestedBadge: "ಬಿಲ್ ಕೇಳಲಾಗಿದೆ",
  unsettledBadge: "ಬಾಕಿ ಇದೆ",
  openOrderSingular: "ಆರ್ಡರ್",
  openOrderPlural: "ಆರ್ಡರ್‌ಗಳು",
  inThisSessionSuffix: "ಈ ಸೆಷನ್‌ನಲ್ಲಿ ತೆರೆದಿವೆ",
  noUnpaidOrders: "ಟೇಬಲ್ {table} ನಲ್ಲಿ ಬಾಕಿ ಇರುವ ಆರ್ಡರ್‌ಗಳಿಲ್ಲ.",
  staffGratuityEstimate: "ಸಿಬ್ಬಂದಿ ಟಿಪ್ ಅಂದಾಜು",
  addedSuffix: "ಸೇರಿಸಲಾಗಿದೆ",
  totalBalanceDue: "ಒಟ್ಟು ಪಾವತಿಸಬೇಕಾದ ಮೊತ್ತ",
  inclTaxesNote: "ತೆರಿಗೆ ಸೇರಿ",
  inclTaxesAndTipNote: "ತೆರಿಗೆ ಮತ್ತು ಟಿಪ್ ಅಂದಾಜು ಸೇರಿ",
  requestBillAndSettlement: "ಬಿಲ್ ಮತ್ತು ಪಾವತಿ ಕೇಳಿ",
  payCash: "ನಗದು ಪಾವತಿ",
  payUpi: "ತಕ್ಷಣ UPI QR",
  payCard: "ಕ್ರೆಡಿಟ್ / ಡೆಬಿಟ್ ಕಾರ್ಡ್",
  payOnline: "ಡಿಜಿಟಲ್ ಪಾವತಿ",
  settledWithStaffNote: "ಟೇಬಲ್ {table} ನಲ್ಲಿ {restaurant} ಸಿಬ್ಬಂದಿಯೊಂದಿಗೆ ಬಿಲ್ ಪಾವತಿಸಲಾಗುತ್ತದೆ.",
  splitCheckTitle: "ಬಿಲ್ ವಿಭಜಿಸಿ",
  perGuestLabel: "ಒಬ್ಬರಿಗೆ",
  waySingular: "ಭಾಗ",
  wayPlural: "ಭಾಗಗಳು",

  toastItemUpdated: "{item} ನವೀಕರಿಸಲಾಗಿದೆ",
  toastItemAdded: "{item} ({price}) ಸೇರಿಸಲಾಗಿದೆ",
  toastItemSoldOut: "{item} ಪ್ರಸ್ತುತ ಲಭ್ಯವಿಲ್ಲ",
  toastOrderSent: "ಆರ್ಡರ್ {order} ಅಡುಗೆಮನೆಗೆ ಕಳುಹಿಸಲಾಗಿದೆ!",
  toastOrderAccepted: "{order} ಅಡುಗೆಮನೆ ಸ್ವೀಕರಿಸಿದೆ",
  toastOrderPreparing: "{order} ತಯಾರಾಗುತ್ತಿದೆ",
  toastOrderReady: "{order} ಟೇಬಲ್ {table} ಗೆ ಸಿದ್ಧವಾಗಿದೆ",
  toastOrderServed: "{order} ಟೇಬಲ್ {table} ಗೆ ಬಡಿಸಲಾಗಿದೆ",
  toastWaiterRequested: "ಟೇಬಲ್ {table} ಗಾಗಿ ಸಿಬ್ಬಂದಿಗೆ ತಿಳಿಸಲಾಗಿದೆ",
  toastWaterRequested: "ಟೇಬಲ್ {table} ಗಾಗಿ ನೀರು ಕೇಳಲಾಗಿದೆ",
  toastBillRequested: "ಟೇಬಲ್ {table} ಗಾಗಿ ಬಿಲ್ ಕೇಳಲಾಗಿದೆ",
  toastSommelierRequested: "ಟೇಬಲ್ {table} ಗಾಗಿ ಪಾನೀಯ ಸಲಹೆ ಕೇಳಲಾಗಿದೆ",
  toastRequestFailed: "ವಿನಂತಿ ಕಳುಹಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ",
  toastConnectionError: "ವಿನಂತಿ ಕಳುಹಿಸುವಲ್ಲಿ ಸಂಪರ್ಕ ದೋಷ",
  toastOrderNetworkError: "ಆರ್ಡರ್ ಕಳುಹಿಸುವಲ್ಲಿ ನೆಟ್‌ವರ್ಕ್ ದೋಷ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.",
};

const TE: UiDictionary = {
  tableLabel: "టేబుల్",
  open: "తెరిచి ఉంది",
  liveService: "లైవ్ సేవ",
  orderingPaused: "ఆర్డర్లు నిలిపివేయబడ్డాయి",
  toggleAmbience: "లైట్/డార్క్ మోడ్ మార్చండి",
  languageLabel: "భాష",
  translatingMenu: "మెనూ అనువాదం అవుతోంది…",
  available: "అందుబాటులో ఉంది",
  soldOut: "అయిపోయింది",
  minsSuffix: "నిమిషాలు",
  itemSingular: "ఐటమ్",
  itemPlural: "ఐటమ్లు",

  navMenu: "మెనూ",
  navKitchenLive: "కిచెన్ లైవ్",
  navCellar: "పానీయాలు",
  navService: "సేవ & బిల్",
  tableOrder: "టేబుల్ ఆర్డర్",
  readyToSendSingular: "ఐటమ్ పంపడానికి సిద్ధంగా ఉంది",
  readyToSendPlural: "ఐటమ్లు పంపడానికి సిద్ధంగా ఉన్నాయి",

  sessionEndedTitle: "టేబుల్ {table} సెషన్ ముగిసింది",
  sessionEndedDesc: "మీ మునుపటి టేబుల్ సెషన్ ముగిసింది. కొత్త ఆర్డర్లు ఇవ్వడానికి కొత్త సెషన్ ప్రారంభించండి.",
  startNewSession: "కొత్త సెషన్ ప్రారంభించండి",
  startingSession: "ప్రారంభమవుతోంది...",
  startedNewSessionToast: "టేబుల్ {table} లో కొత్త సెషన్ ప్రారంభమైంది",
  unableStartSessionToast: "కొత్త టేబుల్ సెషన్ ప్రారంభించలేకపోయాము",
  networkErrorSessionToast: "సెషన్ ప్రారంభించడంలో నెట్‌వర్క్ లోపం",
  orderingPausedBanner: "{restaurant} ప్రస్తుతం ఆర్డర్లను తాత్కాలికంగా నిలిపివేసింది. మీరు మెనూ చూడవచ్చు.",

  searchPlaceholder: "వంటకాలు, పదార్థాలు వెతకండి...",
  clearSearch: "శోధనను క్లియర్ చేయండి",
  allItems: "అన్ని వంటకాలు",
  vegFriendly: "శాకాహారం",
  nonVeg: "మాంసాహారం",
  vegShort: "వెజ్",
  nonVegShort: "నాన్-వెజ్",
  gfShort: "GF",
  gfFriendly: "గ్లుటెన్-ఫ్రీ",
  chefSpecials: "షెఫ్ స్పెషల్",
  chefSpecialBadge: "షెఫ్ స్పెషల్",
  allCategories: "అన్నీ",
  addBtn: "జోడించు",
  customizeBtn: "కస్టమైజ్",
  noMatchingDishes: "సరిపోయే వంటకాలు కనుగొనబడలేదు",
  noDishesPublished: "{restaurant} ఇంకా వంటకాలను ప్రచురించలేదు.",
  tryClearingFilters: "దయచేసి ఫిల్టర్లు లేదా శోధన పదాలను తీసివేసి చూడండి.",
  resetFilters: "ఫిల్టర్లు రీసెట్ చేయండి",
  pairingNoteTitle: "పేయరింగ్ సూచన",
  requestPairing: "పేయరింగ్ అడగండి",
  tableAssistanceTitle: "టేబుల్ సహాయం",
  tableAssistanceDesc: "టేబుల్ {table} వద్ద ఎప్పుడైనా మా సిబ్బందిని పిలవండి",
  callHost: "సిబ్బందిని పిలవండి",

  closeDishDetails: "వివరాలు మూసివేయండి",
  requiredLabel: "తప్పనిసరి",
  optionalMultiLabel: "ఐచ్ఛికం · అనేక ఎంపికలు",
  optionalLabel: "ఐచ్ఛికం",
  suggestedPairingLabel: "సూచించిన పానీయం",
  specialInstructionsLabel: "ప్రత్యేక సూచనలు & అలర్జీలు",
  specialInstructionsPlaceholder: "తక్కువ కారం, అలర్జీలు లేదా వంట సూచనలు...",
  addToOrder: "ఆర్డర్‌లో జోడించండి",
  updateItem: "అప్‌డేట్ చేయండి",

  tableOrderReview: "ఆర్డర్ సమీక్ష",
  closeOrderReview: "సమీక్ష మూసివేయండి",
  cartEmptyTitle: "మీ ఆర్డర్ ట్రే ఖాళీగా ఉంది",
  cartEmptyDesc: "నేరుగా కిచెన్‌కు పంపడానికి మెనూ నుండి వంటకాలను ఎంచుకోండి.",
  notePrefix: "నోట్",
  pairingPrefix: "+ పేయరింగ్",
  editBtn: "మార్చండి",
  removeBtn: "తొలగించండి",
  staffGratuityOptional: "సిబ్బంది టిప్ (ఐచ్ఛికం)",
  subtotalLabel: "ఉప-మొత్తం",
  serviceChargeLabel: "సర్వీస్ ఛార్జ్",
  taxLabel: "పన్ను (GST)",
  gratuityLabel: "టిప్",
  estimatedTotalLabel: "అంచనా మొత్తం",
  verifiedOnServerNote: "చెక్‌అవుట్ సమయంలో సర్వర్‌లో ధృవీకరించబడుతుంది",
  sendingToKitchen: "కిచెన్‌కు పంపుతోంది...",
  placeOrder: "ఆర్డర్ ఇవ్వండి",

  liveKitchenTracking: "లైవ్ కిచెన్ ట్రాకింగ్",
  tableOrdersTitle: "టేబుల్ {table} ఆర్డర్లు",
  activeCountSuffix: "యాక్టివ్",
  noOrdersYetTitle: "టేబుల్ {table} కోసం ఇంకా ఆర్డర్లు లేవు",
  noOrdersYetDesc: "మెనూ చూడండి, మీకు నచ్చినవి ఎంచుకోండి మరియు లైవ్ స్థితిని చూడటానికి ఆర్డర్ ఇవ్వండి.",
  exploreMenu: "మెనూ చూడండి",
  orderConfirmedTitle: "ఆర్డర్ నిర్ధారించబడింది · {order}",
  orderConfirmedDesc: "టేబుల్ {table} కోసం {restaurant} కిచెన్‌కు పంపబడింది. క్రింద లైవ్ స్థితి అప్‌డేట్ అవుతుంది.",
  orderLabel: "ఆర్డర్",
  placedAtLabel: "సమయం",
  estArrivalLabel: "అంచనా సమయం",
  progressLabel: "పురోగతి",
  prepEstSuffix: "తయారీ",
  atTableLabel: "టేబుల్ వద్ద",
  platedLabel: "సిద్ధమైంది",
  readyLabel: "సిద్ధం",
  servedLabel: "వడ్డించబడింది",
  orderTotalLabel: "ఆర్డర్ మొత్తం",
  orderProgressionLabel: "ఆర్డర్ స్థితి",
  kitchenTicketFallback: "టేబుల్ {table} కిచెన్ టికెట్",
  stepOfLabel: "దశ {current} / {total}",
  activeNowBadge: "ఇప్పుడు యాక్టివ్",
  stagePlaced: "ఆర్డర్ స్వీకరించబడింది",
  stageAccepted: "కిచెన్ ఆమోదించింది",
  stagePreparing: "తయారవుతోంది",
  stageReady: "వడ్డించడానికి సిద్ధం",
  stageServed: "వడ్డించబడింది",
  stagePlacedDetail: "టేబుల్ {table} నుండి నేరుగా పంపబడింది",
  stageAcceptedByDetail: "{chef} ఆమోదించారు",
  stageAcceptedFallbackDetail: "కిచెన్ మీ ఆర్డర్‌ను స్వీకరించింది",
  stagePreparingStationDetail: "{stations} విభాగంలో తయారవుతోంది",
  stagePreparingFallbackDetail: "కిచెన్ మీ ఆర్డర్‌ను సిద్ధం చేస్తోంది",
  stageReadyRunnerDetail: "{runner} వడ్డించడానికి సిద్ధం",
  stageReadyFallbackDetail: "తుది తనిఖీ",
  stageServedDetail: "టేబుల్ {table} వద్ద వడ్డించబడింది",
  platesInMotion: "తయారవుతున్న వంటకాలు",
  itemsTracked: "ట్రాక్ చేయబడింది",
  stationStatusLabel: "విభాగ స్థితి",
  stationSuffix: "విభాగం",
  reasonPrefix: "కారణం",
  needAnythingElse: "ఇంకేమైనా కావాలా?",
  needAnythingDesc: "మరిన్ని వంటకాలు జోడించండి, సిబ్బందిని పిలవండి లేదా మీ బిల్ చూడండి.",
  addItemsBtn: "ఐటమ్లు జోడించండి",
  checkBtn: "బిల్",
  statusReceived: "ఆర్డర్ అందింది",
  statusQueued: "క్యూలో ఉంది",
  statusFiring: "తయారవుతోంది",
  statusReadyToServe: "వడ్డించడానికి సిద్ధం",
  statusServed: "వడ్డించబడింది",
  statusCompleted: "పూర్తయింది",
  statusRejected: "తిరస్కరించబడింది",
  statusCancelled: "రద్దు చేయబడింది",
  paymentUnpaid: "చెల్లించాల్సి ఉంది",
  paymentBillRequested: "బిల్ అడిగారు",
  paymentPaid: "చెల్లించబడింది",

  beveragesCellarEyebrow: "పానీయాలు & ప్రత్యేక ఎంపికలు",
  cellarHeadingSuffix: "పానీయాలు",
  cellarDefaultSubtitle: "టేబుల్ {table} కోసం సిద్ధం చేసిన పానీయాలు.",
  beverageConciergeLabel: "పానీయ సహాయం",
  pairingConsultationTitle: "పేయరింగ్ సలహా",
  pairingConsultationDesc: "మీ భోజనంతో సరిపోయే పానీయాల గురించి మా సిబ్బందిని అడగండి.",
  conciergeEnRoute: "{staff} · వస్తున్నారు",
  conciergeNotified: "టేబుల్ {table} కోసం సమాచారం పంపబడింది",
  reNotifyTable: "టేబుల్ {table} కు మళ్లీ తెలియజేయండి",
  requestPairingAtTable: "టేబుల్ {table} వద్ద సలహా అడగండి",
  cellarCategoriesLabel: "పానీయ వర్గాలు",
  selectionSingular: "ఎంపిక",
  selectionPlural: "ఎంపికలు",
  allFilter: "అన్నీ",
  featuredPour: "ప్రత్యేక పానీయం",
  tastingPairingNoteLabel: "రుచి సూచన",
  selectAndCustomize: "ఎంచుకోండి & కస్టమైజ్ చేయండి",
  noBeveragesTitle: "ప్రత్యేక పానీయాల జాబితా ఇంకా లేదు",
  noBeveragesDesc: "{restaurant} పానీయాలు ప్రధాన మెనూలో ఉన్నాయి, లేదా టేబుల్ {table} వద్ద సిబ్బందిని అడగండి.",
  browseFullMenu: "పూర్తి మెనూ చూడండి",
  askServer: "సిబ్బందిని అడగండి",

  serviceRequestSent: "సేవా అభ్యర్థన పంపబడింది",
  callWaiter: "వెయిటర్‌ను పిలవండి",
  tapToNotifyStaff: "సిబ్బందికి తెలియజేయడానికి నొక్కండి",
  onTheWay: "వస్తున్నారు",
  sentLabel: "పంపబడింది",
  tableWater: "తాగునీరు",
  requestWaterRefill: "నీటి కోసం అభ్యర్థించండి",
  guestWifi: "అతిథి వై-ఫై",
  passcodeLabel: "పాస్‌వర్డ్",
  serviceRequestsHeading: "సేవా అభ్యర్థనలు",
  requestSingular: "అభ్యర్థన",
  requestPlural: "అభ్యర్థనలు",
  noServiceRequestsDesc: "టేబుల్ {table} కోసం యాక్టివ్ సేవా అభ్యర్థనలు లేవు.",
  tableFolioEyebrow: "టేబుల్ బిల్",
  finalCheckTitle: "తుది బిల్",
  settledBadge: "చెల్లించబడింది",
  billRequestedBadge: "బిల్ అడిగారు",
  unsettledBadge: "బకాయి ఉంది",
  openOrderSingular: "ఆర్డర్",
  openOrderPlural: "ఆర్డర్లు",
  inThisSessionSuffix: "ఈ సెషన్‌లో ఉన్నాయి",
  noUnpaidOrders: "టేబుల్ {table} లో చెల్లించాల్సిన ఆర్డర్లు లేవు.",
  staffGratuityEstimate: "సిబ్బంది టిప్ అంచనా",
  addedSuffix: "జోడించబడింది",
  totalBalanceDue: "చెల్లించాల్సిన మొత్తం",
  inclTaxesNote: "పన్నులతో సహా",
  inclTaxesAndTipNote: "పన్నులు & టిప్ అంచనాతో సహా",
  requestBillAndSettlement: "బిల్ & చెల్లింపును అభ్యర్థించండి",
  payCash: "నగదు చెల్లింపు",
  payUpi: "తక్షణ UPI QR",
  payCard: "క్రెడిట్ / డెబిట్ కార్డ్",
  payOnline: "డిజిటల్ చెల్లింపు",
  settledWithStaffNote: "మీ బిల్ టేబుల్ {table} వద్ద {restaurant} సిబ్బందితో నేరుగా చెల్లించబడుతుంది.",
  splitCheckTitle: "బిల్ విభజించండి",
  perGuestLabel: "ఒక్కొక్కరికి",
  waySingular: "భాగం",
  wayPlural: "భాగాలు",

  toastItemUpdated: "{item} అప్‌డేట్ చేయబడింది",
  toastItemAdded: "{item} ({price}) జోడించబడింది",
  toastItemSoldOut: "{item} ప్రస్తుతం అందుబాటులో లేదు",
  toastOrderSent: "ఆర్డర్ {order} కిచెన్‌కు పంపబడింది!",
  toastOrderAccepted: "{order} కిచెన్ స్వీకరించింది",
  toastOrderPreparing: "{order} తయారవుతోంది",
  toastOrderReady: "{order} టేబుల్ {table} కోసం సిద్ధంగా ఉంది",
  toastOrderServed: "{order} టేబుల్ {table} వద్ద వడ్డించబడింది",
  toastWaiterRequested: "టేబుల్ {table} కోసం సిబ్బందికి తెలియజేయబడింది",
  toastWaterRequested: "టేబుల్ {table} కోసం నీటి అభ్యర్థన పంపబడింది",
  toastBillRequested: "టేబుల్ {table} కోసం బిల్ అభ్యర్థించబడింది",
  toastSommelierRequested: "టేబుల్ {table} కోసం పానీయ సలహా పంపబడింది",
  toastRequestFailed: "అభ్యర్థన పంపలేకపోయాము",
  toastConnectionError: "అభ్యర్థన పంపడంలో కనెక్షన్ లోపం",
  toastOrderNetworkError: "ఆర్డర్ పంపడంలో నెట్‌వర్క్ లోపం. దయచేసి మళ్లీ ప్రయత్నించండి.",
};

const MR: UiDictionary = {
  tableLabel: "टेबल",
  open: "सुरू आहे",
  liveService: "थेट सेवा",
  orderingPaused: "ऑर्डर तात्पुरते बंद",
  toggleAmbience: "लाइट/डार्क मोड बदला",
  languageLabel: "भाषा",
  translatingMenu: "मेनू भाषांतर होत आहे…",
  available: "उपलब्ध",
  soldOut: "संपले",
  minsSuffix: "मिनिटे",
  itemSingular: "पदार्थ",
  itemPlural: "पदार्थ",

  navMenu: "मेनू",
  navKitchenLive: "किचन लाइव्ह",
  navCellar: "पेये",
  navService: "सेवा व बिल",
  tableOrder: "टेबल ऑर्डर",
  readyToSendSingular: "पदार्थ पाठवण्यासाठी तयार",
  readyToSendPlural: "पदार्थ पाठवण्यासाठी तयार",

  sessionEndedTitle: "टेबल {table} चे सत्र संपले",
  sessionEndedDesc: "तुमचे मागील टेबल सत्र बंद झाले आहे. नवीन ऑर्डर देण्यासाठी नवीन सत्र सुरू करा.",
  startNewSession: "नवीन सत्र सुरू करा",
  startingSession: "सुरू होत आहे...",
  startedNewSessionToast: "टेबल {table} वर नवीन सत्र सुरू झाले",
  unableStartSessionToast: "नवीन टेबल सत्र सुरू होऊ शकले नाही",
  networkErrorSessionToast: "सत्र सुरू करताना नेटवर्क त्रुटी",
  orderingPausedBanner: "{restaurant} ने सध्या ऑर्डर घेणे थांबवले आहे. तुम्ही मेनू पाहू शकता.",

  searchPlaceholder: "पदार्थ, घटक किंवा आवड शोधा...",
  clearSearch: "शोध साफ करा",
  allItems: "सर्व पदार्थ",
  vegFriendly: "शाकाहारी",
  nonVeg: "मांसाहारी",
  vegShort: "शाकाहारी",
  nonVegShort: "नॉन-व्हेज",
  gfShort: "GF",
  gfFriendly: "ग्लुटेन-फ्री",
  chefSpecials: "शेफ स्पेशल",
  chefSpecialBadge: "शेफ स्पेशल",
  allCategories: "सर्व",
  addBtn: "जोडा",
  customizeBtn: "कस्टमाइझ",
  noMatchingDishes: "जुळणारे पदार्थ सापडले नाहीत",
  noDishesPublished: "{restaurant} ने अद्याप कोणतेही पदार्थ प्रकाशित केलेले नाहीत.",
  tryClearingFilters: "कृपया फिल्टर किंवा शोध शब्द काढून पुन्हा प्रयत्न करा.",
  resetFilters: "फिल्टर रीसेट करा",
  pairingNoteTitle: "पेअरिंग टीप",
  requestPairing: "पेअरिंग विचारा",
  tableAssistanceTitle: "टेबल मदत",
  tableAssistanceDesc: "टेबल {table} वर कधीही आमच्या कर्मचाऱ्यांना बोलवा",
  callHost: "कर्मचाऱ्यांना बोलवा",

  closeDishDetails: "तपशील बंद करा",
  requiredLabel: "आवश्यक",
  optionalMultiLabel: "ऐच्छिक · अनेक निवडी",
  optionalLabel: "ऐच्छिक",
  suggestedPairingLabel: "सुचवलेले पेय",
  specialInstructionsLabel: "विशेष सूचना व ॲलर्जी",
  specialInstructionsPlaceholder: "कमी तिखट, ॲलर्जी किंवा बनवण्याच्या सूचना...",
  addToOrder: "ऑर्डरमध्ये जोडा",
  updateItem: "अपडेट करा",

  tableOrderReview: "ऑर्डर तपासणी",
  closeOrderReview: "ऑर्डर तपासणी बंद करा",
  cartEmptyTitle: "तुमची ऑर्डर ट्रे रिकामी आहे",
  cartEmptyDesc: "थेट किचनमध्ये पाठवण्यासाठी मेनूमधून पदार्थ निवडा.",
  notePrefix: "टीप",
  pairingPrefix: "+ पेअरिंग",
  editBtn: "बदला",
  removeBtn: "काढा",
  staffGratuityOptional: "स्टाफ टिप (ऐच्छिक)",
  subtotalLabel: "उप-एकूण",
  serviceChargeLabel: "सर्व्हिस चार्ज",
  taxLabel: "कर (GST)",
  gratuityLabel: "टिप",
  estimatedTotalLabel: "अंदाजे एकूण",
  verifiedOnServerNote: "चेकआउट वेळी सर्व्हरवर तपासले जाईल",
  sendingToKitchen: "किचनकडे पाठवत आहे...",
  placeOrder: "ऑर्डर द्या",

  liveKitchenTracking: "थेट किचन ट्रॅकिंग",
  tableOrdersTitle: "टेबल {table} ऑर्डर्स",
  activeCountSuffix: "सक्रिय",
  noOrdersYetTitle: "टेबल {table} साठी अद्याप कोणतीही ऑर्डर नाही",
  noOrdersYetDesc: "मेनू पहा, आवडीचे पदार्थ निवडा आणि थेट स्थिती पाहण्यासाठी ऑर्डर द्या.",
  exploreMenu: "मेनू पहा",
  orderConfirmedTitle: "ऑर्डर निश्चित झाली · {order}",
  orderConfirmedDesc: "टेबल {table} साठी {restaurant} च्या किचनमध्ये पाठवली आहे. खाली थेट स्थिती दिसेल.",
  orderLabel: "ऑर्डर",
  placedAtLabel: "वेळ",
  estArrivalLabel: "अंदाजे वेळ",
  progressLabel: "प्रगती",
  prepEstSuffix: "तयारी",
  atTableLabel: "टेबलवर",
  platedLabel: "तयार",
  readyLabel: "तयार",
  servedLabel: "वाढले",
  orderTotalLabel: "एकूण रक्कम",
  orderProgressionLabel: "ऑर्डरची स्थिती",
  kitchenTicketFallback: "टेबल {table} किचन तिकीट",
  stepOfLabel: "टप्पा {current} / {total}",
  activeNowBadge: "सध्या सक्रिय",
  stagePlaced: "ऑर्डर नोंदवली",
  stageAccepted: "किचनने स्वीकारली",
  stagePreparing: "तयारी सुरू आहे",
  stageReady: "वाढण्यासाठी तयार",
  stageServed: "टेबलवर वाढले",
  stagePlacedDetail: "टेबल {table} वरून थेट पाठवले",
  stageAcceptedByDetail: "{chef} यांनी स्वीकारली",
  stageAcceptedFallbackDetail: "किचनला तुमची ऑर्डर मिळाली आहे",
  stagePreparingStationDetail: "{stations} विभागामध्ये तयार होत आहे",
  stagePreparingFallbackDetail: "किचन तुमची ऑर्डर तयार करत आहे",
  stageReadyRunnerDetail: "{runner} कडून वाढण्यासाठी तयार",
  stageReadyFallbackDetail: "अंतिम तपासणी व प्लेटिंग",
  stageServedDetail: "टेबल {table} वर वाढले",
  platesInMotion: "तयार होत असलेले पदार्थ",
  itemsTracked: "ट्रॅक केलेले",
  stationStatusLabel: "विभाग स्थिती",
  stationSuffix: "विभाग",
  reasonPrefix: "कारण",
  needAnythingElse: "आणखी काही हवे आहे का?",
  needAnythingDesc: "आणखी पदार्थ जोडा, कर्मचाऱ्यांना बोलवा किंवा तुमचे बिल पहा.",
  addItemsBtn: "पदार्थ जोडा",
  checkBtn: "बिल",
  statusReceived: "ऑर्डर मिळाली",
  statusQueued: "रांगेत आहे",
  statusFiring: "तयार होत आहे",
  statusReadyToServe: "वाढण्यासाठी तयार",
  statusServed: "वाढले",
  statusCompleted: "पूर्ण",
  statusRejected: "नाकारले",
  statusCancelled: "रद्द",
  paymentUnpaid: "बाकी",
  paymentBillRequested: "बिल मागितले",
  paymentPaid: "भरलेले",

  beveragesCellarEyebrow: "पेये व विशेष निवड",
  cellarHeadingSuffix: "पेये",
  cellarDefaultSubtitle: "टेबल {table} साठी तयार केलेली पेये व खास निवड.",
  beverageConciergeLabel: "पेय सहाय्य",
  pairingConsultationTitle: "पेअरिंग सल्ला",
  pairingConsultationDesc: "तुमच्या जेवणासोबत योग्य पेय निवडण्यासाठी आमच्या कर्मचाऱ्यांना विचारा.",
  conciergeEnRoute: "{staff} · येत आहेत",
  conciergeNotified: "टेबल {table} साठी संदेश पाठवला",
  reNotifyTable: "टेबल {table} साठी पुन्हा कळवा",
  requestPairingAtTable: "टेबल {table} वर सल्ला मागा",
  cellarCategoriesLabel: "पेयांचे प्रकार",
  selectionSingular: "पर्याय",
  selectionPlural: "पर्याय",
  allFilter: "सर्व",
  featuredPour: "विशेष पेय",
  tastingPairingNoteLabel: "चव व पेअरिंग टीप",
  selectAndCustomize: "निवडा व कस्टमाइझ करा",
  noBeveragesTitle: "वेगळी पेय यादी अद्याप नाही",
  noBeveragesDesc: "{restaurant} ची पेये मुख्य मेनूमध्ये आहेत, किंवा टेबल {table} वर कर्मचाऱ्यांना विचारा.",
  browseFullMenu: "पूर्ण मेनू पहा",
  askServer: "कर्मचाऱ्यांना विचारा",

  serviceRequestSent: "सेवा विनंती पाठवली",
  callWaiter: "वेटर बोलवा",
  tapToNotifyStaff: "कर्मचाऱ्यांना कळवण्यासाठी टॅप करा",
  onTheWay: "येत आहेत",
  sentLabel: "पाठवले",
  tableWater: "पिण्याचे पाणी",
  requestWaterRefill: "पाण्यासाठी विनंती करा",
  guestWifi: "अतिथी वाय-फाय",
  passcodeLabel: "पासवर्ड",
  serviceRequestsHeading: "सेवा विनंत्या",
  requestSingular: "विनंती",
  requestPlural: "विनंत्या",
  noServiceRequestsDesc: "टेबल {table} साठी कोणतीही सक्रिय सेवा विनंती नाही.",
  tableFolioEyebrow: "टेबल बिल",
  finalCheckTitle: "अंतिम बिल",
  settledBadge: "जमा झाले",
  billRequestedBadge: "बिल मागितले",
  unsettledBadge: "बाकी आहे",
  openOrderSingular: "ऑर्डर",
  openOrderPlural: "ऑर्डर्स",
  inThisSessionSuffix: "या सत्रात सुरू आहेत",
  noUnpaidOrders: "टेबल {table} वर सध्या कोणतेही बाकी बिल नाही.",
  staffGratuityEstimate: "स्टाफ टिप अंदाज",
  addedSuffix: "जोडले",
  totalBalanceDue: "एकूण देय रक्कम",
  inclTaxesNote: "करांसह",
  inclTaxesAndTipNote: "कर व टिप अंदाजासह",
  requestBillAndSettlement: "बिल व पेमेंटची विनंती करा",
  payCash: "रोख पेमेंट",
  payUpi: "त्वरित UPI QR",
  payCard: "क्रेडिट / डेबिट कार्ड",
  payOnline: "डिजिटल पेमेंट",
  settledWithStaffNote: "तुमचे बिल टेबल {table} वर {restaurant} कर्मचाऱ्यांकडे भरले जाते.",
  splitCheckTitle: "बिल विभागणी",
  perGuestLabel: "प्रति व्यक्ती",
  waySingular: "भाग",
  wayPlural: "भाग",

  toastItemUpdated: "{item} अपडेट केले",
  toastItemAdded: "{item} ({price}) जोडले",
  toastItemSoldOut: "{item} सध्या उपलब्ध नाही",
  toastOrderSent: "ऑर्डर {order} किचनकडे पाठवली!",
  toastOrderAccepted: "{order} किचनने स्वीकारली",
  toastOrderPreparing: "{order} तयार होत आहे",
  toastOrderReady: "{order} टेबल {table} साठी तयार आहे",
  toastOrderServed: "{order} टेबल {table} वर वाढले",
  toastWaiterRequested: "टेबल {table} साठी कर्मचाऱ्यांना कळवले",
  toastWaterRequested: "टेबल {table} साठी पाण्याची विनंती पाठवली",
  toastBillRequested: "टेबल {table} साठी बिल मागवले",
  toastSommelierRequested: "टेबल {table} साठी पेय सल्ला विनंती पाठवली",
  toastRequestFailed: "विनंती पाठवता आली नाही",
  toastConnectionError: "विनंती पाठवताना कनेक्शन त्रुटी",
  toastOrderNetworkError: "ऑर्डर देताना नेटवर्क त्रुटी. कृपया पुन्हा प्रयत्न करा.",
};

export const UI_TRANSLATIONS: Record<SupportedLanguage, UiDictionary> = {
  en: EN,
  hi: HI,
  or: OR,
  kn: KN,
  te: TE,
  mr: MR,
};

export function getUiStrings(lang: SupportedLanguage): UiDictionary {
  return UI_TRANSLATIONS[lang] ?? EN;
}

export function formatMessage(
  template: string,
  vars: Record<string, string | number>
): string {
  return Object.entries(vars).reduce(
    (acc, [key, value]) => acc.replaceAll(`{${key}}`, String(value)),
    template
  );
}

/**
 * Curated instant dictionary for common culinary categories, tags, and modifiers
 * so standard menu elements localize immediately even before or without external translation APIs.
 */
const CULINARY_TERMS: Record<string, Partial<Record<SupportedLanguage, string>>> = {
  starters: { hi: "स्टार्टर्स", or: "ଷ୍ଟାର୍ଟର୍ସ୍", kn: "ಸ್ಟಾರ್ಟರ್ಸ್", te: "స్టార్టర్స్", mr: "स्टार्टर्स" },
  appetizers: { hi: "ऐपेटाइज़र", or: "ଆପେଟାଇଜର୍", kn: "ಆಪಿಟೈಸರ್", te: "ఆపిటైజర్స్", mr: "स्टार्टर्स" },
  "main course": { hi: "मुख्य भोजन", or: "ମୁଖ୍ୟ ଖାଦ୍ୟ", kn: "ಮುಖ್ಯ ಭಕ್ಷ್ಯ", te: "మెయిన్ కోర్స్", mr: "मुख्य जेवण" },
  mains: { hi: "मुख्य व्यंजन", or: "ମୁଖ୍ୟ ଖାଦ୍ୟ", kn: "ಮುಖ್ಯ ಭಕ್ಷ್ಯಗಳು", te: "మెయిన్ వంటకాలు", mr: "मुख्य पदार्थ" },
  beverages: { hi: "पेय पदार्थ", or: "ପାନୀୟ", kn: "ಪಾನೀಯಗಳು", te: "పానీయాలు", mr: "पेये" },
  drinks: { hi: "पेय", or: "ପାନୀୟ", kn: "ಪಾನೀಯಗಳು", te: "పానీయాలు", mr: "पेये" },
  desserts: { hi: "मिठाइयाँ", or: "ମିଠା", kn: "ಸಿಹಿತಿಂಡಿಗಳು", te: "స్వీట్లు", mr: "गोड पदार्थ" },
  breads: { hi: "रोटी व नान", or: "ରୋଟି ଓ ନାନ୍", kn: "ರೋಟಿ ಮತ್ತು ನಾನ್", te: "రోటీలు & నాన్", mr: "रोटी आणि नान" },
  rice: { hi: "चावल व बिरयानी", or: "ଭାତ ଓ ବିରିୟାନୀ", kn: "ಅನ್ನ ಮತ್ತು ಬಿರಿಯಾನಿ", te: "రైస్ & బిర్యానీ", mr: "भात व बिर्याणी" },
  biryani: { hi: "बिरयानी", or: "ବିରିୟାନୀ", kn: "ಬಿರಿಯಾನಿ", te: "బిర్యానీ", mr: "బిर्याणी" },
  soups: { hi: "सूप", or: "ସୁପ୍", kn: "ಸೂಪ್", te: "సూప్స్", mr: "सूप" },
  salads: { hi: "सलाद", or: "ସାଲାଡ୍", kn: "ಸಲಾಡ್", te: "సలాడ్లు", mr: "सॅलड" },
  snacks: { hi: "नाश्ता", or: "ଜଳଖିଆ", kn: "ತಿಂಡಿ", te: "స్నాక్స్", mr: "नाश्ता" },
  thali: { hi: "थाली", or: "ଥାଳି", kn: "ಥಾಲಿ", te: "థాలీ", mr: "थाळी" },
  vegetarian: { hi: "शाकाहारी", or: "ଶାକାହାରୀ", kn: "ಸಸ್ಯಾಹಾರಿ", te: "శాకాహారం", mr: "शाकाहारी" },
  vegan: { hi: "वीगन", or: "ଭିଗାନ୍", kn: "ಸಂಪೂರ್ಣ ಸಸ್ಯಾಹಾರಿ", te: "వీగన్", mr: "व्हेगन" },
  "gluten-free": { hi: "ग्लूटेन-फ्री", or: "ଗ୍ଲୁଟେନ୍-ଫ୍ରି", kn: "ಗ್ಲುಟನ್-ಫ್ರೀ", te: "గ్లుటెన్-ఫ్రీ", mr: "ग्लुटेन-फ्री" },
  "nut-free": { hi: "नट-फ्री", or: "ନଟ୍-ଫ୍ରି", kn: "ನಟ್-ಫ್ರೀ", te: "నట్-ఫ్రీ", mr: "नट-फ्री" },
  organic: { hi: "ऑर्गेनिक", or: "ଅର୍ଗାନିକ୍", kn: "ಸಾವಯವ", te: "సేంద్రీయ", mr: "सेंद्रिय" },
  "chef special": { hi: "शेफ स्पेशल", or: "ଶେଫ୍ ସ୍ପେଶାଲ୍", kn: "ಶೆಫ್ ವಿಶೇಷ", te: "షెఫ్ స్పెషల్", mr: "शेफ स्पेशल" },
  portion: { hi: "मात्रा", or: "ପରିମାଣ", kn: "ಪ್ರಮಾಣ", te: "పరిమాణం", mr: "प्रमाण" },
  size: { hi: "आकार", or: "ଆକାର", kn: "ಗಾತ್ರ", te: "సైజు", mr: "आकार" },
  half: { hi: "हाफ (आधा)", or: "ହାଫ୍ (ଅଧା)", kn: "ಅರ್ಧ", te: "హాఫ్", mr: "अर्धा" },
  full: { hi: "फुल (पूरा)", or: "ଫୁଲ୍ (ପୂର୍ଣ୍ଣ)", kn: "ಪೂರ್ಣ", te: "ఫుల్", mr: "पूर्ण" },
  regular: { hi: "रेगुलर", or: "ରେଗୁଲାର୍", kn: "ಸಾಮಾನ್ಯ", te: "రెగ్యులర్", mr: "नियमित" },
  small: { hi: "छोटा", or: "ଛୋଟ", kn: "ಚಿಕ್ಕದು", te: "చిన్నది", mr: "लहान" },
  medium: { hi: "मध्यम", or: "ମଧ୍ୟମ", kn: "ಮಧ್ಯಮ", te: "మీడియం", mr: "मध्यम" },
  large: { hi: "बड़ा", or: "ବଡ଼", kn: "ದೊಡ್ಡದು", te: "పెద్దది", mr: "मोठा" },
  "spice level": { hi: "तीखापन", or: "ରାଗ ସ୍ତର", kn: "ಖಾರದ ಮಟ್ಟ", te: "కారం స్థాయి", mr: "तिखटपणा" },
  mild: { hi: "कम तीखा", or: "କମ୍ ରାଗ", kn: "ಕಡಿಮೆ ಖಾರ", te: "తక్కువ కారం", mr: "कमी तिखट" },
  spicy: { hi: "तीखा", or: "ରାଗ", kn: "ಖಾರ", te: "కారం", mr: "तिखट" },
  "extra spicy": { hi: "अधिक तीखा", or: "ଅଧିକ ରାଗ", kn: "ಹೆಚ್ಚು ಖಾರ", te: "ఎక్కువ కారం", mr: "जास्त तिखट" },
  "add-ons": { hi: "अतिरिक्त", or: "ଅତିରିକ୍ତ", kn: "ಹೆಚ್ಚುವರಿ", te: "యాడ్-ఆన్స్", mr: "अतिरिक्त" },
  restaurant: { hi: "रेस्तरां", or: "ରେସ୍ତୋରାଁ", kn: "ರೆಸ್ಟೋರೆಂಟ್", te: "రెస్టారెంట్", mr: "रेस्टॉरंट" },
  "indoor salon": { hi: "इनडोर हॉल", or: "ଇନଡୋର୍ ହଲ୍", kn: "ಒಳಾಂಗಣ", te: "ఇండోర్ హాల్", mr: "इनडोअर हॉल" },
  "main hall": { hi: "मुख्य हॉल", or: "ମୁଖ୍ୟ ହଲ୍", kn: "ಮುಖ್ಯ ಹಾಲ್", te: "మెయిన్ హాల్", mr: "मुख्य हॉल" },
  terrace: { hi: "टेरेस", or: "ଟେରେସ୍", kn: "ಟೆರೇಸ್", te: "టెర్రస్", mr: "टेरेस" },
};

export function lookupCulinaryTerm(
  text: string,
  lang: SupportedLanguage
): string | null {
  if (lang === "en") return text;
  const key = text.trim().toLowerCase();
  if (!key) return text;
  return CULINARY_TERMS[key]?.[lang] ?? null;
}
