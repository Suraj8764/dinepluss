import { getStore } from "@/data";
import type { DataStore } from "@/data/store";
import type { Collection, Filter, Update } from "@/data/query";
import type { Entities } from "@/data/schema";
import type { NewRow, Row } from "@/data/fields";
import type { UserRole } from "@/data/schema";
import { ForbiddenError, type Role } from "@/lib/permissions";

/** Session fields the data layer needs. restaurantId must come from the verified server session. */
export interface TenantActor {
  role: Role | UserRole;
  restaurantId?: string | null;
}

export class TenantContextError extends ForbiddenError {
  constructor(message = "Tenant context is missing or invalid") {
    super(message);
    this.name = "TenantContextError";
  }
}

/** Platform-level collections that are not owned by a single restaurant. */
type PlatformEntity = "restaurants" | "plans";
export type TenantEntityName = Exclude<keyof Entities, PlatformEntity>;

export interface TenantCollection<T extends { _id: string }, N> {
  find: Collection<T, N>["find"];
  findOne: Collection<T, N>["findOne"];
  findById: Collection<T, N>["findById"];
  count: Collection<T, N>["count"];
  exists: Collection<T, N>["exists"];
  groupCount: Collection<T, N>["groupCount"];
  sum: Collection<T, N>["sum"];
  /** restaurantId is injected; supplying a different one is rejected. */
  create(doc: Omit<N, "restaurantId"> & { restaurantId?: string }): Promise<T>;
  createIfAbsent(match: Filter<T>, doc: Omit<N, "restaurantId"> & { restaurantId?: string }): Promise<T | null>;
  updateOne: Collection<T, N>["updateOne"];
  updateMany: Collection<T, N>["updateMany"];
  deleteOne: Collection<T, N>["deleteOne"];
  deleteMany: Collection<T, N>["deleteMany"];
}

export type TenantDb = { readonly restaurantId: string } & {
  [K in TenantEntityName]: TenantCollection<Row<Entities[K]>, NewRow<Entities[K]>>;
};

const FORBIDDEN_OPERATORS = new Set(["$where", "$expr", "$function", "$accumulator", "$regex"]);
const ID_PATTERN = /^(?:[0-9a-fA-F]{24}|[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;

function normalizeId(value: unknown): string {
  if (typeof value !== "string" || !ID_PATTERN.test(value)) throw new TenantContextError();
  return value.toLowerCase();
}

function sameId(value: unknown, id: string): boolean {
  return typeof value === "string" && value.toLowerCase() === id;
}

function assertNoForbiddenOperators(value: unknown): void {
  if (Array.isArray(value)) return value.forEach(assertNoForbiddenOperators);
  if (value && typeof value === "object" && !(value instanceof Date)) {
    for (const [key, nested] of Object.entries(value)) {
      if (FORBIDDEN_OPERATORS.has(key)) throw new TenantContextError(`Operator ${key} is not allowed`);
      assertNoForbiddenOperators(nested);
    }
  }
}

function scopeCollection<T extends { _id: string }, N>(rid: string, base: Collection<T, N>): TenantCollection<T, N> {
  const scope = (filter: Filter<T> = {} as Filter<T>): Filter<T> => {
    assertNoForbiddenOperators(filter);
    const supplied = (filter as { restaurantId?: unknown }).restaurantId;
    if (supplied !== undefined && !sameId(supplied, rid)) throw new TenantContextError("Cross-tenant filter rejected");
    return { ...filter, restaurantId: rid } as Filter<T>;
  };

  const guardUpdate = (update: Update<T>): void => {
    assertNoForbiddenOperators(update);
    const set = update.$set as { restaurantId?: unknown } | undefined;
    if (set && "restaurantId" in set && !sameId(set.restaurantId, rid)) {
      throw new TenantContextError("restaurantId cannot be changed");
    }
    const unset = update.$unset as { restaurantId?: unknown } | undefined;
    if (unset && "restaurantId" in unset) throw new TenantContextError("restaurantId cannot be changed");
    if ((update as { restaurantId?: unknown }).restaurantId !== undefined) {
      throw new TenantContextError("restaurantId cannot be changed");
    }
  };

  const scopedDoc = (doc: Record<string, unknown>): N => {
    assertNoForbiddenOperators(doc);
    if (doc.restaurantId !== undefined && !sameId(doc.restaurantId, rid)) {
      throw new TenantContextError("Cross-tenant create rejected");
    }
    return { ...doc, restaurantId: rid } as N;
  };

  return {
    find: (filter, options) => base.find(scope(filter), options),
    findOne: (filter, options) => base.findOne(scope(filter), options),
    findById: (id, options) => base.findOne(scope({ _id: id } as Filter<T>), options),
    count: (filter) => base.count(scope(filter)),
    exists: (filter) => base.exists(scope(filter)),
    groupCount: (by, filter) => base.groupCount(by, scope(filter)),
    sum: (field, filter) => base.sum(field, scope(filter)),
    create: (doc) => base.create(scopedDoc(doc as Record<string, unknown>)),
    createIfAbsent: (match, doc) => base.createIfAbsent(scope(match), scopedDoc(doc as Record<string, unknown>)),
    updateOne: (filter, update) => {
      guardUpdate(update);
      return base.updateOne(scope(filter), update);
    },
    updateMany: (filter, update) => {
      guardUpdate(update);
      return base.updateMany(scope(filter), update);
    },
    deleteOne: (filter) => base.deleteOne(scope(filter)),
    deleteMany: (filter) => base.deleteMany(scope(filter)),
  };
}

const TENANT_ENTITIES: readonly TenantEntityName[] = [
  "restaurantSettings",
  "users",
  "subscriptions",
  "branches",
  "tables",
  "qrCodes",
  "menuCategories",
  "menuItems",
  "menuVariants",
  "customizationGroups",
  "orders",
  "payments",
  "serviceRequests",
  "staffAssignments",
  "customerSessions",
  "reviews",
  "feedbacks",
  "notifications",
  "pushSubscriptions",
  "auditLogs",
  "inviteTokens",
  "aiScanJobs",
  "counters",
  "supportMessages",
];

/** Pure constructor (store injected) so isolation can be tested without a database. */
export function createTenantDb(store: DataStore, restaurantId: string): TenantDb {
  const rid = normalizeId(restaurantId);
  const db: Record<string, unknown> = { restaurantId: rid };
  for (const name of TENANT_ENTITIES) {
    db[name] = scopeCollection(rid, store[name] as unknown as Collection<{ _id: string }, unknown>);
  }
  return db as TenantDb;
}

export function resolveSessionTenantId(session: TenantActor): string {
  if (session.role === "super_admin") {
    throw new TenantContextError("Super admin must use getTenantDbForPlatform with an explicit restaurant");
  }
  return normalizeId(session.restaurantId);
}

/** For restaurant users: tenant comes from the session, never from the request. */
export async function getTenantDb(session: TenantActor): Promise<TenantDb> {
  const rid = resolveSessionTenantId(session);
  return createTenantDb(await getStore(), rid);
}

/** Platform owner acting on one specific restaurant (support, analytics, provisioning). */
export async function getTenantDbForPlatform(session: TenantActor, restaurantId: string): Promise<TenantDb> {
  if (session.role !== "super_admin") throw new ForbiddenError("Platform access required");
  return createTenantDb(await getStore(), restaurantId);
}

/** Public customer routes: restaurant resolved from slug and table session, not from the client body. */
export async function getTenantDbFromVerifiedSession(restaurantId: string): Promise<TenantDb> {
  return createTenantDb(await getStore(), restaurantId);
}
