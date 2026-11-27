"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  ChevronRight,
  Clock,
  Droplets,
  Headset,
  MapPin,
  Mic,
  Moon,
  Phone,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
  Sparkles,
  Sun,
  Trees,
  UtensilsCrossed,
  Wifi,
  Wine,
} from "lucide-react";
import { getPusherClient, pusherChannels } from "@/lib/pusher-client";
import { computeThemeStyleVars } from "@/lib/theme-presets";
import type {
  MenuCategoryDTO,
  MenuItemDTO,
  OrderDTO,
  RestaurantDTO,
  RestaurantSettingsDTO,
  ServiceRequestDTO,
  TableDTO,
} from "@/types/platform";
import { CartSheet } from "./CartSheet";
import { DishDetailSheet, type CartItemInput } from "./DishDetailSheet";

interface CustomerExperienceProps {
  initialRestaurant: RestaurantDTO;
  initialSettings: RestaurantSettingsDTO | null;
  initialTable: TableDTO;
  initialCategories: MenuCategoryDTO[];
  initialItems: MenuItemDTO[];
}

type BottomTab = "menu" | "kitchen-live" | "cellar" | "service";

const STATUS_STEPS = [
  { key: "pending", label: "Order Sent" },
  { key: "accepted", label: "Host Accepted" },
  { key: "preparing", label: "Kitchen Firing" },
  { key: "ready", label: "Ready for Table" },
  { key: "served", label: "Served" },
];

