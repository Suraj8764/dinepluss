import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import SubscriptionBillingManager from "@/components/super-admin/SubscriptionBillingManager";

export const dynamic = "force-dynamic";

export default async function SuperAdminBillingPage() {
  try {
    await requirePermission("platform:manage");
  } catch {
    redirect("/login");
  }
  return <SubscriptionBillingManager />;
}
