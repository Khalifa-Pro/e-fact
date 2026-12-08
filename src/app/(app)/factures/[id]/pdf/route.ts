import { NextResponse } from "next/server";
import { invoicePdf } from "@/lib/pdf";
import { getInvoice } from "@/lib/queries";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.redirect(new URL("/connexion", _.url));
  const data = await getInvoice(s.shop.id, (await params).id);
  if (!data) return new NextResponse("Facture introuvable", { status: 404 });
  if (data.invoice.is_open) return new NextResponse("Carnet en cours : clôturez-le pour obtenir la facture PDF.", { status: 409 });
  const buf = await invoicePdf({ shop: s.shop, invoice: data.invoice, items: data.items });
  return new NextResponse(new Uint8Array(buf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${data.invoice.number}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
