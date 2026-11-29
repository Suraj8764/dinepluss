import type { ServiceRequestType, TableStatus } from "@/data/schema";
import type { TenantDb } from "@/lib/tenant-db";
import { emitServiceRequest, emitTableUpdated } from "@/lib/realtime";
import { sendRestaurantPush } from "@/lib/push";

export interface ServiceRequestNotifier {
  requested: (
    restaurantId: string,
    tableId: string,
    payload: unknown
  ) => Promise<void>;
  tableUpdated: (restaurantId: string, table: unknown) => Promise<void>;
}

const realtimeNotifier: ServiceRequestNotifier = {
  requested: (restaurantId, tableId, payload) =>
    emitServiceRequest(restaurantId, tableId, "service:requested", payload),
  tableUpdated: emitTableUpdated,
};

export interface CreateServiceRequestParams {
  db: TenantDb;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  tableZone: string;
  guestSessionId?: string;
  type: ServiceRequestType;
  note: string;
  source: "voice" | "tap";
  transcript?: string;
  language?: string;
  audioPublicId?: string;
  audioFormat?: string;
}

export async function createServiceRequest(
  params: CreateServiceRequestParams,
  notifier: ServiceRequestNotifier = realtimeNotifier
) {
  const now = new Date();
  const existing = await params.db.serviceRequests.findOne({
    tableId: params.tableId,
    type: params.type,
    status: { $ne: "resolved" },
  });

  if (existing) {
    const lastRequestedAt = existing.lastRequestedAt ?? existing.createdAt;
    const withinCooldown = now.getTime() - new Date(lastRequestedAt).getTime() < 60_000;
    if (withinCooldown) {
      const needsVoiceMetadata = params.source === "voice";
      const needsLegacyCount = !Number.isFinite(existing.requestCount);
      const serviceRequest =
        needsVoiceMetadata || needsLegacyCount
          ? await params.db.serviceRequests.updateOne(
              { _id: existing._id },
              {
                $set: {
                  ...(needsVoiceMetadata
                    ? {
                        source: "voice",
                        ...(params.transcript ? { transcript: params.transcript } : {}),
                        ...(params.language ? { language: params.language } : {}),
                        ...(params.audioPublicId ? { audioPublicId: params.audioPublicId } : {}),
                        ...(params.audioFormat ? { audioFormat: params.audioFormat } : {}),
                      }
                    : {}),
                  ...(needsLegacyCount ? { requestCount: 1 } : {}),
                },
              }
            )
          : existing;
      return {
        serviceRequest: serviceRequest ?? existing,
        alreadyActive: true,
        cooldown: true,
      };
    }

    const requestFields = {
      lastRequestedAt: now,
      note: params.note,
      source: params.source,
      ...(params.transcript ? { transcript: params.transcript } : {}),
      ...(params.language ? { language: params.language } : {}),
      ...(params.audioPublicId ? { audioPublicId: params.audioPublicId } : {}),
      ...(params.audioFormat ? { audioFormat: params.audioFormat } : {}),
    };
    const requestUpdate = Number.isFinite(existing.requestCount)
      ? { $inc: { requestCount: 1 }, $set: requestFields }
      : { $set: { ...requestFields, requestCount: 2 } };
    const serviceRequest = await params.db.serviceRequests.updateOne(
      { _id: existing._id },
      requestUpdate
    );
    if (!serviceRequest) {
      throw new Error("Active service request disappeared while updating its count");
    }
    await notifier.requested(params.restaurantId, params.tableId, serviceRequest);
    return {
      serviceRequest,
      alreadyActive: true,
      cooldown: false,
    };
  }

  const serviceRequest = await params.db.serviceRequests.create({
    tableId: params.tableId,
    tableNumber: params.tableNumber,
    tableZone: params.tableZone,
    ...(params.guestSessionId ? { guestSessionId: params.guestSessionId } : {}),
    type: params.type,
    note: params.note,
    status: "active",
    source: params.source,
    ...(params.transcript ? { transcript: params.transcript } : {}),
    ...(params.language ? { language: params.language } : {}),
    ...(params.audioPublicId ? { audioPublicId: params.audioPublicId } : {}),
    ...(params.audioFormat ? { audioFormat: params.audioFormat } : {}),
    requestCount: 1,
    lastRequestedAt: now,
  });

  let nextStatus: TableStatus | undefined;
  if (params.type === "bill") {
    nextStatus = "bill_requested";
  } else if (params.type === "waiter" || params.type === "sommelier") {
    nextStatus = "call_waiter";
  }
  const updatedTable =
    (await params.db.tables.updateOne(
      { _id: params.tableId },
      {
        $set: {
          ...(nextStatus ? { status: nextStatus } : {}),
          lastActiveAt: now,
        },
      }
    )) ?? (await params.db.tables.findById(params.tableId));

  await notifier.requested(params.restaurantId, params.tableId, serviceRequest);
  if (updatedTable) await notifier.tableUpdated(params.restaurantId, updatedTable);

  const notificationDb = params.db.notifications as typeof params.db.notifications | undefined;
  if (notificationDb) {
    await notificationDb.create({
      targetRoles: ["owner", "restaurant_admin", "manager", "waiter"],
      type: "service_request",
      title: "DinePlus — New Customer Request",
      body: `Table ${params.tableNumber} · ${params.type.replace("_", " ")}`,
      data: { serviceRequestId: serviceRequest._id, tableId: params.tableId, tableNumber: params.tableNumber, type: params.type },
    });
  }
  const pushDb = params.db.pushSubscriptions as typeof params.db.pushSubscriptions | undefined;
  if (pushDb) {
    const subscriptions = await pushDb.find({});
    await sendRestaurantPush(subscriptions.map((item) => ({ endpoint: item.endpoint, p256dh: item.p256dh, auth: item.auth })), {
      title: "DinePlus — New Customer Request",
      body: `Table ${params.tableNumber} needs assistance.`,
      url: "/waiter",
      tag: `service-request-${serviceRequest._id}`,
    });
  }

  return {
    serviceRequest,
    alreadyActive: false,
    cooldown: false,
  };
}
