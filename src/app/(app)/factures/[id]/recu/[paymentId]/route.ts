import { NextResponse } from "next/server";
import { receiptPdf } from "@/lib/pdf";
import { getInvoice } from "@/lib/queries";
import { getSession } from "@/lib/session";

export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ id: string; paymentId: string }> }) {
  const s = await getSession();
  if (!s) return NextResponse.redirect(new URL("/connexion", req.url));
  const { id, paymentId } = await params;
  const data = await getInvoice(s.shop.id, id);
  const payment = data?.payments.find((p) => p.id === paymentId);
  if (!data || !payment) return new NextResponse("Reçu introuvable", { status: 404 });
  const buf = await receiptPdf({ shop: s.shop, invoice: data.invoice, payment });
  return new NextResponse(new Uint8Array(buf), {
    headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${payment.receipt_number}.pdf"`, "Cache-Control": "private, no-store" },
  });
}
