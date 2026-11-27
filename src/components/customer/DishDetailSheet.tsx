"use client";

import React, { useMemo, useState } from "react";
import { Minus, Plus, Sparkles, Wine, X, Check, UtensilsCrossed } from "lucide-react";
import type { MenuItemDTO, RestaurantSettingsDTO } from "@/types/platform";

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
  currencySymbol,
  settings,
  onClose,
  onAddToCart,
}: DishDetailSheetProps) {
  const activeKey = dish ? `${dish._id}::${editingEntry?.cartKey ?? "new"}` : null;

  const [quantity, setQuantity] = useState(() => editingEntry?.quantity ?? 1);
  const [selectedMap, setSelectedMap] = useState<Record<string, string[]>>(() =>
    buildInitialMap(dish, editingEntry)
  );
  const [addPairing, setAddPairing] = useState(() => Boolean(editingEntry?.addPairing));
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

  const customDelta = selectedCustomizations.reduce((s, c) => s + c.priceDelta, 0);
  const pairingAddon = addPairing && dish.pairingPrice ? dish.pairingPrice : 0;
  const unitTotal = dish.price + customDelta + pairingAddon;
  const lineTotal = unitTotal * quantity;

  const toggleOption = (groupId: string, optionId: string, multiSelect: boolean) => {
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
    const cartKey = `${dish._id}__${sig}__${addPairing ? "pair" : "nopair"}__${specialInstructions.trim()}`;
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

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#1c1917]/55 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md bg-surface-container-lowest text-on-surface rounded-t-3xl sm:rounded-3xl max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-outline-variant/40"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Hero Image */}
        <div className="relative h-56 w-full shrink-0 bg-surface-container flex items-center justify-center">
          {dish.imageUrl && !imgError ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={dish.imageUrl}
              alt={dish.name}
              onError={() => setImgError(true)}
              className="w-full h-full object-cover"
            />
          ) : (
            <UtensilsCrossed className="w-12 h-12 text-on-surface-variant/40" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-transparent" />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dish details"
            className="absolute top-3 right-3 w-9 h-9 rounded-full bg-surface-bright/90 text-on-surface flex items-center justify-center shadow-md hover:bg-surface cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
          <div className="absolute top-3 left-3 flex items-center gap-1.5">
            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-semibold flex items-center gap-1.5 shadow-sm backdrop-blur-md ${
                dish.isVeg
                  ? "bg-tertiary-container/90 text-on-tertiary-container"
                  : "bg-surface-bright/90 text-on-surface"
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  dish.isVeg ? "bg-tertiary" : "bg-primary-container"
                }`}
              />
              {dish.isVeg ? "Vegetarian" : "Non-Veg"}
            </span>
            {dish.originBadge && (
              <span className="px-2.5 py-1 rounded-full bg-surface-bright/90 text-on-surface text-[11px] font-semibold">
                {dish.originBadge}
              </span>
            )}
          </div>
          <div className="absolute bottom-3 left-4 right-4 flex items-end justify-between text-white">
            <div>
              <h2 className="font-headline-md text-headline-md text-white leading-tight">
                {dish.name}
              </h2>
              <span className="text-xs text-white/80">
                Prep time ~{dish.prepTimeMins} mins • {dish.station.toUpperCase()} station
              </span>
            </div>
            <span className="px-3 py-1 rounded-full bg-primary-container text-on-primary-container font-label-lg text-label-lg font-bold shadow">
              {currencySymbol}
              {dish.price.toFixed(2)}
            </span>
          </div>
        </div>

        {/* Scrollable Configuration */}
        <div className="flex-1 overflow-y-auto p-space-md flex flex-col gap-space-md">
          <p className="font-body-sm text-body-sm text-on-surface-variant leading-relaxed">
            {dish.description}
          </p>

          {dish.dietaryTags.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              {dish.dietaryTags.map((tag) => (
                <span
                  key={tag}
                  className="px-2.5 py-0.5 rounded-full bg-surface-container text-on-surface-variant text-[11px] font-semibold capitalize"
                >
                  {tag.replace("-", " ")}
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
                  <span className="text-[11px] uppercase tracking-wider font-semibold text-on-surface-variant">
                    {group.required
                      ? "Required"
                      : group.multiSelect
                      ? "Optional • Multi"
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
                                ? "border-primary-container bg-primary-container text-white"
                                : "border-outline"
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                          </span>
                          <span className="font-body-sm text-body-sm text-on-surface font-medium">
                            {opt.label}
                          </span>
                        </div>
                        {opt.priceDelta > 0 && (
                          <span className="font-label-md text-label-md text-primary font-semibold">
                            +{currencySymbol}
                            {opt.priceDelta.toFixed(2)}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            );
          })}

          {/* Sommelier Pairing Add-on */}
          {settings?.enableSommelierPairings !== false &&
            dish.pairingNote &&
            dish.pairingPrice && (
              <button
                type="button"
                onClick={() => setAddPairing((p) => !p)}
                className={`p-3.5 rounded-xl border flex items-center justify-between transition-all cursor-pointer ${
                  addPairing
                    ? "bg-tertiary-container/15 border-tertiary"
                    : "bg-surface-container-low border-outline-variant/60"
                }`}
              >
                <div className="flex items-center gap-2.5 text-left">
                  <div className="w-9 h-9 rounded-full bg-tertiary-container/20 text-tertiary flex items-center justify-center shrink-0">
                    <Wine className="w-4 h-4" />
                  </div>
                  <div>
                    <p className="font-label-md text-label-md text-on-surface flex items-center gap-1">
                      Sommelier Pairing <Sparkles className="w-3 h-3 text-primary" />
                    </p>
                    <p className="text-xs italic text-on-surface-variant">
                      {dish.pairingNote}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-label-md text-label-md text-tertiary font-bold">
                    +{currencySymbol}
                    {dish.pairingPrice.toFixed(2)}
                  </span>
                  <span
                    className={`w-5 h-5 rounded-full border flex items-center justify-center ${
                      addPairing
                        ? "bg-tertiary border-tertiary text-white"
                        : "border-outline"
                    }`}
                  >
                    {addPairing && <Check className="w-3 h-3" />}
                  </span>
                </div>
              </button>
            )}

          {/* Special Preparation Instructions */}
          <div className="flex flex-col gap-1.5">
            <label className="font-label-md text-label-md text-on-surface">
              Preparation Notes &amp; Allergies
            </label>
            <textarea
              rows={2}
              value={specialInstructions}
              onChange={(e) => setSpecialInstructions(e.target.value)}
              placeholder="e.g., Less spicy, strictly no garlic, sauce on side..."
              className="w-full rounded-xl bg-surface-container-low border border-outline-variant/60 px-3 py-2 text-body-sm text-on-surface placeholder:text-on-surface-variant/60 focus:outline-none focus:border-primary"
            />
          </div>
        </div>

        {/* Sticky Bottom CTA */}
        <div className="p-space-md bg-surface-container-low border-t border-outline-variant/50 flex items-center gap-3">
          <div className="flex items-center gap-2 bg-surface-container-lowest border border-outline-variant rounded-full px-2 py-1.5">
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="w-8 h-8 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface cursor-pointer"
              aria-label="Decrease quantity"
            >
              <Minus className="w-4 h-4" />
            </button>
            <span className="w-6 text-center font-label-lg text-label-lg font-bold">
              {quantity}
            </span>
            <button
              type="button"
              onClick={() => setQuantity((q) => Math.min(20, q + 1))}
              className="w-8 h-8 rounded-full hover:bg-surface-container flex items-center justify-center text-on-surface cursor-pointer"
              aria-label="Increase quantity"
            >
              <Plus className="w-4 h-4" />
            </button>
          </div>
          <button
            type="button"
            disabled={!dish.isAvailable}
            onClick={handleConfirm}
            className="flex-1 h-12 rounded-full bg-primary-container hover:bg-primary disabled:opacity-50 text-on-primary font-label-lg text-label-lg font-semibold flex items-center justify-between px-5 shadow-md active:scale-[0.99] transition-all cursor-pointer"
          >
            <span>
              {!dish.isAvailable
                ? "Currently Unavailable"
                : editingEntry
                ? "Update Item"
                : "Add to Cart"}
            </span>
            <span>
              {currencySymbol}
              {lineTotal.toFixed(2)}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
