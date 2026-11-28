"use client";

import React, { useMemo, useState } from "react";
import {
  Award,
  Check,
  CheckCircle2,
  Plus,
  SlidersHorizontal,
  Utensils,
  Wine,
} from "lucide-react";
import type {
  MenuCategoryDTO,
  MenuItemDTO,
  RestaurantDTO,
  RestaurantSettingsDTO,
  ServiceRequestDTO,
  TableDTO,
} from "@/types/platform";
import { formatMoney } from "./format";

interface CellarTabProps {
  restaurant: RestaurantDTO;
  table: TableDTO;
  settings: RestaurantSettingsDTO | null;
  categories: MenuCategoryDTO[];
  cellarItems: MenuItemDTO[];
  serviceRequests: ServiceRequestDTO[];
  onSelectDish: (dish: MenuItemDTO) => void;
  onQuickAdd: (dish: MenuItemDTO) => void;
  onRequestSommelier: () => void;
  onBrowseFullMenu: () => void;
}

export function CellarTab({
  restaurant,
  table,
  settings,
  categories,
  cellarItems,
  serviceRequests,
  onSelectDish,
  onQuickAdd,
  onRequestSommelier,
  onBrowseFullMenu,
}: CellarTabProps) {
  const [selectedDrinkCategory, setSelectedDrinkCategory] = useState<string>("all");
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const cellarCategories = useMemo(() => {
    const ids = new Set(cellarItems.map((i) => i.categoryId));
    return categories.filter((c) => ids.has(c._id));
  }, [categories, cellarItems]);

  const visibleItems = useMemo(() => {
    if (selectedDrinkCategory === "all") return cellarItems;
    return cellarItems.filter((i) => i.categoryId === selectedDrinkCategory);
  }, [cellarItems, selectedDrinkCategory]);

  const activeSommelierReq = useMemo(
    () =>
      serviceRequests.find(
        (sr) => sr.type === "sommelier" && sr.status !== "resolved"
      ) ?? null,
    [serviceRequests]
  );

  return (
    <section className="flex flex-col gap-space-lg">
      {/* Editorial Cellar / Beverage Banner */}
      <div className="pt-space-xs flex flex-col gap-space-xs">
        <div className="flex items-center gap-1.5">
          <Award className="w-4 h-4 text-secondary" />
          <span className="font-label-sm text-secondary tracking-widest uppercase font-bold">
            Beverages &amp; Cellar Selection
          </span>
        </div>
        <h1 className="font-display-hero-mobile text-display-hero-mobile text-on-surface tracking-tight leading-tight">
          {restaurant.name} Cellar
        </h1>
        <p className="font-body-md text-on-surface-variant leading-relaxed mt-0.5">
          {restaurant.sommelierQuote?.trim()
            ? restaurant.sommelierQuote
            : `Curated drinks, cellar selections, and pairings prepared for Table ${table.tableNumber}.`}
        </p>
      </div>

      {/* Tableside Pairing / Beverage Consultation Card */}
      {settings?.enableSommelierPairings !== false && (
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col gap-space-md">
          <div className="flex items-start justify-between gap-space-sm">
            <div className="flex items-center gap-space-sm">
              <div className="w-11 h-11 rounded-full bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed shrink-0 shadow-inner">
                <Wine className="w-5 h-5" />
              </div>
              <div className="flex flex-col">
                <span className="font-label-sm text-secondary uppercase tracking-widest font-bold">
                  Beverage Concierge · Table {table.tableNumber}
                </span>
                <h2 className="font-headline-sm text-headline-sm text-on-surface mt-0.5">
                  Pairing Consultation
                </h2>
              </div>
            </div>
            <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-surface-container-low text-secondary">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>

          <p className="font-body-md text-on-surface-variant">
            Ask our floor team for beverage pairing suggestions, non-alcoholic craft options, or tasting notes at your table.
          </p>

          {activeSommelierReq && (
            <div className="bg-surface-container-low rounded-lg p-space-sm flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-primary opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#2e7d32] dark:bg-[#51df96]" />
                </span>
                <span className="font-label-md text-on-surface font-medium">
                  {activeSommelierReq.acknowledgedBy
                    ? `${activeSommelierReq.acknowledgedBy} · En route`
                    : `Concierge notified for Table ${table.tableNumber}`}
                </span>
              </div>
              <span className="font-label-sm font-bold uppercase text-[#2e7d32] dark:text-[#51df96]">
                {activeSommelierReq.status}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onRequestSommelier}
            className="w-full h-12 bg-primary hover:bg-primary-container active:scale-[0.99] transition-all rounded-full text-on-primary font-label-lg flex items-center justify-center gap-2 shadow-sm cursor-pointer"
          >
            <Wine className="w-4 h-4" />
            <span>
              {activeSommelierReq
                ? `Re-notify for Table ${table.tableNumber}`
                : `Request Pairing at Table ${table.tableNumber}`}
            </span>
          </button>
        </div>
      )}

      {/* Beverage Categories Filter */}
      {cellarCategories.length > 0 && (
        <div className="flex flex-col gap-space-sm">
          <div className="flex items-center justify-between">
            <span className="font-label-sm text-tertiary uppercase tracking-wider font-semibold">
              Cellar Categories
            </span>
            <span className="font-label-sm text-secondary font-semibold">
              {visibleItems.length}{" "}
              {visibleItems.length === 1 ? "Selection" : "Selections"}
            </span>
          </div>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setSelectedDrinkCategory("all")}
              className={`shrink-0 px-4 py-2 rounded-full font-label-md transition-all cursor-pointer ${
                selectedDrinkCategory === "all"
                  ? "bg-primary text-on-primary shadow-sm"
                  : "bg-surface-container-lowest text-on-surface-variant shadow-xs hover:text-on-surface"
              }`}
            >
              All ({cellarItems.length})
            </button>
            {cellarCategories.map((cat) => (
              <button
                key={cat._id}
                type="button"
                onClick={() => setSelectedDrinkCategory(cat._id)}
                className={`shrink-0 px-4 py-2 rounded-full font-label-md transition-all cursor-pointer ${
                  selectedDrinkCategory === cat._id
                    ? "bg-primary text-on-primary shadow-sm"
                    : "bg-surface-container-lowest text-on-surface-variant shadow-xs hover:text-on-surface"
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Beverage & Cellar Item Cards */}
      {visibleItems.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-space-lg">
          {visibleItems.map((item) => {
            const hasPhoto = Boolean(item.imageUrl && !failedImages[item._id]);
            const firstGroup = item.customizations[0];

            if (!hasPhoto) {
              return (
                <article
                  key={item._id}
                  onClick={() => onSelectDish(item)}
                  className={`bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-center gap-space-md cursor-pointer ${
                    !item.isAvailable ? "opacity-60" : ""
                  }`}
                >
                  <div className="w-16 h-16 rounded-xl bg-surface-container-low text-secondary flex items-center justify-center shrink-0">
                    <Wine className="w-6 h-6" />
                  </div>
                  <div className="flex-1 flex flex-col min-w-0">
                    {item.originBadge && (
                      <span className="font-label-sm text-primary uppercase font-bold tracking-wider">
                        {item.originBadge}
                      </span>
                    )}
                    <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold truncate">
                      {item.name}
                    </h3>
                    {item.description && (
                      <p className="font-body-sm text-on-surface-variant line-clamp-2 mt-0.5">
                        {item.description}
                      </p>
                    )}
                    <div className="flex items-center justify-between mt-2">
                      <span className="font-price-headline text-on-surface">
                        {formatMoney(
                          restaurant.currencySymbol,
                          item.price,
                          restaurant.currency
                        )}
                      </span>
                      <button
                        type="button"
                        disabled={!item.isAvailable}
                        onClick={(e) => {
                          e.stopPropagation();
                          onQuickAdd(item);
                        }}
                        className="h-8 px-3.5 bg-primary-container hover:bg-primary text-on-primary-container rounded-full font-label-sm font-bold uppercase tracking-wider flex items-center gap-1 cursor-pointer disabled:opacity-50"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>{item.isAvailable ? "Add" : "Sold Out"}</span>
                      </button>
                    </div>
                  </div>
                </article>
              );
            }

            return (
              <article
                key={item._id}
                onClick={() => onSelectDish(item)}
                className={`bg-surface-container-lowest rounded-xl overflow-hidden shadow-sm flex flex-col cursor-pointer ${
                  !item.isAvailable ? "opacity-60" : ""
                }`}
              >
                <div className="relative w-full aspect-[4/3] max-h-[220px] bg-surface-container overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    onError={() =>
                      setFailedImages((p) => ({ ...p, [item._id]: true }))
                    }
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent" />
                  {item.isSpotlight && (
                    <div className="absolute top-3 left-3 bg-secondary-fixed/90 backdrop-blur-md px-3 py-1 rounded-full flex items-center gap-1 shadow-sm">
                      <Award className="w-3.5 h-3.5 text-on-secondary-fixed" />
                      <span className="font-label-sm text-on-secondary-fixed tracking-wider uppercase font-bold">
                        Featured Pour
                      </span>
                    </div>
                  )}
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-white">
                    {item.originBadge ? (
                      <span className="font-label-sm tracking-wider uppercase bg-black/45 backdrop-blur-xs px-2.5 py-0.5 rounded-full">
                        {item.originBadge}
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className="font-label-sm font-bold uppercase tracking-wider bg-primary/90 text-on-primary px-2.5 py-0.5 rounded-full">
                      {item.isAvailable ? "Available" : "Sold Out"}
                    </span>
                  </div>
                </div>

                <div className="p-space-md flex flex-col gap-space-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="font-headline-md text-headline-md text-on-surface font-semibold">
                        {item.name}
                      </h3>
                      {item.description && (
                        <p className="font-label-md text-on-surface-variant mt-0.5">
                          {item.description}
                        </p>
                      )}
                    </div>
                    {(!firstGroup || firstGroup.options.length === 0) && (
                      <span className="font-price-headline text-primary shrink-0">
                        {formatMoney(
                          restaurant.currencySymbol,
                          item.price,
                          restaurant.currency
                        )}
                      </span>
                    )}
                  </div>

                  {item.pairingNote && (
                    <div className="bg-surface-container-low p-space-sm rounded-lg flex flex-col gap-1">
                      <span className="font-label-sm text-secondary uppercase tracking-wider font-bold flex items-center gap-1">
                        <Utensils className="w-3 h-3" /> Tasting &amp; Pairing Note
                      </span>
                      <p className="font-body-md italic text-on-surface leading-snug">
                        “{item.pairingNote}”
                      </p>
                    </div>
                  )}

                  {firstGroup && firstGroup.options.length >= 2 && (
                    <div className="grid grid-cols-2 gap-space-xs mt-1">
                      {firstGroup.options.slice(0, 2).map((opt, idx) => (
                        <div
                          key={opt.id}
                          className={`p-space-xs rounded-lg bg-surface-container-low text-left flex flex-col justify-between ${
                            idx === 1 ? "ring-1 ring-secondary/30" : ""
                          }`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-label-sm text-tertiary uppercase">
                              {opt.label}
                            </span>
                            {idx === 1 && (
                              <Check className="w-3.5 h-3.5 text-secondary" />
                            )}
                          </div>
                          <span className="font-price-headline text-on-surface mt-1">
                            {formatMoney(
                              restaurant.currencySymbol,
                              item.price + opt.priceDelta,
                              restaurant.currency
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}

                  <button
                    type="button"
                    disabled={!item.isAvailable}
                    onClick={(e) => {
                      e.stopPropagation();
                      onQuickAdd(item);
                    }}
                    className="w-full h-11 bg-primary-container hover:bg-primary text-on-primary-container rounded-full font-label-md flex items-center justify-center gap-2 transition-colors shadow-sm mt-1 cursor-pointer disabled:opacity-50"
                  >
                    {item.customizations.length > 0 ? (
                      <>
                        <SlidersHorizontal className="w-4 h-4" />
                        <span>Select &amp; Customize</span>
                      </>
                    ) : (
                      <>
                        <Plus className="w-4 h-4" />
                        <span>
                          {item.isAvailable
                            ? `Add · ${formatMoney(
                                restaurant.currencySymbol,
                                item.price,
                                restaurant.currency
                              )}`
                            : "Sold Out"}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        /* Empty Cellar State */
        <div className="bg-surface-container-low rounded-xl p-space-lg flex flex-col items-center text-center gap-space-sm">
          <div className="w-12 h-12 rounded-full bg-surface-container-highest flex items-center justify-center text-tertiary">
            <Wine className="w-6 h-6" />
          </div>
          <div className="flex flex-col gap-1">
            <h4 className="font-headline-sm text-headline-sm text-on-surface">
              No Dedicated Beverage Listings Yet
            </h4>
            <p className="font-body-sm text-on-surface-variant max-w-xs">
              {restaurant.name} lists its offerings in the main menu, or you can ask our staff for available beverages at Table {table.tableNumber}.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
            <button
              type="button"
              onClick={onBrowseFullMenu}
              className="h-10 px-5 bg-primary-container text-on-primary-container font-label-md rounded-full shadow-sm hover:bg-primary transition-colors cursor-pointer"
            >
              Browse Full Menu
            </button>
            <button
              type="button"
              onClick={onRequestSommelier}
              className="h-10 px-5 bg-surface-container-lowest text-on-surface font-label-md rounded-full shadow-xs hover:bg-surface-container-high transition-colors cursor-pointer"
            >
              Ask Server
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
