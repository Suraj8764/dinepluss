import React from "react";
import Link from "next/link";
import { resolveValidatedTableContext } from "@/lib/qr-session";
import { toPublicRestaurant, toPublicSettings, toPublicTable } from "@/lib/public-dto";
import { CustomerExperience } from "@/components/customer/CustomerExperience";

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
      <div className="min-h-screen bg-surface flex items-center justify-center p-6 text-center">
        <div className="max-w-md bg-surface-container-lowest p-8 rounded-2xl border border-outline-variant/50 shadow-sm">
          <h1 className="font-headline-md text-headline-md text-on-surface">
            {validated.title}
          </h1>
          <p className="text-body-sm text-on-surface-variant mt-2">
            {validated.message}
          </p>
          <Link
            href="/"
            className="mt-4 inline-block px-5 py-2.5 rounded-full bg-primary text-on-primary font-label-md"
          >
            Return to DinePlus
          </Link>
        </div>
      </div>
    );
  }

  const { restaurant, table, db } = validated;

  const [settings, categories, items] = await Promise.all([
    db.restaurantSettings.findOne({}),
    db.menuCategories.find({ isActive: true }, { sort: { sortOrder: 1, createdAt: 1 } }),
    db.menuItems.find({}, { sort: { sortOrder: 1, createdAt: 1 } }),
  ]);

  return (
    <CustomerExperience
      initialRestaurant={JSON.parse(JSON.stringify(toPublicRestaurant(restaurant)))}
      initialSettings={JSON.parse(JSON.stringify(toPublicSettings(settings)))}
      initialTable={JSON.parse(JSON.stringify(toPublicTable(table)))}
      initialCategories={JSON.parse(JSON.stringify(categories))}
      initialItems={JSON.parse(JSON.stringify(items))}
    />
  );
}
