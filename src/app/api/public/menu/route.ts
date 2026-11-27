import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";
import { handleApiError } from "@/lib/api-utils";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { toPublicRestaurant, toPublicSettings, toPublicTable } from "@/lib/public-dto";

export async function GET(req: NextRequest) {
  try {
    await enforceRateLimit(req, "publicRead");

    const { searchParams } = new URL(req.url);
    const restaurantSlug = searchParams.get("restaurantSlug");
    const tableNumber = searchParams.get("tableNumber");
    const token = searchParams.get("token");

    const validated = await resolveValidatedTableContext({
      restaurantSlug,
      tableNumber,
      token,
    });

    if (!validated.ok) {
      return NextResponse.json(
        { error: validated.message, reason: validated.reason },
        { status: validated.status }
      );
    }

    const { restaurant, table, db } = validated;
    const [settings, categories, items] = await Promise.all([
      db.restaurantSettings.findOne({}),
      db.menuCategories.find(
        { isActive: true },
        { sort: { sortOrder: 1, createdAt: 1 } }
      ),
      db.menuItems.find({}, { sort: { sortOrder: 1, createdAt: 1 } }),
    ]);

    return NextResponse.json({
      restaurant: toPublicRestaurant(restaurant),
      settings: toPublicSettings(settings),
      table: toPublicTable(table),
      categories,
      items,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
