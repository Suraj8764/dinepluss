import { redirect } from "next/navigation";
import Link from "next/link";
import { resolveValidatedTableContext } from "@/lib/qr-session";

export const dynamic = "force-dynamic";

export default async function QrTokenEntryPage({
  params,
}: {
  params: Promise<{ qrToken: string }>;
}) {
  const { qrToken } = await params;
  const validated = await resolveValidatedTableContext({ token: qrToken });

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
            Back to Directory
          </Link>
        </div>
      </div>
    );
  }

  const { restaurant, table } = validated;
  redirect(
    `/r/${encodeURIComponent(restaurant.slug)}/table/${encodeURIComponent(
      table.tableNumber
    )}?token=${encodeURIComponent(table.qrToken)}`
  );
}
