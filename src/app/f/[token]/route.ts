import { NextResponse } from "next/server";
import { invoicePdf } from "@/lib/pdf";
import { getInvoiceByToken } from "@/lib/queries";

export const runtime = "nodejs";

/** Lien public (WhatsApp) : accessible uniquement avec le jeton secret de la facture. */
export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const data = await getInvoiceByToken((await params).token);
  if (!data) return new NextResponse("Lien invalide", { status: 404 });
  const buf = await invoicePdf({ shop: data.shop, invoice: data.invoice, items: data.items });
  return new NextResponse(new Uint8Array(buf), {
    headers: {
      "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${data.invoice.number}.pdf"`,
      "Cache-Control": "private, max-age=60", "X-Robots-Tag": "noindex",
    },
  });
}
