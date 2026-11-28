import { NextRequest, NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { emitMenuUpdated } from "@/lib/realtime";
import { menuItemSchema } from "@/lib/validation";
import { getTenantDb } from "@/lib/tenant-db";
import { assertRestaurantWritable } from "@/server/services/billing";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireStaffSession(["owner", "manager"]);
    await assertRestaurantWritable(session.restaurantId);
    const db = await getTenantDb(session);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = menuItemSchema.partial().parse(body);

    const existing = await db.menuItems.findById(id);
    if (!existing) {
      return NextResponse.json({ error: "Dish not found" }, { status: 404 });
    }

    if (parsed.categoryId) {
      const cat = await db.menuCategories.findById(parsed.categoryId);
      if (!cat) {
        return NextResponse.json(
          { error: "Target category does not belong to your restaurant" },
          { status: 403 }
        );
      }
    }

    if (parsed.isSpotlight) {
      await db.menuItems.updateMany(
        { _id: { $ne: existing._id }, isSpotlight: true },
        { $set: { isSpotlight: false } }
      );
    }

    const item = await db.menuItems.updateOne(
      { _id: existing._id },
      { $set: parsed }
    );
    if (!item) {
      return NextResponse.json({ error: "Dish not found" }, { status: 404 });
    }

    await emitMenuUpdated(session.restaurantId);

    return NextResponse.json({ item });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireStaffSession(["owner", "manager"]);
    await assertRestaurantWritable(session.restaurantId);
    const db = await getTenantDb(session);
    const { id } = await context.params;

    const deleted = await db.menuItems.deleteOne({ _id: id });
    if (!deleted) {
      return NextResponse.json({ error: "Dish not found" }, { status: 404 });
    }

    await emitMenuUpdated(session.restaurantId);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
