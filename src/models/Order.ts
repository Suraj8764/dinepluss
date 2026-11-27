import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type OrderStatus =
  | "pending"
  | "accepted"
  | "preparing"
  | "ready"
  | "served"
  | "completed"
  | "rejected"
  | "cancelled";

export type PaymentStatus = "unpaid" | "bill_requested" | "paid";
export type ItemPrepStatus = "queued" | "prepping" | "plated" | "done";

export interface ISelectedCustomization {
  groupId: string;
  groupName: string;
  optionId: string;
  optionLabel: string;
  priceDelta: number;
}

export interface IOrderItem {
  menuItemId: Types.ObjectId;
  name: string;
  imageUrl: string;
  unitPrice: number;
  quantity: number;
  selectedCustomizations: ISelectedCustomization[];
  addPairing: boolean;
  pairingNote?: string;
  pairingPrice: number;
  specialInstructions?: string;
  station: string;
  itemStatus: ItemPrepStatus;
}

export interface IOrder extends Document {
  restaurantId: Types.ObjectId;
  tableId: Types.ObjectId;
  tableNumber: string;
  tableZone: string;
  orderNumber: string;
  idempotencyKey?: string;
  guestSessionId: string;
  guestLabel: string;
  items: IOrderItem[];
  subtotal: number;
  taxAmount: number;
  serviceCharge: number;
  tipAmount: number;
  totalAmount: number;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  rejectionReason?: string;
  assignedChef?: string;
  assignedRunner?: string;
  courseBadge?: string;
  estimatedPrepMins: number;
  acceptedAt?: Date;
  preparingAt?: Date;
  readyAt?: Date;
  servedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const SelectedCustomizationSchema = new Schema<ISelectedCustomization>(
  {
    groupId: { type: String, required: true },
    groupName: { type: String, required: true },
    optionId: { type: String, required: true },
    optionLabel: { type: String, required: true },
    priceDelta: { type: Number, default: 0 },
  },
  { _id: false }
);

const OrderItemSchema = new Schema<IOrderItem>(
  {
    menuItemId: { type: Schema.Types.ObjectId, ref: "MenuItem", required: true },
    name: { type: String, required: true },
    imageUrl: { type: String, required: true },
    unitPrice: { type: Number, required: true, min: 0 },
    quantity: { type: Number, required: true, min: 1 },
    selectedCustomizations: { type: [SelectedCustomizationSchema], default: [] },
    addPairing: { type: Boolean, default: false },
    pairingNote: { type: String },
    pairingPrice: { type: Number, default: 0 },
    specialInstructions: { type: String },
    station: { type: String, default: "hot" },
    itemStatus: {
      type: String,
      enum: ["queued", "prepping", "plated", "done"],
      default: "queued",
    },
  },
  { _id: false }
);

const OrderSchema = new Schema<IOrder>(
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
    tableZone: { type: String, required: true },
    orderNumber: { type: String, required: true },
    idempotencyKey: { type: String },
    guestSessionId: { type: String, required: true, index: { sparse: true } },
    guestLabel: { type: String, default: "Verified Seated" },
    items: { type: [OrderItemSchema], required: true },
    subtotal: { type: Number, required: true, min: 0 },
    taxAmount: { type: Number, required: true, min: 0 },
    serviceCharge: { type: Number, default: 0, min: 0 },
    tipAmount: { type: Number, default: 0, min: 0 },
    totalAmount: { type: Number, required: true, min: 0 },
    status: {
      type: String,
      enum: [
        "pending",
        "accepted",
        "preparing",
        "ready",
        "served",
        "completed",
        "rejected",
        "cancelled",
      ],
      default: "pending",
      index: true,
    },
    paymentStatus: {
      type: String,
      enum: ["unpaid", "bill_requested", "paid"],
      default: "unpaid",
    },
    rejectionReason: { type: String },
    assignedChef: { type: String },
    assignedRunner: { type: String },
    courseBadge: { type: String },
    estimatedPrepMins: { type: Number, default: 15 },
    acceptedAt: { type: Date },
    preparingAt: { type: Date },
    readyAt: { type: Date },
    servedAt: { type: Date },
    completedAt: { type: Date },
  },
  { timestamps: true }
);

OrderSchema.index({ restaurantId: 1, status: 1, createdAt: -1 });
OrderSchema.index({ restaurantId: 1, tableId: 1, createdAt: -1 });
OrderSchema.index({ restaurantId: 1, idempotencyKey: 1 }, { unique: true, sparse: true });

export const Order: Model<IOrder> =
  mongoose.models.Order || mongoose.model<IOrder>("Order", OrderSchema);
