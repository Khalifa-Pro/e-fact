import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ShopActions } from "@/components/admin/AdminActions";
import { METHOD, StateBadge } from "@/components/admin/bits";
import { Card, SectionHead } from "@/components/ui";
import { adminShop } from "@/lib/admin-queries";
import { fmtDate, fmtDateTime, fmtPhone, money } from "@/lib/format";

export const metadata: Metadata = { title: "Commerce" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const data = await adminShop((await params).id);
  if (!data) notFound();
  const { shop: s, payments } = data;
  const end = s.paid_until && s.paid_until > s.trial_ends_at ? s.paid_until : s.trial_ends_at;
  return (
    <div className="space-y-5">
      <Link href="/admin/commerces" className="inline-flex min-h-10 items-center gap-2 text-[14px] font-semibold text-brand hover:underline"><ArrowLeft className="size-4" /> Commerces</Link>
      <header className="flex flex-wrap items-center gap-3"><h1 className="text-[28px] font-extrabold tracking-tight">{s.name}</h1><StateBadge state={s.state} /></header>
      {s.suspended_at && <p className="rounded-xl bg-danger-tint px-4 py-3 text-[14px] text-danger"><b>Suspendu le {fmtDate(s.suspended_at)}.</b> {s.suspended_note}</p>}
      <div className="grid gap-5 lg:grid-cols-2">
        <Card className="p-6"><SectionHead title="Informations" />
          <dl className="grid grid-cols-[130px_1fr] gap-y-2.5 text-[14px]">
            {[["Responsable", s.owner_name], ["Téléphone", fmtPhone(s.phone)], ["E-mail", s.email ?? "—"], ["Adresse", s.address ?? "—"], ["Inscrit le", fmtDate(s.created_at)], ["Fin d’essai", fmtDate(s.trial_ends_at)], ["Abonné jusqu’au", s.paid_until ? fmtDate(s.paid_until) : "—"], ["Fin d’accès", fmtDate(end)]].map(([k, v]) => (<><dt key={k + "k"} className="text-muted">{k}</dt><dd key={k + "v"} className="font-semibold">{v}</dd></>))}
          </dl></Card>
        <div className="space-y-5">
          <Card className="p-6"><SectionHead title="Activité" />
            <div className="grid grid-cols-3 gap-3 text-center">
              {[["Factures", String(s.invoices)], ["Clients", String(s.clients)], ["Facturé", money(s.revenue)]].map(([l, v]) => <div key={l} className="rounded-xl bg-surface p-3"><small className="block text-[12px] text-muted">{l}</small><b className="num text-[15px]">{v}</b></div>)}
            </div>
            <p className="mt-3 text-[12.5px] text-muted">Dernière facture : {s.last_invoice ? fmtDateTime(s.last_invoice) : "aucune"}</p></Card>
          <Card className="p-6"><SectionHead title="Actions" /><ShopActions shopId={s.id} suspended={!!s.suspended_at} /></Card>
        </div>
      </div>
      <Card className="p-6"><SectionHead title="Paiements d’abonnement" text={payments.length ? undefined : "Aucun paiement."} />
        <ul className="divide-y divide-line">
          {payments.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-[14px] first:pt-0 last:pb-0">
              <span><b className="num">{p.method === "admin_gift" ? `${p.months} mois offert` : money(p.amount)}</b> <span className="text-muted">· {METHOD[p.method]} · {p.reference.startsWith("GIFT-") ? "geste commercial" : `Réf. ${p.reference}`} · {fmtDateTime(p.created_at)}</span></span>
              <span className="text-[12.5px] font-bold uppercase text-muted">{p.status === "pending" ? "En attente" : p.status === "confirmed" ? "Confirmé" : `Refusé${p.reject_reason ? ` (${p.reject_reason})` : ""}`}</span>
            </li>
          ))}
        </ul></Card>
    </div>
  );
}
