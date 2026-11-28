import { NextRequest, NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { runSubscriptionCron } from "@/server/services/subscription-cron";

/**
 * Cron job endpoint for subscription status updates
 * Should be called daily via Vercel Cron Jobs or external scheduler
 * Secret: CRON_SECRET must be set in environment variables
 */
export async function GET(req: NextRequest) {
  try {
    const authHeader = req.headers.get("authorization");
    const cronSecret = process.env.CRON_SECRET;

    if (!cronSecret) {
      return NextResponse.json({ error: "CRON_SECRET not configured" }, { status: 500 });
    }

    if (authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const result = await runSubscriptionCron();
    return NextResponse.json({
      success: true,
      ...result,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
