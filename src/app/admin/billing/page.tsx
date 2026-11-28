import { redirect } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import BillingPageClient from "@/components/admin/BillingPageClient";

export const dynamic = "force-dynamic";

export default async function BillingPage() {
  try {
    await requirePermission("subscription:view");
  } catch {
    redirect("/admin");
  }
  return <BillingPageClient />;
}
