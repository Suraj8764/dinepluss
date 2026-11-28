import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import { requireStaffSession } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { ForbiddenError, hasPermission, normalizeRole } from "@/lib/permissions";
import { emitMenuUpdated, emitSettingsUpdated } from "@/lib/realtime";
import { settingsUpdateSchema } from "@/lib/validation";
import { Restaurant, RestaurantSettings } from "@/models";
import { assertRestaurantWritable } from "@/server/services/billing";

export async function GET() {
  try {
    const session = await requireStaffSession(["owner", "manager"]);
    await connectDB();

    const [restaurant, settings] = await Promise.all([
      Restaurant.findById(session.restaurantId).lean(),
      RestaurantSettings.findOne({ restaurantId: session.restaurantId }).lean(),
    ]);

    return NextResponse.json({ restaurant, settings });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const session = await requireStaffSession(["owner", "manager"]);
    await assertRestaurantWritable(session.restaurantId);
    await connectDB();

    const body = await req.json();
    const parsed = settingsUpdateSchema.parse(body);

    const restaurantUpdates: Record<string, unknown> = {};
    if (parsed.restaurantName !== undefined)
      restaurantUpdates.name = parsed.restaurantName;
    if (parsed.subtitle !== undefined)
      restaurantUpdates.subtitle = parsed.subtitle;
    if (parsed.monogram !== undefined)
      restaurantUpdates.monogram = parsed.monogram;
    if (parsed.address !== undefined)
      restaurantUpdates.address = parsed.address;
    if (parsed.phone !== undefined)
      restaurantUpdates.phone = parsed.phone;
    if (typeof parsed.isOpen === "boolean")
      restaurantUpdates.isOpen = parsed.isOpen;
    if (typeof parsed.isPublished === "boolean") {
      const role = normalizeRole(session.role);
      if (!role || !hasPermission(role, "menu:publish")) {
        throw new ForbiddenError("You do not have permission to publish the menu");
      }
      restaurantUpdates.isPublished = parsed.isPublished;
    }
    if (typeof parsed.onboardingCompleted === "boolean")
      restaurantUpdates.onboardingCompleted = parsed.onboardingCompleted;
    if (typeof parsed.onboardingStep === "number")
      restaurantUpdates.onboardingStep = parsed.onboardingStep;
    if (parsed.activeServiceSession !== undefined)
      restaurantUpdates.activeServiceSession = parsed.activeServiceSession;
    if (typeof parsed.taxRate === "number")
      restaurantUpdates.taxRate = parsed.taxRate;
    if (typeof parsed.serviceChargeRate === "number")
      restaurantUpdates.serviceChargeRate = parsed.serviceChargeRate;
    if (parsed.currencySymbol !== undefined)
      restaurantUpdates.currencySymbol = parsed.currencySymbol;

    const settingsUpdates: Record<string, unknown> = { ...parsed };
    if (parsed.enableWaiterCall !== undefined) {
      settingsUpdates.enableWaiterBeacon = parsed.enableWaiterCall;
    }
    if (parsed.enableSommelierCall !== undefined) {
      settingsUpdates.enableSommelierPairings = parsed.enableSommelierCall;
    }
    delete settingsUpdates.restaurantName;
    delete settingsUpdates.subtitle;
    delete settingsUpdates.monogram;
    delete settingsUpdates.address;
    delete settingsUpdates.phone;
    delete settingsUpdates.isOpen;
    delete settingsUpdates.isPublished;
    delete settingsUpdates.onboardingCompleted;
    delete settingsUpdates.onboardingStep;
    delete settingsUpdates.activeServiceSession;
    delete settingsUpdates.taxRate;
    delete settingsUpdates.serviceChargeRate;
    delete settingsUpdates.currencySymbol;
    delete settingsUpdates.enableWaiterCall;
    delete settingsUpdates.enableBillRequest;
    delete settingsUpdates.enableSpecialInstructions;
    delete settingsUpdates.enableSommelierCall;
    delete settingsUpdates.enableTableReservation;
    delete settingsUpdates.enableLoyaltyPoints;

    const unsetFields: Record<string, 1> = {};
    for (const optKey of [
      "upiId",
      "upiAccountHolder",
      "upiQrImageUrl",
      "upiPaymentInstructions",
      "googlePlaceId",
    ] as const) {
      if (settingsUpdates[optKey] === "") {
        delete settingsUpdates[optKey];
        unsetFields[optKey] = 1;
      }
    }

    const mongoSettingsOp: Record<string, unknown> = {};
    if (Object.keys(settingsUpdates).length > 0) {
      mongoSettingsOp.$set = settingsUpdates;
    }
    if (Object.keys(unsetFields).length > 0) {
      mongoSettingsOp.$unset = unsetFields;
    }

    const [restaurant, settings] = await Promise.all([
      Object.keys(restaurantUpdates).length > 0
        ? Restaurant.findByIdAndUpdate(
            session.restaurantId,
            { $set: restaurantUpdates },
            { new: true }
          ).lean()
        : Restaurant.findById(session.restaurantId).lean(),
      Object.keys(mongoSettingsOp).length > 0
        ? RestaurantSettings.findOneAndUpdate(
            { restaurantId: session.restaurantId },
            mongoSettingsOp,
            { new: true, upsert: true }
          ).lean()
        : RestaurantSettings.findOne({ restaurantId: session.restaurantId }).lean(),
    ]);

    await emitSettingsUpdated(session.restaurantId, { restaurant, settings });
    if (typeof parsed.isPublished === "boolean") {
      await emitMenuUpdated(session.restaurantId);
    }

    return NextResponse.json({ restaurant, settings });
  } catch (err) {
    return handleApiError(err);
  }
}
