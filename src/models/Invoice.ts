import { Schema } from "mongoose";
import { defineModel, timestamps, type ObjectId, type Timestamps } from "./_define";

export type InvoiceStatus = "pending" | "paid" | "overdue" | "cancelled";

export interface IInvoice extends Timestamps {
  restaurantId: ObjectId;
  subscriptionId: ObjectId;
  invoiceNumber: string;
  planId: ObjectId;
  planName: string;
  amountPaise: number;
  taxPaise: number;
  totalPaise: number;
  currency: string;
  status: InvoiceStatus;
  dueDate: Date;
  paidAt?: Date;
  paymentId?: ObjectId;
  periodStart: Date;
  periodEnd: Date;
}

const InvoiceSchema = new Schema<IInvoice>(
  {
    restaurantId: { type: Schema.Types.ObjectId, ref: "Restaurant", required: true, index: true },
    subscriptionId: { type: Schema.Types.ObjectId, ref: "Subscription", required: true, index: true },
    invoiceNumber: { type: String, required: true, unique: true },
    planId: { type: Schema.Types.ObjectId, ref: "Plan", required: true },
    planName: { type: String, required: true },
    amountPaise: { type: Number, required: true, min: 0 },
    taxPaise: { type: Number, required: true, min: 0 },
    totalPaise: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true, default: "INR" },
    status: {
      type: String,
      enum: ["pending", "paid", "overdue", "cancelled"],
      required: true,
      default: "pending",
    },
    dueDate: { type: Date, required: true },
    paidAt: { type: Date },
    paymentId: { type: Schema.Types.ObjectId, ref: "SubscriptionPayment" },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
  },
  timestamps
);

InvoiceSchema.index({ restaurantId: 1, status: 1 });
InvoiceSchema.index({ dueDate: 1, status: 1 });

export const Invoice = defineModel<IInvoice>("Invoice", InvoiceSchema);
