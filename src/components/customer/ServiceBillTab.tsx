"use client";

import React from "react";
import {
  ArrowRight,
  BellRing,
  CheckCircle2,
  Droplets,
  History,
  Hourglass,
  Mic,
  ReceiptText,
  ShieldCheck,
  Split,
  Wifi,
  Wine,
  X,
} from "lucide-react";
import type {
  BillDTO,
  FeedbackDTO,
  OrderDTO,
  RestaurantDTO,
  RestaurantSettingsDTO,
  ServiceRequestDTO,
  TableDTO,
} from "@/types/platform";
import { formatMoney, formatTime } from "./format";
import { ManualPaymentSection } from "./ManualPaymentSection";
import { VoiceServiceRequest } from "./VoiceServiceRequest";

interface ServiceBillTabProps {
  restaurant: RestaurantDTO;
  table: TableDTO;
  settings: RestaurantSettingsDTO | null;
  unpaidOrders: OrderDTO[];
  serviceRequests: ServiceRequestDTO[];
  bill: BillDTO | null;
  guestSessionId: string;
  serverTimeOffsetMs?: number;
  existingFeedback?: FeedbackDTO | null;
  onBillUpdated?: (bill: BillDTO) => void;
  onFeedbackSubmitted?: (feedback: FeedbackDTO) => void;
  billTipPercent: number;
  onChangeTipPercent: (pct: number) => void;
  splitCount: number;
  onChangeSplitCount: (cnt: number) => void;
  recentDispatchNote: string | null;
  onDismissDispatchNote: () => void;
  onServiceAction: (
    type: ServiceRequestDTO["type"],
    note: string,
    toastText: string
  ) => void;
  onVoiceRequestSent: (request: ServiceRequestDTO, cooldown: boolean) => void;
}

const PAYMENT_LABELS: Record<string, string> = {
  cash: "Cash Settlement",
  upi: "Instant UPI QR",
  card: "Credit / Debit Card",
  online: "Digital Payment",
};

