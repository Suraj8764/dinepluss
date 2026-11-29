import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireStaffSession } from "@/lib/auth";
import { handleApiError } from "@/lib/api-utils";
import { getTenantDb } from "@/lib/tenant-db";

const subscriptionSchema = z.object({
  endpoint: z.string().url().max(2000),
  keys: z.object({ p256dh: z.string().min(1), auth: z.string().min(1) }),
}).passthrough();

export async function POST(req: NextRequest) {
  try {
    const session = await requireStaffSession(["owner", "restaurant_admin", "manager", "waiter", "cashier", "kitchen"]);
    const db = await getTenantDb(session);
    const subscription = subscriptionSchema.parse(await req.json());
    const existing = await db.pushSubscriptions.findOne({ endpoint: subscription.endpoint });
    if (existing) {
      await db.pushSubscriptions.updateOne({ _id: existing._id }, {
        $set: { userId: session.userId, p256dh: subscription.keys.p256dh, auth: subscription.keys.auth },
      });
    } else {
      await db.pushSubscriptions.create({
        userId: session.userId,
        endpoint: subscription.endpoint,
        p256dh: subscription.keys.p256dh,
        auth: subscription.keys.auth,
      });
    }
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireStaffSession(["owner", "restaurant_admin", "manager", "waiter", "cashier", "kitchen"]);
    const db = await getTenantDb(session);
    const body = await req.json().catch(() => ({})) as { endpoint?: unknown };
    if (typeof body.endpoint !== "string") return NextResponse.json({ error: "Endpoint is required" }, { status: 400 });
    await db.pushSubscriptions.deleteMany({ endpoint: body.endpoint, userId: session.userId });
    return NextResponse.json({ success: true });
  } catch (err) {
    return handleApiError(err);
  }
}
