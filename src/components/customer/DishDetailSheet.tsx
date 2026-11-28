"use client";

import React, { useMemo, useState } from "react";
import {
  Check,
  Clock,
  Minus,
  Plus,
  Sparkles,
  UtensilsCrossed,
  Wine,
  X,
} from "lucide-react";
import type { MenuItemDTO, RestaurantSettingsDTO } from "@/types/platform";
import { formatMoney } from "./format";

export interface CartSelection {
  groupId: string;
  groupName: string;
  optionId: string;
  optionLabel: string;
  priceDelta: number;
}

export interface CartItemInput {
  cartKey: string;
  menuItem: MenuItemDTO;
  quantity: number;
  selectedCustomizations: CartSelection[];
  addPairing: boolean;
  specialInstructions: string;
  unitTotal: number;
}

interface DishDetailSheetProps {
  dish: MenuItemDTO | null;
  editingEntry?: CartItemInput | null;
  currency: string;
  currencySymbol: string;
  settings: RestaurantSettingsDTO | null;
  onClose: () => void;
  onAddToCart: (item: CartItemInput, replaceCartKey?: string) => void;
}

function buildInitialMap(
  dish: MenuItemDTO | null,
  editingEntry?: CartItemInput | null
): Record<string, string[]> {
  if (!dish) return {};
  const initial: Record<string, string[]> = {};
  if (editingEntry && editingEntry.menuItem._id === dish._id) {
    for (const group of dish.customizations) {
      initial[group.id] = editingEntry.selectedCustomizations
        .filter((c) => c.groupId === group.id)
        .map((c) => c.optionId);
    }
    return initial;
  }
  for (const group of dish.customizations) {
    if (group.required && group.options.length > 0) {
      initial[group.id] = [group.options[0].id];
    } else {
      initial[group.id] = [];
    }
  }
  return initial;
}

