"use client";

import React, { useState } from "react";
import {
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Flame,
  HandPlatter,
  Plus,
  Receipt,
  Sparkles,
  UtensilsCrossed,
} from "lucide-react";
import type { OrderDTO, RestaurantDTO, TableDTO } from "@/types/platform";
import { formatMoney, formatTime } from "./format";

interface KitchenLiveTabProps {
  orders: OrderDTO[];
  restaurant: RestaurantDTO;
  table: TableDTO;
  lastPlacedOrder: string | null;
  onBrowseMenu: () => void;
  onRequestAssistance: () => void;
  onGoToService: () => void;
}

const ORDER_STAGES = [
  { key: "pending", label: "Order Placed" },
  { key: "accepted", label: "Kitchen Accepted" },
  { key: "preparing", label: "In Preparation" },
  { key: "ready", label: "Ready for Table" },
  { key: "served", label: "Served" },
] as const;

const STATUS_PROGRESS: Record<string, number> = {
  pending: 20,
  accepted: 45,
  preparing: 72,
  ready: 92,
  served: 100,
  completed: 100,
};

const ITEM_PROGRESS: Record<string, number> = {
  queued: 20,
  prepping: 60,
  plated: 88,
  done: 100,
};

function getOrderStageBadge(status: OrderDTO["status"]): string {
  switch (status) {
    case "pending":
      return "Order Received";
    case "accepted":
      return "Kitchen Queued";
    case "preparing":
      return "Kitchen Firing";
    case "ready":
      return "Ready to Serve";
    case "served":
      return "Served";
    case "completed":
      return "Completed";
    case "rejected":
    case "cancelled":
      return status;
    default:
      return status;
  }
}

