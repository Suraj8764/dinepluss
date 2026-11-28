import { Schema } from "mongoose";
import { defineModel, type ObjectId } from "./_define";

export const AUDIT_ACTIONS = [
  "restaurant.create",
  "restaurant.update",
  "restaurant.suspend",
  "restaurant.activate",
  "restaurant.admin_reset",
  "user.role_change",
  "user.invite",
  "user.deactivate",
  "menu.price_change",
  "menu.publish",
  "payment.mark",
  "payment.claim",
  "payment.verify",
  "payment.reject",
  "payment.razorpay",
  "subscription.reminder",
  "subscription.extend",
  "subscription.status_change",
  "plan.change",
  "plan.edit",
  "qr.regenerate",
  "auth.login_failed",
  "auth.invite_accepted",
  "restaurant.impersonate",
] as const;

export type AuditAction = (typeof AUDIT_ACTIONS)[number];

export interface IAuditLog {
  /** Absent for platform-level actions. */
  restaurantId?: ObjectId;
  actorId?: ObjectId;
  actorRole?: string;
  action: AuditAction;
  entityType: string;
  entityId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant" },
    actorId: { type: Schema.Types.ObjectId, ref: "User" },
    actorRole: { type: String },
    action: { type: String, enum: AUDIT_ACTIONS, required: true },
    entityType: { type: String, required: true },
    entityId: { type: String },
    metadata: { type: Schema.Types.Mixed },
    ip: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

AuditLogSchema.index({ restaurantId: 1, createdAt: -1 });
AuditLogSchema.index({ action: 1, createdAt: -1 });
AuditLogSchema.index(
  { action: 1, entityId: 1 },
  { unique: true, partialFilterExpression: { action: "subscription.reminder", entityId: { $type: "string" } } }
);

export const AuditLog = defineModel<IAuditLog>("AuditLog", AuditLogSchema);
