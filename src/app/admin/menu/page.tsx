import { redirect } from "next/navigation";
import { getStore } from "@/data";
import { getStaffSession } from "@/lib/auth";
import { isCloudinaryConfigured } from "@/lib/cloudinary";
import { hasPermission, normalizeRole } from "@/lib/permissions";
import { getTenantDb } from "@/lib/tenant-db";
import MenuManager from "@/components/admin/MenuManager";

export const dynamic = "force-dynamic";

export default async function MenuPage() {
  const session = await getStaffSession();
  if (!session) redirect("/login");
  if (session.role === "super_admin") redirect("/super-admin");

  const role = normalizeRole(session.role);
  if (!role || !hasPermission(role, "menu:write")) {
    if (role === "kitchen") redirect("/kitchen");
    if (role === "waiter") redirect("/waiter");
    redirect("/admin");
  }

  const [db, store] = await Promise.all([getTenantDb(session), getStore()]);
  const [categories, items, restaurant] = await Promise.all([
    db.menuCategories.find({}, { sort: { sortOrder: 1 } }),
    db.menuItems.find({}, { sort: { sortOrder: 1, createdAt: 1 } }),
    store.restaurants.findById(session.restaurantId, {
      select: ["currencySymbol", "isPublished"],
    }),
  ]);

  const plainCategories = categories.map((c) => ({
    _id: c._id,
    name: c.name ?? "",
    displayOrder: Number(c.sortOrder ?? 0),
    isActive: Boolean(c.isActive ?? true),
  }));

  const plainItems = items.map((m) => ({
    _id: m._id,
    name: m.name ?? "",
    description: m.description ?? "",
    basePrice: Number(m.price ?? 0),
    categoryId: m.categoryId,
    isAvailable: Boolean(m.isAvailable ?? true),
    isVegetarian: Boolean(m.isVeg ?? false),
    isVegan: Boolean(
      Array.isArray(m.dietaryTags) &&
        m.dietaryTags.some((t) => t.toLowerCase() === "vegan")
    ),
    imageUrl: m.imageUrl ?? undefined,
    dietaryTags: m.dietaryTags ?? [],
    prepTimeMins: Number(m.prepTimeMins ?? 15),
    station: m.station ?? "hot",
    customizations: m.customizations ?? [],
  }));

  return (
    <MenuManager
      categories={plainCategories}
      items={plainItems}
      cloudinaryConfigured={isCloudinaryConfigured()}
      currencySymbol={restaurant?.currencySymbol ?? "₹"}
      initialIsPublished={Boolean(restaurant?.isPublished)}
      canPublish={hasPermission(role, "menu:publish")}
    />
  );
}
