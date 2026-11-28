import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type PaymentMethod =
  | "card_terminal"
  | "apple_pay"
  | "google_pay"
  | "upi"
  | "cash"
  | "split";

export type BillStatus =
  | "NOT_REQUESTED"
  | "PAYMENT_REQUESTED"
  | "CUSTOMER_CLAIMED_PAID"
  | "PAYMENT_REJECTED"
  | "PAID"
  | "CANCELLED";

export interface IBillLineItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
  customizations?: string;
}

export interface IBillHistoryEntry {
  event: string;
  actorRole: string;
  actorId?: string;
  actorName?: string;
  note?: string;
  timestamp: string;
}

export interface IPayment extends Document {
  restaurantId: Types.ObjectId;
  tableId: Types.ObjectId;
  tableNumber: string;
  orderIds: Types.ObjectId[];
  billNumber?: string;
  billStatus: BillStatus;
  customerSessionId?: string;
  items: IBillLineItem[];
  subtotal: number;
  taxAmount: number;
  serviceCharge: number;
  discountAmount: number;
  tipAmount: number;
  totalAmount: number;
  method: PaymentMethod;
  status: "pending" | "completed" | "refunded";
  splitCount: number;
  transactionRef: string;
  requestedAt?: Date;
  expiresAt?: Date;
  reminderSentAt?: Date;
  claimedPaidAt?: Date;
  customerUtr?: string;
  customerScreenshotUrl?: string;
  verifiedByUserId?: Types.ObjectId;
  verifiedByName?: string;
  verifiedAt?: Date;
  rejectedAt?: Date;
  rejectionReason?: string;
  upiIdSnapshot?: string;
  upiHolderSnapshot?: string;
  upiQrSnapshot?: string;
  upiInstructionsSnapshot?: string;
  history: IBillHistoryEntry[];
  paidAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const BillLineItemSchema = new Schema<IBillLineItem>(
  {
    menuItemId: { type: String, required: true },
    name: { type: String, required: true },
    quantity: { type: Number, required: true, min: 1 },
    unitPrice: { type: Number, required: true, min: 0 },
    lineTotal: { type: Number, required: true, min: 0 },
    customizations: { type: String },
  },
  { _id: false }
);

const BillHistoryEntrySchema = new Schema<IBillHistoryEntry>(
  {
    event: { type: String, required: true },
    actorRole: { type: String, required: true },
    actorId: { type: String },
    actorName: { type: String },
    note: { type: String },
    timestamp: { type: String, required: true },
  },
  { _id: false }
);

const PaymentSchema = new Schema<IPayment>(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      index: true,
    },
    tableId: {
      type: Schema.Types.ObjectId,
      ref: "Table",
      required: true,
      index: true,
    },
    tableNumber: { type: String, required: true },
    orderIds: [{ type: Schema.Types.ObjectId, ref: "Order", required: true }],
    billNumber: { type: String },
    billStatus: {
      type: String,
      enum: [
        "NOT_REQUESTED",
        "PAYMENT_REQUESTED",
        "CUSTOMER_CLAIMED_PAID",
        "PAYMENT_REJECTED",
        "PAID",
        "CANCELLED",
      ],
      default: "PAID",
      index: true,
    },
    customerSessionId: { type: String, index: { sparse: true } },
    items: { type: [BillLineItemSchema], default: [] },
    subtotal: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, required: true, min: 0 },
    serviceCharge: { type: Number, default: 0, min: 0 },
    discountAmount: { type: Number, default: 0, min: 0 },
    tipAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    method: {
      type: String,
      enum: ["card_terminal", "apple_pay", "google_pay", "upi", "cash", "split"],
      default: "card_terminal",
    },
    status: {
      type: String,
      enum: ["pending", "completed", "refunded"],
      default: "pending",
    },
    splitCount: { type: Number, default: 1, min: 1 },
    transactionRef: { type: String, default: "" },
    requestedAt: { type: Date },
    expiresAt: { type: Date },
    reminderSentAt: { type: Date },
    claimedPaidAt: { type: Date },
    customerUtr: { type: String },
    customerScreenshotUrl: { type: String },
    verifiedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    verifiedByName: { type: String },
    verifiedAt: { type: Date },
    rejectedAt: { type: Date },
    rejectionReason: { type: String },
    upiIdSnapshot: { type: String },
    upiHolderSnapshot: { type: String },
    upiQrSnapshot: { type: String },
    upiInstructionsSnapshot: { type: String },
    history: { type: [BillHistoryEntrySchema], default: [] },
    paidAt: { type: Date },
  },
  { timestamps: true }
);

PaymentSchema.index({ restaurantId: 1, createdAt: -1 });
PaymentSchema.index({ restaurantId: 1, billStatus: 1, createdAt: -1 });
PaymentSchema.index({ restaurantId: 1, tableId: 1, billStatus: 1 });

export const Payment: Model<IPayment> =
  mongoose.models.Payment || mongoose.model<IPayment>("Payment", PaymentSchema);
