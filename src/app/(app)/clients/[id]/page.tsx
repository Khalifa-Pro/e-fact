import type { Metadata } from "next";
import { ArrowLeft, MessageCircle, Phone, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientDialog, DeleteClientButton } from "@/components/clients/ClientDialog";
import { InvoiceList } from "@/components/InvoiceList";
import { Avatar, Card, EmptyState, SectionHead, btn } from "@/components/ui";
import { fmtPhone, money, whatsappUrl } from "@/lib/format";
import { getClient } from "@/lib/queries";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Fiche client" };
export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { shop } = await requireSession();
  const data = await getClient(shop.id, id);
  if (!data) notFound();
  const { client: c, invoices } = data;
  return (
    <div>
      <Link href="/clients" className="mb-4 inline-flex min-h-10 items-center gap-2 text-[14px] font-semibold text-brand hover:underline"><ArrowLeft className="size-4" /> Retour aux clients</Link>
      <header className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <Avatar name={c.name} className="size-16 text-[18px]" />
          <div><h1 className="text-[28px] font-extrabold leading-tight tracking-tight">{c.name}</h1><p className="text-muted">{[fmtPhone(c.phone), c.address].filter(Boolean).join(" · ") || "Aucune coordonnée"}</p></div>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href={`/factures/nouvelle?client=${c.id}`} className={btn()}><Plus className="size-5" /> Nouvelle facture</Link>
          {c.phone && <a href={`tel:+221${c.phone}`} className={btn("outline")} aria-label="Appeler"><Phone className="size-4" /></a>}
          {c.phone && <a href={whatsappUrl(c.phone, `Bonjour ${c.name}, `)} target="_blank" rel="noreferrer" className={btn("outline", "!border-ok/40 !text-ok hover:!bg-ok-tint")} aria-label="WhatsApp"><MessageCircle className="size-4" /></a>}
          <ClientDialog client={c} variant="edit" />
          <DeleteClientButton id={c.id} name={c.name} />
        </div>
      </header>
      <div className="mb-5 grid grid-cols-3 gap-3">
        {[["Achats", money(c.purchases), ""], ["Factures", String(c.invoice_count), ""], ["À recevoir", money(c.receivable), c.receivable ? "text-warn" : "text-ok"]].map(([l, v, cl]) => (
          <div key={l} className="rounded-[14px] border border-line bg-white p-3.5 shadow-card sm:p-5"><small className="block text-[12px] text-muted sm:text-[13px]">{l}</small><b className={`num mt-1 block text-[15px] font-extrabold sm:text-[21px] ${cl}`}>{v}</b></div>
        ))}
      </div>
      <Card className="p-4 sm:p-5">
        <SectionHead title="Historique des factures" text={`${invoices.length} facture${invoices.length > 1 ? "s" : ""}`} />
        {invoices.length ? <InvoiceList rows={invoices} hideClient /> : <EmptyState icon={<Plus />} title="Aucune facture" text="Créez la première facture pour ce client." action={<Link href={`/factures/nouvelle?client=${c.id}`} className={btn()}>Nouvelle facture</Link>} />}
      </Card>
    </div>
  );
}
