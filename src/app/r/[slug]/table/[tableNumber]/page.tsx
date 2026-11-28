import React from "react";
import Link from "next/link";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { toPublicRestaurant, toPublicSettings, toPublicTable } from "@/lib/public-dto";
import { CustomerExperience } from "@/components/customer/CustomerExperience";
import { canRestaurantAcceptOrders } from "@/server/services/billing";

export const dynamic = "force-dynamic";

export default async function CustomerTablePage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string; tableNumber: string }>;
  searchParams: Promise<{ token?: string }>;
}) {
  const { slug, tableNumber } = await params;
  const { token } = await searchParams;

  const validated = await resolveValidatedTableContext({
    restaurantSlug: slug,
    tableNumber,
    token,
  });

  if (!validated.ok) {
    return (
      <div className="min-h-screen bg-[#fcf9f4] text-[#1c1c19] flex items-center justify-center p-6 text-center">
        <div className="max-w-md bg-white p-8 rounded-2xl border border-[#e1bfb4]/60 shadow-[0_8px_32px_-4px_rgba(26,23,21,0.08)]">
          <h1 className="font-serif text-2xl font-semibold text-[#1c1c19]">
            {validated.title}
          </h1>
          <p className="text-sm text-[#594139] mt-2 leading-relaxed">
            {validated.message}
          </p>
          <Link
            href="/"
            className="mt-5 inline-flex items-center justify-center px-6 py-3 rounded-full bg-[#c94a12] hover:bg-[#a43600] text-white text-sm font-semibold transition-colors shadow-sm"
          >
            Return to DinePlus
          </Link>
        </div>
      </div>
    );
  }

  const { restaurant, table, db } = validated;

  const [settings, categories, items, canOrder] = await Promise.all([
    db.restaurantSettings.findOne({}),
    db.menuCategories.find({ isActive: true }, { sort: { sortOrder: 1, createdAt: 1 } }),
    db.menuItems.find({}, { sort: { sortOrder: 1, createdAt: 1 } }),
    canRestaurantAcceptOrders(restaurant._id),
  ]);

  return (
    <CustomerExperience
      initialRestaurant={JSON.parse(JSON.stringify(toPublicRestaurant(restaurant)))}
      initialSettings={JSON.parse(JSON.stringify(toPublicSettings(settings)))}
      initialTable={JSON.parse(JSON.stringify(toPublicTable(table)))}
      initialCategories={JSON.parse(JSON.stringify(categories))}
      initialItems={JSON.parse(JSON.stringify(items))}
      orderingUnavailable={!canOrder}
    />
  );
}
