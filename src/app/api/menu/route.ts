import { NextRequest, NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { handleApiError, slugify } from "@/lib/api-utils";
import { emitMenuUpdated } from "@/lib/realtime";
import { menuItemSchema } from "@/lib/validation";
import { getTenantDb } from "@/lib/tenant-db";
import { assertRestaurantWritable } from "@/server/services/billing";

export async function GET() {
  try {
    const session = await requireStaffSession([
      "owner",
      "manager",
      "kitchen",
      "waiter",
    ]);
    const db = await getTenantDb(session);

    const [categories, items] = await Promise.all([
      db.menuCategories.find({}, { sort: { sortOrder: 1 } }),
      db.menuItems.find({}, { sort: { sortOrder: 1, createdAt: 1 } }),
    ]);

    return NextResponse.json({ categories, items });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: NextRequest) {
  try {
    const session = await requireStaffSession(["owner", "manager"]);
    await assertRestaurantWritable(session.restaurantId);
    const db = await getTenantDb(session);

    const body = await req.json();
    const parsed = menuItemSchema.parse(body);

    const category = await db.menuCategories.findById(parsed.categoryId);
    if (!category) {
      return NextResponse.json(
        { error: "Category not found in your restaurant" },
        { status: 404 }
      );
    }

    let slug = slugify(parsed.name) || "dish";
    const exists = await db.menuItems.exists({ slug });
    if (exists) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    if (parsed.isSpotlight) {
      await db.menuItems.updateMany(
        { isSpotlight: true },
        { $set: { isSpotlight: false } }
      );
    }

    const item = await db.menuItems.create({
      categoryId: category._id,
      name: parsed.name,
      slug,
      description: parsed.description,
      price: parsed.price,
      imageUrl: parsed.imageUrl,
      originBadge: parsed.originBadge,
      isVeg: parsed.isVeg,
      dietaryTags: parsed.dietaryTags,
      badges: parsed.badges,
      highlightNote: parsed.highlightNote,
      pairingNote: parsed.pairingNote,
      pairingPrice: parsed.pairingPrice,
      isSpotlight: parsed.isSpotlight,
      isAvailable: parsed.isAvailable,
      prepTimeMins: parsed.prepTimeMins,
      station: parsed.station,
      customizations: parsed.customizations,
      sortOrder: await db.menuItems.count({ categoryId: category._id }),
    });

    await emitMenuUpdated(session.restaurantId);

    return NextResponse.json({ item }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
