import { NextRequest, NextResponse } from "next/server";
import { requireStaffSession } from "@/lib/auth";
import { handleApiError, slugify } from "@/lib/api-utils";
import { emitMenuUpdated } from "@/lib/realtime";
import { categorySchema } from "@/lib/validation";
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

    const categories = await db.menuCategories.find(
      {},
      { sort: { sortOrder: 1 } }
    );

    return NextResponse.json({ categories });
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
    const parsed = categorySchema.parse(body);

    let slug = slugify(parsed.name) || "category";
    const exists = await db.menuCategories.exists({ slug });
    if (exists) {
      slug = `${slug}-${Date.now().toString().slice(-4)}`;
    }

    const sortOrder =
      parsed.sortOrder ?? (await db.menuCategories.count({})) + 1;

    const category = await db.menuCategories.create({
      name: parsed.name,
      slug,
      subtitle: parsed.subtitle ?? "",
      sortOrder,
      isActive: parsed.isActive ?? true,
    });

    await emitMenuUpdated(session.restaurantId);

    return NextResponse.json({ category }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
