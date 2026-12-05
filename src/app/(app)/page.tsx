import type { Metadata } from "next";
import { ArrowRight, CircleDollarSign, Clock3, FileText, MessageCircle, Plus, TrendingDown, TrendingUp, User, WalletCards } from "lucide-react";
import Link from "next/link";
import { InvoiceList } from "@/components/InvoiceList";
import { Card, EmptyState, PageHeader, SectionHead, btn } from "@/components/ui";
import { cn } from "@/lib/cn";
import { fmtWeekday, fmtDateShort, money, num, todayISO, whatsappUrl } from "@/lib/format";
import { getDashboard } from "@/lib/queries";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Tableau de bord" };
export const dynamic = "force-dynamic";

const DAY = new Intl.DateTimeFormat("fr-FR", { weekday: "short", timeZone: "UTC" });

export default async function Dashboard() {
  const { shop } = await requireSession();
  const { kpi, series, recent, toChase } = await getDashboard(shop.id);
  const today = todayISO();
  const first = shop.owner_name.split(" ")[0];
  const max = Math.max(...series.map((s) => s.total), 1);
  const weekTotal = series.reduce((a, s) => a + s.total, 0);
  const delta = kpi.sales_yesterday > 0 ? ((kpi.sales_today - kpi.sales_yesterday) / kpi.sales_yesterday) * 100 : null;

  const stats = [
    { label: "Ventes du jour", value: money(kpi.sales_today), foot: delta === null ? "Pas de vente hier" : `${delta >= 0 ? "+" : "−"}${Math.abs(delta).toFixed(1).replace(".", ",")} % depuis hier`, icon: delta !== null && delta < 0 ? TrendingDown : TrendingUp, tone: delta !== null && delta < 0 ? "warn" : "ok", href: "/factures?periode=today" },
    { label: "Factures émises", value: String(kpi.invoices_today), foot: "Aujourd’hui", icon: FileText, tone: "brand", href: "/factures?periode=today" },
    { label: "Paiements reçus", value: money(kpi.received_today), foot: `${kpi.payments_today} encaissement${kpi.payments_today > 1 ? "s" : ""}`, icon: WalletCards, tone: "ok", href: "/factures" },
    { label: "Reste à encaisser", value: money(kpi.outstanding), foot: `${kpi.pending_count} facture${kpi.pending_count > 1 ? "s" : ""} en attente${kpi.overdue_count ? ` · ${kpi.overdue_count} en retard` : ""}`, icon: Clock3, tone: "warn", href: "/factures?statut=unpaid" },
  ] as const;
  const tone = { ok: "bg-ok-tint text-ok", brand: "bg-brand-tint text-brand", warn: "bg-warn-tint text-warn" };

  return (
    <div className="space-y-5">
      <PageHeader
        eyebrow={fmtWeekday(today)}
        title={`Bonjour, ${first}`}
        text={`Voici l’activité de ${shop.name} aujourd’hui.`}
        action={<Link href="/factures/nouvelle" className={btn("primary", "hidden sm:inline-flex")}><Plus className="size-5" /> Créer une nouvelle facture</Link>}
      />

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-4" aria-label="Indicateurs du jour">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="group rounded-[14px] border border-line bg-white p-4 shadow-card transition hover:border-brand-soft sm:p-5">
            <span className={cn("mb-3 grid size-10 place-items-center rounded-[10px]", tone[s.tone])}><s.icon className="size-5" /></span>
            <small className="block text-[13px] font-medium text-muted">{s.label}</small>
            <b className="num mt-1 block text-[19px] font-extrabold leading-tight tracking-tight sm:text-[22px]">{s.value}</b>
            <em className={cn("mt-1.5 block text-[12.5px] font-semibold not-italic", s.tone === "ok" ? "text-ok" : s.tone === "warn" ? "text-warn" : "text-muted")}>{s.foot}</em>
          </Link>
        ))}
      </section>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <Card className="flex flex-col p-5 sm:p-6">
          <SectionHead title="Évolution des ventes" text="Chiffre d’affaires des 7 derniers jours"
            action={<span className="num rounded-lg bg-brand-tint px-3 py-1.5 text-[13px] font-bold text-brand">{money(weekTotal)}</span>} />
          <div role="img" aria-label={`Ventes des 7 derniers jours : ${series.map((s) => `${DAY.format(new Date(s.day))} ${num(s.total)}`).join(", ")}`}
            className="flex min-h-52 flex-1 items-end gap-[4%] border-b border-line bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_51px,#edf0f1_52px)] pt-4">
            {series.map((s, i) => {
              const h = Math.max(s.total / max * 100, s.total > 0 ? 4 : 1.5);
              const isToday = i === series.length - 1;
              return (
                <div key={s.day} className="group relative flex h-full flex-1 flex-col items-center justify-end gap-2">
                  <span className="num pointer-events-none absolute -top-0.5 z-10 whitespace-nowrap rounded-md bg-brand-dark px-1.5 py-0.5 text-[11px] font-bold text-white opacity-0 transition group-hover:opacity-100" style={{ bottom: `calc(${h}% * .86 + 28px)`, top: "auto" }}>{num(s.total)}</span>
                  <span className={cn("w-[min(34px,80%)] rounded-t-md rounded-b-sm transition group-hover:bg-brand", isToday ? "bg-brand" : "bg-brand-soft")} style={{ height: `${h * 0.86}%` }} />
                </div>
              );
            })}
          </div>
          <div className="mt-2 flex gap-[4%]">
            {series.map((s, i) => <small key={s.day} className={cn("flex-1 text-center text-[12px] capitalize text-muted", i === series.length - 1 && "font-bold text-brand")}>{i === series.length - 1 ? "Auj." : DAY.format(new Date(s.day)).replace(".", "")}</small>)}
          </div>
        </Card>

        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <SectionHead title="Actions rapides" text="Gagnez du temps" />
            <div className="grid gap-2">
              {[
                { icon: Plus, a: "Nouvelle facture", b: "Créer et envoyer en quelques secondes", href: "/factures/nouvelle" },
                { icon: User, a: "Ajouter un client", b: "Enregistrer un nouveau contact", href: "/clients?nouveau=1" },
                { icon: CircleDollarSign, a: "Enregistrer un paiement", b: "Choisir une facture à encaisser", href: "/factures?statut=unpaid" },
              ].map((q) => (
                <Link key={q.a} href={q.href} className="flex items-center gap-3.5 rounded-xl border border-line p-3 transition hover:border-brand-soft hover:bg-brand-tint/60">
                  <span className="grid size-10 place-items-center rounded-[10px] bg-brand-tint text-brand"><q.icon className="size-5" /></span>
                  <span className="min-w-0 flex-1"><b className="block text-[14.5px]">{q.a}</b><small className="block text-[12.5px] text-muted">{q.b}</small></span>
                  <ArrowRight className="size-4 text-muted" />
                </Link>
              ))}
            </div>
          </Card>

          {toChase.length > 0 && (
            <Card className="p-5 sm:p-6">
              <SectionHead title="À relancer" text="Factures dont l’échéance est dépassée" />
              <ul className="divide-y divide-line">
                {toChase.map((x) => (
                  <li key={x.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                    <Link href={`/factures/${x.id}`} className="min-w-0 flex-1">
                      <b className="block truncate text-[14px]">{x.client_name}</b>
                      <small className="num block text-[12.5px] text-danger">{money(x.balance)} · échue le {fmtDateShort(x.due_date!)}</small>
                    </Link>
                    <a href={whatsappUrl(x.client_phone, `Bonjour ${x.client_name}, un petit rappel pour la facture ${x.number} : il reste ${money(x.balance)} à régler. Merci !`)}
                      target="_blank" rel="noreferrer" aria-label={`Relancer ${x.client_name} sur WhatsApp`} className="grid size-10 place-items-center rounded-[10px] bg-ok-tint text-ok transition hover:brightness-95"><MessageCircle className="size-5" /></a>
                  </li>
                ))}
              </ul>
            </Card>
          )}
        </div>
      </div>

      <Card className="p-5 sm:p-6">
        <SectionHead title="Factures récentes" text="Vos dernières opérations" action={<Link href="/factures" className={btn("ghost", "min-h-9 px-3")}>Voir toutes <ArrowRight className="size-4" /></Link>} />
        {recent.length ? <InvoiceList rows={recent} compact /> : (
          <EmptyState icon={<FileText />} title="Aucune facture pour l’instant" text="Créez votre première facture en moins d’une minute." action={<Link href="/factures/nouvelle" className={btn()}><Plus className="size-5" /> Nouvelle facture</Link>} />
        )}
      </Card>
    </div>
  );
}
