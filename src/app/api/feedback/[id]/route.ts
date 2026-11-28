import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { requirePermission } from "@/lib/auth";
import { getTenantDb } from "@/lib/tenant-db";
import { resolveFeedbackSchema } from "@/lib/validation";
import { writeAudit } from "@/server/services/audit";

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requirePermission("reviews:view");
    const db = await getTenantDb(session);
    const { id } = await context.params;
    const body = await req.json();
    const parsed = resolveFeedbackSchema.parse(body);

    const existing = await db.feedbacks.findById(id);
    if (!existing) {
      return NextResponse.json(
        { error: "Feedback record not found" },
        { status: 404 }
      );
    }

    const now = new Date();
    const updated = await db.feedbacks.updateOne(
      { _id: existing._id },
      parsed.status === "resolved"
        ? {
            $set: {
              status: "resolved",
              resolvedByUserId: session.userId,
              resolvedByName: session.name,
              resolvedAt: now,
            },
          }
        : {
            $set: { status: "new" },
            $unset: { resolvedByUserId: true, resolvedByName: true, resolvedAt: true },
          }
    );

    await writeAudit({
      action: "feedback.resolve",
      entityType: "feedback",
      entityId: existing._id,
      restaurantId: db.restaurantId,
      actor: { userId: session.userId, role: session.role },
      req,
      metadata: { status: parsed.status, tableNumber: existing.tableNumber },
    });

    return NextResponse.json({ feedback: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
