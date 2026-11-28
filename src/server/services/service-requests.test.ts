import assert from "node:assert/strict";
import { test } from "node:test";
import type { TenantDb } from "@/lib/tenant-db";
import {
  createServiceRequest,
  type CreateServiceRequestParams,
  type ServiceRequestNotifier,
} from "./service-requests";

interface TestRequest {
  _id: string;
  restaurantId: string;
  tableId: string;
  tableNumber: string;
  tableZone: string;
  guestSessionId?: string;
  type: string;
  note: string;
  status: "active" | "acknowledged" | "resolved";
  source: "voice" | "tap";
  transcript?: string;
  language?: string;
  requestCount: number;
  lastRequestedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

function fakeTenantDb(restaurantId: string) {
  const requests: TestRequest[] = [];
  let nextId = 1;
  const db = {
    restaurantId,
    serviceRequests: {
      findOne: async (filter: { tableId?: string; type?: string }) =>
        requests.find(
          (request) =>
            request.tableId === filter.tableId &&
            request.type === filter.type &&
            request.status !== "resolved"
        ) ?? null,
      create: async (input: Omit<TestRequest, "_id" | "restaurantId" | "createdAt" | "updatedAt">) => {
        const now = new Date();
        const request: TestRequest = {
          ...input,
          _id: `request-${nextId++}`,
          restaurantId,
          createdAt: now,
          updatedAt: now,
        };
        requests.push(request);
        return request;
      },
      updateOne: async (
        filter: { _id?: string },
        update: {
          $inc?: { requestCount?: number };
          $set?: Partial<TestRequest>;
        }
      ) => {
        const request = requests.find((entry) => entry._id === filter._id);
        if (!request) return null;
        request.requestCount += update.$inc?.requestCount ?? 0;
        Object.assign(request, update.$set);
        return request;
      },
    },
    tables: {
      updateOne: async () => null,
      findById: async () => null,
    },
  };
  return { db: db as unknown as TenantDb, requests };
}

const noNotifications: ServiceRequestNotifier = {
  requested: async () => {},
  tableUpdated: async () => {},
};

function requestParams(
  db: TenantDb,
  tableId: string,
  tableNumber: string
): CreateServiceRequestParams {
  return {
    db,
    restaurantId: db.restaurantId,
    tableId,
    tableNumber,
    tableZone: "Dining",
    guestSessionId: `session-${tableNumber}`,
    type: "water",
    note: `Water requested at ${tableNumber}`,
    source: "tap",
  };
}

test("duplicate sends are coalesced, cooldown is enforced, and tables stay isolated", async () => {
  const restaurantA = fakeTenantDb("restaurant-a");
  const first = requestParams(restaurantA.db, "table-01", "01");
  const created = await createServiceRequest(first, noNotifications);
  const duplicate = await createServiceRequest(first, noNotifications);

  assert.equal(restaurantA.requests.length, 1);
  assert.equal(created.cooldown, false);
  assert.equal(duplicate.cooldown, true);
  assert.equal(duplicate.serviceRequest.requestCount, 1);
  const voiceDuplicate = await createServiceRequest(
    {
      ...first,
      source: "voice",
      transcript: "2 paani bottle chahiye",
      language: "hi-IN",
    },
    noNotifications
  );
  assert.equal(voiceDuplicate.serviceRequest.source, "voice");
  assert.equal(voiceDuplicate.serviceRequest.transcript, "2 paani bottle chahiye");

  restaurantA.requests[0].lastRequestedAt = new Date(Date.now() - 61_000);
  const afterCooldown = await createServiceRequest(first, noNotifications);
  assert.equal(restaurantA.requests.length, 1);
  assert.equal(afterCooldown.cooldown, false);
  assert.equal(afterCooldown.serviceRequest.requestCount, 2);

  await createServiceRequest(
    requestParams(restaurantA.db, "table-05", "05"),
    noNotifications
  );
  const restaurantB = fakeTenantDb("restaurant-b");
  await createServiceRequest(
    requestParams(restaurantB.db, "table-01", "01"),
    noNotifications
  );
  assert.equal(restaurantA.requests.length, 2);
  assert.equal(restaurantB.requests.length, 1);
});
