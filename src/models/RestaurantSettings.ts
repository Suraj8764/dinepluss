import mongoose, { Schema, Document, Model, Types } from "mongoose";

export type ThemePreset =
  | "veloute-ivory"
  | "noir-charcoal"
  | "tuscan-clay"
  | "kyoto-minimal";

export interface IRestaurantSettings extends Document {
  restaurantId: Types.ObjectId;
  themePreset: ThemePreset;
  primaryColor: string;
  surfaceColor: string;
  botanicalColor: string;
  cardFinish: "pure-white" | "subtle-cream" | "warm-clay";
  fontPairing: "playfair-jakarta" | "grotesk-inter" | "cinzel-outfit";
  cardRadius: "sharp" | "elegant" | "pill";
  photoFormat: "1-1" | "16-9" | "row-thumb";
  headerMode: "icon-text" | "wordmark" | "minimal-crest";
  standMaterial: "walnut" | "brass" | "frosted-glass";
  embedMedallion: boolean;
  sequentialNumbers: boolean;
  includeWifiPasscode: boolean;
  wifiSsid: string;
  wifiPasscode: string;
  enableSommelierPairings: boolean;
  enableDietaryFilter: boolean;
  enableWaiterBeacon: boolean;
  enableVoiceServiceRequests: boolean;
  enableSplitBill: boolean;
  enableGratuity: boolean;
  audioChimeEnabled: boolean;
  defaultDarkMode: boolean;
  currency: string;
  /** GST and service charge in basis points (500 = 5%). */
  taxBps: number;
  serviceChargeBps: number;
  openingHours: { day: number; open: string; close: string; closed: boolean }[];
  upiId?: string;
  upiAccountHolder?: string;
  upiQrImageUrl?: string;
  upiPaymentInstructions?: string;
  googlePlaceId?: string;
  enableFeedbackFlow: boolean;
  paymentMethods: ("cash" | "upi" | "card" | "online")[];
  createdAt: Date;
  updatedAt: Date;
}

const RestaurantSettingsSchema = new Schema<IRestaurantSettings>(
  {
    restaurantId: {
      type: Schema.Types.ObjectId,
      ref: "Restaurant",
      required: true,
      unique: true,
      index: true,
    },
    themePreset: {
      type: String,
      enum: ["veloute-ivory", "noir-charcoal", "tuscan-clay", "kyoto-minimal"],
      default: "veloute-ivory",
    },
    primaryColor: { type: String, default: "#C24B18" },
    surfaceColor: { type: String, default: "#FFF9ED" },
    botanicalColor: { type: String, default: "#4D7B5E" },
    cardFinish: {
      type: String,
      enum: ["pure-white", "subtle-cream", "warm-clay"],
      default: "pure-white",
    },
    fontPairing: {
      type: String,
      enum: ["playfair-jakarta", "grotesk-inter", "cinzel-outfit"],
      default: "playfair-jakarta",
    },
    cardRadius: {
      type: String,
      enum: ["sharp", "elegant", "pill"],
      default: "elegant",
    },
    photoFormat: {
      type: String,
      enum: ["1-1", "16-9", "row-thumb"],
      default: "1-1",
    },
    headerMode: {
      type: String,
      enum: ["icon-text", "wordmark", "minimal-crest"],
      default: "icon-text",
    },
    standMaterial: {
      type: String,
      enum: ["walnut", "brass", "frosted-glass"],
      default: "walnut",
    },
    embedMedallion: { type: Boolean, default: true },
    sequentialNumbers: { type: Boolean, default: true },
    includeWifiPasscode: { type: Boolean, default: true },
    wifiSsid: { type: String, default: "Veloute_Guest_5G" },
    wifiPasscode: { type: String, default: "Atelier1924" },
    enableSommelierPairings: { type: Boolean, default: true },
    enableDietaryFilter: { type: Boolean, default: true },
    enableWaiterBeacon: { type: Boolean, default: true },
    enableVoiceServiceRequests: { type: Boolean, default: true },
    enableSplitBill: { type: Boolean, default: false },
    enableGratuity: { type: Boolean, default: true },
    audioChimeEnabled: { type: Boolean, default: true },
    defaultDarkMode: { type: Boolean, default: false },
    currency: { type: String, default: "INR" },
    taxBps: { type: Number, default: 500, min: 0, max: 5000, validate: Number.isInteger },
    serviceChargeBps: { type: Number, default: 0, min: 0, max: 3000, validate: Number.isInteger },
    openingHours: {
      type: [
        new Schema(
          {
            day: { type: Number, min: 0, max: 6, required: true },
            open: { type: String, default: "10:00" },
            close: { type: String, default: "23:00" },
            closed: { type: Boolean, default: false },
          },
          { _id: false }
        ),
      ],
      default: [],
    },
    upiId: { type: String, trim: true },
    upiAccountHolder: { type: String, trim: true },
    upiQrImageUrl: { type: String, trim: true },
    upiPaymentInstructions: { type: String, trim: true },
    googlePlaceId: { type: String, trim: true },
    enableFeedbackFlow: { type: Boolean, default: true },
    paymentMethods: { type: [String], enum: ["cash", "upi", "card", "online"], default: ["cash", "upi"] },
  },
  { timestamps: true }
);

export const RestaurantSettings: Model<IRestaurantSettings> =
  mongoose.models.RestaurantSettings ||
  mongoose.model<IRestaurantSettings>("RestaurantSettings", RestaurantSettingsSchema);
