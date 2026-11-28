import mongoose, { Schema, Document, Model, Types } from "mongoose";

export interface IFeedback extends Document {
  restaurantId: Types.ObjectId;
  tableId: Types.ObjectId;
  tableNumber: string;
  tableZone: string;
  orderId: Types.ObjectId;
  billId: Types.ObjectId;
  billNumber: string;
  customerSessionId: string;
  rating: number;
  comment: string;
  tags: string[];
  googleReviewClicked: boolean;
  googleReviewClickedAt?: Date;
  submittedAt?: Date;
  status: "new" | "resolved";
  resolvedByUserId?: Types.ObjectId;
  resolvedByName?: string;
  resolvedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const FeedbackSchema = new Schema<IFeedback>(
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
    tableZone: { type: String, default: "Main Hall" },
    orderId: {
      type: Schema.Types.ObjectId,
      ref: "Order",
      required: true,
    },
    billId: {
      type: Schema.Types.ObjectId,
      ref: "Payment",
      required: true,
    },
    billNumber: { type: String, default: "" },
    customerSessionId: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, default: "", maxlength: 500 },
    tags: { type: [String], default: [] },
    googleReviewClicked: { type: Boolean, default: false },
    googleReviewClickedAt: { type: Date },
    submittedAt: { type: Date },
    status: {
      type: String,
      enum: ["new", "resolved"],
      default: "new",
    },
    resolvedByUserId: { type: Schema.Types.ObjectId, ref: "User" },
    resolvedByName: { type: String },
    resolvedAt: { type: Date },
  },
  { timestamps: true }
);

FeedbackSchema.index({ restaurantId: 1, createdAt: -1 });
FeedbackSchema.index({ restaurantId: 1, rating: 1 });
FeedbackSchema.index({ restaurantId: 1, billId: 1 }, { unique: true });

export const Feedback: Model<IFeedback> =
  mongoose.models.Feedback ||
  mongoose.model<IFeedback>("Feedback", FeedbackSchema);
