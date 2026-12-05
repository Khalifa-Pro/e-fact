import type { Metadata } from "next";
import { InvoiceWizard } from "@/components/wizard/InvoiceWizard";
import { todayISO } from "@/lib/format";
import { allClients, catalogForPicker, getInvoice } from "@/lib/queries";
import { redirect } from "next/navigation";
import { accessOf, canWrite } from "@/lib/billing";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Nouvelle facture" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ copie?: string; client?: string }> }) {
  const { copie, client } = await searchParams;
  const { shop } = await requireSession();
  if (!canWrite(accessOf(shop))) redirect("/abonnement");
  const today = todayISO();
  const [clients, products, source] = await Promise.all([
    allClients(shop.id), catalogForPicker(shop.id), copie ? getInvoice(shop.id, copie) : null,
  ]);
  const seq = String(shop.next_invoice_seq).padStart(3, "0");
  return (
    <InvoiceWizard
      clients={clients} products={products} today={today}
      nextNumber={`${shop.invoice_prefix}${today.slice(0, 4)}-${seq}`}
      shop={{ name: shop.name, phone: shop.phone, address: shop.address, email: shop.email, logo: shop.logo, dueDays: shop.due_days, note: shop.default_note }}
      key={copie ?? client ?? "new"}
      initial={source ? {
        items: source.items.map((i) => ({ name: i.name, price: i.unit_price, qty: i.qty })),
        clientId: source.invoice.client_id, walkIn: !source.invoice.client_id, discount: source.invoice.discount,
      } : client && clients.some((c) => c.id === client) ? { items: [], clientId: client, walkIn: false, discount: 0 } : undefined}
    />
  );
}
