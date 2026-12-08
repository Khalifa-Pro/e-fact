import type { Metadata } from "next";
import { ArrowLeft, MessageCircle, Phone, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ClientDialog, DeleteClientButton } from "@/components/clients/ClientDialog";
import { InvoiceList } from "@/components/InvoiceList";
import { Avatar, Card, EmptyState, SectionHead, btn } from "@/components/ui";
import { fmtPhone, money, whatsappUrl } from "@/lib/format";
import { OpenTabButton } from "@/components/tabs/OpenTabButton";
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
          <OpenTabButton clientId={c.id} label="Carnet mensuel" />
          {c.phone && <a href={`tel:+221${c.phone}`} className={btn("outline")} aria-label="Appeler"><Phone className="size-4" /></a>}
          {c.phone && (
            <a
              href={whatsappUrl(c.phone, `Bonjour ${c.name}, `)}
              target="_blank"
              rel="noreferrer"
              className={btn("outline", "!border-ok/40 !text-ok hover:!bg-ok-tint")}
              aria-label="WhatsApp"
            >
              <svg
                xmlns="http://w3.org"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="size-6"
              >
                <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824zm-3.423-14.416c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm.029 18.88c-1.161 0-2.305-.292-3.318-.844l-3.677.964.984-3.595c-.607-1.052-.927-2.246-.926-3.468.001-3.825 3.113-6.937 6.937-6.937 1.856.001 3.598.723 4.907 2.034 1.31 1.311 2.031 3.054 2.03 4.908-.001 3.825-3.113 6.938-6.937 6.938z" />
              </svg>
            </a>
          )}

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
