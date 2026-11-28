import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/data";
import { handleApiError } from "@/lib/api-utils";
import { requirePermission } from "@/lib/auth";
import { buildGoogleReviewUrl } from "@/lib/feedback";
import { getTenantDb } from "@/lib/tenant-db";

export async function GET(req: NextRequest) {
  try {
    const session = await requirePermission("reviews:view");
    const [db, store] = await Promise.all([getTenantDb(session), getStore()]);

    const { searchParams } = new URL(req.url);
    const ratingFilter = searchParams.get("rating") || "all";
    const dateRange = searchParams.get("dateRange") || "all";
    const tableFilter = searchParams.get("table") || "all";
    const statusFilter = searchParams.get("status") || "all";
    const search = (searchParams.get("search") || "").trim().toLowerCase();

    const [allFeedbacks, settings, restaurant, tables] = await Promise.all([
      db.feedbacks.find({}, { sort: { createdAt: -1 }, limit: 500 }),
      db.restaurantSettings.findOne({}),
      store.restaurants.findById(db.restaurantId),
      db.tables.find({}, { sort: { tableNumber: 1 } }),
    ]);

    const submittedAll = allFeedbacks.filter(
      (f) => f.submittedAt != null || f.comment !== "" || f.googleReviewClicked
    );

    const distribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    let ratingSum = 0;
    let googleClickCount = 0;
    let needsAttentionCount = 0;

    for (const fb of submittedAll) {
      const r = Math.min(5, Math.max(1, fb.rating || 5));
      distribution[r] = (distribution[r] || 0) + 1;
      ratingSum += r;
      if (fb.googleReviewClicked) googleClickCount += 1;
      if (r <= 2 && fb.status !== "resolved") needsAttentionCount += 1;
    }

    const totalReviews = submittedAll.length;
    const averageRating =
      totalReviews > 0 ? Number((ratingSum / totalReviews).toFixed(2)) : 0;

    const nowMs = Date.now();
    let minDateMs: number | null = null;
    if (dateRange === "today") {
      const d = new Date();
      d.setHours(0, 0, 0, 0);
      minDateMs = d.getTime();
    } else if (dateRange === "7d") {
      minDateMs = nowMs - 7 * 86_400_000;
    } else if (dateRange === "30d") {
      minDateMs = nowMs - 30 * 86_400_000;
    }

    const filtered = submittedAll.filter((fb) => {
      if (ratingFilter === "low") {
        if (fb.rating > 2) return false;
      } else if (ratingFilter !== "all") {
        const target = Number(ratingFilter);
        if (Number.isFinite(target) && fb.rating !== target) return false;
      }
      if (minDateMs !== null) {
        const createdMs = new Date(fb.createdAt).getTime();
        if (createdMs < minDateMs) return false;
      }
      if (tableFilter !== "all" && fb.tableNumber !== tableFilter) {
        return false;
      }
      if (statusFilter !== "all" && fb.status !== statusFilter) {
        return false;
      }
      if (search) {
        const hay = `${fb.tableNumber} ${fb.billNumber} ${fb.comment} ${(fb.tags || []).join(" ")}`.toLowerCase();
        if (!hay.includes(search)) return false;
      }
      return true;
    });

    const placeId = settings?.googlePlaceId?.trim() || "";

    return NextResponse.json({
      feedbacks: filtered,
      metrics: {
        averageRating,
        totalReviews,
        googleClickCount,
        needsAttentionCount,
        distribution,
      },
      tables: tables.map((t) => ({
        _id: t._id,
        tableNumber: t.tableNumber,
        zone: t.zone,
      })),
      settings: {
        googlePlaceId: placeId,
        googleReviewUrl: buildGoogleReviewUrl(placeId),
        enableFeedbackFlow: settings?.enableFeedbackFlow !== false,
      },
      restaurantName: restaurant?.name ?? "",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
