"use client";

import React, { useState } from "react";
import {
  Minus,
  Plus,
  Trash2,
  X,
  ArrowRight,
  CheckCircle2,
  Pencil,
  AlertTriangle,
  UtensilsCrossed,
} from "lucide-react";
import type { CartItemInput } from "./DishDetailSheet";
import type { RestaurantDTO, RestaurantSettingsDTO, TableDTO } from "@/types/platform";

interface CartSheetProps {
  open: boolean;
  items: CartItemInput[];
  restaurant: RestaurantDTO;
  table: TableDTO;
  settings: RestaurantSettingsDTO | null;
  submitting: boolean;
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
  orderError,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onEditItem,
  onSubmitOrder,
}: CartSheetProps) {
  const [tipPercent, setTipPercent] = useState<number>(15);

  if (!open) return null;

  const subtotal = items.reduce((sum, i) => sum + i.unitTotal * i.quantity, 0);
  const tax = subtotal * (restaurant.taxRate || 0);
  const serviceCharge = subtotal * (restaurant.serviceChargeRate || 0);
  const tip = settings?.enableGratuity !== false ? subtotal * (tipPercent / 100) : 0;
  const total = subtotal + tax + serviceCharge + tip;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1c1917]/55 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface-container-lowest text-on-surface rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-outline-variant/40"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-space-md bg-surface-container-low border-b border-outline-variant/40 flex items-center justify-between">
          <div>
            <span className="font-label-sm text-label-sm uppercase tracking-wider text-primary">
              Table {table.tableNumber} • {table.zone}
            </span>
            <h2 className="font-headline-md text-headline-md text-on-surface">
              Order Review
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
              <p className="font-body-sm text-body-sm text-on-surface-variant">
                Select dishes from the menu to send directly to the kitchen.
              </p>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.cartKey}
                className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/40 flex gap-3"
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
                    <UtensilsCrossed className="w-5 h-5 text-on-surface-variant/40" />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-headline-sm text-[16px] text-on-surface leading-tight">
                      {item.menuItem.name}
                    </h4>
                    <span className="font-label-md text-label-md font-bold text-primary shrink-0">
                      {restaurant.currencySymbol}
                      {(item.unitTotal * item.quantity).toFixed(2)}
                    </span>
                  </div>

                  {item.selectedCustomizations.length > 0 && (
                    <p className="text-xs text-on-surface-variant mt-0.5">
                      {item.selectedCustomizations.map((c) => c.optionLabel).join(" • ")}
                    </p>
                  )}
                  {item.addPairing && item.menuItem.pairingNote && (
                    <p className="text-xs text-tertiary font-medium mt-0.5">
                      + Pairing: {item.menuItem.pairingNote}
                    </p>
                  )}
                  {item.specialInstructions && (
                    <p className="text-xs text-primary bg-primary-fixed/40 px-2 py-0.5 rounded mt-1 inline-block">
                      Note: {item.specialInstructions}
                    </p>
                  )}

                  <div className="flex items-center justify-between mt-2 gap-2">
                    <div className="flex items-center gap-1.5 bg-surface-container-lowest border border-outline-variant/60 rounded-full px-1.5 py-0.5">
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.cartKey, -1)}
                        className="w-6 h-6 rounded-full hover:bg-surface-container flex items-center justify-center cursor-pointer"
                        aria-label="Decrease item"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-5 text-center text-xs font-bold">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => onUpdateQty(item.cartKey, 1)}
                        className="w-6 h-6 rounded-full hover:bg-surface-container flex items-center justify-center cursor-pointer"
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
                          className="text-xs text-primary hover:underline flex items-center gap-1 cursor-pointer"
                        >
                          <Pencil className="w-3 h-3" /> Edit
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onRemoveItem(item.cartKey)}
                        className="text-xs text-on-surface-variant hover:text-error flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" /> Remove
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            ))
          )}

          {/* Gratuity Selector */}
          {items.length > 0 && settings?.enableGratuity !== false && (
            <div className="p-3 rounded-xl bg-surface-container-low border border-outline-variant/40 flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="font-label-md text-label-md text-on-surface">
                  Brigade Appreciation (Gratuity)
                </span>
                <span className="text-xs font-semibold text-primary">
                  {restaurant.currencySymbol}
                  {tip.toFixed(2)}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {[0, 10, 15, 20].map((pct) => (
                  <button
                    key={pct}
                    type="button"
                    onClick={() => setTipPercent(pct)}
                    className={`py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                      tipPercent === pct
                        ? "bg-primary-container text-on-primary shadow-sm"
                        : "bg-surface-container-lowest text-on-surface-variant border border-outline-variant/40"
                    }`}
                  >
                    {pct === 0 ? "None" : `${pct}%`}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Totals Summary */}
          {items.length > 0 && (
            <div className="p-3.5 rounded-xl bg-surface-container text-sm flex flex-col gap-1.5">
              <div className="flex justify-between text-on-surface-variant">
                <span>Subtotal</span>
                <span>
                  {restaurant.currencySymbol}
                  {subtotal.toFixed(2)}
                </span>
              </div>
              <div className="flex justify-between text-on-surface-variant">
                <span>Tax ({(restaurant.taxRate * 100).toFixed(1)}%)</span>
                <span>
                  {restaurant.currencySymbol}
                  {tax.toFixed(2)}
                </span>
              </div>
              {serviceCharge > 0 && (
                <div className="flex justify-between text-on-surface-variant">
                  <span>
                    Service Charge ({(restaurant.serviceChargeRate * 100).toFixed(1)}%)
                  </span>
                  <span>
                    {restaurant.currencySymbol}
                    {serviceCharge.toFixed(2)}
                  </span>
                </div>
              )}
              {tip > 0 && (
                <div className="flex justify-between text-on-surface-variant">
                  <span>Gratuity ({tipPercent}%)</span>
                  <span>
                    {restaurant.currencySymbol}
                    {tip.toFixed(2)}
                  </span>
                </div>
              )}
              <div className="pt-2 mt-1 border-t border-outline-variant/50 flex justify-between font-bold text-base text-on-surface">
                <span>Estimated Total</span>
                <span className="text-primary">
                  {restaurant.currencySymbol}
                  {total.toFixed(2)}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Footer Action */}
        {items.length > 0 && (
          <div className="p-space-md bg-surface-container-low border-t border-outline-variant/40">
            <button
              type="button"
              disabled={submitting || !restaurant.isOpen}
              onClick={() => onSubmitOrder(tipPercent)}
              className="w-full h-13 rounded-full bg-primary-container hover:bg-primary disabled:opacity-60 text-on-primary font-label-lg text-label-lg font-semibold px-6 flex items-center justify-between shadow-lg active:scale-[0.99] transition-all cursor-pointer"
            >
              <span className="flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5" />
                {submitting ? "Sending to Host & Kitchen..." : "Place Order"}
              </span>
              <span className="flex items-center gap-1">
                {restaurant.currencySymbol}
                {total.toFixed(2)}
                <ArrowRight className="w-4 h-4" />
              </span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
