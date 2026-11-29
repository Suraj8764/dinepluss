"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BellRing,
  CheckCircle2,
  Clock,
  Flame,
  Headset,
  MapPin,
  Moon,
  Phone,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  ShoppingBag,
  SlidersHorizontal,
  Sparkles,
  Sun,
  User,
  UtensilsCrossed,
  Wallet,
  Wine,
  X,
} from "lucide-react";
import { getPusherClient, pusherChannels } from "@/lib/pusher-client";
import { computeThemeStyleVars } from "@/lib/theme-presets";
import type {
  BillDTO,
  FeedbackDTO,
  MenuCategoryDTO,
  MenuItemDTO,
  OrderDTO,
  RestaurantDTO,
  RestaurantSettingsDTO,
  ServiceRequestDTO,
  TableDTO,
} from "@/types/platform";
import { CartSheet } from "./CartSheet";
import { CellarTab } from "./CellarTab";
import { DishDetailSheet, type CartItemInput } from "./DishDetailSheet";
import { formatMoney } from "./format";
import { KitchenLiveTab } from "./KitchenLiveTab";
import { ManualPaymentSection } from "./ManualPaymentSection";
import { ServiceBillTab } from "./ServiceBillTab";
import { VoiceServiceRequest } from "./VoiceServiceRequest";

interface CustomerExperienceProps {
  initialRestaurant: RestaurantDTO;
  initialSettings: RestaurantSettingsDTO | null;
  initialTable: TableDTO;
  initialCategories: MenuCategoryDTO[];
  initialItems: MenuItemDTO[];
  orderingUnavailable?: boolean;
}

type BottomTab = "menu" | "kitchen-live" | "cellar" | "service";