export function CustomerExperience({
  initialRestaurant,
  initialSettings,
  initialTable,
  initialCategories,
  initialItems,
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
  const [editingCartEntry, setEditingCartEntry] = useState<CartItemInput | null>(null);
  const [cartOpen, setCartOpen] = useState(false);
  const [cart, setCart] = useState<CartItemInput[]>([]);
  const [cartHydrated, setCartHydrated] = useState(false);
  const [submittingOrder, setSubmittingOrder] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [lastPlacedOrder, setLastPlacedOrder] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [guestSessionId, setGuestSessionId] = useState<string>("");
  const [sessionClosed, setSessionClosed] = useState(false);
  const [startingSession, setStartingSession] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [coverFailed, setCoverFailed] = useState(false);
  const [failedDishImages, setFailedDishImages] = useState<Record<string, boolean>>({});
  const submittingRef = useRef(false);
  const idempotencyKeyRef = useRef<string | null>(null);

  // Bill view only. Payment is always confirmed by staff, never by the guest's browser.
  const [billTipPercent, setBillTipPercent] = useState(15);
  const [splitCount, setSplitCount] = useState(1);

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
        const sidQuery = sid ? `&guestSessionId=${encodeURIComponent(sid)}` : "";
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
              } catch {}
            }
          }
          setGuestSessionId(activeSid);
          setSessionClosed(false);
          setCartHydrated(true);
          void refreshOrders(activeSid);
        }
      } catch {
        const fallbackSid =
          storedSid || `guest-${Math.random().toString(36).slice(2, 10)}`;
        if (!cancelled) {
          window.localStorage.setItem(guestStorageKey, fallbackSid);
          setGuestSessionId(fallbackSid);
          setCartHydrated(true);
          void refreshOrders(fallbackSid);
        }
      }
    }

    void initSession();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRestaurant.slug, initialTable.tableNumber, initialTable.qrToken, guestStorageKey]);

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

  // Fallback when websocket is blocked or drops: poll order status updates.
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

    const tableChannelName = pusherChannels.table(initialRestaurant._id, initialTable._id);
    const publicChannelName = pusherChannels.public(initialRestaurant._id);

    const tableChannel = pusher.subscribe(tableChannelName);
    const publicChannel = pusher.subscribe(publicChannelName);

    const handleOrderUpdated = (updatedOrder: OrderDTO) => {
      setOrders((prev) => {
        const exists = prev.some((o) => o._id === updatedOrder._id);
        if (exists) {
          return prev.map((o) => (o._id === updatedOrder._id ? updatedOrder : o));
        }
        return [updatedOrder, ...prev];
      });
      if (updatedOrder.status === "accepted") {
        showToast(`${updatedOrder.orderNumber} accepted by kitchen`);
      } else if (updatedOrder.status === "preparing") {
        showToast(`${updatedOrder.orderNumber} is now firing`);
      } else if (updatedOrder.status === "ready") {
        showToast(`${updatedOrder.orderNumber} is ready! Runner on the way`);
      } else if (updatedOrder.status === "served") {
        showToast(`${updatedOrder.orderNumber} served at ${table.label}`);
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
    };

    const handleMenuUpdated = () => {
      refreshMenu();
    };

    const handleServiceUpdated = () => {
      refreshOrders();
    };

    tableChannel.bind("order:updated", handleOrderUpdated);
    tableChannel.bind("service:updated", handleServiceUpdated);
    publicChannel.bind("settings:updated", handleSettingsUpdated);
    publicChannel.bind("menu:updated", handleMenuUpdated);

    return () => {
      tableChannel.unbind_all();
      publicChannel.unbind_all();
      pusher.unsubscribe(tableChannelName);
      pusher.unsubscribe(publicChannelName);
    };
  }, [initialRestaurant._id, initialTable._id, table.label, refreshMenu, refreshOrders, showToast]);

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
        setServiceRequests((prev) => [data.serviceRequest, ...prev]);
        showToast(toastText);
      } else {
        const err = await res.json();
        if (res.status === 403 && String(err.error || "").toLowerCase().includes("session")) {
          setSessionClosed(true);
        }
        showToast(err.error || "Unable to send request");
      }
    } catch {
      showToast("Connection error sending request");
    }
  };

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
        ? `Updated ${entry.menuItem.name} in Order`
        : `${entry.menuItem.name} (${restaurant.currencySymbol}${entry.unitTotal.toFixed(
            2
          )}) added to Order`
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
      showToast(`Order ${data.order.orderNumber} sent to restaurant & kitchen!`);
    } catch {
      const msg = "Network error placing order. Please retry.";
      setOrderError(msg);
      showToast(msg);
    } finally {
      submittingRef.current = false;
      setSubmittingOrder(false);
    }
  };

  const filteredItems = useMemo(() => {
    return items.filter((item) => {
      if (selectedCategoryId !== "all" && item.categoryId !== selectedCategoryId) {
        return false;
      }
      if (dietaryFilter) {
        const lowerTags = item.dietaryTags.map((t) => t.toLowerCase());
        if (dietaryFilter === "vegetarian") {
          if (!item.isVeg && !lowerTags.includes("vegetarian")) return false;
        } else if (!lowerTags.includes(dietaryFilter.toLowerCase())) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${item.name} ${item.description} ${item.originBadge || ""} ${
          item.pairingNote || ""
        }`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [items, selectedCategoryId, dietaryFilter, searchQuery]);

  const spotlightDish = useMemo(() => {
    if (selectedCategoryId !== "all" || searchQuery.trim() || dietaryFilter) {
      return null;
    }
    return items.find((i) => i.isSpotlight) ?? null;
  }, [items, selectedCategoryId, searchQuery, dietaryFilter]);

  const cellarItems = useMemo(() => {
    const cellarCat = categories.find((c) =>
      c.name.toLowerCase().includes("cellar")
    );
    if (!cellarCat) return items.filter((i) => i.station === "bar");
    return items.filter(
      (i) => i.categoryId === cellarCat._id || i.station === "bar"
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
  const unpaidSubtotal = unpaidOrders.reduce((s, o) => s + o.subtotal, 0);
  const unpaidTax = unpaidOrders.reduce((s, o) => s + o.taxAmount, 0);
  const unpaidServiceCharge = unpaidOrders.reduce((s, o) => s + (o.serviceCharge || 0), 0);
  const unpaidTip =
    unpaidSubtotal *
    ((settings?.enableGratuity !== false ? billTipPercent : 0) / 100);
  const unpaidTotal = unpaidSubtotal + unpaidTax + unpaidServiceCharge + unpaidTip;

  const themeVars = computeThemeStyleVars(settings, darkMode);
  const coverImage = restaurant.coverImageUrl || restaurant.heroImageUrl;

  const cardRounding =
    settings?.cardRadius === "sharp"
      ? "rounded-sm"
      : settings?.cardRadius === "pill"
      ? "rounded-2xl"
      : "rounded-xl";

  return (
    <div
      style={themeVars as React.CSSProperties}
      className={`${
        darkMode ? "dark" : ""
      } bg-surface font-body-md text-on-surface flex flex-col min-h-screen overflow-x-hidden transition-colors duration-300`}
    >
      {/* Fixed Top Bar */}
      <header className="fixed top-0 left-0 right-0 z-40 pt-safe bg-surface/85 backdrop-blur-xl border-b border-outline-variant/40 shadow-[0_1px_12px_rgba(29,27,21,0.04)]">
        <div className="max-w-lg mx-auto h-20 px-gutter flex items-center justify-between gap-2">
          <div className="flex flex-col justify-center min-w-0">
            <div className="flex items-center gap-2">
              {settings?.headerMode !== "wordmark" &&
                (restaurant.logoUrl && !logoFailed ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={restaurant.logoUrl}
                    alt={restaurant.name}
                    onError={() => setLogoFailed(true)}
                    className="w-7 h-7 rounded-md object-cover shrink-0 border border-outline-variant/40"
                  />
                ) : (
                  <span className="w-7 h-7 rounded-md bg-primary-container text-on-primary-container flex items-center justify-center font-headline-sm text-xs shrink-0">
                    {restaurant.monogram}
                  </span>
                ))}
              <span className="font-headline-sm text-headline-sm text-on-surface tracking-tight truncate">
                {restaurant.name}
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse shrink-0" />
              <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant truncate">
                Table {table.tableNumber}
                {table.label && table.label !== `Table ${table.tableNumber}`
                  ? ` (${table.label})`
                  : ""}{" "}
                • {table.zone}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {settings?.enableWaiterBeacon !== false && (
              <button
                type="button"
                aria-label="Call Waiter"
                onClick={() =>
                  handleServiceAction(
                    "waiter",
                    `${table.label} • ${table.zone} requested Waiter assistance`,
                    `Attendant requested for ${table.label}`
                  )
                }
                className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container hover:bg-surface-container-high transition-colors text-primary border border-outline-variant/40"
              >
                <BellRing className="w-4 h-4" />
              </button>
            )}
            <button
              type="button"
              aria-label="Toggle Evening Dark Mode"
              onClick={() => setDarkMode((d) => !d)}
              className="w-10 h-10 flex items-center justify-center rounded-full bg-surface-container hover:bg-surface-container-high transition-colors text-on-surface border border-outline-variant/40"
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
            <img
              alt="Guest"
              src="/images/stitch/guest-avatar.jpg"
              className="w-8 h-8 rounded-full object-cover ml-0.5 ring-1 ring-primary/40"
            />
          </div>
        </div>
      </header>

      {/* Floating Toast Notification */}
      {toastMsg && (
        <div className="fixed top-24 left-1/2 -translate-x-1/2 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
          <div className="bg-inverse-surface text-inverse-on-surface px-4 py-2.5 rounded-full shadow-lg flex items-center gap-2 border border-outline-variant/40 whitespace-nowrap">
            <CheckCircle2 className="w-4 h-4 text-tertiary" />
            <span className="font-label-md text-label-md">{toastMsg}</span>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex flex-col w-full max-w-lg mx-auto pt-24 pb-36 px-margin gap-space-lg">
        {sessionClosed && (
          <section className="w-full rounded-2xl border border-error/50 bg-error-container/70 text-on-error-container p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">Table {table.tableNumber} Session Ended</p>
                <p className="opacity-90 mt-0.5">
                  Your previous session was closed. Start a new session to place fresh orders.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={handleStartNewSession}
              disabled={startingSession}
              className="px-4 py-2 rounded-full bg-primary text-on-primary font-label-md text-label-md shrink-0 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${startingSession ? "animate-spin" : ""}`} />
              {startingSession ? "Starting…" : "Start New Session"}
            </button>
          </section>
        )}

        {!restaurant.isOpen && (
          <section className="w-full rounded-2xl border border-outline-variant bg-error-container/50 text-on-error-container p-3.5 flex items-center gap-2.5 text-xs font-medium">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Ordering is temporarily paused by {restaurant.name}. You may still browse the menu.
            </span>
          </section>
        )}

        {activeTab === "menu" && (
          <>
            {/* Welcome, Cover Banner & Restaurant Hospitality Info */}
            <section
              className={`w-full bg-surface-container-low ${cardRounding} shadow-sm relative overflow-hidden border border-outline-variant/40`}
            >
              {coverImage && !coverFailed && (
                <div className="relative w-full h-36 bg-surface-container overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={coverImage}
                    alt={restaurant.name}
                    onError={() => setCoverFailed(true)}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/25 to-transparent" />
                  <div className="absolute bottom-2.5 left-4 right-4 flex items-end justify-between text-white">
                    <div>
                      <p className="text-[11px] uppercase tracking-wider text-white/80 font-semibold">
                        {restaurant.cuisineType}
                      </p>
                      <p className="font-headline-sm text-base font-bold leading-tight">
                        {restaurant.heroTitle || restaurant.name}
                      </p>
                    </div>
                    <span className="px-2.5 py-0.5 rounded-full bg-black/50 backdrop-blur-xs text-[11px] font-semibold">
                      Table {table.tableNumber}
                    </span>
                  </div>
                </div>
              )}

              <div className="p-space-md">
                <div className="flex items-start justify-between relative z-10">
                  <div className="flex flex-col gap-1 pr-2">
                    <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary flex items-center gap-1.5 font-bold">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
                      {darkMode
                        ? "Evening Service • Direct Table Ordering"
                        : `${restaurant.activeServiceSession || "Live Service"} • Table ${table.tableNumber}`}
                    </span>
                    <h1 className="font-headline-sm text-headline-sm text-on-surface">
                      Welcome to {restaurant.name}
                    </h1>
                    <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed mt-0.5">
                      {restaurant.subtitle || `${table.zone} • Tap any item to customize & order directly to your table.`}
                    </p>
                    {(restaurant.address || restaurant.phone) && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-on-surface-variant mt-1">
                        {restaurant.address && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3 text-primary shrink-0" />
                            <span className="truncate max-w-[230px]">{restaurant.address}</span>
                          </span>
                        )}
                        {restaurant.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="w-3 h-3 text-primary shrink-0" />
                            <span>{restaurant.phone}</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  <div className="w-10 h-10 rounded-full bg-surface-container border border-outline-variant/40 flex items-center justify-center text-primary shrink-0">
                    <Trees className="w-5 h-5" />
                  </div>
                </div>

                {/* Quick Table Service Action Pills */}
                <div className="flex items-center gap-space-xs mt-space-md overflow-x-auto no-scrollbar pt-1">
                  <button
                    type="button"
                    onClick={() =>
                      handleServiceAction(
                        "waiter",
                        `Table ${table.tableNumber} • ${table.zone} requested Waiter assistance`,
                        `Attendant requested for Table ${table.tableNumber}`
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-surface-container hover:bg-surface-container-high border border-outline-variant/40 text-on-surface transition-all active:scale-95 shrink-0 shadow-xs cursor-pointer"
                  >
                    <BellRing className="w-4 h-4 text-primary" />
                    <span className="font-label-md text-label-md">Call Waiter</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleServiceAction(
                        "water",
                        `Table ${table.tableNumber} • Water refill requested`,
                        "Water service requested"
                      )
                    }
                    className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-surface-container hover:bg-surface-container-high border border-outline-variant/40 text-on-surface transition-all active:scale-95 shrink-0 shadow-xs cursor-pointer"
                  >
                    <Droplets className="w-4 h-4 text-tertiary" />
                    <span className="font-label-md text-label-md">Table Water</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      handleServiceAction(
                        "bill",
                        `Table ${table.tableNumber} • ${table.zone} requested check & terminal`,
                        `Bill prepared for Table ${table.tableNumber}`
                      );
                      setActiveTab("service");
                    }}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-surface-container hover:bg-surface-container-high border border-outline-variant/40 text-on-surface transition-all active:scale-95 shrink-0 shadow-xs cursor-pointer"
                  >
                    <ReceiptText className="w-4 h-4 text-on-surface-variant" />
                    <span className="font-label-md text-label-md">Request Bill</span>
                  </button>
                </div>
              </div>
            </section>

            {/* Live Search & Course Taxonomy */}
            <section className="flex flex-col gap-space-sm w-full">
              <div className="relative w-full">
                <Search className="w-4 h-4 absolute left-4 top-1/2 -translate-y-1/2 text-on-surface-variant" />
                <input
                  id="menu-search-input"
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search truffles, wild sea urchin, cellar..."
                  className="w-full h-12 pl-11 pr-11 bg-surface-container-lowest border border-outline-variant/50 rounded-full font-body-sm text-body-sm text-on-surface placeholder:text-on-surface-variant/60 shadow-sm focus:outline-none focus:border-primary transition-all"
                />
                <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-on-surface-variant/70">
                  <Mic className="w-4 h-4" />
                </span>
              </div>

              {/* Category Pills Navigation */}
              <div className="flex items-center gap-space-xs overflow-x-auto no-scrollbar py-1">
                <button
                  type="button"
                  onClick={() => setSelectedCategoryId("all")}
                  className={`px-4 py-2 rounded-full font-label-md text-label-md shrink-0 whitespace-nowrap transition-all ${
                    selectedCategoryId === "all"
                      ? "bg-primary text-on-primary shadow-sm"
                      : "bg-surface-container-low border border-outline-variant/40 text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  All Courses ({items.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat._id}
                    type="button"
                    onClick={() => setSelectedCategoryId(cat._id)}
                    className={`px-4 py-2 rounded-full font-label-md text-label-md shrink-0 whitespace-nowrap transition-all ${
                      selectedCategoryId === cat._id
                        ? "bg-primary text-on-primary shadow-sm"
                        : "bg-surface-container-low border border-outline-variant/40 text-on-surface-variant hover:text-on-surface"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>

              {/* Dietary Filter Sub-bar */}
              {settings?.enableDietaryFilter !== false && (
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  <span className="font-label-sm text-label-sm text-on-surface-variant uppercase tracking-wider pr-1 shrink-0">
                    Dietary:
                  </span>
                  {[
                    { key: "vegetarian", label: "Vegetarian" },
                    { key: "gluten-free", label: "Gluten-Free Friendly" },
                    { key: "nut-free", label: "Nut-Free" },
                    { key: "organic", label: "Organic Provenance" },
                  ].map((chip) => {
                    const active = dietaryFilter === chip.key;
                    return (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() =>
                          setDietaryFilter(active ? null : chip.key)
                        }
                        className={`px-2.5 py-1 rounded-full font-label-sm text-label-sm flex items-center gap-1.5 shrink-0 transition-all border ${
                          active
                            ? "bg-tertiary-container/30 border-tertiary/50 text-tertiary"
                            : "bg-surface-container border-outline-variant/40 text-on-surface-variant hover:text-on-surface"
                        }`}
                      >
                        {active && (
                          <span className="w-1.5 h-1.5 rounded-full bg-tertiary" />
                        )}
                        {chip.label}
                      </button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Featured Spotlight: Chef's Selection Signature */}
            {spotlightDish && (
              <section className="w-full flex flex-col gap-space-xs">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-primary" />
                    <span className="font-headline-sm text-headline-sm text-on-surface">
                      Chef&apos;s Spotlight
                    </span>
                  </div>
                  <span className="font-label-sm text-label-sm text-primary uppercase tracking-wider font-semibold">
                    Tasting Highlight
                  </span>
                </div>

                <div
                  onClick={() => setSelectedDish(spotlightDish)}
                  className={`w-full bg-surface-container-lowest border border-outline-variant/40 ${cardRounding} overflow-hidden shadow-sm flex flex-col group transition-all cursor-pointer`}
                >
                  <div className="relative w-full h-52 overflow-hidden bg-surface-container">
                    <img
                      src={spotlightDish.imageUrl}
                      alt={spotlightDish.name}
                      className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                    <div className="absolute top-3 left-3 flex gap-1.5 items-center">
                      <span className="px-3 py-1 rounded-full bg-primary text-on-primary font-label-sm text-label-sm uppercase tracking-wider font-bold shadow-md">
                        Signature Dish
                      </span>
                      {spotlightDish.originBadge && (
                        <span className="px-2.5 py-1 rounded-full bg-surface-bright/90 backdrop-blur-md text-on-surface font-label-sm text-label-sm font-semibold">
                          {spotlightDish.originBadge}
                        </span>
                      )}
                    </div>
                    <div className="absolute bottom-3 right-3 px-3 py-1 rounded-full bg-surface-bright/90 backdrop-blur-md text-primary font-label-lg text-label-lg font-bold shadow-sm">
                      {restaurant.currencySymbol}
                      {spotlightDish.price.toFixed(2)}
                    </div>
                  </div>
                  <div className="p-space-md flex flex-col gap-space-xs">
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-headline-sm text-headline-sm text-on-surface">
                        {spotlightDish.name}
                      </h2>
                    </div>
                    <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
                      {spotlightDish.description}
                    </p>
                    <div className="flex items-center justify-between pt-space-xs mt-1 gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`px-2 py-0.5 rounded-full font-label-sm text-label-sm font-semibold ${
                            spotlightDish.isVeg
                              ? "bg-tertiary-container/20 text-tertiary"
                              : "bg-primary-fixed text-on-primary-fixed"
                          }`}
                        >
                          {spotlightDish.isVeg ? "Vegetarian" : "Non-Veg"}
                        </span>
                        {settings?.enableSommelierPairings !== false &&
                          spotlightDish.pairingNote && (
                            <span className="font-body-sm text-on-surface-variant/80 italic text-xs">
                              Pairing: {spotlightDish.pairingNote}
                            </span>
                          )}
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQuickAddDish(spotlightDish);
                        }}
                        className="px-4 py-2 rounded-full bg-primary-container hover:bg-primary text-on-primary font-label-md text-label-md flex items-center gap-1.5 shadow-sm active:scale-95 transition-all shrink-0"
                      >
                        <Plus className="w-4 h-4" />
                        <span>Add Course</span>
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* Category Feeds */}
            {categories
              .filter(
                (cat) =>
                  selectedCategoryId === "all" || cat._id === selectedCategoryId
              )
              .map((cat) => {
                const catItems = filteredItems.filter(
                  (i) =>
                    i.categoryId === cat._id &&
                    (!spotlightDish || i._id !== spotlightDish._id)
                );
                if (catItems.length === 0) return null;

                return (
                  <section
                    key={cat._id}
                    className="flex flex-col gap-space-sm w-full"
                  >
                    <div className="flex items-baseline justify-between">
                      <div>
                        <h3 className="font-headline-md text-headline-md text-on-surface">
                          {cat.name}
                        </h3>
                        {cat.subtitle && (
                          <p className="font-body-sm text-body-sm text-on-surface-variant">
                            {cat.subtitle}
                          </p>
                        )}
                      </div>
                      <span className="font-label-sm text-label-sm text-on-surface-variant shrink-0">
                        {catItems.length} Selections
                      </span>
                    </div>

                    <div className="flex flex-col gap-space-sm">
                      {catItems.map((dish) => (
                        <article
                          key={dish._id}
                          onClick={() => setSelectedDish(dish)}
                          className={`bg-surface-container-lowest border border-outline-variant/40 ${cardRounding} p-space-sm flex gap-space-sm shadow-sm relative overflow-hidden cursor-pointer hover:shadow-md transition-all ${
                            !dish.isAvailable ? "opacity-60" : ""
                          }`}
                        >
                          <div className="w-28 h-28 rounded-lg overflow-hidden shrink-0 bg-surface-container relative flex items-center justify-center">
                            {dish.imageUrl && !failedDishImages[dish._id] ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={dish.imageUrl}
                                alt={dish.name}
                                onError={() =>
                                  setFailedDishImages((prev) => ({
                                    ...prev,
                                    [dish._id]: true,
                                  }))
                                }
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <UtensilsCrossed className="w-7 h-7 text-on-surface-variant/40" />
                            )}
                            {/* Veg / Non-Veg Indicator */}
                            <span
                              title={dish.isVeg ? "Vegetarian" : "Non-Vegetarian"}
                              className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 rounded bg-surface-bright/95 backdrop-blur-xs font-label-sm text-[10px] font-bold flex items-center gap-1 shadow-xs border border-outline-variant/40"
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  dish.isVeg ? "bg-tertiary" : "bg-primary-container"
                                }`}
                              />
                              <span
                                className={
                                  dish.isVeg ? "text-tertiary" : "text-primary"
                                }
                              >
                                {dish.isVeg ? "V" : "NV"}
                              </span>
                            </span>
                          </div>

                          <div className="flex flex-col justify-between flex-1 min-w-0">
                            <div>
                              <div className="flex items-start justify-between gap-2">
                                <h4 className="font-headline-sm text-[17px] leading-snug text-on-surface line-clamp-1">
                                  {dish.name}
                                </h4>
                                <span className="font-label-lg text-label-lg font-bold text-primary shrink-0">
                                  {restaurant.currencySymbol}
                                  {dish.price.toFixed(2)}
                                </span>
                              </div>
                              <p className="font-body-sm text-body-sm text-on-surface-variant line-clamp-2 mt-1">
                                {dish.description}
                              </p>
                            </div>

                            <div className="flex items-center justify-between mt-2">
                              <span
                                className={`font-label-sm text-label-sm font-medium ${
                                  !dish.isAvailable
                                    ? "text-error"
                                    : dish.highlightNote?.includes("Gluten")
                                    ? "text-tertiary"
                                    : dish.highlightNote?.includes("Cellar")
                                    ? "text-primary"
                                    : "text-on-surface-variant/80"
                                }`}
                              >
                                {!dish.isAvailable
                                  ? "Sold Out"
                                  : dish.highlightNote ||
                                    (dish.dietaryTags.includes("gluten-free")
                                      ? "Gluten-Free"
                                      : `${dish.prepTimeMins}m prep`)}
                              </span>
                              <button
                                type="button"
                                disabled={!dish.isAvailable}
                                aria-label={`Add ${dish.name}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleQuickAddDish(dish);
                                }}
                                className="w-8 h-8 rounded-full bg-surface-container border border-outline-variant/40 hover:bg-primary hover:text-on-primary text-primary flex items-center justify-center transition-colors shadow-sm active:scale-95 disabled:opacity-40"
                              >
                                <Plus className="w-4 h-4" />
                              </button>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  </section>
                );
              })}

            {filteredItems.length === 0 && (
              <div className="py-10 text-center bg-surface-container-low rounded-xl p-6">
                <p className="font-headline-sm text-headline-sm text-on-surface">
                  No matching courses found
                </p>
                <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                  Try clearing your dietary filters or search terms.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSelectedCategoryId("all");
                    setDietaryFilter(null);
                  }}
                  className="mt-3 px-4 py-2 rounded-full bg-primary text-on-primary font-label-md text-label-md"
                >
                  Reset Menu View
                </button>
              </div>
            )}

            {/* Sommelier Wine Note Delight Card */}
            {settings?.enableSommelierPairings !== false &&
              Boolean(restaurant.sommelierQuote?.trim()) && (
              <section
                className={`w-full bg-surface-container-high border border-outline-variant/40 ${cardRounding} p-space-md shadow-sm relative flex flex-col gap-2`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Wine className="w-4 h-4 text-primary" />
                    <span className="font-label-md text-label-md uppercase tracking-wider text-on-surface-variant font-bold">
                      Sommelier Pairing Note
                    </span>
                  </div>
                  <span className="text-xs text-on-surface-variant">
                    {restaurant.sommelierCurator}
                  </span>
                </div>
                <p className="font-headline-sm text-headline-sm text-on-surface italic font-normal">
                  “{restaurant.sommelierQuote}”
                </p>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-outline-variant/40">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-tertiary" />
                    <span className="font-body-sm text-body-sm text-on-surface">
                      {restaurant.sommelierName}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      handleServiceAction(
                        "sommelier",
                        `${table.label} • Wine Pairing consultation requested`,
                        `Sommelier requested at ${table.label}`
                      )
                    }
                    className="font-label-md text-label-md text-primary font-semibold flex items-center gap-0.5"
                  >
                    Request Pairing <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </section>
            )}

            {/* Immediate Table Care Card */}
            <section
              className={`w-full bg-surface-container-lowest border border-outline-variant/40 ${cardRounding} p-space-md shadow-sm flex items-center justify-between gap-3`}
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-on-primary-fixed shrink-0">
                  <Headset className="w-5 h-5" />
                </div>
                <div>
                  <p className="font-label-lg text-label-lg text-on-surface font-semibold">
                    Immediate Table Care
                  </p>
                  <p className="font-body-sm text-body-sm text-on-surface-variant">
                    Tap to notify your indoor host in real-time
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  handleServiceAction(
                    "waiter",
                    `${table.label} • Immediate Table Care requested`,
                    `Staff dispatched to ${table.label}`
                  )
                }
                className="px-3.5 py-2 rounded-full bg-surface-container hover:bg-surface-container-high border border-outline-variant/40 text-on-surface font-label-md text-label-md transition-all active:scale-95 shrink-0"
              >
                Notify
              </button>
            </section>
          </>
        )}

        {/* TAB 2: KITCHEN LIVE (Order Confirmation, Real-Time Prep & Order History) */}
        {activeTab === "kitchen-live" && (
          <section className="flex flex-col gap-space-md">
            {lastPlacedOrder && (
              <div className="rounded-2xl border border-tertiary/50 bg-tertiary-container/25 p-4 flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-tertiary shrink-0" />
                <div className="text-xs">
                  <p className="font-bold text-on-surface">
                    Order Confirmed ({lastPlacedOrder})
                  </p>
                  <p className="text-on-surface-variant mt-0.5">
                    Sent to {restaurant.name}&apos;s kitchen for Table {table.tableNumber}. Status updates automatically below.
                  </p>
                </div>
              </div>
            )}
            <div className="flex items-baseline justify-between">
              <div>
                <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary">
                  Real-Time Kitchen Telemetry
                </span>
                <h1 className="font-headline-md text-headline-md text-on-surface">
                  {table.label} Orders &amp; History
                </h1>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-surface-container text-xs font-semibold text-on-surface-variant">
                {orders.length} Orders
              </span>
            </div>

            {orders.length === 0 ? (
              <div className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-8 text-center flex flex-col items-center gap-3">
                <Clock className="w-8 h-8 text-primary" />
                <p className="font-headline-sm text-headline-sm text-on-surface">
                  No orders fired yet for {table.label}
                </p>
                <p className="font-body-sm text-body-sm text-on-surface-variant">
                  Browse the menu and add courses to begin your tasting service.
                </p>
                <button
                  type="button"
                  onClick={() => setActiveTab("menu")}
                  className="px-5 py-2.5 rounded-full bg-primary text-on-primary font-label-md text-label-md"
                >
                  Explore Menu
                </button>
              </div>
            ) : (
              orders.map((order) => {
                const activeIdx = STATUS_STEPS.findIndex(
                  (s) => s.key === order.status
                );
                const isRejected =
                  order.status === "rejected" || order.status === "cancelled";

                return (
                  <article
                    key={order._id}
                    className="bg-surface-container-lowest border border-outline-variant/40 rounded-2xl p-space-md shadow-sm flex flex-col gap-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-headline-sm text-headline-sm text-on-surface">
                            {order.orderNumber}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                              isRejected
                                ? "bg-error-container text-on-error-container"
                                : order.status === "ready" ||
                                  order.status === "served" ||
                                  order.status === "completed"
                                ? "bg-tertiary-container text-on-tertiary-container"
                                : "bg-primary-fixed text-on-primary-fixed"
                            }`}
                          >
                            {order.status.replace("_", " ")}
                          </span>
                        </div>
                        <p className="text-xs text-on-surface-variant mt-0.5">
                          Placed{" "}
                          {new Date(order.createdAt).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}{" "}
                          • Est. {order.estimatedPrepMins} mins
                        </p>
                      </div>
                      <span className="font-label-lg text-label-lg font-bold text-primary">
                        {restaurant.currencySymbol}
                        {order.totalAmount.toFixed(2)}
                      </span>
                    </div>

                    {isRejected ? (
                      <div className="p-3 rounded-xl bg-error-container/60 text-on-error-container text-xs">
                        Order declined: {order.rejectionReason || "Host requested modification"}
                      </div>
                    ) : (
                      <div className="grid grid-cols-5 gap-1 pt-1">
                        {STATUS_STEPS.map((step, idx) => {
                          const completed =
                            order.status === "completed" || idx <= activeIdx;
                          return (
                            <div
                              key={step.key}
                              className="flex flex-col items-center gap-1 text-center"
                            >
                              <div
                                className={`h-1.5 w-full rounded-full transition-all ${
                                  completed
                                    ? "bg-tertiary"
                                    : "bg-surface-container-high"
                                }`}
                              />
                              <span
                                className={`text-[10px] leading-tight ${
                                  completed
                                    ? "text-on-surface font-semibold"
                                    : "text-on-surface-variant/70"
                                }`}
                              >
                                {step.label}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {/* Line Items & Per-Dish Prep */}
                    <div className="border-t border-outline-variant/40 pt-2.5 flex flex-col gap-2">
                      {order.items.map((line, idx) => (
                        <div
                          key={`${order._id}-${idx}`}
                          className="flex items-start justify-between gap-2 text-sm"
                        >
                          <div className="min-w-0">
                            <p className="font-medium text-on-surface">
                              {line.quantity}x {line.name}
                            </p>
                            {line.selectedCustomizations.length > 0 && (
                              <p className="text-xs text-on-surface-variant">
                                {line.selectedCustomizations
                                  .map((c) => c.optionLabel)
                                  .join(" • ")}
                              </p>
                            )}
                            {line.specialInstructions && (
                              <p className="text-xs text-primary">
                                Note: {line.specialInstructions}
                              </p>
                            )}
                          </div>
                          <span className="text-[11px] font-semibold uppercase px-2 py-0.5 rounded bg-surface-container text-on-surface-variant shrink-0">
                            {line.itemStatus}
                          </span>
                        </div>
                      ))}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-outline-variant/40 text-xs text-on-surface-variant">
                      <span>
                        Payment:{" "}
                        <strong className="uppercase text-on-surface">
                          {order.paymentStatus.replace("_", " ")}
                        </strong>
                      </span>
                      {order.assignedChef && <span>{order.assignedChef}</span>}
                    </div>
                  </article>
                );
              })
            )}
          </section>
        )}

        {/* TAB 3: CELLAR RESERVE */}
        {activeTab === "cellar" && (
          <section className="flex flex-col gap-space-md">
            <div>
              <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary">
                Organic &amp; Biodynamic Selection
              </span>
              <h1 className="font-headline-md text-headline-md text-on-surface">
                The Cellar &amp; Pairings
              </h1>
              <p className="font-body-sm text-body-sm text-on-surface-variant mt-1">
                {restaurant.sommelierQuote}
              </p>
            </div>

            <button
              type="button"
              onClick={() =>
                handleServiceAction(
                  "sommelier",
                  `${table.label} • Patron requested Master Sommelier at table`,
                  `Sommelier notified for ${table.label}`
                )
              }
              className="w-full py-3 px-4 rounded-xl bg-surface-container-high border border-outline-variant/50 flex items-center justify-between text-on-surface"
            >
              <span className="flex items-center gap-2 font-label-md text-label-md">
                <Wine className="w-4 h-4 text-primary" />
                Summon Sommelier to {table.label}
              </span>
              <ChevronRight className="w-4 h-4 text-primary" />
            </button>

            <div className="flex flex-col gap-3">
              {cellarItems.map((wine) => (
                <article
                  key={wine._id}
                  onClick={() => setSelectedDish(wine)}
                  className="bg-surface-container-lowest border border-outline-variant/40 rounded-xl p-3 flex gap-3 shadow-sm cursor-pointer"
                >
                  <img
                    src={wine.imageUrl}
                    alt={wine.name}
                    className="w-20 h-20 rounded-lg object-cover shrink-0"
                  />
                  <div className="flex-1 min-w-0 flex flex-col justify-between">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <h4 className="font-headline-sm text-[17px] text-on-surface truncate">
                          {wine.name}
                        </h4>
                        <span className="font-label-lg text-label-lg font-bold text-primary shrink-0">
                          {restaurant.currencySymbol}
                          {wine.price.toFixed(2)}
                        </span>
                      </div>
                      <p className="text-xs text-on-surface-variant line-clamp-2 mt-0.5">
                        {wine.description}
                      </p>
                    </div>
                    <div className="flex items-center justify-between mt-2">
                      <span className="text-[11px] text-tertiary font-semibold">
                        {wine.originBadge || "Cellar Reserve"}
                      </span>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleQuickAddDish(wine);
                        }}
                        className="px-3 py-1 rounded-full bg-surface-container text-primary text-xs font-semibold hover:bg-primary hover:text-on-primary transition-colors"
                      >
                        + Add Bottle
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* TAB 4: TABLE SERVICE & FINAL BILL */}
        {activeTab === "service" && (
          <section className="flex flex-col gap-space-md">
            <div>
              <span className="font-label-sm text-label-sm uppercase tracking-widest text-primary">
                Hospitality Concierge
              </span>
              <h1 className="font-headline-md text-headline-md text-on-surface">
                Table Service &amp; Final Check
              </h1>
            </div>

            {/* Quick Service Grid */}
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() =>
                  handleServiceAction(
                    "waiter",
                    `${table.label} • Attendant requested`,
                    `Waiter dispatched to ${table.label}`
                  )
                }
                className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 flex flex-col items-start gap-2 shadow-xs hover:border-primary/50"
              >
                <BellRing className="w-5 h-5 text-primary" />
                <span className="font-label-md text-label-md text-on-surface">
                  Call Waiter
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  handleServiceAction(
                    "water",
                    `${table.label} • Mineral water refill requested`,
                    "Water service requested"
                  )
                }
                className="p-3.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 flex flex-col items-start gap-2 shadow-xs hover:border-tertiary/50"
              >
                <Droplets className="w-5 h-5 text-tertiary" />
                <span className="font-label-md text-label-md text-on-surface">
                  Table Water
                </span>
              </button>
            </div>

            {/* Guest Wi-Fi Card */}
            {settings?.includeWifiPasscode && (
              <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/40 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Wifi className="w-5 h-5 text-primary" />
                  <div>
                    <p className="font-label-md text-label-md text-on-surface">
                      Salon Wi-Fi: {settings.wifiSsid}
                    </p>
                    <p className="text-xs text-on-surface-variant">
                      Passcode: <span className="font-mono font-semibold">{settings.wifiPasscode}</span>
                    </p>
                  </div>
                </div>
              </div>
            )}

            {/* Active Table Bill & Checkout */}
            <div className="p-4 rounded-2xl bg-surface-container-lowest border border-outline-variant/50 shadow-sm flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h2 className="font-headline-sm text-headline-sm text-on-surface">
                  {table.label} Open Check
                </h2>
                <span className="text-xs font-semibold text-on-surface-variant">
                  {unpaidOrders.length} open ticket(s)
                </span>
              </div>

              {unpaidOrders.length === 0 ? (
                <div className="py-4 text-sm text-on-surface-variant">
                  No unpaid orders on this table.
                </div>
              ) : (
                <>
                  <div className="flex flex-col gap-1.5 text-sm border-b border-outline-variant/40 pb-3">
                    {unpaidOrders.map((o) => (
                      <div key={o._id} className="flex justify-between">
                        <span className="text-on-surface-variant">
                          {o.orderNumber} ({o.items.length} items)
                        </span>
                        <span className="font-medium">
                          {restaurant.currencySymbol}
                          {o.subtotal.toFixed(2)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {settings?.enableGratuity !== false && (
                    <div className="flex flex-col gap-1.5">
                      <span className="text-xs font-semibold text-on-surface-variant">
                        Select Gratuity
                      </span>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[0, 10, 15, 20].map((pct) => (
                          <button
                            key={pct}
                            type="button"
                            onClick={() => setBillTipPercent(pct)}
                            className={`py-1.5 rounded-lg text-xs font-semibold ${
                              billTipPercent === pct
                                ? "bg-primary text-on-primary"
                                : "bg-surface-container text-on-surface-variant"
                            }`}
                          >
                            {pct === 0 ? "0%" : `${pct}%`}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {settings?.enableSplitBill && (
                    <div className="flex items-center justify-between text-xs bg-surface-container-low p-2.5 rounded-xl">
                      <span className="font-semibold text-on-surface">
                        Split Check Equally
                      </span>
                      <div className="flex items-center gap-2">
                        {[1, 2, 3, 4].map((cnt) => (
                          <button
                            key={cnt}
                            type="button"
                            onClick={() => setSplitCount(cnt)}
                            className={`px-2.5 py-1 rounded-md font-bold ${
                              splitCount === cnt
                                ? "bg-primary text-on-primary"
                                : "bg-surface-container text-on-surface-variant"
                            }`}
                          >
                            {cnt}x
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="flex flex-col gap-1 text-sm pt-1">
                    <div className="flex justify-between text-on-surface-variant">
                      <span>Subtotal</span>
                      <span>
                        {restaurant.currencySymbol}
                        {unpaidSubtotal.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between text-on-surface-variant">
                      <span>Tax</span>
                      <span>
                        {restaurant.currencySymbol}
                        {unpaidTax.toFixed(2)}
                      </span>
                    </div>
                    {unpaidServiceCharge > 0 && (
                      <div className="flex justify-between text-on-surface-variant">
                        <span>Service Charge</span>
                        <span>
                          {restaurant.currencySymbol}
                          {unpaidServiceCharge.toFixed(2)}
                        </span>
                      </div>
                    )}
                    <div className="flex justify-between text-on-surface-variant">
                      <span>Gratuity</span>
                      <span>
                        {restaurant.currencySymbol}
                        {unpaidTip.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between font-bold text-base text-on-surface pt-1.5 border-t border-outline-variant/40">
                      <span>Total Due</span>
                      <span className="text-primary">
                        {restaurant.currencySymbol}
                        {unpaidTotal.toFixed(2)}
                      </span>
                    </div>
                    {splitCount > 1 && (
                      <div className="flex justify-between text-xs text-tertiary font-semibold">
                        <span>Per Guest ({splitCount} ways)</span>
                        <span>
                          {restaurant.currencySymbol}
                          {(unpaidTotal / splitCount).toFixed(2)}
                        </span>
                      </div>
                    )}
                  </div>

                  <div className="flex flex-col gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        handleServiceAction(
                          "bill",
                          `${table.label} • Requested the bill`,
                          `Staff notified. They will bring your bill to ${table.label}`
                        )
                      }
                      className="w-full py-3 rounded-full bg-primary-container hover:bg-primary text-on-primary font-label-lg text-label-lg font-semibold flex items-center justify-center gap-2 shadow-md cursor-pointer"
                    >
                      <ReceiptText className="w-4 h-4" />
                      Request Bill
                    </button>
                    <p className="text-xs text-on-surface-variant text-center">
                      Pay the staff at your table by cash, UPI or card.
                    </p>
                  </div>
                </>
              )}
            </div>

            {serviceRequests.length > 0 && (
              <div className="flex flex-col gap-2">
                <span className="font-label-sm text-label-sm uppercase tracking-wider text-on-surface-variant">
                  Active Host Requests
                </span>
                {serviceRequests.map((sr) => (
                  <div
                    key={sr._id}
                    className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/40 flex items-center justify-between text-xs"
                  >
                    <span className="text-on-surface font-medium">{sr.note}</span>
                    <span className="px-2 py-0.5 rounded-full bg-primary-fixed text-on-primary-fixed font-semibold uppercase">
                      {sr.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </main>

      {/* Fixed Bottom Navigation & Floating Order Review Pill (Exact Stitch Layout) */}
      <nav className="fixed bottom-0 left-0 right-0 z-40 pb-safe bg-surface/90 backdrop-blur-xl border-t border-outline-variant/40 shadow-[0_-4px_24px_rgba(29,27,21,0.06)] px-margin pt-space-xs">
        <div className="max-w-md mx-auto flex flex-col gap-space-xs mb-space-xs">
          {cartCount > 0 && (
            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="w-full h-14 bg-primary-container hover:bg-primary text-on-primary rounded-full px-space-md flex items-center justify-between shadow-[0_12px_32px_-4px_rgba(160,52,0,0.35)] transition-all active:scale-[0.99]"
            >
              <div className="flex items-center gap-space-sm">
                <span className="w-7 h-7 rounded-full bg-on-primary/20 flex items-center justify-center font-label-md text-label-md font-bold">
                  {cartCount}
                </span>
                <span className="font-label-lg text-label-lg tracking-wide">
                  Order Review
                </span>
              </div>
              <div className="flex items-center gap-space-xs">
                <span className="font-label-lg text-label-lg font-semibold">
                  {restaurant.currencySymbol}
                  {cartTotal.toFixed(2)}
                </span>
                <ArrowRight className="w-5 h-5" />
              </div>
            </button>
          )}

          <div className="flex items-center justify-around h-12">
            {[
              { id: "menu" as const, label: "Menu", icon: UtensilsCrossed },
              {
                id: "kitchen-live" as const,
                label: "Kitchen Live",
                icon: Clock,
                badge: activeOrdersCount,
              },
              { id: "cellar" as const, label: "Cellar", icon: Wine },
              { id: "service" as const, label: "Service", icon: BellRing },
            ].map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex items-center justify-center gap-1.5 h-11 px-3 rounded-full transition-colors relative ${
                    isActive
                      ? "text-primary font-semibold"
                      : "text-on-surface-variant hover:text-on-surface"
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="font-label-md text-label-md">{tab.label}</span>
                  {tab.badge && tab.badge > 0 ? (
                    <span className="px-1.5 py-0.2 rounded-full bg-primary text-on-primary text-[10px] font-bold">
                      {tab.badge}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      </nav>

      {/* Modals / Slide-Up Sheets */}
      <DishDetailSheet
        dish={selectedDish}
        editingEntry={editingCartEntry}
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
    </div>
  );
}
