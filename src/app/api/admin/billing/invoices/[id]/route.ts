import { NextRequest, NextResponse } from "next/server";
import { getStore } from "@/data";
import { handleApiError } from "@/lib/api-utils";
import { requirePermission } from "@/lib/auth";

function pdfEscape(value: string): string {
  return value.replace(/[^\x20-\x7e]/g, "?").replace(/[\\()]/g, "\\$&");
}

function invoicePdf(lines: string[]): Buffer {
  const commands = ["BT", "/F1 12 Tf", "50 790 Td", ...lines.flatMap((line, index) => [index ? "0 -28 Td" : "", `(${pdfEscape(line)}) Tj`]), "ET"].filter(Boolean).join("\n");
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
    `<< /Length ${Buffer.byteLength(commands, "utf8")} >>\nstream\n${commands}\nendstream`,
  ];
  let content = "%PDF-1.4\n";
  const offsets = [0];
  for (const [index, object] of objects.entries()) {
    offsets.push(Buffer.byteLength(content, "utf8"));
    content += `${index + 1} 0 obj\n${object}\nendobj\n`;
  }
  const xrefOffset = Buffer.byteLength(content, "utf8");
  content += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (const offset of offsets.slice(1)) content += `${String(offset).padStart(10, "0")} 00000 n \n`;
  content += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`;
  return Buffer.from(content, "utf8");
}

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const session = await requirePermission("subscription:view");
    const { id } = await params;
    const store = await getStore();
    const invoice = await store.invoices.findById(id);
    if (!invoice || invoice.restaurantId !== session.restaurantId) {
      return NextResponse.json({ error: "Invoice not found" }, { status: 404 });
    }
    const restaurant = await store.restaurants.findById(invoice.restaurantId);
    const pdf = invoicePdf([
      "DinePlus SaaS Tax Invoice",
      `Invoice: ${invoice.invoiceNumber}`,
      `Restaurant: ${restaurant?.name ?? "Restaurant"}`,
      `Invoice date: ${new Date(invoice.createdAt).toLocaleDateString("en-IN")}`,
      `Plan: ${invoice.planName}`,
      `Period: ${new Date(invoice.periodStart).toLocaleDateString("en-IN")} - ${new Date(invoice.periodEnd).toLocaleDateString("en-IN")}`,
      `Subscription fee: INR ${(invoice.amountPaise / 100).toFixed(2)}`,
      `GST: INR ${(invoice.taxPaise / 100).toFixed(2)}`,
      `Total paid: INR ${(invoice.totalPaise / 100).toFixed(2)}`,
      `Payment status: ${invoice.status.toUpperCase()}`,
    ]);
    return new NextResponse(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${invoice.invoiceNumber}.pdf"`,
        "Cache-Control": "private, no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