export function CustomerExperience({
  initialRestaurant,
  initialSettings,
  initialTable,
  initialCategories,
  initialItems,
  orderingUnavailable = false,
}: CustomerExperienceProps) {
  const [restaurant, setRestaurant] = useState<RestaurantDTO>(initialRestaurant);
  const [settings, setSettings] = useState<RestaurantSettingsDTO | null>(
    initialSettings
  );
  const [table, setTable] = useState<TableDTO>(initialTable);
  const [categories, setCategories] =
    useState<MenuCategoryDTO[]>(initialCategories);
  const [items, setItems] = useState<MenuItemDTO[]>(initialItems);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [serviceRequests, setServiceRequests] = useState<ServiceRequestDTO[]>(
    []
  );

  const [darkMode, setDarkMode] = useState<boolean>(
    Boolean(initialSettings?.defaultDarkMode)
  );
  const [activeTab, setActiveTab] = useState<BottomTab>("menu");
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("all");
  const [dietaryFilter, setDietaryFilter] = useState<string | null>(null);

  const [selectedDish, setSelectedDish] = useState<MenuItemDTO | null>(null);
  const [editingCartEntry, setEditingCartEntry] =
    useState<CartItemInput | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItemInput[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [recentDispatchNote, setRecentDispatchNote] = useState<string | null>(
    null
  );
  const [guestSessionId, setGuestSessionId] = useState<string>("");
  const [sessionClosed, setSessionClosed] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [failedDishImages, setFailedDishImages] = useState<
    Record<string, boolean>
  >({});
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  // Bill estimator preview state (actual bill settlement happens with staff)
  const [billTipPercent, setBillTipPercent] = useState(0);
  const [splitCount, setSplitCount] = useState(1);

  // Authoritative manual UPI bill & feedback state
  const [bill, setBill] = useState<BillDTO | null>(null);
  const [feedback, setFeedback] = useState<FeedbackDTO | null>(null);
  const [serverTimeOffsetMs, setServerTimeOffsetMs] = useState<number>(0);
  const [showPaymentModal, setShowPaymentModal] = useState<boolean>(false);

  const guestStorageKey = `dineplus_guest_${initialRestaurant.slug}_${initialTable.tableNumber}`;
  const cartStorageKey = guestSessionId
    ? `dineplus_cart_${restaurant.slug}_${table.tableNumber}_${guestSessionId}`
    : null;

  const showToast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const refreshMenu = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/public/menu?restaurantSlug=${encodeURIComponent(
          restaurant.slug
        )}&tableNumber=${encodeURIComponent(
          table.tableNumber
        )}&token=${encodeURIComponent(table.qrToken)}`
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data.restaurant) setRestaurant(data.restaurant);
      if (data.settings) setSettings(data.settings);
      if (data.table) setTable(data.table);
      if (data.categories) setCategories(data.categories);
      if (data.items) setItems(data.items);
    } catch {
      // ignore transient network errors
    }
  }, [restaurant.slug, table.tableNumber, table.qrToken]);

  const refreshOrders = useCallback(
    async (overrideSessionId?: string) => {
      try {
        const sid = overrideSessionId ?? guestSessionId;
        const sidQuery = sid
          ? `&guestSessionId=${encodeURIComponent(sid)}`
          : "";
        const res = await fetch(
          `/api/public/orders?restaurantSlug=${encodeURIComponent(
            restaurant.slug
          )}&tableNumber=${encodeURIComponent(
            table.tableNumber
          )}&tableToken=${encodeURIComponent(table.qrToken)}${sidQuery}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.orders) setOrders(data.orders);
        if (data.serviceRequests) setServiceRequests(data.serviceRequests);
        if (data.sessionClosed) setSessionClosed(true);
      } catch {
        // ignore
      }
    },
    [restaurant.slug, table.tableNumber, table.qrToken, guestSessionId]
  );

  const refreshBill = useCallback(
    async (overrideSessionId?: string) => {
      try {
        const sid = overrideSessionId ?? guestSessionId;
        const sidQuery = sid
          ? `&guestSessionId=${encodeURIComponent(sid)}`
          : "";
        const res = await fetch(
          `/api/public/bills?restaurantSlug=${encodeURIComponent(
            restaurant.slug
          )}&tableNumber=${encodeURIComponent(
            table.tableNumber
          )}&tableToken=${encodeURIComponent(table.qrToken)}${sidQuery}`
        );
        if (!res.ok) return;
        const data = await res.json();
        if (data.serverTime) {
          const serverMs = new Date(data.serverTime).getTime();
          setServerTimeOffsetMs(serverMs - Date.now());
        }
        if (data.bill) {
          setBill(data.bill);
          if (
            [
              "PAYMENT_REQUESTED",
              "CUSTOMER_CLAIMED_PAID",
              "PAYMENT_REJECTED",
            ].includes(data.bill.billStatus)
          ) {
            setShowPaymentModal(true);
          }
        } else {
          setBill(null);
        }
        if (data.feedback) {
          setFeedback(data.feedback);
        }
      } catch {
        // ignore
      }
    },
    [restaurant.slug, table.tableNumber, table.qrToken, guestSessionId]
  );

  // Initialize per-customer table session & restore independent cart from localStorage
  useEffect(() => {
    let cancelled = false;

    async function initSession() {
      const storedSid = window.localStorage.getItem(guestStorageKey);
      if (storedSid) {
        const savedCartRaw = window.localStorage.getItem(
          `dineplus_cart_${initialRestaurant.slug}_${initialTable.tableNumber}_${storedSid}`
        );
        if (savedCartRaw) {
          try {
            const parsedCart = JSON.parse(savedCartRaw) as CartItemInput[];
            if (Array.isArray(parsedCart) && !cancelled) {
              setCart(parsedCart);
            }
          } catch {
            // ignore corrupted cart cache
          }
        }
      }

      try {
        const res = await fetch("/api/public/session", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            restaurantSlug: initialRestaurant.slug,
            tableNumber: initialTable.tableNumber,
            tableToken: initialTable.qrToken,
            guestSessionId: storedSid || undefined,
          }),
        });
        if (!res.ok) {
          const fallbackSid =
            storedSid || `guest-${Math.random().toString(36).slice(2, 10)}`;
          if (!cancelled) {
            window.localStorage.setItem(guestStorageKey, fallbackSid);
            setGuestSessionId(fallbackSid);
            setCartHydrated(true);
            void refreshOrders(fallbackSid);
            void refreshBill(fallbackSid);
          }
          return;
        }
        const data = await res.json();
        if (cancelled) return;

        if (data.sessionClosed) {
          setSessionClosed(true);
          if (storedSid) setGuestSessionId(storedSid);
          setCartHydrated(true);
          void refreshOrders(storedSid || undefined);
          void refreshBill(storedSid || undefined);
          return;
        }

        const activeSid = String(data.sessionId || storedSid || "");
        if (activeSid) {
          window.localStorage.setItem(guestStorageKey, activeSid);
          if (activeSid !== storedSid) {
            const savedCartRaw = window.localStorage.getItem(
              `dineplus_cart_${initialRestaurant.slug}_${initialTable.tableNumber}_${activeSid}`
            );
            if (savedCartRaw) {
              try {
                const parsedCart = JSON.parse(savedCartRaw) as CartItemInput[];
                if (Array.isArray(parsedCart)) setCart(parsedCart);
              } catch {
                // ignore
              }
            }
          }
          setGuestSessionId(activeSid);
          setSessionClosed(false);
          setCartHydrated(true);
          void refreshOrders(activeSid);
          void refreshBill(activeSid);
        }
      } catch {
        const fallbackSid =
          storedSid || `guest-${Math.random().toString(36).slice(2, 10)}`;
        if (!cancelled) {
          window.localStorage.setItem(guestStorageKey, fallbackSid);
          setGuestSessionId(fallbackSid);
          setCartHydrated(true);
          void refreshOrders(fallbackSid);
          void refreshBill(fallbackSid);
        }
      }
    }

    void initSession();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    initialRestaurant.slug,
    initialTable.tableNumber,
    initialTable.qrToken,
    guestStorageKey,
  ]);

  // Polling fallback every 5 seconds + immediate refetch on tab focus or visibility change
  useEffect(() => {
    const handlePoll = () => {
      void refreshBill();
      void refreshOrders();
    };

    window.addEventListener("focus", handlePoll);
    document.addEventListener("visibilitychange", handlePoll);
    const interval = setInterval(handlePoll, 5000);

    return () => {
      window.removeEventListener("focus", handlePoll);
      document.removeEventListener("visibilitychange", handlePoll);
      clearInterval(interval);
    };
  }, [refreshBill, refreshOrders]);

  // Persist this customer's cart independently in localStorage whenever it changes
  useEffect(() => {
    if (!cartHydrated || !cartStorageKey) return;
    try {
      window.localStorage.setItem(cartStorageKey, JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart, cartHydrated, cartStorageKey]);

  const handleStartNewSession = async () => {
    setStartingSession(true);
    setOrderError(null);
    try {
      if (cartStorageKey) {
        window.localStorage.removeItem(cartStorageKey);
      }
      const res = await fetch("/api/public/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantSlug: restaurant.slug,
          tableNumber: table.tableNumber,
          tableToken: table.qrToken,
          startFresh: true,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.sessionId) {
        showToast(data.error || "Unable to start a new table session");
        return;
      }
      window.localStorage.setItem(guestStorageKey, data.sessionId);
      setGuestSessionId(data.sessionId);
      setCart([]);
      setSessionClosed(false);
      idempotencyKeyRef.current = null;
      await refreshOrders(data.sessionId);
      showToast(`Started new dining session at Table ${table.tableNumber}`);
    } catch {
      showToast("Network error starting new session");
    } finally {
      setStartingSession(false);
    }
  };

  // Fallback polling when websocket drops
  useEffect(() => {
    const timer = setInterval(() => {
      void refreshOrders();
    }, 10000);
    return () => clearInterval(timer);
  }, [refreshOrders]);

  // Real-time Pusher channel subscription for this table & restaurant
  useEffect(() => {
    const pusher = getPusherClient();
    if (!pusher) return;

    const tableChannelName = pusherChannels.table(
      initialRestaurant._id,
      initialTable._id
    );
    const publicChannelName = pusherChannels.public(initialRestaurant._id);

    const tableChannel = pusher.subscribe(tableChannelName);
    const publicChannel = pusher.subscribe(publicChannelName);

    const handleOrderUpdated = (updatedOrder: OrderDTO) => {
      setOrders((prev) => {
        const exists = prev.some((o) => o._id === updatedOrder._id);
        if (exists) {
          return prev.map((o) =>
            o._id === updatedOrder._id ? updatedOrder : o
          );
        }
        return [updatedOrder, ...prev];
      });
      if (updatedOrder.status === "accepted") {
        showToast(`${updatedOrder.orderNumber} accepted by kitchen`);
      } else if (updatedOrder.status === "preparing") {
        showToast(`${updatedOrder.orderNumber} is now preparing`);
      } else if (updatedOrder.status === "ready") {
        showToast(`${updatedOrder.orderNumber} is ready for Table ${table.tableNumber}`);
      } else if (updatedOrder.status === "served") {
        showToast(`${updatedOrder.orderNumber} served at Table ${table.tableNumber}`);
      }
    };

    const handleSettingsUpdated = (payload: {
      restaurant?: RestaurantDTO;
      settings?: RestaurantSettingsDTO;
    }) => {
      if (payload.restaurant) setRestaurant(payload.restaurant);
      if (payload.settings) {
        setSettings(payload.settings);
        setDarkMode(Boolean(payload.settings.defaultDarkMode));
      }
      void refreshBill();
    };

    const handleMenuUpdated = () => {
      refreshMenu();
    };

    const handleServiceUpdated = (payload: unknown) => {
      const request = payload as Partial<ServiceRequestDTO> | undefined;
      if (request?._id) {
        setServiceRequests((previous) =>
          previous.map((item) => item._id === request._id ? { ...item, ...request } as ServiceRequestDTO : item)
        );
        const statusMessage = request.status === "acknowledged"
          ? "Your request has been accepted. Our staff will assist you shortly."
          : request.status === "in_progress"
            ? "A staff member is attending to your request."
            : request.status === "resolved"
              ? "Your request is completed."
              : request.status === "rejected"
                ? "Your request was rejected. Please speak with staff."
                : "";
        if (statusMessage) showToast(request.adminResponse || statusMessage);
      }
      refreshOrders();
      void refreshBill();
    };

    const handleBillUpdated = (payload: {
      bill?: BillDTO;
      serverTime?: string;
    }) => {
      if (payload.serverTime) {
        const serverMs = new Date(payload.serverTime).getTime();
        setServerTimeOffsetMs(serverMs - Date.now());
      }
      if (payload.bill) {
        setBill(payload.bill);
        if (payload.bill.billStatus === "PAYMENT_REQUESTED") {
          showToast("Bill requested by restaurant. Tableside payment ready.");
          setShowPaymentModal(true);
        } else if (payload.bill.billStatus === "PAID") {
          showToast("Payment verified by staff. Thank you!");
        } else if (payload.bill.billStatus === "PAYMENT_REJECTED") {
          showToast("Payment claim rejected. Please check staff note.");
          setShowPaymentModal(true);
        }
      }
      void refreshOrders();
    };

    tableChannel.bind("order:updated", handleOrderUpdated);
    tableChannel.bind("service:updated", handleServiceUpdated);
    tableChannel.bind("bill:updated", handleBillUpdated);
    publicChannel.bind("settings:updated", handleSettingsUpdated);
    publicChannel.bind("menu:updated", handleMenuUpdated);

    return () => {
      tableChannel.unbind_all();
      publicChannel.unbind_all();
      pusher.unsubscribe(tableChannelName);
      pusher.unsubscribe(publicChannelName);
    };
  }, [
    initialRestaurant._id,
    initialTable._id,
    table.tableNumber,
    refreshMenu,
    refreshOrders,
    refreshBill,
    showToast,
  ]);

  const handleServiceAction = async (
    type: ServiceRequestDTO["type"],
    note: string,
    toastText: string
  ) => {
    try {
      const res = await fetch("/api/public/service-requests", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantSlug: restaurant.slug,
          tableNumber: table.tableNumber,
          tableToken: table.qrToken,
          guestSessionId: guestSessionId || undefined,
          type,
          note,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const alreadyNotified = Boolean(data.cooldown);
        setServiceRequests((prev) => [
          data.serviceRequest,
          ...prev.filter((request) => request._id !== data.serviceRequest._id),
        ]);
        const notice = alreadyNotified ? "Staff already notified" : toastText;
        setRecentDispatchNote(notice);
        showToast(notice);
      } else {
        const err = await res.json();
        if (
          res.status === 403 &&
          String(err.error || "")
            .toLowerCase()
            .includes("session")
        ) {
          setSessionClosed(true);
        }
        showToast(err.error || "Unable to send request");
      }
    } catch {
      showToast("Connection error sending request");
    }
  };

  const handleVoiceRequestSent = useCallback(
    (request: ServiceRequestDTO, cooldown: boolean) => {
      setServiceRequests((prev) => [
        request,
        ...prev.filter((existing) => existing._id !== request._id),
      ]);
      const notice = cooldown
        ? "Staff already notified"
        : `Staff notified for Table ${table.tableNumber}`;
      setRecentDispatchNote(notice);
      showToast(notice);
    },
    [showToast, table.tableNumber]
  );

  const handleAddToCart = (entry: CartItemInput, replaceCartKey?: string) => {
    idempotencyKeyRef.current = null;
    setOrderError(null);
    setCart((prev) => {
      const filtered = replaceCartKey
        ? prev.filter((i) => i.cartKey !== replaceCartKey)
        : prev;
      const existing = filtered.find((i) => i.cartKey === entry.cartKey);
      if (existing) {
        return filtered.map((i) =>
          i.cartKey === entry.cartKey
            ? { ...i, quantity: i.quantity + entry.quantity }
            : i
        );
      }
      return [...filtered, entry];
    });
    setEditingCartEntry(null);
    showToast(
      replaceCartKey
        ? `Updated ${entry.menuItem.name}`
        : `${entry.menuItem.name} (${formatMoney(
            restaurant.currencySymbol,
            entry.unitTotal,
            restaurant.currency
          )}) added`
    );
  };

  const handleQuickAddDish = (dish: MenuItemDTO) => {
    if (!dish.isAvailable) {
      showToast(`${dish.name} is currently sold out`);
      return;
    }
    if (dish.customizations.length > 0) {
      setEditingCartEntry(null);
      setSelectedDish(dish);
      return;
    }
    handleAddToCart({
      cartKey: `${dish._id}____nopair__`,
      menuItem: dish,
      quantity: 1,
      selectedCustomizations: [],
      addPairing: false,
      specialInstructions: "",
      unitTotal: dish.price,
    });
  };

  const handleUpdateCartQty = (cartKey: string, delta: number) => {
    idempotencyKeyRef.current = null;
    setOrderError(null);
    setCart((prev) =>
      prev
        .map((i) =>
          i.cartKey === cartKey ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const handleRemoveCartItem = (cartKey: string) => {
    idempotencyKeyRef.current = null;
    setOrderError(null);
    setCart((prev) => prev.filter((i) => i.cartKey !== cartKey));
  };

  const handleSubmitOrder = async (tipPercent: number) => {
    if (cart.length === 0 || submittingRef.current) return;
    submittingRef.current = true;
    setSubmittingOrder(true);
    setOrderError(null);

    if (!idempotencyKeyRef.current) {
      idempotencyKeyRef.current = `ord_${Date.now().toString(36)}_${Math.random()
        .toString(36)
        .slice(2, 10)}`;
    }

    let activeSid = guestSessionId;
    if (!activeSid) {
      activeSid = `guest-${Math.random().toString(36).slice(2, 10)}`;
      window.localStorage.setItem(guestStorageKey, activeSid);
      setGuestSessionId(activeSid);
    }

    try {
      const res = await fetch("/api/public/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantSlug: restaurant.slug,
          tableNumber: table.tableNumber,
          tableToken: table.qrToken,
          idempotencyKey: idempotencyKeyRef.current,
          guestSessionId: activeSid,
          tipPercent,
          items: cart.map((c) => ({
            menuItemId: c.menuItem._id,
            quantity: c.quantity,
            selectedCustomizations: c.selectedCustomizations.map((sc) => ({
              groupId: sc.groupId,
              optionId: sc.optionId,
            })),
            addPairing: c.addPairing,
            specialInstructions: c.specialInstructions || undefined,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        const errMsg = data.error || "Could not place order";
        setOrderError(errMsg);
        if (res.status === 403 && errMsg.toLowerCase().includes("session")) {
          setSessionClosed(true);
        }
        showToast(errMsg);
        return;
      }
      idempotencyKeyRef.current = null;
      setOrders((prev) => {
        if (prev.some((o) => o._id === data.order._id)) return prev;
        return [data.order, ...prev];
      });
      setLastPlacedOrder(data.order.orderNumber);
      setCart([]);
      setCartOpen(false);
      setActiveTab("kitchen-live");
      showToast(`Order ${data.order.orderNumber} sent to kitchen!`);
    } catch {
      const msg = "Network error placing order. Please retry.";
      setOrderError(msg);
      showToast(msg);
    } finally {
      submittingRef.current = false;
      setSubmittingOrder(false);
    }
  };

  const hasSpotlightItems = useMemo(
    () => items.some((i) => i.isSpotlight || i.badges.length > 0),
    [items]
  );

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (
        selectedCategoryId !== "all" &&
        item.categoryId !== selectedCategoryId
      ) {
        return false;
      }
      if (dietaryFilter) {
        const lowerTags = item.dietaryTags.map((t) => t.toLowerCase());
        if (dietaryFilter === "vegetarian") {
          if (!item.isVeg && !lowerTags.includes("vegetarian")) return false;
        } else if (dietaryFilter === "non-veg") {
          if (item.isVeg) return false;
        } else if (dietaryFilter === "specials") {
          if (!item.isSpotlight && item.badges.length === 0) return false;
        } else if (!lowerTags.includes(dietaryFilter.toLowerCase())) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${item.name} ${item.description} ${
          item.originBadge || ""
        } ${item.pairingNote || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedCategoryId, dietaryFilter, searchQuery]);

  const cellarItems = useMemo(() => {
    const cellarCatIds = new Set(
      categories
        .filter((c) =>
          /cellar|wine|drink|beverage|bar|cocktail|mocktail|tea|coffee|juice|spirit/i.test(
            c.name
          )
        )
        .map((c) => c._id)
    );
    return items.filter(
      (i) => i.station === "bar" || cellarCatIds.has(i.categoryId)
    );
  }, [categories, items]);

  const cartCount = cart.reduce((s, i) => s + i.quantity, 0);
  const cartTotal = cart.reduce((s, i) => s + i.unitTotal * i.quantity, 0);
  const activeOrdersCount = orders.filter(
    (o) => !["completed", "rejected", "cancelled"].includes(o.status)
  ).length;

  const unpaidOrders = orders.filter(
    (o) =>
      o.paymentStatus !== "paid" &&
      o.status !== "rejected" &&
      o.status !== "cancelled"
  );

  const themeVars = computeThemeStyleVars(settings, darkMode);
  const coverImage = restaurant.heroImageUrl;
  const headerBadgeCount = cartCount > 0 ? cartCount : activeOrdersCount;

  const renderMenuDishCard = (dish: MenuItemDTO) => {
    const hasPhoto =
      Boolean(dish.imageUrl) &&
      !failedDishImages[dish._id] &&
      settings?.photoFormat !== "row-thumb";

    if (!hasPhoto) {
      return (
        <article
          key={dish._id}
          onClick={() => setSelectedDish(dish)}
          className={`bg-surface-container-lowest rounded-xl p-space-md shadow-[0_4px_20px_-2px_rgba(26,23,21,0.04)] flex items-center gap-space-md cursor-pointer transition-all hover:shadow-md ${
            !dish.isAvailable ? "opacity-60" : ""
          }`}
        >
          {dish.imageUrl && !failedDishImages[dish._id] ? (
            <div className="relative w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-surface-container">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={dish.imageUrl}
                alt={dish.name}
                onError={() =>
                  setFailedDishImages((p) => ({ ...p, [dish._id]: true }))
                }
                className="w-full h-full object-cover"
              />
            </div>
          ) : (
            <div className="w-16 h-16 rounded-xl bg-surface-container-low text-tertiary flex items-center justify-center shrink-0">
              <UtensilsCrossed className="w-6 h-6 opacity-60" />
            </div>
          )}

          <div className="flex-1 flex flex-col min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <span
                className={`inline-flex items-center gap-1 font-label-sm font-semibold ${
                  dish.isVeg
                    ? "text-[#2e7d32] dark:text-[#51df96]"
                    : "text-error"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    dish.isVeg
                      ? "bg-[#2e7d32] dark:bg-[#51df96]"
                      : "bg-error"
                  }`}
                />
                {dish.isVeg ? "Veg" : "Non-Veg"}
              </span>
              <span className="font-label-sm text-on-surface-variant flex items-center gap-0.5">
                <Clock className="w-3 h-3" />
                {dish.prepTimeMins} mins
              </span>
              {(dish.originBadge || dish.badges[0]) && (
                <span className="px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm uppercase tracking-wider font-semibold">
                  {dish.originBadge || dish.badges[0]}
                </span>
              )}
            </div>

            <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate mt-0.5">
              {dish.name}
            </h3>
            {dish.description && (
              <p className="font-body-sm text-on-surface-variant line-clamp-2 mt-0.5">
                {dish.description}
              </p>
            )}

            <div className="flex items-center justify-between mt-2 gap-2">
              <span className="font-price-headline text-primary font-bold">
                {formatMoney(
                  restaurant.currencySymbol,
                  dish.price,
                  restaurant.currency
                )}
              </span>
              <button
                type="button"
                disabled={!dish.isAvailable}
                onClick={(e) => {
                  e.stopPropagation();
                  handleQuickAddDish(dish);
                }}
                className="inline-flex items-center justify-center gap-1 px-4 py-1.5 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label-md active:scale-95 shadow-xs transition-all cursor-pointer disabled:opacity-50"
              >
                {!dish.isAvailable ? (
                  <span>Sold Out</span>
                ) : dish.customizations.length > 0 ? (
                  <>
                    <SlidersHorizontal className="w-3.5 h-3.5" />
                    <span>Customize</span>
                  </>
                ) : (
                  <>
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </article>
      );
    }

    const cardTagBadge =
      dish.originBadge ||
      dish.badges[0] ||
      (dish.isSpotlight ? "Chef Special" : null);

    const lowerTags = dish.dietaryTags.map((t) => t.toLowerCase());
    const isGf =
      lowerTags.includes("gluten-free") || lowerTags.includes("gf");

    return (
      <article
        key={dish._id}
        onClick={() => setSelectedDish(dish)}
        className={`bg-surface-container-lowest rounded-xl overflow-hidden shadow-[0_4px_20px_-2px_rgba(26,23,21,0.04)] flex flex-col cursor-pointer transition-all hover:shadow-md ${
          !dish.isAvailable ? "opacity-65" : ""
        }`}
      >
        <div
          className={`relative w-full aspect-[4/3] max-h-[200px] overflow-hidden bg-surface-container`}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={dish.imageUrl}
            alt={dish.name}
            onError={() =>
              setFailedDishImages((p) => ({ ...p, [dish._id]: true }))
            }
            className="w-full h-full object-cover transition-transform duration-500 hover:scale-105"
          />
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur-md shadow-sm font-label-sm font-semibold ${
                dish.isVeg
                  ? "text-[#2e7d32] dark:text-[#51df96]"
                  : "text-error"
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  dish.isVeg ? "bg-[#2e7d32] dark:bg-[#51df96]" : "bg-error"
                }`}
              />
              {dish.isVeg ? "Veg" : "Non-Veg"}
              {isGf ? " · GF" : ""}
            </span>
            <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur-md shadow-sm text-on-surface-variant font-label-sm">
              <Clock className="w-3 h-3" />
              {dish.prepTimeMins} mins
            </span>
          </div>
          {cardTagBadge && (
            <span className="absolute top-3 right-3 px-2.5 py-0.5 rounded-full bg-secondary-fixed/90 backdrop-blur-md text-on-secondary-fixed font-label-sm tracking-wider uppercase font-semibold shadow-xs">
              {cardTagBadge}
            </span>
          )}
        </div>

        <div className="p-space-md flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-3">
            <h3 className="font-headline-sm text-headline-sm text-on-surface leading-snug">
              {dish.name}
            </h3>
            <span className="font-price-headline text-price-headline text-primary font-bold shrink-0">
              {formatMoney(
                restaurant.currencySymbol,
                dish.price,
                restaurant.currency
              )}
            </span>
          </div>

          {dish.description && (
            <p className="font-body-md text-body-md text-on-surface-variant line-clamp-2">
              {dish.description}
            </p>
          )}

          <div className="pt-2 flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 flex-wrap">
              {dish.dietaryTags.slice(0, 2).map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-full bg-surface-container text-tertiary font-label-sm capitalize"
                >
                  {tag.replace(/-/g, " ")}
                </span>
              ))}
              {dish.highlightNote && (
                <span className="px-2 py-0.5 rounded-full bg-surface-container text-tertiary font-label-sm">
                  {dish.highlightNote}
                </span>
              )}
            </div>
            <button
              type="button"
              disabled={!dish.isAvailable}
              onClick={(e) => {
                e.stopPropagation();
                handleQuickAddDish(dish);
              }}
              className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label-md active:scale-95 shadow-sm transition-all shrink-0 cursor-pointer disabled:opacity-50"
            >
              {!dish.isAvailable ? (
                <span>Sold Out</span>
              ) : dish.customizations.length > 0 ? (
                <>
                  <SlidersHorizontal className="w-4 h-4" />
                  <span>Customize</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Add</span>
                </>
              )}
            </button>
          </div>
        </div>
      </article>
    );
  };

  return (
    <div
      style={themeVars as React.CSSProperties}
      className={`${
        darkMode ? "dark" : ""
      } lumiere-editorial bg-surface font-body-md text-body-md text-on-surface antialiased flex flex-col min-h-screen overflow-x-hidden transition-colors duration-300`}
    >
      {/* Fixed Editorial Top Header */}
      <header className="fixed top-0 inset-x-0 z-40 bg-surface/90 backdrop-blur-xl shadow-[0_1px_8px_rgba(28,28,25,0.04)] pt-safe">
        <div className="max-w-7xl mx-auto h-16 px-4 lg:px-8 flex items-center justify-between gap-2">
          <div className="flex items-center gap-space-sm min-w-0">
            {settings?.headerMode !== "wordmark" &&
              (restaurant.logoUrl && !logoFailed ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={restaurant.logoUrl}
                  alt={restaurant.name}
                  onError={() => setLogoFailed(true)}
                  className="w-10 h-10 rounded-full object-cover shrink-0 shadow-xs ring-1 ring-outline-variant/50"
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-secondary-fixed flex items-center justify-center shadow-inner shrink-0">
                  <span className="font-headline-sm text-headline-sm text-on-secondary-fixed italic">
                    {restaurant.monogram}
                  </span>
                </div>
              ))}

            <div className="flex flex-col justify-center text-left min-w-0">
              <div className="flex items-baseline gap-space-xs min-w-0">
                <span className="font-headline-sm text-headline-sm text-on-surface font-semibold tracking-tight truncate">
                  {restaurant.name}
                </span>
                {restaurant.cuisineType &&
                  restaurant.cuisineType !== "Restaurant" && (
                    <span className="font-label-sm text-secondary uppercase tracking-widest shrink-0">
                      {restaurant.cuisineType}
                    </span>
                  )}
              </div>
              <div className="flex items-center gap-1.5 mt-0.5 min-w-0">
                <span
                  className={`inline-block w-1.5 h-1.5 rounded-full shrink-0 ${
                    restaurant.isOpen
                      ? "bg-[#2e7d32] dark:bg-[#51df96] animate-pulse"
                      : "bg-error"
                  }`}
                />
                <span className="font-label-md text-on-surface-variant font-medium truncate">
                  Table {table.tableNumber}
                  {table.zone ? ` · ${table.zone}` : ""}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {/* Desktop Tab Navigation — hidden on mobile */}
            <nav className="hidden lg:flex items-center gap-1 mr-3" aria-label="Main navigation">
              {[
                { id: "menu" as const, label: "Menu", icon: UtensilsCrossed },
                {
                  id: "kitchen-live" as const,
                  label: "Kitchen Live",
                  icon: Flame,
                  badge: activeOrdersCount,
                },
                { id: "cellar" as const, label: "Cellar", icon: Wine },
                {
                  id: "service" as const,
                  label: "Service",
                  icon: BellRing,
                  badge:
                    bill &&
                    [
                      "PAYMENT_REQUESTED",
                      "CUSTOMER_CLAIMED_PAID",
                      "PAYMENT_REJECTED",
                    ].includes(bill.billStatus)
                      ? 1
                      : undefined,
                },
              ].map((tab) => {
                const Icon = tab.icon;
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setActiveTab(tab.id)}
                    className={`relative flex items-center gap-2 px-4 py-2 rounded-full font-label-md transition-colors cursor-pointer ${
                      isActive
                        ? "bg-primary-container text-on-primary-container font-semibold"
                        : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
                    }`}
                  >
                    <span className="relative flex items-center justify-center">
                      <Icon className="w-4 h-4" />
                      {tab.badge && tab.badge > 0 ? (
                        <span className="absolute -top-1.5 -right-2.5 w-4 h-4 rounded-full bg-primary text-on-primary font-label-sm flex items-center justify-center animate-pulse">
                          {tab.badge}
                        </span>
                      ) : null}
                    </span>
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
            <button
              type="button"
              aria-label="Toggle Ambience Mode"
              onClick={() => setDarkMode((d) => !d)}
              className="w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
            >
              {darkMode ? (
                <Sun className="w-5 h-5" />
              ) : (
                <Moon className="w-5 h-5" />
              )}
            </button>

            <button
              type="button"
              aria-label="Order Review & Notifications"
              onClick={() => {
                if (cartCount > 0) setCartOpen(true);
                else setActiveTab("kitchen-live");
              }}
              className="relative w-10 h-10 flex items-center justify-center rounded-full text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
            >
              <ReceiptText className="w-5 h-5" />
              {headerBadgeCount > 0 && (
                <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-primary text-on-primary font-label-sm flex items-center justify-center">
                  {headerBadgeCount}
                </span>
              )}
            </button>

            <button
              type="button"
              aria-label="Table Service"
              onClick={() => setActiveTab("service")}
              className="w-8 h-8 rounded-full bg-primary text-on-primary flex items-center justify-center ml-1 cursor-pointer"
            >
              <User className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Floating Toast Notification */}
      {toastMsg && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-2 duration-200 max-w-[90vw]">
          <div className="bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 whitespace-nowrap">
            <CheckCircle2 className="w-4 h-4 text-[#51df96] shrink-0" />
            <span className="font-label-md truncate">{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Main Content — responsive shell */}
      <div className="flex-1 w-full max-w-7xl mx-auto pt-20 pb-24 lg:pb-8 px-4 lg:px-8 flex flex-col lg:flex-row lg:gap-8 lg:items-start">
        <main className="flex-1 min-w-0 flex flex-col gap-space-lg pb-4">
        {sessionClosed && (
          <section className="w-full rounded-xl bg-error-container text-on-error-container p-space-md flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm">
            <div className="flex items-start gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Table {table.tableNumber} Session Ended
                </p>
                <p className="opacity-90 mt-0.5">
                  Your previous table session was closed. Start a new session to place orders.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleStartNewSession}
              disabled={startingSession}
              className="px-4 py-2 rounded-full bg-primary text-on-primary font-label-md shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${
                  startingSession ? "animate-spin" : ""
                }`}
              />
              {startingSession ? "Starting..." : "Start New Session"}
            </button>
          </section>
        )}

        {orderingUnavailable && (
          <section className="w-full rounded-xl border border-amber-300 bg-amber-50 p-4 text-amber-950 shadow-sm" role="status">
            <p className="font-semibold">Ordering is temporarily unavailable</p>
            <p className="mt-1 text-sm">This restaurant is temporarily unable to accept new orders. Existing bills can still be settled with staff.</p>
          </section>
        )}

        {!restaurant.isOpen && (
          <section className="w-full rounded-xl bg-error-container/70 text-on-error-container p-3.5 flex items-center gap-2.5 text-xs font-medium shadow-xs">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Ordering is currently paused by {restaurant.name}. You can still browse the menu.
            </span>
          </section>
        )}

        {/* TAB 1: DIGITAL MENU */}
        {activeTab === "menu" && (
          <>
            {/* Restaurant Intro & Atmosphere */}
            <section className="w-full flex flex-col">
              {coverImage && !coverFailed ? (
                <div className="relative w-full h-44 rounded-xl overflow-hidden shadow-sm bg-surface-container">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverImage}
                    alt={restaurant.name}
                    onError={() => setCoverFailed(true)}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
                  <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur-md shadow-sm">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          restaurant.isOpen
                            ? "bg-[#2e7d32] dark:bg-[#51df96] animate-pulse"
                            : "bg-error"
                        }`}
                      />
                      <span className="font-label-sm text-on-surface uppercase tracking-wider font-semibold">
                        {restaurant.isOpen
                          ? `Open · ${restaurant.activeServiceSession || "Live Service"}`
                          : "Ordering Paused"}
                      </span>
                    </span>
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-fixed/90 backdrop-blur-md shadow-sm text-on-secondary-fixed font-label-sm font-semibold">
                      Table {table.tableNumber}
                    </span>
                  </div>

                  {(restaurant.heroTitle || restaurant.heroSubtitle) && (
                    <div className="absolute bottom-3 left-3 right-3 text-white">
                      {restaurant.heroTitle && (
                        <p className="font-headline-sm text-white leading-tight">
                          {restaurant.heroTitle}
                        </p>
                      )}
                      {restaurant.heroSubtitle && (
                        <p className="font-body-sm text-white/85 mt-0.5 line-clamp-1">
                          {restaurant.heroSubtitle}
                        </p>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                <div className="rounded-xl bg-surface-container-low p-space-sm flex items-center justify-between gap-2 shadow-xs">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-container-lowest shadow-xs">
                    <span
                      className={`w-2 h-2 rounded-full ${
                        restaurant.isOpen
                          ? "bg-[#2e7d32] dark:bg-[#51df96] animate-pulse"
                          : "bg-error"
                      }`}
                    />
                    <span className="font-label-sm text-on-surface uppercase tracking-wider font-semibold">
                      {restaurant.isOpen
                        ? `Open · ${restaurant.activeServiceSession || "Live Service"}`
                        : "Ordering Paused"}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm font-semibold">
                    Table {table.tableNumber}
                  </span>
                </div>
              )}

              {/* Editorial Restaurant Title & Real Metadata */}
              <div className="mt-space-sm flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <h1 className="font-headline-lg text-headline-lg text-on-surface tracking-tight">
                    {restaurant.name}
                  </h1>
                  {restaurant.cuisineType && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant font-label-sm shrink-0">
                      {restaurant.cuisineType}
                    </span>
                  )}
                </div>
                {restaurant.subtitle && (
                  <p className="font-body-sm text-on-surface-variant leading-relaxed">
                    {restaurant.subtitle}
                  </p>
                )}
                {(table.zone || restaurant.address || restaurant.phone) && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-on-surface-variant font-body-sm mt-0.5">
                    {table.zone && (
                      <span className="inline-flex items-center gap-1">
                        <Sparkles className="w-3.5 h-3.5 text-primary" />
                        {table.zone}
                      </span>
                    )}
                    {restaurant.address && (
                      <span className="inline-flex items-center gap-1 truncate max-w-full">
                        <MapPin className="w-3.5 h-3.5 text-secondary shrink-0" />
                        <span className="truncate">{restaurant.address}</span>
                      </span>
                    )}
                    {restaurant.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="w-3.5 h-3.5 text-secondary shrink-0" />
                        <span>{restaurant.phone}</span>
                      </span>
                    )}
                  </div>
                )}
              </div>
            </section>

            {/* Search Input */}
            <section className="w-full">
              <div className="relative flex items-center w-full">
                <Search className="w-4 h-4 absolute left-4 text-on-surface-variant pointer-events-none" />
                <input
                  id="menu-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search dishes, ingredients, dietary options..."
                  className="w-full h-12 pl-11 pr-10 bg-surface-container-lowest text-on-surface rounded-full shadow-sm placeholder:text-tertiary font-body-md focus:outline-none focus:ring-1 focus:ring-primary-container transition-all"
                />
                {searchQuery && (
                  <button
                    type="button"
                    aria-label="Clear search"
                    onClick={() => setSearchQuery("")}
                    className="absolute right-3 w-7 h-7 flex items-center justify-center rounded-full text-on-surface-variant hover:bg-surface-container transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
            </section>

            {/* Horizontal Dietary Filter Pills */}
            {settings?.enableDietaryFilter !== false && (
              <section className="w-full -my-2">
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
                  <button
                    type="button"
                    onClick={() => setDietaryFilter(null)}
                    className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full font-label-md whitespace-nowrap shadow-xs transition-all cursor-pointer ${
                      dietaryFilter === null
                        ? "bg-primary-container text-on-primary-container shadow-sm"
                        : "bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    <span>All Items</span>
                    {dietaryFilter === null && (
                      <span className="w-1.5 h-1.5 rounded-full bg-surface-bright" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDietaryFilter(
                        dietaryFilter === "vegetarian" ? null : "vegetarian"
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label-md whitespace-nowrap shadow-xs transition-all cursor-pointer ${
                      dietaryFilter === "vegetarian"
                        ? "bg-primary-container text-on-primary-container shadow-sm"
                        : "bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-[#2e7d32] dark:bg-[#51df96]" />
                    <span>Veg Friendly</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDietaryFilter(
                        dietaryFilter === "non-veg" ? null : "non-veg"
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label-md whitespace-nowrap shadow-xs transition-all cursor-pointer ${
                      dietaryFilter === "non-veg"
                        ? "bg-primary-container text-on-primary-container shadow-sm"
                        : "bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    <span className="w-2 h-2 rounded-full bg-error" />
                    <span>Non-Veg</span>
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setDietaryFilter(
                        dietaryFilter === "gluten-free" ? null : "gluten-free"
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label-md whitespace-nowrap shadow-xs transition-all cursor-pointer ${
                      dietaryFilter === "gluten-free"
                        ? "bg-primary-container text-on-primary-container shadow-sm"
                        : "bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 text-secondary" />
                    <span>GF Friendly</span>
                  </button>

                  {hasSpotlightItems && (
                    <button
                      type="button"
                      onClick={() =>
                        setDietaryFilter(
                          dietaryFilter === "specials" ? null : "specials"
                        )
                      }
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full font-label-md whitespace-nowrap shadow-xs transition-all cursor-pointer ${
                        dietaryFilter === "specials"
                          ? "bg-primary-container text-on-primary-container shadow-sm"
                          : "bg-surface-container-lowest text-on-surface-variant hover:bg-surface-container"
                      }`}
                    >
                      <Award className="w-3.5 h-3.5 text-secondary" />
                      <span>Chef Specials</span>
                    </button>
                  )}
                </div>
              </section>
            )}

            {/* Segmented Category Pill Track */}
            {categories.length > 0 && (
              <section className="w-full -mt-1">
                <div className="flex items-center gap-1 p-1 bg-surface-container rounded-full overflow-x-auto no-scrollbar">
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryId("all")}
                    className={`shrink-0 py-1.5 px-4 text-center rounded-full font-label-md transition-all cursor-pointer ${
                      selectedCategoryId === "all"
                        ? "bg-surface-container-lowest text-primary shadow-sm font-semibold"
                        : "text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    All ({items.length})
                  </button>
                  {categories.map((cat) => (
                    <button
                      key={cat._id}
                      type="button"
                      onClick={() => setSelectedCategoryId(cat._id)}
                      className={`shrink-0 py-1.5 px-4 text-center rounded-full font-label-md transition-all cursor-pointer ${
                        selectedCategoryId === cat._id
                          ? "bg-surface-container-lowest text-primary shadow-sm font-semibold"
                          : "text-on-surface-variant hover:text-on-surface"
                      }`}
                    >
                      {cat.name}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Category Dish Showcase Feeds */}
            <section className="flex flex-col gap-space-lg">
              {categories
                .filter(
                  (cat) =>
                    selectedCategoryId === "all" ||
                    cat._id === selectedCategoryId
                )
                .map((cat) => {
                  const catItems = filteredItems.filter(
                    (i) => i.categoryId === cat._id
                  );
                  if (catItems.length === 0) return null;

                  return (
                    <div
                      key={cat._id}
                      className="flex flex-col gap-space-md w-full"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <h2 className="font-headline-md text-headline-md text-on-surface">
                            {cat.name}
                          </h2>
                          {cat.subtitle && (
                            <p className="font-body-sm text-on-surface-variant">
                              {cat.subtitle}
                            </p>
                          )}
                        </div>
                        <span className="font-label-sm uppercase tracking-wider text-tertiary shrink-0">
                          {catItems.length}{" "}
                          {catItems.length === 1 ? "Item" : "Items"}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 gap-space-md">
                        {catItems.map((dish) => renderMenuDishCard(dish))}
                      </div>
                    </div>
                  );
                })}

              {filteredItems.length === 0 && (
                <div className="py-10 text-center bg-surface-container-low rounded-xl p-6 shadow-xs">
                  <p className="font-headline-sm text-headline-sm text-on-surface">
                    No matching dishes found
                  </p>
                  <p className="font-body-sm text-on-surface-variant mt-1">
                    {items.length === 0
                      ? `${restaurant.name} has not published dishes yet.`
                      : "Try clearing your dietary filters or search keywords."}
                  </p>
                  {items.length > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setSelectedCategoryId("all");
                        setDietaryFilter(null);
                      }}
                      className="mt-3 px-5 py-2 rounded-full bg-primary-container text-on-primary-container font-label-md cursor-pointer"
                    >
                      Reset Filters
                    </button>
                  )}
                </div>
              )}
            </section>

            {/* Optional Configured Sommelier Note */}
            {settings?.enableSommelierPairings !== false &&
              Boolean(restaurant.sommelierQuote?.trim()) && (
                <section className="w-full bg-surface-container-low rounded-xl p-space-md shadow-sm flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Wine className="w-4 h-4 text-secondary" />
                      <span className="font-label-sm uppercase tracking-widest text-secondary font-bold">
                        Pairing Note
                      </span>
                    </div>
                    {restaurant.sommelierCurator && (
                      <span className="font-body-sm text-on-surface-variant">
                        {restaurant.sommelierCurator}
                      </span>
                    )}
                  </div>
                  <p className="font-headline-sm text-on-surface italic font-normal">
                    “{restaurant.sommelierQuote}”
                  </p>
                  {restaurant.sommelierName && (
                    <div className="flex items-center justify-between mt-1 pt-2 border-t border-surface-container-high">
                      <span className="font-body-sm text-on-surface-variant">
                        {restaurant.sommelierName}
                      </span>
                      <button
                        type="button"
                        onClick={() =>
                          handleServiceAction(
                            "sommelier",
                            `Table ${table.tableNumber} · Beverage pairing assistance requested`,
                            `Pairing consultation requested for Table ${table.tableNumber}`
                          )
                        }
                        className="font-label-md text-primary font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        Request Pairing
                      </button>
                    </div>
                  )}
                </section>
              )}

            {/* Quick Table Assistance Footer Card */}
            {(settings?.enableWaiterBeacon !== false ||
              settings?.enableVoiceServiceRequests !== false) && (
              <section className="grid w-full gap-3 md:grid-cols-2">
                {settings?.enableWaiterBeacon !== false && (
                <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-primary shrink-0">
                    <Headset className="w-5 h-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-label-lg text-on-surface font-semibold">
                      Table Assistance
                    </p>
                    <p className="font-body-sm text-on-surface-variant">
                      Notify our team at Table {table.tableNumber} anytime
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleServiceAction(
                      "waiter",
                      `Table ${table.tableNumber} · Assistance requested`,
                      `Staff notified for Table ${table.tableNumber}`
                    )
                  }
                  className="px-4 py-2 rounded-full bg-surface-container hover:bg-surface-container-high text-on-surface font-label-md transition-all active:scale-95 shrink-0 cursor-pointer"
                >
                  Call Host
                </button>
                </div>
                )}
                <VoiceServiceRequest
                  tableId={table._id}
                  tableNumber={table.tableNumber}
                  enabled={settings?.enableVoiceServiceRequests !== false}
                  onRequestSent={handleVoiceRequestSent}
                />
              </section>
            )}
          </>
        )}

        {/* TAB 2: KITCHEN LIVE */}
        {activeTab === "kitchen-live" && (
          <KitchenLiveTab
            orders={orders}
            restaurant={restaurant}
            table={table}
            lastPlacedOrder={lastPlacedOrder}
            onBrowseMenu={() => setActiveTab("menu")}
            onRequestAssistance={() =>
              handleServiceAction(
                "waiter",
                `Table ${table.tableNumber} · Assistance requested from Kitchen Live`,
                `Host requested for Table ${table.tableNumber}`
              )
            }
            onGoToService={() => setActiveTab("service")}
          />
        )}

        {/* TAB 3: BEVERAGES & CELLAR */}
        {activeTab === "cellar" && (
          <CellarTab
            restaurant={restaurant}
            table={table}
            settings={settings}
            categories={categories}
            cellarItems={cellarItems}
            serviceRequests={serviceRequests}
            onSelectDish={setSelectedDish}
            onQuickAdd={handleQuickAddDish}
            onRequestSommelier={() =>
              handleServiceAction(
                "sommelier",
                `Table ${table.tableNumber} · Beverage consultation requested`,
                `Beverage consultation requested for Table ${table.tableNumber}`
              )
            }
            onBrowseFullMenu={() => setActiveTab("menu")}
          />
        )}

        {/* TAB 4: SERVICE & BILL SETTLEMENT */}
        {activeTab === "service" && (
          <ServiceBillTab
            restaurant={restaurant}
            table={table}
            settings={settings}
            unpaidOrders={unpaidOrders}
            serviceRequests={serviceRequests}
            bill={bill}
            guestSessionId={guestSessionId}
            serverTimeOffsetMs={serverTimeOffsetMs}
            existingFeedback={feedback}
            onBillUpdated={(b) => setBill(b)}
            onFeedbackSubmitted={(fb) => setFeedback(fb)}
            billTipPercent={billTipPercent}
            onChangeTipPercent={setBillTipPercent}
            splitCount={splitCount}
            onChangeSplitCount={setSplitCount}
            recentDispatchNote={recentDispatchNote}
            onDismissDispatchNote={() => setRecentDispatchNote(null)}
            onServiceAction={handleServiceAction}
            onVoiceRequestSent={handleVoiceRequestSent}
          />
        )}
      </main>

        {/* Desktop Sticky Right Cart/Bill Panel */}
        <aside className="hidden lg:flex flex-col w-[360px] shrink-0 sticky top-20 self-start max-h-[calc(100vh-5.5rem)] overflow-y-auto gap-space-md">
          {/* Cart summary on desktop */}
          {cart.length > 0 && (
            <div className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                  Your Order
                </h3>
                <span className="font-label-sm text-secondary uppercase tracking-wider font-bold">
                  Table {table.tableNumber}
                </span>
              </div>
              <div className="flex flex-col gap-2 mb-3">
                {cart.slice(0, 5).map((item, idx) => (
                  <div key={idx} className="flex items-center justify-between gap-2">
                    <span className="font-body-sm text-on-surface truncate">
                      {item.quantity}× {item.menuItem.name}
                    </span>
                    <span className="font-label-sm text-on-surface-variant shrink-0">
                      {formatMoney(restaurant.currencySymbol, item.menuItem.price * item.quantity, restaurant.currency)}
                    </span>
                  </div>
                ))}
                {cart.length > 5 && (
                  <p className="font-body-sm text-on-surface-variant">
                    +{cart.length - 5} more items
                  </p>
                )}
              </div>
              <div className="border-t border-outline-variant pt-3 flex items-center justify-between mb-3">
                <span className="font-label-md text-on-surface font-semibold">Total</span>
                <span className="font-price-headline text-price-headline text-primary font-bold">
                  {formatMoney(restaurant.currencySymbol, cartTotal, restaurant.currency)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="w-full py-3 rounded-full bg-primary text-on-primary font-label-md font-semibold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 transition-opacity"
              >
                <ShoppingBag className="w-4 h-4" />
                Review & Place Order
              </button>
            </div>
          )}

          {/* Bill panel on desktop */}
          {bill && bill.billStatus !== "CANCELLED" && bill.billStatus !== "PAID" && (
            <div className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                  Bill Ready
                </h3>
                <span className="font-label-sm text-primary uppercase tracking-wider font-bold">
                  {formatMoney(restaurant.currencySymbol, bill.totalAmount, restaurant.currency)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowPaymentModal(true)}
                className="w-full py-3 rounded-full bg-primary text-on-primary font-label-md font-semibold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 transition-opacity"
              >
                <Wallet className="w-4 h-4" />
                {bill.billStatus === "CUSTOMER_CLAIMED_PAID" ? "View Payment" : "Pay Now via UPI"}
              </button>
            </div>
          )}

          {/* Empty state when no cart and no bill */}
          {cart.length === 0 && (!bill || bill.billStatus === "CANCELLED" || bill.billStatus === "PAID") && (
            <div className="bg-surface-container-lowest rounded-2xl p-space-md shadow-sm flex flex-col items-center text-center gap-2">
              <div className="w-12 h-12 rounded-full bg-surface-container flex items-center justify-center text-tertiary">
                <ShoppingBag className="w-6 h-6" />
              </div>
              <p className="font-label-md text-on-surface font-semibold">Your cart is empty</p>
              <p className="font-body-sm text-on-surface-variant">
                Browse the menu and add dishes to get started.
              </p>
            </div>
          )}
        </aside>
      </div>

      {/* Sticky Floating Bill Ready Banner */}
      {bill &&
        ["PAYMENT_REQUESTED", "CUSTOMER_CLAIMED_PAID", "PAYMENT_REJECTED"].includes(
          bill.billStatus
        ) && (
          <aside className="fixed top-20 left-1/2 -translate-x-1/2 z-40 w-[min(400px,90vw)]">
            <button
              type="button"
              onClick={() => setShowPaymentModal(true)}
              className="w-full p-3 px-4 rounded-2xl bg-primary text-on-primary shadow-lg flex items-center justify-between gap-3 animate-in slide-in-from-top-4 duration-300 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 text-left min-w-0">
                <div className="w-8 h-8 rounded-full bg-white/20 flex items-center justify-center shrink-0">
                  <Wallet className="w-4 h-4 text-white" />
                </div>
                <div className="min-w-0 truncate">
                  <p className="font-bold text-xs uppercase tracking-wider truncate">
                    {bill.billStatus === "CUSTOMER_CLAIMED_PAID"
                      ? "Payment Submitted · Awaiting Staff"
                      : bill.billStatus === "PAYMENT_REJECTED"
                      ? "Payment Notice · Action Needed"
                      : "Bill Ready – Pay Now"}
                  </p>
                  <p className="text-[11px] opacity-90 truncate">
                    Table {table.tableNumber} ·{" "}
                    {formatMoney(
                      restaurant.currencySymbol,
                      bill.totalAmount,
                      restaurant.currency
                    )}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 font-bold text-xs bg-white text-primary px-3 py-1.5 rounded-full shrink-0 shadow-xs">
                <span>
                  {bill.billStatus === "CUSTOMER_CLAIMED_PAID"
                    ? "View"
                    : "Pay UPI"}
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </button>
          </aside>
        )}

      {/* Sticky Floating Table Order Pill */}
      {cartCount > 0 && (
        <aside className="fixed bottom-24 inset-x-4 lg:hidden z-40">
          <div className="w-full max-w-md mx-auto p-1.5 pl-3.5 bg-surface-container-lowest/95 backdrop-blur-xl rounded-full shadow-[0_8px_32px_-4px_rgba(26,23,21,0.12),0_2px_8px_-1px_rgba(26,23,21,0.06)] flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="flex items-center gap-2.5 flex-1 min-w-0 text-left cursor-pointer"
            >
              <div className="relative w-9 h-9 rounded-full bg-primary-container flex items-center justify-center text-on-primary-container shadow-xs shrink-0">
                <ShoppingBag className="w-4 h-4" />
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm flex items-center justify-center font-bold">
                  {cartCount}
                </span>
              </div>
              <div className="flex flex-col min-w-0">
                <div className="flex items-center gap-1">
                  <span className="font-label-md text-on-surface font-semibold">
                    Table Order
                  </span>
                  <span className="font-label-sm text-secondary font-medium">
                    · Table {table.tableNumber}
                  </span>
                </div>
                <span className="font-body-sm text-on-surface-variant truncate">
                  {cartCount} {cartCount === 1 ? "item" : "items"} ready to send
                </span>
              </div>
            </button>
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label-md active:scale-95 transition-all shadow-sm shrink-0 cursor-pointer"
            >
              <span className="font-bold tabular-nums">
                {formatMoney(
                  restaurant.currencySymbol,
                  cartTotal,
                  restaurant.currency
                )}
              </span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </aside>
      )}

      {/* Fixed Bottom Navigation */}
      <nav className="fixed bottom-0 inset-x-0 z-40 pb-safe bg-surface/90 backdrop-blur-xl shadow-[0_-4px_20px_rgba(28,28,25,0.05)] lg:hidden">
        <div className="max-w-lg mx-auto flex justify-around items-center h-20 px-space-xs">
          {[
            { id: "menu" as const, label: "Menu", icon: UtensilsCrossed },
            {
              id: "kitchen-live" as const,
              label: "Kitchen Live",
              icon: Flame,
              badge: activeOrdersCount,
            },
            { id: "cellar" as const, label: "Cellar", icon: Wine },
            {
              id: "service" as const,
              label: "Service",
              icon: BellRing,
              badge:
                bill &&
                [
                  "PAYMENT_REQUESTED",
                  "CUSTOMER_CLAIMED_PAID",
                  "PAYMENT_REJECTED",
                ].includes(bill.billStatus)
                  ? 1
                  : undefined,
            },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => setActiveTab(tab.id)}
                className={`flex flex-col items-center justify-center gap-1 min-w-[64px] min-h-[44px] py-1 transition-colors relative cursor-pointer ${
                  isActive
                    ? "text-primary font-semibold"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                <span className="relative flex items-center justify-center">
                  <Icon className="w-5 h-5" />
                  {tab.badge && tab.badge > 0 ? (
                    <span className="absolute -top-1.5 -right-2.5 w-4 h-4 rounded-full bg-primary text-on-primary font-label-sm flex items-center justify-center animate-pulse">
                      {tab.badge}
                    </span>
                  ) : null}
                </span>
                <span className="font-label-md">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modals / Slide-Up Sheets */}
      <DishDetailSheet
        dish={selectedDish}
        editingEntry={editingCartEntry}
        currency={restaurant.currency}
        currencySymbol={restaurant.currencySymbol}
        settings={settings}
        onClose={() => {
          setSelectedDish(null);
          setEditingCartEntry(null);
        }}
        onAddToCart={handleAddToCart}
      />

      <CartSheet
        open={cartOpen}
        items={cart}
        restaurant={restaurant}
        table={table}
        settings={settings}
        submitting={submittingOrder}
        orderingEnabled={!orderingUnavailable}
        orderError={orderError}
        onClose={() => setCartOpen(false)}
        onUpdateQty={handleUpdateCartQty}
        onRemoveItem={handleRemoveCartItem}
        onEditItem={(entry) => {
          setCartOpen(false);
          setEditingCartEntry(entry);
          setSelectedDish(entry.menuItem);
        }}
        onSubmitOrder={handleSubmitOrder}
      />

      {/* Full-Screen Bill & Manual UPI Payment Modal */}
      {showPaymentModal && bill && bill.billStatus !== "CANCELLED" && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
          <div className="w-full max-w-[960px] bg-surface min-h-[85vh] max-h-[92vh] sm:min-h-0 rounded-t-3xl sm:rounded-3xl p-4 sm:p-6 lg:p-8 overflow-y-auto shadow-2xl relative">
            <ManualPaymentSection
              bill={bill}
              restaurant={restaurant}
              table={table}
              settings={settings}
              guestSessionId={guestSessionId}
              serverTimeOffsetMs={serverTimeOffsetMs}
              existingFeedback={feedback}
              onBillUpdated={(updated) => setBill(updated)}
              onFeedbackSubmitted={(fb) => {
                setFeedback(fb);
              }}
              onServiceAction={handleServiceAction}
              onClose={() => setShowPaymentModal(false)}
            />
          </div>
        </div>
      )}
    </div>
  );
}
