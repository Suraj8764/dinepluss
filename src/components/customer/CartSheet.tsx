"use client";

import React, { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Minus,
  Pencil,
  Plus,
  Trash2,
  UtensilsCrossed,
  X,
} from "lucide-react";
import type { CartItemInput } from "./DishDetailSheet";
import type {
  RestaurantDTO,
  RestaurantSettingsDTO,
  TableDTO,
} from "@/types/platform";
import { formatMoney } from "./format";

interface CartSheetProps {
  open: boolean;
  items: CartItemInput[];
  restaurant: RestaurantDTO;
  table: TableDTO;
  settings: RestaurantSettingsDTO | null;
  submitting: boolean;
  orderingEnabled?: boolean;
  orderError?: string | null;
  onClose: () => void;
  onUpdateQty: (cartKey: string, delta: number) => void;
  onRemoveItem: (cartKey: string) => void;
  onEditItem?: (item: CartItemInput) => void;
  onSubmitOrder: (tipPercent: number) => Promise<void>;
}

export function CartSheet({
  open,
  items,
  restaurant,
  table,
  settings,
  submitting,
  orderingEnabled = true,
  orderError,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onEditItem,
  onSubmitOrder,
}: CartSheetProps) {
  const [tipPercent, setTipPercent] = useState<number>(0);

  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + i.unitTotal * i.quantity, 0);
  const tax = subtotal * (restaurant.taxRate || 0);
  const serviceCharge = subtotal * (restaurant.serviceChargeRate || 0);
  const tip =
    settings?.enableGratuity !== false ? subtotal * (tipPercent / 100) : 0;
  const total = subtotal + tax + serviceCharge + tip;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface-container-lowest text-on-surface rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-[0_8px_32px_-4px_rgba(26,23,21,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-space-md bg-surface-container-low flex items-center justify-between">
          <div>
            <span className="font-label-sm uppercase tracking-widest text-secondary block font-bold">
              Table {table.tableNumber} · {table.zone}
            </span>
            <h2 className="font-headline-md text-headline-md text-on-surface mt-0.5">
              Table Order Review
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close order review"
            className="w-9 h-9 rounded-full bg-surface-container flex items-center justify-center text-on-surface-variant hover:text-on-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto p-space-md flex flex-col gap-3">
          {orderError && (
            <div className="p-3 rounded-xl bg-error-container text-on-error-container text-xs font-medium flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{orderError}</span>
            </div>
          )}

          {!restaurant.isOpen && (
            <div className="p-3 rounded-xl bg-error-container/70 text-on-error-container text-xs font-medium flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>Ordering is currently paused by {restaurant.name}.</span>
            </div>
          )}

          {items.length === 0 ? (
            <div className="py-12 text-center flex flex-col items-center gap-2">
              <p className="font-headline-sm text-headline-sm text-on-surface">
                Your order tray is empty
              </p>
              <p className="font-body-sm text-on-surface-variant">
                Select dishes from the menu to send directly to the kitchen.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.cartKey}
                className="p-space-sm rounded-xl bg-surface-container-low flex gap-3 shadow-xs"
              >
                <div className="w-16 h-16 rounded-lg overflow-hidden shrink-0 bg-surface-container flex items-center justify-center">
                  {item.menuItem.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={item.menuItem.imageUrl}
                      alt={item.menuItem.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <UtensilsCrossed className="w-5 h-5 text-tertiary" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-headline-sm text-[16px] text-on-surface leading-tight">
                      {item.menuItem.name}
                    </h4>
                    <span className="font-price-headline text-primary shrink-0">
                      {formatMoney(
                        restaurant.currencySymbol,
                        item.unitTotal * item.quantity,
                        restaurant.currency
                      )}
                    </span>
                  </div>

                  {item.selectedCustomizations.length > 0 && (
                    <p className="font-body-sm text-on-surface-variant mt-0.5">
                      {item.selectedCustomizations
                        .map((c) => c.optionLabel)
                        .join(" · ")}
                    </p>
                  )}
                  {item.addPairing && item.menuItem.pairingNote && (
                    <p className="font-body-sm text-secondary font-medium mt-0.5">
                      + Pairing: {item.menuItem.pairingNote}
                    </p>
                  )}
                  {item.specialInstructions && (
                    <p className="font-label-sm text-primary bg-primary-fixed/50 px-2 py-0.5 rounded mt-1 inline-block">
                      Note: {item.specialInstructions}
                    </p>
                  )}

                  <div className="flex items-center justify-between mt-2 gap-2">
                    <div className="flex items-center gap-1 bg-surface-container-lowest rounded-full px-1.5 py-0.5 shadow-xs">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.cartKey, -1)}
                        className="w-6 h-6 rounded-full hover:bg-surface-container flex items-center justify-center text-primary cursor-pointer"
                        aria-label="Decrease item"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-5 text-center font-label-md font-bold tabular-nums">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.cartKey, 1)}
                        className="w-6 h-6 rounded-full hover:bg-surface-container flex items-center justify-center text-primary cursor-pointer"
                        aria-label="Increase item"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <div className="flex items-center gap-3">
                      {onEditItem && (
                        <button
                          type="button"
                          onClick={() => onEditItem(item)}
                          className="font-label-md text-primary hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartKey)}
                        className="font-label-md text-on-surface-variant hover:text-error flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Staff Gratuity Selector */}
          {items.length > 0 && settings?.enableGratuity !== false && (
            <div className="flex flex-col gap-2 pt-1">
              <div className="flex items-center justify-between">
                <span className="font-label-lg text-on-surface">
                  Staff Gratuity (Optional)
                </span>
                <span className="font-label-md text-primary font-bold tabular-nums">
                  {formatMoney(restaurant.currencySymbol, tip, restaurant.currency)}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 10, 15, 20].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setTipPercent(pct)}
                    className={`py-2 px-1 rounded-full font-label-md transition-all cursor-pointer ${
                      tipPercent === pct
                        ? "bg-primary-container text-on-primary-container font-bold shadow-sm"
                        : "bg-surface-container-high text-on-surface hover:bg-surface-container"
                    }`}
                  >
                    {pct === 0 ? "0%" : `${pct}%`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Totals Summary */}
          {items.length > 0 && (
            <div className="bg-surface-container-low rounded-xl p-space-md space-y-2">
              <div className="flex justify-between items-center font-body-md text-tertiary">
                <span>Subtotal</span>
                <span className="text-on-surface font-medium tabular-nums">
                  {formatMoney(
                    restaurant.currencySymbol,
                    subtotal,
                    restaurant.currency
                  )}
                </span>
              </div>
              {restaurant.serviceChargeRate > 0 && (
                <div className="flex justify-between items-center font-body-md text-tertiary">
                  <span>
                    Service Charge (
                    {(restaurant.serviceChargeRate * 100).toFixed(1)}%)
                  </span>
                  <span className="text-on-surface font-medium tabular-nums">
                    {formatMoney(
                      restaurant.currencySymbol,
                      serviceCharge,
                      restaurant.currency
                    )}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center font-body-md text-tertiary">
                <span>Tax ({(restaurant.taxRate * 100).toFixed(1)}%)</span>
                <span className="text-on-surface font-medium tabular-nums">
                  {formatMoney(
                    restaurant.currencySymbol,
                    tax,
                    restaurant.currency
                  )}
                </span>
              </div>
              {tip > 0 && (
                <div className="flex justify-between items-center font-body-md text-tertiary">
                  <span>Gratuity ({tipPercent}%)</span>
                  <span className="text-on-surface font-medium tabular-nums">
                    {formatMoney(
                      restaurant.currencySymbol,
                      tip,
                      restaurant.currency
                    )}
                  </span>
                </div>
              )}
              <div className="bg-primary-fixed/50 rounded-xl p-3 mt-2 flex items-center justify-between">
                <div>
                  <span className="font-label-sm text-primary uppercase font-bold tracking-wider block">
                    Estimated Total
                  </span>
                  <span className="font-body-sm text-on-surface-variant">
                    Verified on server at checkout
                  </span>
                </div>
                <span className="font-headline-md text-primary font-bold tabular-nums">
                  {formatMoney(
                    restaurant.currencySymbol,
                    total,
                    restaurant.currency
                  )}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Action */}
        {items.length > 0 && (
          <div className="p-space-md bg-surface-container-low pb-safe">
            <button
              type="button"
              disabled={submitting || !restaurant.isOpen || !orderingEnabled}
              onClick={() => onSubmitOrder(tipPercent)}
              className="w-full min-h-[52px] rounded-full bg-primary-container hover:bg-primary disabled:opacity-60 text-on-primary-container font-label-lg font-semibold px-6 flex items-center justify-between shadow-md active:scale-[0.98] transition-all cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                {submitting ? "Sending to Kitchen..." : orderingEnabled ? "Place Order" : "Ordering temporarily unavailable"}
              </span>
              <span className="flex items-center gap-1.5 font-bold tabular-nums">
                {formatMoney(
                  restaurant.currencySymbol,
                  total,
                  restaurant.currency
                )}
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
