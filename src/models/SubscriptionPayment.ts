import { Schema } from "mongoose";
import { defineModel, timestamps, type ObjectId, type Timestamps } from "./_define";

export type PaymentStatus = "pending" | "claimed" | "paid" | "rejected";
export type PaymentMethod = "manual_upi" | "razorpay";

export interface ISubscriptionPayment extends Timestamps {
  restaurantId: ObjectId;
  subscriptionId: ObjectId;
  invoiceId?: ObjectId;
  amountPaise: number;
  method: PaymentMethod;
  status: PaymentStatus;
  reference?: string;
  utr?: string;
  screenshotUrl?: string;
  rejectionReason?: string;
  verifiedBy?: ObjectId;
  verifiedAt?: Date;
  periodStart: Date;
  periodEnd: Date;
  metadata?: Record<string, unknown>;
}

const SubscriptionPaymentSchema = new Schema<ISubscriptionPayment>(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: "Subscription", required: true, index: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: "Invoice", index: true },
    amountPaise: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ["manual_upi", "razorpay"], required: true },
    status: {
      type: String,
      enum: ["pending", "claimed", "paid", "rejected"],
      required: true,
      default: "pending",
    },
    reference: { type: String },
    utr: { type: String, index: true },
    screenshotUrl: { type: String },
    rejectionReason: { type: String },
    verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    verifiedAt: { type: Date },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    metadata: { type: Schema.Types.Mixed },
  },
  timestamps
);

SubscriptionPaymentSchema.index({ restaurantId: 1, status: 1 });
SubscriptionPaymentSchema.index({ utr: 1 });
SubscriptionPaymentSchema.index(
  { utr: 1 },
  { unique: true, partialFilterExpression: { utr: { $type: "string" }, status: { $in: ["claimed", "paid", "rejected"] } } }
);
SubscriptionPaymentSchema.index({ status: 1, createdAt: 1 });

export const SubscriptionPayment = defineModel<ISubscriptionPayment>("SubscriptionPayment", SubscriptionPaymentSchema);