export function DishDetailSheet({
  dish,
  editingEntry = null,
  currency,
  currencySymbol,
  settings,
  onClose,
  onAddToCart,
}: DishDetailSheetProps) {
  const activeKey = dish
    ? `${dish._id}::${editingEntry?.cartKey ?? "new"}`
    : null;

  const [quantity, setQuantity] = useState(() => editingEntry?.quantity ?? 1);
  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>(() =>
    buildInitialMap(dish, editingEntry)
  );
  const [addPairing, setAddPairing] = useState(() =>
    Boolean(editingEntry?.addPairing)
  );
  const [specialInstructions, setSpecialInstructions] = useState(
    () => editingEntry?.specialInstructions ?? ""
  );
  const [imgError, setImgError] = useState(false);

  const [lastActiveKey, setLastActiveKey] = useState<string | null>(activeKey);
  if (activeKey && activeKey !== lastActiveKey && dish) {
    setLastActiveKey(activeKey);
    setQuantity(editingEntry?.quantity ?? 1);
    setAddPairing(Boolean(editingEntry?.addPairing));
    setSpecialInstructions(editingEntry?.specialInstructions ?? "");
    setSelectedMap(buildInitialMap(dish, editingEntry));
    setImgError(false);
  }

  const selectedCustomizations: CartSelection[] = useMemo(() => {
    if (!dish) return [];
    const list: CartSelection[] = [];
    for (const group of dish.customizations) {
      const chosenIds = selectedMap[group.id] || [];
      for (const optId of chosenIds) {
        const opt = group.options.find((o) => o.id === optId);
        if (opt) {
          list.push({
            groupId: group.id,
            groupName: group.name,
            optionId: opt.id,
            optionLabel: opt.label,
            priceDelta: opt.priceDelta,
          });
        }
      }
    }
    return list;
  }, [dish, selectedMap]);

  if (!dish) return null;

  const customDelta = selectedCustomizations.reduce(
    (s, c) => s + c.priceDelta,
    0
  );
  const pairingAddon = addPairing && dish.pairingPrice ? dish.pairingPrice : 0;
  const unitTotal = dish.price + customDelta + pairingAddon;
  const lineTotal = unitTotal * quantity;

  const toggleOption = (
    groupId: string,
    optionId: string,
    multiSelect: boolean
  ) => {
    setSelectedMap((prev) => {
      const curr = prev[groupId] || [];
      if (!multiSelect) {
        return { ...prev, [groupId]: [optionId] };
      }
      if (curr.includes(optionId)) {
        return { ...prev, [groupId]: curr.filter((id) => id !== optionId) };
      }
      return { ...prev, [groupId]: [...curr, optionId] };
    });
  };

  const handleConfirm = () => {
    const sig = selectedCustomizations
      .map((c) => `${c.groupId}:${c.optionId}`)
      .sort()
      .join("|");
    const cartKey = `${dish._id}__${sig}__${
      addPairing ? "pair" : "nopair"
    }__${specialInstructions.trim()}`;
    onAddToCart(
      {
        cartKey,
        menuItem: dish,
        quantity,
        selectedCustomizations,
        addPairing,
        specialInstructions: specialInstructions.trim(),
        unitTotal,
      },
      editingEntry?.cartKey
    );
    onClose();
  };

  const hasPhoto = Boolean(dish.imageUrl && !imgError);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/55 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface-container-lowest text-on-surface rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-[0_8px_32px_-4px_rgba(26,23,21,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Media Header */}
        {hasPhoto ? (
          <div className="relative h-56 w-full shrink-0 bg-surface-container">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dish.imageUrl}
              alt={dish.name}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
            <button
              type="button"
              onClick={onClose}
              aria-label="Close dish details"
              className="absolute top-3 right-3 w-9 h-9 rounded-full bg-surface-container-lowest/90 backdrop-blur-md text-on-surface flex items-center justify-center shadow-sm hover:bg-surface-container-lowest cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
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
                    dish.isVeg
                      ? "bg-[#2e7d32] dark:bg-[#51df96]"
                      : "bg-error"
                  }`}
                />
                {dish.isVeg ? "Veg" : "Non-Veg"}
              </span>
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-surface-container-lowest/90 backdrop-blur-md shadow-sm text-on-surface-variant font-label-sm">
                <Clock className="w-3 h-3" />
                {dish.prepTimeMins} mins
              </span>
            </div>
            <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between gap-2 text-white">
              <div className="min-w-0">
                {dish.originBadge && (
                  <span className="inline-block mb-1 px-2.5 py-0.5 rounded-full bg-secondary-fixed/95 text-on-secondary-fixed font-label-sm uppercase tracking-wider font-semibold">
                    {dish.originBadge}
                  </span>
                )}
                <h2 className="font-headline-md text-headline-md text-white leading-tight">
                  {dish.name}
                </h2>
              </div>
              <span className="px-3 py-1 rounded-full bg-primary-container text-on-primary-container font-price-headline shrink-0 shadow-sm">
                {formatMoney(currencySymbol, dish.price, currency)}
              </span>
            </div>
          </div>
        ) : (
          <div className="p-space-md bg-surface-container-low flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 mb-1.5">
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-surface-container-lowest font-label-sm font-semibold ${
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
                <span className="inline-flex items-center gap-1 text-on-surface-variant font-label-sm">
                  <Clock className="w-3 h-3" />
                  {dish.prepTimeMins} mins
                </span>
              </div>
              <h2 className="font-headline-md text-headline-md text-on-surface leading-tight">
                {dish.name}
              </h2>
              <p className="font-price-headline text-primary mt-1">
                {formatMoney(currencySymbol, dish.price, currency)}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-tertiary">
                <UtensilsCrossed className="w-4 h-4" />
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close dish details"
                className="w-9 h-9 rounded-full bg-surface-container text-on-surface flex items-center justify-center hover:bg-surface-container-high cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Scrollable Configuration */}
        <div className="flex-1 overflow-y-auto p-space-md flex flex-col gap-space-md">
          {dish.description && (
            <p className="font-body-md text-body-md text-on-surface-variant leading-relaxed">
              {dish.description}
            </p>
          )}

          {dish.dietaryTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {dish.dietaryTags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 rounded-full bg-surface-container text-tertiary font-label-sm capitalize"
                >
                  {tag.replace(/-/g, " ")}
                </span>
              ))}
            </div>
          )}

          {/* Customization Groups */}
          {dish.customizations.map((group) => {
            const chosen = selectedMap[group.id] || [];
            return (
              <div key={group.id} className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="font-label-lg text-label-lg text-on-surface">
                    {group.name}
                  </span>
                  <span className="font-label-sm uppercase tracking-wider font-semibold px-2 py-0.5 rounded-full bg-surface-container text-on-surface-variant">
                    {group.required
                      ? "Required"
                      : group.multiSelect
                      ? "Optional · Multi"
                      : "Optional"}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5">
                  {group.options.map((opt) => {
                    const isSelected = chosen.includes(opt.id);
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() =>
                          toggleOption(group.id, opt.id, group.multiSelect)
                        }
                        className={`w-full px-3.5 py-2.5 rounded-xl flex items-center justify-between text-left transition-all border cursor-pointer ${
                          isSelected
                            ? "bg-surface-container-low border-primary-container"
                            : "bg-surface-container-lowest border-outline-variant/60 hover:bg-surface-container-low"
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-4 h-4 flex items-center justify-center border ${
                              group.multiSelect ? "rounded" : "rounded-full"
                            } ${
                              isSelected
                                ? "border-primary-container bg-primary-container text-on-primary-container"
                                : "border-outline"
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                          </span>
                          <span className="font-body-md text-body-md text-on-surface font-medium">
                            {opt.label}
                          </span>
                        </div>
                        {opt.priceDelta > 0 && (
                          <span className="font-label-md text-primary font-semibold tabular-nums">
                            +{formatMoney(currencySymbol, opt.priceDelta, currency)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Beverage / Pairing Add-on */}
          {settings?.enableSommelierPairings !== false &&
            dish.pairingNote &&
            dish.pairingPrice && (
              <button
                type="button"
                onClick={() => setAddPairing((p) => !p)}
                className={`p-3.5 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
                  addPairing
                    ? "bg-secondary-fixed/40 border-secondary"
                    : "bg-surface-container-low border-outline-variant/60"
                }`}
              >
                <div className="flex items-center gap-2.5 text-left">
                  <div className="w-9 h-9 rounded-full bg-secondary-fixed text-on-secondary-fixed flex items-center justify-center shrink-0">
                    <Wine className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-label-md text-on-surface flex items-center gap-1">
                      Suggested Pairing
                      <Sparkles className="w-3 h-3 text-secondary" />
                    </p>
                    <p className="font-body-sm italic text-on-surface-variant">
                      {dish.pairingNote}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-label-md text-primary font-bold tabular-nums">
                    +{formatMoney(currencySymbol, dish.pairingPrice, currency)}
                  </span>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                      addPairing
                        ? "bg-primary-container border-primary-container text-on-primary-container"
                        : "border-outline"
                    }`}
                  >
                    {addPairing && <Check className="w-3 h-3" />}
                  </span>
                </div>
              </button>
            )}

          {/* Special Instructions */}
          <div className="flex flex-col gap-1.5">
            <label className="font-label-md text-on-surface">
              Special Instructions &amp; Allergies
            </label>
            <textarea
              rows={2}
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder="Any spice preference, allergies, or preparation notes..."
              className="w-full rounded-xl bg-surface-container-lowest border border-outline-variant/70 px-3 py-2 font-body-md text-on-surface placeholder:text-tertiary focus:outline-none focus:border-primary-container transition-colors"
            />
          </div>
        </div>

        {/* Sticky Bottom CTA */}
        <div className="p-space-md bg-surface-container-low flex items-center gap-3 pb-safe">
          <div className="flex items-center gap-1.5 bg-surface-container rounded-full px-1.5 py-1">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-8 h-8 rounded-full hover:bg-surface-container-lowest flex items-center justify-center text-primary cursor-pointer"
              aria-label="Decrease quantity"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-6 text-center font-label-lg font-bold tabular-nums">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="w-8 h-8 rounded-full hover:bg-surface-container-lowest flex items-center justify-center text-primary cursor-pointer"
              aria-label="Increase quantity"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={!dish.isAvailable}
            onClick={handleConfirm}
            className="flex-1 min-h-[48px] rounded-full bg-primary-container hover:bg-primary disabled:opacity-50 text-on-primary-container font-label-lg font-semibold flex items-center justify-between px-5 shadow-sm active:scale-[0.98] transition-all cursor-pointer"
          >
            <span>
              {!dish.isAvailable
                ? "Sold Out"
                : editingEntry
                ? "Update Item"
                : "Add to Order"}
            </span>
            <span className="tabular-nums font-bold">
              {formatMoney(currencySymbol, lineTotal, currency)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