export function KitchenLiveTab({
  orders,
  restaurant,
  table,
  lastPlacedOrder,
  onBrowseMenu,
  onRequestAssistance,
  onGoToService,
}: KitchenLiveTabProps) {
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});

  const activeOrders = orders.filter(
    (o) => !["completed", "rejected", "cancelled"].includes(o.status)
  );
  const pastOrders = orders.filter((o) =>
    ["completed", "rejected", "cancelled"].includes(o.status)
  );

  if (orders.length === 0) {
    return (
      <section className="flex flex-col gap-space-md">
        <div className="bg-surface-container-low rounded-xl p-space-md shadow-xs flex items-center justify-between">
          <div>
            <span className="font-label-sm uppercase tracking-widest text-secondary font-bold block">
              Live Kitchen Tracking
            </span>
            <h1 className="font-headline-md text-headline-md text-on-surface mt-0.5">
              Table {table.tableNumber} Orders
            </h1>
          </div>
          <span className="px-3 py-1 rounded-full bg-surface-container text-on-surface-variant font-label-md">
            0 Active
          </span>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-8 shadow-sm text-center flex flex-col items-center gap-3">
          <div className="w-12 h-12 rounded-full bg-surface-container-low text-primary flex items-center justify-center">
            <Clock className="w-6 h-6" />
          </div>
          <h2 className="font-headline-sm text-headline-sm text-on-surface">
            No orders placed yet for Table {table.tableNumber}
          </h2>
          <p className="font-body-sm text-on-surface-variant max-w-xs">
            Explore the menu, customize your dishes, and place an order to track kitchen progress in real time.
          </p>
          <button
            type="button"
            onClick={onBrowseMenu}
            className="mt-1 px-6 py-3 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label-md shadow-sm transition-colors cursor-pointer"
          >
            Explore Menu
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-space-md">
      {lastPlacedOrder && (
        <div className="rounded-xl bg-surface-container-low p-space-md shadow-sm flex items-center gap-3">
          <div className="w-9 h-9 rounded-full bg-[#e8f5e9] dark:bg-tertiary-container text-[#2e7d32] dark:text-[#51df96] flex items-center justify-center shrink-0">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="font-label-lg text-on-surface font-semibold">
              Order Confirmed · {lastPlacedOrder}
            </p>
            <p className="font-body-sm text-on-surface-variant mt-0.5">
              Sent to {restaurant.name}&apos;s kitchen for Table {table.tableNumber}. Status updates automatically below.
            </p>
          </div>
        </div>
      )}

      {/* Active Orders Stack */}
      {activeOrders.map((order) => {
        const currentStageIdx = Math.max(
          0,
          ORDER_STAGES.findIndex((s) => s.key === order.status)
        );
        const progressPct = STATUS_PROGRESS[order.status] ?? 20;
        const createdMs = new Date(order.createdAt).getTime();
        const etaDate = Number.isFinite(createdMs)
          ? new Date(createdMs + (order.estimatedPrepMins || 15) * 60_000)
          : null;
        const stationList = Array.from(
          new Set(order.items.map((i) => i.station).filter(Boolean))
        );

        return (
          <div key={order._id} className="flex flex-col gap-space-md lg:grid lg:grid-cols-2 lg:gap-6 lg:items-start">
            {/* Top Live Signal & KPI Pair Card */}
            <div className="bg-surface-container-low rounded-xl p-space-md shadow-sm">
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-headline-sm text-headline-sm text-on-surface font-semibold tracking-tight">
                    Order {order.orderNumber}
                  </span>
                  <span className="text-on-surface-variant font-body-sm">
                    · Table {order.tableNumber}
                  </span>
                </div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-secondary-fixed text-on-secondary-fixed shadow-xs shrink-0">
                  <span className="w-2 h-2 rounded-full bg-[#2e7d32] dark:bg-[#51df96] animate-pulse" />
                  <span className="font-label-sm uppercase tracking-wider font-bold">
                    {getOrderStageBadge(order.status)}
                  </span>
                </div>
              </div>

              <p className="font-body-sm text-on-surface-variant mb-4 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 text-secondary shrink-0" />
                Placed at {formatTime(order.createdAt)} ·{" "}
                {order.items.reduce((s, i) => s + i.quantity, 0)}{" "}
                {order.items.reduce((s, i) => s + i.quantity, 0) === 1
                  ? "item"
                  : "items"}
              </p>

              {/* KPI Pair */}
              <div className="grid grid-cols-2 gap-space-sm">
                <div className="bg-surface-container-lowest p-space-sm rounded-lg shadow-xs flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-label-sm uppercase tracking-wider text-on-surface-variant font-bold">
                      Est. Arrival
                    </span>
                    <Clock className="w-4 h-4 text-primary" />
                  </div>
                  <div className="font-headline-md text-headline-md text-on-surface font-semibold leading-tight">
                    {order.status === "served"
                      ? "Served"
                      : order.status === "ready"
                      ? "Ready"
                      : etaDate
                      ? formatTime(etaDate)
                      : `~${order.estimatedPrepMins}m`}
                  </div>
                  <div className="mt-2">
                    <div className="flex justify-between items-center font-label-sm text-on-surface-variant mb-1">
                      <span>Progress</span>
                      <span className="text-primary font-bold">
                        {order.status === "served"
                          ? "At table"
                          : order.status === "ready"
                          ? "Plated"
                          : `~${order.estimatedPrepMins}m prep`}
                      </span>
                    </div>
                    <div className="w-full bg-surface-container rounded-full h-1.5 overflow-hidden">
                      <div
                        className="bg-primary-container h-1.5 rounded-full transition-all duration-700"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="bg-surface-container-lowest p-space-sm rounded-lg shadow-xs flex flex-col justify-between">
                  <div className="flex items-center justify-between mb-1">
                    <span className="font-label-sm uppercase tracking-wider text-on-surface-variant font-bold">
                      Order Total
                    </span>
                    <Receipt className="w-4 h-4 text-secondary" />
                  </div>
                  <div className="font-price-headline text-price-headline text-on-surface">
                    {formatMoney(
                      restaurant.currencySymbol,
                      order.totalAmount,
                      restaurant.currency
                    )}
                  </div>
                  <div className="mt-2">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-secondary-fixed text-on-secondary-fixed font-label-sm font-semibold capitalize">
                      <CheckCircle2 className="w-3 h-3 text-[#2e7d32] dark:text-[#51df96]" />
                      {order.paymentStatus.replace(/_/g, " ")}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* Vertical Culinary Progression Timeline */}
            <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="font-label-sm text-secondary uppercase tracking-widest block font-bold">
                    Order Progression
                  </span>
                  <h2 className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                    {order.courseBadge || `Table ${order.tableNumber} Kitchen Ticket`}
                  </h2>
                </div>
                <span className="font-label-md px-2.5 py-1 rounded-full bg-surface-container text-on-surface-variant">
                  Step {currentStageIdx + 1} of {ORDER_STAGES.length}
                </span>
              </div>

              <div className="relative pl-6 space-y-5 before:absolute before:left-[11px] before:top-2 before:bottom-2 before:w-[2px] before:bg-surface-container-highest">
                {ORDER_STAGES.map((stage, idx) => {
                  const isDone = idx < currentStageIdx || order.status === "served";
                  const isCurrent = idx === currentStageIdx && order.status !== "served";

                  let stageTime = "";
                  let stageDetail = "";
                  if (stage.key === "pending") {
                    stageTime = formatTime(order.createdAt);
                    stageDetail = `Sent directly from Table ${order.tableNumber}`;
                  } else if (stage.key === "accepted") {
                    stageTime = formatTime(order.acceptedAt);
                    stageDetail = order.assignedChef
                      ? `Accepted by ${order.assignedChef}`
                      : "Kitchen host received your ticket";
                  } else if (stage.key === "preparing") {
                    stageTime = formatTime(order.preparingAt);
                    stageDetail =
                      stationList.length > 0
                        ? `Preparing across ${stationList.join(", ")} station`
                        : "Kitchen is preparing your order";
                  } else if (stage.key === "ready") {
                    stageTime = formatTime(order.readyAt);
                    stageDetail = order.assignedRunner
                      ? `Plated for runner ${order.assignedRunner}`
                      : "Final plating and quality check";
                  } else if (stage.key === "served") {
                    stageTime = formatTime(order.servedAt);
                    stageDetail = `Delivered to Table ${order.tableNumber}`;
                  }

                  if (isCurrent) {
                    return (
                      <div key={stage.key} className="relative flex items-start gap-3">
                        <div className="absolute -left-[23px] top-0 w-5 h-5 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shadow-md animate-pulse">
                          <Flame className="w-3 h-3" />
                        </div>
                        <div className="flex-1 bg-surface-container-low p-2.5 rounded-lg shadow-xs">
                          <div className="flex items-center justify-between gap-2 mb-0.5">
                            <span className="font-label-md text-primary font-bold tracking-tight">
                              {stage.label}
                            </span>
                            <span className="font-label-sm bg-primary text-on-primary px-2 py-0.5 rounded-full uppercase tracking-wider font-bold">
                              Active Now
                            </span>
                          </div>
                          <p className="font-body-sm text-on-surface mt-1 leading-relaxed">
                            {stageDetail}
                          </p>
                        </div>
                      </div>
                    );
                  }

                  if (isDone) {
                    return (
                      <div key={stage.key} className="relative flex items-start gap-3">
                        <div className="absolute -left-[23px] top-0.5 w-5 h-5 rounded-full bg-[#2e7d32] dark:bg-[#008551] text-white flex items-center justify-center shadow-xs">
                          <Check className="w-3 h-3" />
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="font-label-md text-on-surface font-semibold">
                              {stage.label}
                            </p>
                            {stageTime && (
                              <span className="font-body-sm text-on-surface-variant">
                                {stageTime}
                              </span>
                            )}
                          </div>
                          <p className="font-body-sm text-on-surface-variant">
                            {stageDetail}
                          </p>
                        </div>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={stage.key}
                      className="relative flex items-start gap-3 opacity-60"
                    >
                      <div className="absolute -left-[23px] top-0.5 w-5 h-5 rounded-full bg-surface-container-highest text-tertiary flex items-center justify-center">
                        <HandPlatter className="w-3 h-3" />
                      </div>
                      <div className="flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <p className="font-label-md text-on-surface font-medium">
                            {stage.label}
                          </p>
                        </div>
                        <p className="font-body-sm text-on-surface-variant">
                          {stageDetail}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Plates in Motion Breakdown */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold">
                  Plates in Motion
                </h3>
                <span className="font-label-sm text-secondary uppercase tracking-wider font-bold">
                  {order.items.length}{" "}
                  {order.items.length === 1 ? "Item" : "Items"} Tracked
                </span>
              </div>

              {order.items.map((line, idx) => {
                const imgKey = `${order._id}-${idx}`;
                const lineProgress = ITEM_PROGRESS[line.itemStatus] ?? 20;
                const lineTotal = line.unitPrice * line.quantity;

                return (
                  <div
                    key={imgKey}
                    className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm space-y-3"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex gap-3 min-w-0">
                        <div className="w-14 h-14 rounded-lg bg-surface-container-low overflow-hidden flex items-center justify-center shrink-0">
                          {line.imageUrl && !failedImages[imgKey] ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={line.imageUrl}
                              alt={line.name}
                              onError={() =>
                                setFailedImages((p) => ({ ...p, [imgKey]: true }))
                              }
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <UtensilsCrossed className="w-5 h-5 text-tertiary" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <h4 className="font-headline-sm text-headline-sm text-on-surface font-semibold leading-tight">
                            {line.quantity}× {line.name}
                          </h4>
                          {line.selectedCustomizations.length > 0 && (
                            <p className="font-body-sm text-on-surface-variant mt-0.5">
                              {line.selectedCustomizations
                                .map((c) => c.optionLabel)
                                .join(" · ")}
                            </p>
                          )}
                          {line.specialInstructions && (
                            <p className="font-body-sm text-primary mt-0.5">
                              Note: {line.specialInstructions}
                            </p>
                          )}
                          <div className="inline-flex items-center gap-1 mt-1 font-label-sm text-secondary capitalize">
                            <Flame className="w-3.5 h-3.5 text-primary" />
                            {line.station} station · {line.itemStatus}
                          </div>
                        </div>
                      </div>
                      <span className="font-price-headline text-price-headline text-on-surface shrink-0">
                        {formatMoney(
                          restaurant.currencySymbol,
                          lineTotal,
                          restaurant.currency
                        )}
                      </span>
                    </div>

                    <div>
                      <div className="flex justify-between items-center font-label-sm text-on-surface-variant mb-1">
                        <span className="capitalize">
                          Station status: {line.itemStatus}
                        </span>
                        <span className="text-primary font-bold">
                          {lineProgress}%
                        </span>
                      </div>
                      <div className="w-full bg-surface-container rounded-full h-2 overflow-hidden">
                        <div
                          className="bg-primary-container h-2 rounded-full transition-all duration-500"
                          style={{ width: `${lineProgress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}

      {/* Past / Completed / Rejected Orders Accordion */}
      {pastOrders.map((order) => {
        const isOpen = Boolean(expandedIds[order._id]);
        const isDeclined =
          order.status === "rejected" || order.status === "cancelled";

        return (
          <div
            key={order._id}
            className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm"
          >
            <button
              type="button"
              onClick={() =>
                setExpandedIds((p) => ({ ...p, [order._id]: !p[order._id] }))
              }
              className="w-full flex items-center justify-between text-left gap-2 cursor-pointer"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    isDeclined
                      ? "bg-error-container text-on-error-container"
                      : "bg-[#2e7d32] dark:bg-[#008551] text-white"
                  }`}
                >
                  <Check className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <h4 className="font-label-lg text-on-surface font-semibold truncate capitalize">
                    Order {order.orderNumber} · {order.status}
                  </h4>
                  <p className="font-body-sm text-on-surface-variant">
                    Placed {formatTime(order.createdAt)} · {order.items.length}{" "}
                    {order.items.length === 1 ? "item" : "items"}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="font-price-headline text-on-surface">
                  {formatMoney(
                    restaurant.currencySymbol,
                    order.totalAmount,
                    restaurant.currency
                  )}
                </span>
                <ChevronDown
                  className={`w-5 h-5 text-on-surface-variant transition-transform duration-200 ${
                    isOpen ? "rotate-180" : ""
                  }`}
                />
              </div>
            </button>

            {isOpen && (
              <div className="pt-3 mt-3 space-y-2 border-t border-surface-container-high">
                {isDeclined && order.rejectionReason && (
                  <p className="font-body-sm text-error bg-error-container/50 p-2 rounded-lg">
                    Reason: {order.rejectionReason}
                  </p>
                )}
                {order.items.map((line, i) => (
                  <div
                    key={`${order._id}-past-${i}`}
                    className="flex justify-between font-body-sm text-on-surface-variant"
                  >
                    <span>
                      {line.quantity}× {line.name}
                    </span>
                    <span className="text-on-surface font-medium tabular-nums">
                      {formatMoney(
                        restaurant.currencySymbol,
                        line.unitPrice * line.quantity,
                        restaurant.currency
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      })}

      {/* Next Course / Service Shortcut Banner */}
      <div className="bg-gradient-to-br from-surface-container-low to-surface-container p-space-md rounded-xl shadow-sm flex flex-col gap-3">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="font-label-sm uppercase tracking-widest text-secondary font-bold">
              Table {table.tableNumber} Concierge
            </span>
            <h3 className="font-headline-sm text-headline-sm text-on-surface font-semibold mt-0.5">
              Need Anything Else?
            </h3>
            <p className="font-body-sm text-on-surface-variant mt-1">
              Add another round of dishes, notify your table host, or review your check anytime.
            </p>
          </div>
          <Sparkles className="w-6 h-6 text-secondary shrink-0" />
        </div>
        <div className="flex items-center gap-2 pt-1">
          <button
            type="button"
            onClick={onBrowseMenu}
            className="flex-1 h-11 px-4 rounded-full bg-primary-container hover:bg-primary text-on-primary-container font-label-md font-semibold shadow-sm transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Add Items
          </button>
          <button
            type="button"
            onClick={onRequestAssistance}
            className="flex-1 h-11 px-4 rounded-full bg-surface-container-lowest text-on-surface font-label-md font-semibold shadow-sm hover:bg-surface-container transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
          >
            Call Host
          </button>
          <button
            type="button"
            onClick={onGoToService}
            className="h-11 px-4 rounded-full bg-surface-container-lowest text-primary font-label-md font-semibold shadow-sm hover:bg-surface-container transition-colors cursor-pointer"
          >
            Check
          </button>
        </div>
      </div>
    </section>
  );
}
