import { NextRequest, NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { emitMenuUpdated } from "@/lib/realtime";
import { categorySchema } from "@/lib/validation";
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
    const parsed = categorySchema.partial().parse(body);

    const category = await db.menuCategories.updateOne(
      { _id: id },
      { $set: parsed }
    );

    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    await emitMenuUpdated(session.restaurantId);

    return NextResponse.json({ category });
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

    const category = await db.menuCategories.findById(id);
    if (!category) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    const itemCount = await db.menuItems.count({ categoryId: id });
    if (itemCount > 0) {
      return NextResponse.json(
        { error: "Remove or reassign dishes in this category before deleting" },
        { status: 400 }
      );
    }

    const deleted = await db.menuCategories.deleteOne({ _id: id });
    if (!deleted) {
      return NextResponse.json({ error: "Category not found" }, { status: 404 });
    }

    await emitMenuUpdated(session.restaurantId);

    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}