export function ServiceBillTab({
  restaurant,
  table,
  settings,
  unpaidOrders,
  serviceRequests,
  bill,
  guestSessionId,
  serverTimeOffsetMs = 0,
  existingFeedback = null,
  onBillUpdated,
  onFeedbackSubmitted,
  billTipPercent,
  onChangeTipPercent,
  splitCount,
  onChangeSplitCount,
  recentDispatchNote,
  onDismissDispatchNote,
  onServiceAction,
  onVoiceRequestSent,
}: ServiceBillTabProps) {
  const unpaidSubtotal = unpaidOrders.reduce((s, o) => s + o.subtotal, 0);
  const unpaidTax = unpaidOrders.reduce((s, o) => s + o.taxAmount, 0);
  const unpaidServiceCharge = unpaidOrders.reduce(
    (s, o) => s + (o.serviceCharge || 0),
    0
  );
  const effectiveTipPct =
    settings?.enableGratuity !== false ? billTipPercent : 0;
  const unpaidTip = unpaidSubtotal * (effectiveTipPct / 100);
  const unpaidTotal =
    unpaidSubtotal + unpaidTax + unpaidServiceCharge + unpaidTip;

  const latestWaiterReq = serviceRequests.find((sr) => sr.type === "waiter");
  const latestWaterReq = serviceRequests.find((sr) => sr.type === "water");
  const latestBillReq = serviceRequests.find((sr) => sr.type === "bill");
  const hasBillRequested =
    unpaidOrders.some((o) => o.paymentStatus === "bill_requested") ||
    Boolean(bill && bill.billStatus !== "CANCELLED");

  const paymentMethods =
    Array.isArray(settings?.paymentMethods) && settings.paymentMethods.length > 0
      ? settings.paymentMethods
      : ["cash", "upi"];

  return (
    <section className="flex flex-col gap-space-lg">
      {/* Active Manual UPI Bill Section (When admin or guest requested bill) */}
      {bill && bill.billStatus !== "CANCELLED" && (
        <ManualPaymentSection
          bill={bill}
          restaurant={restaurant}
          table={table}
          settings={settings}
          guestSessionId={guestSessionId}
          serverTimeOffsetMs={serverTimeOffsetMs}
          existingFeedback={existingFeedback}
          onBillUpdated={onBillUpdated}
          onFeedbackSubmitted={onFeedbackSubmitted}
          onServiceAction={onServiceAction}
        />
      )}

      {/* Live Service Dispatch Banner */}
      {recentDispatchNote && (
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-start justify-between gap-space-sm">
          <div className="flex items-start gap-space-sm">
            <div className="w-8 h-8 rounded-full bg-secondary-container flex items-center justify-center shrink-0 mt-0.5">
              <CheckCircle2 className="w-4 h-4 text-on-secondary-container" />
            </div>
            <div>
              <div className="font-label-lg text-on-surface">
                Service request sent
              </div>
              <div className="font-body-sm text-tertiary mt-0.5">
                {recentDispatchNote}
              </div>
            </div>
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={onDismissDispatchNote}
            className="text-tertiary hover:text-on-surface p-1 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* 2-Column Quick Service Action Cards */}
      <VoiceServiceRequest
        tableId={table._id}
        tableNumber={table.tableNumber}
        enabled={settings?.enableVoiceServiceRequests !== false}
        onRequestSent={onVoiceRequestSent}
      />

      <div className="grid grid-cols-2 md:grid-cols-4 gap-space-sm">
        <button
          type="button"
          onClick={() =>
            onServiceAction(
              "waiter",
              `Table ${table.tableNumber} (${table.zone}) requested waiter assistance`,
              `Waiter requested for Table ${table.tableNumber}`
            )
          }
          className="bg-surface-container-lowest active:scale-[0.98] transition-all rounded-xl p-space-md text-left flex flex-col justify-between shadow-sm cursor-pointer"
        >
          <div className="flex items-center justify-between mb-space-md">
            <div className="w-10 h-10 rounded-full bg-primary-fixed flex items-center justify-center text-primary">
              <BellRing className="w-5 h-5" />
            </div>
            {latestWaiterReq && latestWaiterReq.status !== "resolved" && (
              <span className="font-label-sm bg-secondary-fixed text-on-secondary-fixed px-2.5 py-1 rounded-full capitalize">
                {latestWaiterReq.status}
              </span>
            )}
          </div>
          <div>
            <div className="font-headline-sm text-headline-sm text-on-surface">
              Call Waiter
            </div>
            <div className="font-body-sm text-tertiary mt-1 flex items-center gap-1.5">
              {latestWaiterReq && latestWaiterReq.status !== "resolved" ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-primary animate-pulse shrink-0" />
                  <span>
                    {formatTime(latestWaiterReq.createdAt)} ·{" "}
                    {latestWaiterReq.status === "acknowledged"
                      ? "On the way"
                      : "Sent"}
                  </span>
                </>
              ) : (
                <span>Tap to notify table staff</span>
              )}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={() =>
            onServiceAction(
              "water",
              `Table ${table.tableNumber} (${table.zone}) requested water refill`,
              `Water service requested for Table ${table.tableNumber}`
            )
          }
          className="bg-surface-container-lowest active:scale-[0.98] transition-all rounded-xl p-space-md text-left flex flex-col justify-between shadow-sm cursor-pointer"
        >
          <div className="flex items-center justify-between mb-space-md">
            <div className="w-10 h-10 rounded-full bg-secondary-container flex items-center justify-center text-secondary">
              <Droplets className="w-5 h-5" />
            </div>
            {latestWaterReq && latestWaterReq.status !== "resolved" && (
              <span className="font-label-sm bg-[#e8f5e9] dark:bg-tertiary-container text-[#2e7d32] dark:text-[#51df96] px-2.5 py-1 rounded-full capitalize">
                {latestWaterReq.status}
              </span>
            )}
          </div>
          <div>
            <div className="font-headline-sm text-headline-sm text-on-surface">
              Table Water
            </div>
            <div className="font-body-sm text-tertiary mt-1 flex items-center gap-1.5">
              {latestWaterReq && latestWaterReq.status !== "resolved" ? (
                <>
                  <span className="w-2 h-2 rounded-full bg-[#2e7d32] dark:bg-[#51df96] shrink-0" />
                  <span>{formatTime(latestWaterReq.createdAt)} · Active</span>
                </>
              ) : (
                <span>Request water refill</span>
              )}
            </div>
          </div>
        </button>
      </div>

      {/* Guest Wi-Fi Card (only when enabled in settings) */}
      {settings?.includeWifiPasscode && settings.wifiSsid && (
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-space-sm">
            <div className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center text-primary shrink-0">
              <Wifi className="w-5 h-5" />
            </div>
            <div>
              <p className="font-label-lg text-on-surface">
                Guest Wi-Fi · {settings.wifiSsid}
              </p>
              <p className="font-body-sm text-tertiary">
                Passcode:{" "}
                <span className="font-mono font-semibold text-on-surface">
                  {settings.wifiPasscode}
                </span>
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Active Requests & Log */}
      <div>
        <div className="flex items-center justify-between mb-space-sm">
          <div className="flex items-center gap-1.5">
            <History className="w-4 h-4 text-secondary" />
            <h2 className="font-headline-sm text-headline-sm text-on-surface font-semibold">
              Service Requests
            </h2>
          </div>
          <span className="font-label-md text-tertiary">
            {serviceRequests.length}{" "}
            {serviceRequests.length === 1 ? "Request" : "Requests"}
          </span>
        </div>

        <div className="bg-surface-container-lowest rounded-xl p-space-sm shadow-sm space-y-space-xs">
          {serviceRequests.length === 0 ? (
            <div className="p-space-md text-center font-body-sm text-tertiary">
              No active service requests for Table {table.tableNumber}.
            </div>
          ) : (
            serviceRequests.map((sr) => {
              const Icon =
                sr.type === "water"
                  ? Droplets
                  : sr.type === "sommelier"
                  ? Wine
                  : sr.type === "bill"
                  ? ReceiptText
                  : BellRing;
              const badgeCls =
                sr.status === "resolved"
                  ? "bg-surface-container-highest text-tertiary"
                  : sr.status === "acknowledged"
                  ? "bg-[#e8f5e9] dark:bg-tertiary-container text-[#2e7d32] dark:text-[#51df96]"
                  : "bg-secondary-container text-on-secondary-container";

              return (
                <div
                  key={sr._id}
                  className={`p-space-sm rounded-lg bg-surface-container-low flex items-center justify-between gap-2 ${
                    sr.status === "resolved" ? "opacity-80" : ""
                  }`}
                >
                  <div className="flex items-start gap-space-sm min-w-0">
                    <div className="w-8 h-8 rounded-full bg-primary-fixed flex items-center justify-center text-primary shrink-0 mt-0.5">
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-label-lg text-on-surface capitalize">
                          {sr.type.replace(/_/g, " ")} Request
                          {sr.requestCount > 1 ? ` x${sr.requestCount}` : ""}
                        </span>
                        {sr.source === "voice" && (
                          <span className="inline-flex items-center gap-1 font-label-sm text-primary">
                            <Mic className="h-3 w-3" /> Voice
                          </span>
                        )}
                        <span
                          className={`font-label-sm px-2 py-0.5 rounded-full capitalize font-semibold ${badgeCls}`}
                        >
                          {sr.status === "acknowledged"
                            ? "On the way"
                            : sr.status === "resolved"
                              ? "Done"
                              : "Sent"}
                        </span>
                      </div>
                      <div className="font-body-sm text-tertiary mt-0.5 truncate">
                        {sr.acknowledgedBy ? `${sr.acknowledgedBy} · ` : ""}
                        {formatTime(sr.createdAt)}
                        {sr.type === "custom" && sr.source === "voice"
                          ? ` · ${sr.transcript || sr.note}`
                          : sr.note
                            ? ` · ${sr.note}`
                            : ""}
                      </div>
                    </div>
                  </div>
                  {sr.status === "resolved" ? (
                    <CheckCircle2 className="w-5 h-5 text-[#2e7d32] dark:text-[#51df96] shrink-0" />
                  ) : (
                    <Hourglass className="w-4 h-4 text-secondary shrink-0" />
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Table Folio & Check Settlement */}
      {(!bill || bill.billStatus === "CANCELLED") && (
        <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm">
          <div className="flex items-center justify-between pb-space-sm">
            <div>
              <div className="font-label-sm text-secondary tracking-widest uppercase font-bold">
                Table Folio
              </div>
              <h3 className="font-headline-md text-headline-md text-on-surface font-semibold tracking-tight">
                FINAL CHECK
              </h3>
            </div>
            <span
              className={`font-label-sm px-3 py-1 rounded-full uppercase tracking-wider font-semibold ${
                unpaidOrders.length === 0
                  ? "bg-[#e8f5e9] dark:bg-tertiary-container text-[#2e7d32] dark:text-[#51df96]"
                  : hasBillRequested
                  ? "bg-secondary-container text-on-secondary-container"
                  : "bg-primary-fixed text-primary"
              }`}
            >
              {unpaidOrders.length === 0
                ? "Settled"
                : hasBillRequested
                ? "Bill Requested"
                : "Unsettled"}
            </span>
          </div>

          <div className="bg-surface-container-low rounded-lg p-space-sm mt-space-xs mb-space-md">
            <div className="font-label-md text-on-surface font-medium">
              Table {table.tableNumber} ({table.zone})
            </div>
            <div className="font-body-sm text-tertiary mt-0.5">
              {unpaidOrders.length} open{" "}
              {unpaidOrders.length === 1 ? "order" : "orders"} in this session
            </div>
          </div>

          {unpaidOrders.length === 0 ? (
            <div className="py-6 text-center font-body-sm text-tertiary">
              No unpaid orders on Table {table.tableNumber} right now.
            </div>
          ) : (
            <>
              {/* Unpaid Ordered Dishes */}
              <div className="space-y-space-md mb-space-lg">
                {unpaidOrders.flatMap((order) =>
                  order.items.map((line, idx) => (
                    <div
                      key={`${order._id}-bill-${idx}`}
                      className="flex justify-between items-start gap-space-sm"
                    >
                      <div className="min-w-0">
                        <div className="font-label-lg text-on-surface">
                          {line.quantity}× {line.name}
                        </div>
                        <div className="font-body-sm text-tertiary truncate">
                          {line.selectedCustomizations.length > 0
                            ? line.selectedCustomizations
                                .map((c) => c.optionLabel)
                                .join(" · ")
                            : `Order ${order.orderNumber}`}
                        </div>
                      </div>
                      <span className="font-price-headline text-price-headline text-on-surface whitespace-nowrap">
                        {formatMoney(
                          restaurant.currencySymbol,
                          line.unitPrice * line.quantity,
                          restaurant.currency
                        )}
                      </span>
                    </div>
                  ))
                )}
              </div>

              {/* Subtotals Box */}
              <div className="bg-surface-container-low rounded-xl p-space-md space-y-space-sm mb-space-md">
                <div className="flex justify-between items-center font-body-md text-tertiary">
                  <span>Subtotal</span>
                  <span className="text-on-surface font-medium tabular-nums">
                    {formatMoney(
                      restaurant.currencySymbol,
                      unpaidSubtotal,
                      restaurant.currency
                    )}
                  </span>
                </div>
                {unpaidServiceCharge > 0 && (
                  <div className="flex justify-between items-center font-body-md text-tertiary">
                    <span>
                      Service Charge (
                      {(restaurant.serviceChargeRate * 100).toFixed(1)}%)
                    </span>
                    <span className="text-on-surface font-medium tabular-nums">
                      {formatMoney(
                        restaurant.currencySymbol,
                        unpaidServiceCharge,
                        restaurant.currency
                      )}
                    </span>
                  </div>
                )}
                <div className="flex justify-between items-center font-body-md text-tertiary">
                  <span>
                    Tax ({(restaurant.taxRate * 100).toFixed(1)}%)
                  </span>
                  <span className="text-on-surface font-medium tabular-nums">
                    {formatMoney(
                      restaurant.currencySymbol,
                      unpaidTax,
                      restaurant.currency
                    )}
                  </span>
                </div>
              </div>

              {/* Gratuity Estimator */}
              {settings?.enableGratuity !== false && (
                <div className="mb-space-lg">
                  <div className="flex justify-between items-center mb-space-xs">
                    <span className="font-label-lg text-on-surface">
                      Staff Gratuity Estimate
                    </span>
                    <span className="font-label-lg text-primary font-bold tabular-nums">
                      {formatMoney(
                        restaurant.currencySymbol,
                        unpaidTip,
                        restaurant.currency
                      )}{" "}
                      added
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-space-xs mt-space-xs">
                    {[0, 10, 15, 20].map((pct) => {
                      const tipVal = unpaidSubtotal * (pct / 100);
                      const active = billTipPercent === pct;
                      return (
                        <button
                          key={pct}
                          type="button"
                          onClick={() => onChangeTipPercent(pct)}
                          className={`py-2 px-1 rounded-full text-center font-label-md transition-all cursor-pointer ${
                            active
                              ? "bg-primary text-on-primary font-bold shadow-sm"
                              : "bg-surface-container-high text-on-surface hover:bg-surface-container"
                          }`}
                        >
                          {pct}% (
                          {formatMoney(
                            restaurant.currencySymbol,
                            Math.round(tipVal),
                            restaurant.currency
                          )}
                          )
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Total Balance Highlight Box */}
              <div className="bg-primary-fixed/50 rounded-xl p-space-md flex items-center justify-between gap-2">
                <div>
                  <div className="font-label-sm text-primary uppercase font-bold tracking-wider">
                    Total Balance Due
                  </div>
                  <div className="font-body-sm text-tertiary mt-0.5">
                    Incl. taxes{effectiveTipPct > 0 ? " & gratuity preview" : ""}
                  </div>
                </div>
                <div className="text-right">
                  <div className="font-headline-lg text-headline-lg text-primary font-bold tracking-tight tabular-nums">
                    {formatMoney(
                      restaurant.currencySymbol,
                      unpaidTotal,
                      restaurant.currency
                    )}
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* Settlement Actions */}
      {(!bill || bill.billStatus === "CANCELLED") && unpaidOrders.length > 0 && (
        <div className="space-y-space-md">
          {latestBillReq && latestBillReq.status === "active" ? (
            <div className="w-full min-h-[52px] bg-secondary-container text-on-secondary-container rounded-full font-label-lg flex items-center justify-center gap-2 shadow-sm py-3.5 px-4 text-center">
              <Hourglass className="w-5 h-5 animate-spin text-secondary shrink-0" />
              <span>Bill request already sent to waiter. Staff notified.</span>
            </div>
          ) : (
            <button
              type="button"
              onClick={() =>
                onServiceAction(
                  "bill",
                  `Table ${table.tableNumber} · Requested bill settlement`,
                  `Bill requested for Table ${table.tableNumber}`
                )
              }
              className="w-full min-h-[52px] bg-primary hover:bg-primary-container text-on-primary rounded-full font-label-lg flex items-center justify-center gap-2 shadow-md transition-colors py-3.5 cursor-pointer"
            >
              <span>Request Bill &amp; Settlement</span>
              <ArrowRight className="w-5 h-5" />
            </button>
          )}

          <div className="flex items-center justify-center gap-2 flex-wrap">
            {paymentMethods.map((method) => (
              <span
                key={method}
                className="font-label-sm bg-surface-container-lowest text-tertiary px-3 py-1.5 rounded-full shadow-xs"
              >
                {PAYMENT_LABELS[method] || method.toUpperCase()}
              </span>
            ))}
          </div>

          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex items-start gap-space-sm">
            <div className="w-7 h-7 rounded-full bg-secondary-fixed flex items-center justify-center text-on-secondary-fixed shrink-0 mt-0.5">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <p className="font-body-sm text-tertiary">
              Your check is settled directly with {restaurant.name} staff at Table {table.tableNumber}.
            </p>
          </div>
        </div>
      )}

      {/* Split Bill Card (when enabled & open orders exist & no active bill) */}
      {(!bill || bill.billStatus === "CANCELLED") &&
        settings?.enableSplitBill &&
        unpaidOrders.length > 0 && (
          <div className="bg-surface-container-lowest rounded-xl p-space-md shadow-sm flex flex-col gap-3">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-label-lg text-on-surface">Split Check</div>
                <div className="font-body-sm text-secondary font-semibold mt-0.5">
                  {formatMoney(
                    restaurant.currencySymbol,
                    unpaidTotal / splitCount,
                    restaurant.currency
                  )}{" "}
                  per guest ({splitCount} {splitCount === 1 ? "way" : "ways"})
                </div>
              </div>
              <div className="w-8 h-8 rounded-full bg-surface-container flex items-center justify-center text-tertiary">
                <Split className="w-4 h-4" />
              </div>
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {[1, 2, 3, 4].map((cnt) => (
                <button
                  key={cnt}
                  type="button"
                  onClick={() => onChangeSplitCount(cnt)}
                  className={`py-2 rounded-full font-label-md font-bold transition-colors cursor-pointer ${
                    splitCount === cnt
                      ? "bg-primary text-on-primary shadow-xs"
                      : "bg-surface-container-low text-on-surface-variant hover:bg-surface-container"
                  }`}
                >
                  {cnt}×
                </button>
              ))}
            </div>
          </div>
        )}
    </section>
  );
}
