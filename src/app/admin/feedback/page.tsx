import { redirect } from "next/navigation";
import { getStore } from "@/data";
import { getStaffSession } from "@/lib/auth";
import { buildGoogleReviewUrl } from "@/lib/feedback";
import { hasPermission, normalizeRole } from "@/lib/permissions";
import { getTenantDb } from "@/lib/tenant-db";
import FeedbackDashboard from "@/components/admin/FeedbackDashboard";
import type { FeedbackDTO } from "@/types/platform";

export const dynamic = "force-dynamic";

export default async function AdminFeedbackPage() {
  const session = await getStaffSession();
  if (!session) redirect("/admin/login");
  const role = normalizeRole(session.role);
  if (!role || !hasPermission(role, "reviews:view")) {
    redirect("/admin");
  }

  const [db, store] = await Promise.all([getTenantDb(session), getStore()]);
  const [allFeedbacks, settings, restaurant, tables] = await Promise.all([
    db.feedbacks.find({}, { sort: { createdAt: -1 }, limit: 500 }),
    db.restaurantSettings.findOne({}),
    store.restaurants.findById(db.restaurantId),
    db.tables.find({}, { sort: { tableNumber: 1 } }),
  ]);

  const submitted = allFeedbacks.filter(
    (f) => f.submittedAt != null || f.comment !== "" || f.googleReviewClicked
  );

  const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  let sum = 0;
  let googleClickCount = 0;
  let needsAttentionCount = 0;

  for (const fb of submitted) {
    const r = Math.min(5, Math.max(1, fb.rating || 5));
    distribution[r] = (distribution[r] || 0) + 1;
    sum += r;
    if (fb.googleReviewClicked) googleClickCount += 1;
    if (r <= 2 && fb.status !== "resolved") needsAttentionCount += 1;
  }

  const totalReviews = submitted.length;
  const averageRating =
    totalReviews > 0 ? Number((sum / totalReviews).toFixed(2)) : 0;

  const placeId = settings?.googlePlaceId?.trim() || "";
  const serialized: FeedbackDTO[] = JSON.parse(JSON.stringify(submitted));

  return (
    <FeedbackDashboard
      initialFeedbacks={serialized}
      initialMetrics={{
        averageRating,
        totalReviews,
        googleClickCount,
        needsAttentionCount,
        distribution,
      }}
      tables={tables.map((t) => ({
        _id: t._id,
        tableNumber: t.tableNumber,
        zone: t.zone,
      }))}
      settings={{
        googlePlaceId: placeId,
        googleReviewUrl: buildGoogleReviewUrl(placeId),
        enableFeedbackFlow: settings?.enableFeedbackFlow !== false,
      }}
      restaurantName={restaurant?.name ?? "Restaurant"}
    />
  );
}
