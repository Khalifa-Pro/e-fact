import Link from "next/link";
import { AlertTriangle, CreditCard, Store, TrendingUp, UserCheck, Users } from "lucide-react";
import { StateBadge } from "@/components/admin/bits";
import { Card, PageHeader, SectionHead } from "@/components/ui";
import { adminOverview } from "@/lib/admin-queries";
import { fmtDate, fmtPhone, money } from "@/lib/format";

export default async function Page() {
  const { k, recent, mrr } = await adminOverview();
  const tiles = [
    { l: "Commerces", v: k.total, i: Store, s: `${k.new_week} nouveau${k.new_week > 1 ? "x" : ""} cette semaine`, href: "/admin/commerces" },
    { l: "En essai", v: k.trial, i: Users, s: `${k.expiring} bientôt à échéance`, href: "/admin/commerces?etat=trial" },
    { l: "Abonnés actifs", v: k.active, i: UserCheck, s: `Revenu mensuel récurrent ${money(mrr)}`, href: "/admin/commerces?etat=active" },
    { l: "Expirés", v: k.expired, i: AlertTriangle, s: "À relancer", href: "/admin/commerces?etat=expired" },
  ];
  return (
    <div className="space-y-5">
      <PageHeader eyebrow="Administration" title="Vue d’ensemble" text="Abonnements, paiements et activité des commerces." />
      {k.pending > 0 && (
        <Link href="/admin/paiements" className="flex items-center justify-between gap-3 rounded-xl bg-warn-tint px-5 py-4 text-warn transition hover:brightness-95">
          <span className="flex items-center gap-3 font-bold"><CreditCard className="size-5" /> {k.pending} paiement{k.pending > 1 ? "s" : ""} à vérifier</span><span className="text-[13.5px] font-semibold">Traiter →</span>
        </Link>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((t) => (
          <Link key={t.l} href={t.href} className="rounded-[14px] border border-line bg-white p-5 shadow-card transition hover:border-brand-soft">
            <t.i className="mb-3 size-5 text-brand" /><small className="block text-[13px] text-muted">{t.l}</small>
            <b className="num block text-[28px] font-extrabold leading-tight">{t.v}</b><em className="mt-1 block text-[12.5px] not-italic text-muted">{t.s}</em>
          </Link>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-[1fr_1.4fr]">
        <Card className="p-6"><SectionHead title="Encaissé ce mois-ci" text="Paiements confirmés (hors mois offerts)" />
          <b className="num flex items-center gap-3 text-[32px] font-extrabold tracking-tight"><TrendingUp className="size-7 text-ok" />{money(k.revenue_month)}</b>
          {k.suspended > 0 && <p className="mt-4 text-[13.5px] text-muted">{k.suspended} compte{k.suspended > 1 ? "s" : ""} suspendu{k.suspended > 1 ? "s" : ""}.</p>}</Card>
        <Card className="p-6"><SectionHead title="Dernières inscriptions" />
          <ul className="divide-y divide-line">
            {recent.map((s) => (
              <li key={s.id}><Link href={`/admin/commerces/${s.id}`} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0 hover:opacity-80">
                <span className="min-w-0"><b className="block truncate text-[14.5px]">{s.name}</b><small className="text-[12.5px] text-muted">{s.owner_name} · {fmtPhone(s.phone)} · {fmtDate(s.created_at)}</small></span>
                <StateBadge state={s.state} /></Link></li>
            ))}
          </ul></Card>
      </div>
    </div>
  );
}
