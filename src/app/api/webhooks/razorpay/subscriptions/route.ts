import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/data";
import { handleApiError } from "@/lib/api-utils";
import { getPaymentProvider, verifyPaymentByAdmin } from "@/server/services/billing";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get("x-razorpay-signature") ?? "";
    let payload: Record<string, unknown>;
    try { payload = JSON.parse(rawBody) as Record<string, unknown>; }
    catch { return NextResponse.json({ error: "Invalid webhook payload" }, { status: 400 }); }

    const verification = await getPaymentProvider("razorpay").verifyPayment({
      paymentId: "",
      rawBody,
      signature,
      webhookPayload: payload,
    });
    if (!verification.success) {
      if (payload.event === "payment.failed") {
        const failedPayload = payload.payload as { payment?: { entity?: { order_id?: string } } } | undefined;
        const orderId = failedPayload?.payment?.entity?.order_id;
        if (typeof orderId === "string") {
          const store = await getStore();
          await store.subscriptionPayments.updateOne(
            { reference: orderId, status: "pending" },
            { $set: { status: "rejected", rejectionReason: "Razorpay payment failed" } }
          );
        }
      }
      return NextResponse.json({ received: true, ignored: true });
    }

    const eventPayload = payload.payload as {
      payment?: { entity?: { order_id?: string; status?: string; amount?: number; currency?: string; id?: string } };
      order?: { entity?: { id?: string } };
    } | undefined;
    const paymentEntity = eventPayload?.payment?.entity;
    const orderId = paymentEntity?.order_id ?? eventPayload?.order?.entity?.id;
    if (typeof orderId !== "string" || (payload.event === "payment.captured" && paymentEntity?.status !== "captured")) {
      return NextResponse.json({ received: true, ignored: true });
    }

    const store = await getStore();
    const payment = await store.subscriptionPayments.findOne({ reference: orderId });
    if (!payment || payment.method !== "razorpay") {
      return NextResponse.json({ error: "Subscription payment not found" }, { status: 404 });
    }
    if (payload.event === "payment.captured" &&
      paymentEntity &&
      (paymentEntity.amount !== payment.amountPaise || paymentEntity.currency !== "INR")) {
      return NextResponse.json({ error: "Captured amount does not match the subscription payment" }, { status: 400 });
    }
    if (payment.status === "paid") {
      const invoice = await store.invoices.findOne({ paymentId: payment._id });
      if (invoice) return NextResponse.json({ received: true, alreadyProcessed: true });
    } else {
      const claimed = await store.subscriptionPayments.updateOne(
        { _id: payment._id, status: "pending" },
        { $set: { status: "claimed" } }
      );
      if (!claimed) return NextResponse.json({ received: true, alreadyProcessed: true });
    }

    await verifyPaymentByAdmin({ paymentId: payment._id, approved: true });
    return NextResponse.json({ received: true, processed: true });
  } catch (err) {
    return handleApiError(err);
  }
}
