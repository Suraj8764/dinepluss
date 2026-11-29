import { Schema } from "mongoose";
import { defineModel, tenantField, timestamps, type ObjectId } from "./_define";

export interface IPushSubscription {
  restaurantId: ObjectId;
  userId: ObjectId;
  endpoint: string;
  p256dh: string;
  auth: string;
  createdAt: Date;
  updatedAt: Date;
}

const PushSubscriptionSchema = new Schema<IPushSubscription>(
  {
    ...tenantField,
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    endpoint: { type: String, required: true, trim: true, maxlength: 2000 },
    p256dh: { type: String, required: true },
    auth: { type: String, required: true },
  },
  timestamps
);

PushSubscriptionSchema.index({ endpoint: 1 }, { unique: true });
PushSubscriptionSchema.index({ restaurantId: 1, userId: 1 });

export const PushSubscription = defineModel<IPushSubscription>("PushSubscription", PushSubscriptionSchema);
