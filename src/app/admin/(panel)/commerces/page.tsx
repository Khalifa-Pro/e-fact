import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { StateBadge } from "@/components/admin/bits";
import { SearchBox } from "@/components/SearchBox";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { cn } from "@/lib/cn";
import { adminShops } from "@/lib/admin-queries";
import { fmtDate, fmtPhone, money } from "@/lib/format";
import { Store } from "lucide-react";

export const metadata: Metadata = { title: "Commerces" };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; etat?: string }> }) {
  const { q, etat } = await searchParams;
  const shops = await adminShops(q, etat);
  const tabs = [["", "Tous"], ["trial", "En essai"], ["active", "Abonnés"], ["expired", "Expirés"], ["suspended", "Suspendus"]];
  return (
    <div>
      <PageHeader eyebrow="Administration" title="Commerces" text={`${shops.length} résultat${shops.length > 1 ? "s" : ""}`} />
      <Card className="p-4 sm:p-5">
        <Suspense><SearchBox label="Rechercher un commerce" placeholder="Nom, responsable ou téléphone…" /></Suspense>
        <div className="-mt-2 mb-4 flex flex-wrap gap-2">
          {tabs.map(([v, l]) => (
            <Link key={v} href={`/admin/commerces${v ? `?etat=${v}` : ""}${q ? `${v ? "&" : "?"}q=${encodeURIComponent(q)}` : ""}`}
              className={cn("min-h-10 rounded-full border px-4 text-[13.5px] font-semibold leading-10", (etat ?? "") === v ? "border-brand bg-brand text-white" : "border-line hover:bg-brand-tint")}>{l}</Link>
          ))}
        </div>
        {shops.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-[14px]">
              <thead><tr className="border-b border-line text-left text-[12px] font-bold uppercase tracking-wide text-muted"><th className="pb-3">Commerce</th><th className="pb-3">Inscrit le</th><th className="pb-3 text-right">Factures</th><th className="pb-3 text-right">Facturé</th><th className="pb-3">Fin d’accès</th><th className="pb-3">État</th></tr></thead>
              <tbody>
                {shops.map((s) => (
                  <tr key={s.id} className="border-b border-line/70 last:border-0 hover:bg-brand-tint/50">
                    <td className="py-3"><Link href={`/admin/commerces/${s.id}`} className="block"><b>{s.name}</b><small className="block text-[12.5px] text-muted">{s.owner_name} · {fmtPhone(s.phone)}</small></Link></td>
                    <td className="text-muted">{fmtDate(s.created_at)}</td><td className="num text-right">{s.invoices}</td><td className="num text-right font-semibold">{money(s.revenue)}</td>
                    <td className="text-muted">{fmtDate(s.paid_until && s.paid_until > s.trial_ends_at ? s.paid_until : s.trial_ends_at)}</td><td><StateBadge state={s.state} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <EmptyState icon={<Store />} title="Aucun commerce" text="Aucun résultat pour ces critères." />}
      </Card>
    </div>
  );
}
