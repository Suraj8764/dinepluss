import { Schema } from "mongoose";
import { defineModel, timestamps, type ObjectId, type Timestamps } from "./_define";

export type SubscriptionStatus = "TRIAL" | "ACTIVE" | "DUE_SOON" | "PAST_DUE" | "SUSPENDED" | "CANCELLED";

export interface ISubscriptionPayment {
  amountPaise: number;
  method: "manual_upi" | "razorpay";
  reference?: string;
  paidAt: Date;
  periodStart: Date;
  periodEnd: Date;
}

export interface ISubscription extends Timestamps {
  restaurantId: ObjectId;
  planId: ObjectId;
  status: SubscriptionStatus;
  currentPeriodStart: Date;
  currentPeriodEnd: Date;
  graceEndsAt?: Date;
  trialUsed: boolean;
  trialPass: boolean;
  /** Price locked at signup time so a later plan edit does not change existing MRR. */
  priceAtSignup: number;
  payments: ISubscriptionPayment[];
}

const PaymentSchema = new Schema<ISubscriptionPayment>(
  {
    amountPaise: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ["manual_upi", "razorpay"], required: true },
    reference: { type: String },
    paidAt: { type: Date, required: true },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
  },
  { _id: false }
);

const SubscriptionSchema = new Schema<ISubscription>(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, unique: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true, index: true },
    status: {
      type: String,
      enum: ["TRIAL", "ACTIVE", "DUE_SOON", "PAST_DUE", "SUSPENDED", "CANCELLED"],
      required: true,
      default: "TRIAL",
    },
    currentPeriodStart: { type: Date, required: true },
    currentPeriodEnd: { type: Date, required: true },
    graceEndsAt: { type: Date },
    trialUsed: { type: Boolean, default: false },
    trialPass: { type: Boolean, default: false },
    priceAtSignup: { type: Number, required: true, min: 0 },
    payments: { type: [PaymentSchema], default: [] },
  },
  timestamps
);

SubscriptionSchema.index({ status: 1, currentPeriodEnd: 1 });

export const Subscription = defineModel<ISubscription>("Subscription", SubscriptionSchema);
