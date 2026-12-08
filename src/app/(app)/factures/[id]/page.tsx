import type { Metadata } from "next";
import { ArrowLeft, ArrowRight, Download, Plus } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DeletePaymentButton, InvoiceActions, OpenPayment } from "@/components/invoice/InvoiceActions";
import { InvoicePaper } from "@/components/InvoicePaper";
import { Avatar, Badge, Card, SectionHead } from "@/components/ui";
import { fmtDate, fmtPhone, itemLabel, money, todayISO } from "@/lib/format";
import { catalogForPicker, getInvoice } from "@/lib/queries";
import { TabEditor } from "@/components/tabs/TabEditor";
import { requireSession } from "@/lib/session";
import { METHOD_LABEL } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Facture" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { shop } = await requireSession();
  const data = await getInvoice(shop.id, id);
  if (!data) notFound();
  const { invoice: inv, items, payments, client } = data;
  if (inv.is_open) {
    const start = inv.period_start ?? inv.issue_date;
    const today = todayISO();
    const products = await catalogForPicker(shop.id);
    const late = start.slice(0, 7) < today.slice(0, 7);
    return (
      <div>
        <Link href="/factures" className="mb-4 inline-flex min-h-10 items-center gap-2 text-[14px] font-semibold text-brand hover:underline"><ArrowLeft className="size-4" /> Retour aux factures</Link>
        <header className="mb-5">
          <div className="flex flex-wrap items-center gap-3"><h1 className="text-[28px] font-extrabold tracking-tight sm:text-[32px]">Carnet de {inv.client_name}</h1><Badge status="open" /></div>
          <p className="mt-1.5 text-muted">Ouvert le {fmtDate(start)} · la facture sera numérotée à la clôture.</p>
        </header>
        {late && <p role="status" className="mb-5 rounded-xl bg-warn-tint px-4 py-3 text-[14px] font-semibold text-warn">Ce carnet date d’un mois précédent : pensez à le clôturer pour facturer votre client.</p>}
        <div className="mb-5 grid grid-cols-2 gap-3">
          {[{ l: "Total en cours", v: money(inv.total) }, { l: "Lignes", v: String(items.length) }].map((x) => (
            <div key={x.l} className="rounded-[14px] border border-line bg-white p-3.5 shadow-card sm:p-5"><small className="block text-[12px] font-medium text-muted sm:text-[13px]">{x.l}</small><b className="num mt-1 block text-[18px] font-extrabold tracking-tight sm:text-[22px]">{x.v}</b></div>
          ))}
        </div>
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
          <TabEditor invoiceId={inv.id} entries={items} products={products} start={start} today={today} total={inv.total} shopNote={shop.default_note} />
          <aside className="min-w-0 space-y-5">
            <Card className="p-5">
              <h2 className="mb-4 text-[17px] font-bold">Client</h2>
              <div className="flex items-center gap-3">
                <Avatar name={inv.client_name} className="size-12" />
                <div className="min-w-0"><b className="block truncate">{inv.client_name}</b><p className="text-[13.5px] text-muted">{fmtPhone(inv.client_phone) || "Pas de téléphone"}</p></div>
              </div>
              {client && <Link href={`/clients/${client.id}`} className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-[14px] font-semibold text-brand hover:underline">Voir la fiche client <ArrowRight className="size-4" /></Link>}
            </Card>
            <p className="rounded-xl bg-brand-tint p-4 text-[13px] text-muted">Tant que le carnet est ouvert, il ne compte pas dans vos ventes ni dans vos impayés. À la clôture, il devient une facture normale : PDF, WhatsApp et paiements.</p>
          </aside>
        </div>
      </div>
    );
  }
  const actionInv = {
    id: inv.id, number: inv.number, total: inv.total, balance: inv.balance, paid: inv.paid, status: inv.status,
    client_name: inv.client_name, client_phone: inv.client_phone, due_date: inv.due_date, note: inv.note, token: inv.share_token, shop: shop.name,
  };

  return (
    <div>
      <Link href="/factures" className="mb-4 inline-flex min-h-10 items-center gap-2 text-[14px] font-semibold text-brand hover:underline"><ArrowLeft className="size-4" /> Retour aux factures</Link>
      <header className="mb-5 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3"><h1 className="num text-[28px] font-extrabold tracking-tight sm:text-[32px]">{inv.number}</h1><Badge status={inv.status} /></div>
          <p className="mt-1.5 text-muted">Créée le {fmtDate(inv.issue_date)}{inv.due_date && ` · Échéance le ${fmtDate(inv.due_date)}`}</p>
        </div>
      </header>

      <div className="mb-5 grid grid-cols-3 gap-3">
        {[
          { l: "Montant total", v: money(inv.total), c: "" },
          { l: "Déjà payé", v: money(inv.paid), c: "text-ok" },
          { l: inv.status === "cancelled" ? "Reste" : "Reste à payer", v: inv.status === "cancelled" ? "—" : money(inv.balance), c: inv.balance > 0 && inv.status !== "cancelled" ? (inv.status === "overdue" ? "text-danger" : "text-warn") : "text-muted" },
        ].map((x) => (
          <div key={x.l} className="rounded-[14px] border border-line bg-white p-3.5 shadow-card sm:p-5">
            <small className="block text-[12px] font-medium text-muted sm:text-[13px]">{x.l}</small>
            <b className={`num mt-1 block text-[14.5px] font-extrabold tracking-tight sm:text-[22px] ${x.c}`}>{x.v}</b>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="order-2 min-w-0 lg:order-1">
          <InvoicePaper d={{
            shop: { name: shop.name, phone: shop.phone, address: shop.address, email: shop.email, logo: shop.logo },
            number: inv.number, issueDate: inv.issue_date, dueDate: inv.due_date,
            client: { name: inv.client_name, phone: inv.client_phone, address: inv.client_address },
            items: items.map((i) => ({ name: itemLabel(i.name, i.entry_date), qty: i.qty, unit: i.unit_price, total: i.line_total })),
            subtotal: inv.subtotal, discount: inv.discount, total: inv.total, paid: inv.paid, note: inv.note, status: inv.status,
          }} />
        </div>
        <aside className="order-1 min-w-0 space-y-5 lg:order-2">
          <Card className="p-5">
            <InvoiceActions inv={actionInv} />
          </Card>

          <Card className="p-5">
            <SectionHead title="Historique des paiements" text={payments.length ? `${payments.length} paiement${payments.length > 1 ? "s" : ""} enregistré${payments.length > 1 ? "s" : ""}` : "Aucun paiement pour l’instant"} />
            {payments.length > 0 && (
              <ol className="relative space-y-4 border-l-2 border-line pl-5">
                {payments.map((p) => (
                  <li key={p.id} className="relative">
                    <i className="absolute -left-[27px] top-1.5 size-3 rounded-full border-2 border-white bg-ok ring-2 ring-ok-tint" />
                    <div className="flex items-start gap-2">
                      <div className="min-w-0 flex-1">
                        <b className="num block text-[15px]">{money(p.amount)}</b>
                        <p className="text-[13px] text-muted">{METHOD_LABEL[p.method]} · {fmtDate(p.paid_on)}</p>
                        {p.reference && <small className="block text-[12.5px] text-muted">Réf. {p.reference}</small>}
                        <small className="text-[12.5px] text-muted">Reçu {p.receipt_number}</small>
                      </div>
                      <a href={`/factures/${inv.id}/recu/${p.id}`} target="_blank" aria-label={`Télécharger le reçu ${p.receipt_number}`} className="grid size-9 place-items-center rounded-lg text-brand hover:bg-brand-tint"><Download className="size-4" /></a>
                      <DeletePaymentButton id={p.id} receipt={p.receipt_number} />
                    </div>
                  </li>
                ))}
              </ol>
            )}
            {inv.status !== "cancelled" && inv.balance > 0 && (
              <OpenPayment inv={actionInv} className="mt-4 inline-flex min-h-10 items-center gap-2 text-[14px] font-semibold text-brand hover:underline"><Plus className="size-4" /> Ajouter un paiement</OpenPayment>
            )}
          </Card>

          <Card className="p-5">
            <h2 className="mb-4 text-[17px] font-bold">Informations client</h2>
            <div className="flex items-center gap-3">
              <Avatar name={inv.client_name} className="size-12" />
              <div className="min-w-0"><b className="block truncate">{inv.client_name}</b><p className="text-[13.5px] text-muted">{fmtPhone(inv.client_phone) || "Pas de téléphone"}</p>{inv.client_address && <small className="text-[12.5px] text-muted">{inv.client_address}</small>}</div>
            </div>
            {client && <Link href={`/clients/${client.id}`} className="mt-4 inline-flex min-h-10 items-center gap-1.5 text-[14px] font-semibold text-brand hover:underline">Voir la fiche client <ArrowRight className="size-4" /></Link>}
          </Card>
        </aside>
      </div>
    </div>
  );
}