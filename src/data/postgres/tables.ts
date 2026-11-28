import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  type AnyPgColumn,
  type PgColumn,
  type PgColumnBuilderBase,
  type PgTable,
} from "drizzle-orm/pg-core";
import { sql, type SQL } from "drizzle-orm";
import { entities, type EntityName } from "../schema";
import type { AnyEntityDef, FieldMeta, IndexDef } from "../fields";

export type DynTable = PgTable & Record<string, PgColumn>;

export function toSnake(name: string): string {
  return name.replace(/[A-Z]/g, (c) => `_${c.toLowerCase()}`);
}

type AnyBuilder = PgColumnBuilderBase & {
  notNull(): AnyBuilder;
  default(value: unknown): AnyBuilder;
  unique(): AnyBuilder;
  array(): AnyBuilder;
  references(ref: () => AnyPgColumn, actions: { onDelete: "cascade" | "set null" }): AnyBuilder;
};

function baseColumn(meta: FieldMeta, dbName: string): AnyBuilder {
  switch (meta.kind) {
    case "id":
      return uuid(dbName) as unknown as AnyBuilder;
    case "str":
      return text(dbName) as unknown as AnyBuilder;
    case "int":
      return integer(dbName) as unknown as AnyBuilder;
    case "num":
      return doublePrecision(dbName) as unknown as AnyBuilder;
    case "bool":
      return boolean(dbName) as unknown as AnyBuilder;
    case "date":
      return timestamp(dbName, { withTimezone: true, mode: "date" }) as unknown as AnyBuilder;
    case "json":
      return jsonb(dbName) as unknown as AnyBuilder;
    case "strs":
      return (text(dbName) as unknown as AnyBuilder).array();
    case "ids":
      return (uuid(dbName) as unknown as AnyBuilder).array();
  }
}

/** Static defaults and function defaults that yield plain JSON/array literals are mirrored in the DB. */
export function dbDefaultOf(meta: FieldMeta): { has: boolean; value?: unknown } {
  if (!meta.hasDefault) return { has: false };
  const value = typeof meta.defaultValue === "function" ? (meta.defaultValue as () => unknown)() : meta.defaultValue;
  if (value === undefined || value === null) return { has: false };
  if (value instanceof Date) return { has: false };
  return { has: true, value };
}

function literal(value: string | number | boolean): SQL {
  if (typeof value === "boolean") return sql.raw(value ? "true" : "false");
  if (typeof value === "number") {
    if (!Number.isFinite(value)) throw new Error("Index predicate numbers must be finite");
    return sql.raw(String(value));
  }
  return sql.raw(`'${value.replace(/'/g, "''")}'`);
}

function indexName(entity: AnyEntityDef, def: IndexDef): string {
  const cols = def.fields.map(toSnake).join("_");
  const where = def.where ? `_where_${Object.keys(def.where).map(toSnake).join("_")}` : "";
  const name = `${entity.table}_${cols}${where}${def.unique ? "_uidx" : "_idx"}`;
  if (name.length > 63) throw new Error(`Index name too long (${name.length}): ${name}`);
  return name;
}

const registry = {} as Record<EntityName, DynTable>;

function buildTable(entity: AnyEntityDef): DynTable {
  const cols: Record<string, PgColumnBuilderBase> = {
    id: uuid("id").primaryKey().defaultRandom(),
  };

  for (const [key, meta] of Object.entries(entity.fields) as [string, FieldMeta][]) {
    let col = baseColumn(meta, toSnake(key));
    if (!meta.optional) col = col.notNull();
    const def = dbDefaultOf(meta);
    if (def.has) col = col.default(def.value);
    if (meta.isUnique) col = col.unique();
    if (key === "restaurantId") {
      const onDelete = entity.table === "audit_logs" ? "set null" : "cascade";
      col = col.references(() => registry.restaurants.id as AnyPgColumn, { onDelete });
    }
    cols[key] = col;
  }

  if (entity.timestamps !== "none") {
    cols.createdAt = timestamp("created_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();
  }
  if (entity.timestamps === "both") {
    cols.updatedAt = timestamp("updated_at", { withTimezone: true, mode: "date" }).notNull().defaultNow();
  }

  const table = pgTable(entity.table, cols as unknown as Parameters<typeof pgTable>[1], (t) =>
    entity.indexes.map((def: IndexDef) => {
      const col = (field: string): PgColumn => {
        const c = (t as Record<string, PgColumn | undefined>)[field];
        if (!c) throw new Error(`Unknown field "${field}" referenced by an index on ${entity.table}`);
        return c;
      };
      const builder = (def.unique ? uniqueIndex(indexName(entity, def)) : index(indexName(entity, def))).on(
        ...(def.fields.map(col) as [PgColumn, ...PgColumn[]])
      );
      if (!def.where) return builder;
      const predicates = Object.entries(def.where).map(([field, value]) => sql`${col(field)} = ${literal(value)}`);
      return builder.where(sql.join(predicates, sql` and `));
    })
  );
  return table as unknown as DynTable;
}

for (const [name, entity] of Object.entries(entities) as [EntityName, AnyEntityDef][]) {
  registry[name] = buildTable(entity);
}

export const pgTables: Readonly<Record<EntityName, DynTable>> = registry;

/** One named export per table so drizzle-kit can discover them. */
export const {
  restaurants: restaurantsTable,
  restaurantSettings: restaurantSettingsTable,
  users: usersTable,
  plans: plansTable,
  subscriptions: subscriptionsTable,
  branches: branchesTable,
  tables: tablesTable,
  qrCodes: qrCodesTable,
  menuCategories: menuCategoriesTable,
  menuItems: menuItemsTable,
  menuVariants: menuVariantsTable,
  customizationGroups: customizationGroupsTable,
  orders: ordersTable,
  payments: paymentsTable,
  serviceRequests: serviceRequestsTable,
  staffAssignments: staffAssignmentsTable,
  customerSessions: customerSessionsTable,
  reviews: reviewsTable,
  feedbacks: feedbacksTable,
  notifications: notificationsTable,
  auditLogs: auditLogsTable,
  inviteTokens: inviteTokensTable,
  aiScanJobs: aiScanJobsTable,
  counters: countersTable,
  supportMessages: supportMessagesTable,
} = registry;
