import { redirect } from "next/navigation";
import { connectDB } from "@/lib/db";
import { getStaffSession } from "@/lib/auth";
import { RestaurantSettings, Restaurant } from "@/models";
import BrandStudio from "@/components/admin/BrandStudio";

export const dynamic = "force-dynamic";

export default async function SettingsPage() {
  const session = await getStaffSession();
  if (!session) redirect("/admin/login");
  if (!["owner", "restaurant_admin", "manager"].includes(session.role)) {
    redirect("/admin");
  }

  await connectDB();

  const [settings, restaurant] = await Promise.all([
    RestaurantSettings.findOne({ restaurantId: session.restaurantId }).lean(),
    Restaurant.findById(session.restaurantId).lean(),
  ]);

  const s = settings as Record<string, unknown> | null;
  const r = restaurant as Record<string, unknown> | null;

  return (
    <BrandStudio
      settings={s ? {
        primaryColor: (s.primaryColor as string) ?? "#a03400",
        accentColor: (s.accentColor as string) ?? "#346247",
        surfaceColor: (s.surfaceColor as string) ?? "#fffbf9",
        fontPairing: (s.fontPairing as string) ?? "playfair_jakarta",
        borderRadius: (s.borderRadius as string) ?? "rounded",
        cardStyle: (s.cardStyle as string) ?? "elevated",
        enableWaiterCall: (s.enableWaiterCall as boolean) ?? true,
        enableBillRequest: (s.enableBillRequest as boolean) ?? true,
        enableSpecialInstructions: (s.enableSpecialInstructions as boolean) ?? true,
        enableTableReservation: (s.enableTableReservation as boolean) ?? false,
        enableLoyaltyPoints: (s.enableLoyaltyPoints as boolean) ?? false,
        enableSommelierCall: (s.enableSommelierCall as boolean) ?? false,
        enableVoiceServiceRequests: (s.enableVoiceServiceRequests as boolean) ?? true,
        upiId: (s.upiId as string) ?? "",
        upiAccountHolder: (s.upiAccountHolder as string) ?? "",
        upiQrImageUrl: (s.upiQrImageUrl as string) ?? "",
        upiPaymentInstructions: (s.upiPaymentInstructions as string) ?? "",
        googlePlaceId: (s.googlePlaceId as string) ?? "",
        enableFeedbackFlow: (s.enableFeedbackFlow as boolean) ?? true,
      } : null}
      restaurantName={r ? (r.name as string) : "My Restaurant"}
      restaurantInfo={{
        address: r ? (r.address as string) : "",
        phone: r ? (r.phone as string) : "",
        taxRate: r ? Number(r.taxRate ?? 0.05) : 0.05,
        serviceChargeRate: r ? Number(r.serviceChargeRate ?? 0) : 0,
      }}
    />
  );
}
