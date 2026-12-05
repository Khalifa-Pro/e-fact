import type { Metadata } from "next";
import { ArrowRight, Clock3, TrendingUp, Users } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { ClientDialog } from "@/components/clients/ClientDialog";
import { SearchBox } from "@/components/SearchBox";
import { Avatar, Card, EmptyState, PageHeader } from "@/components/ui";
import { fmtPhone, money } from "@/lib/format";
import { getClientStats, listClients } from "@/lib/queries";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Clients" };
export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; nouveau?: string }> }) {
  const { q, nouveau } = await searchParams;
  const { shop } = await requireSession();
  const [clients, stats] = await Promise.all([listClients(shop.id, q), getClientStats(shop.id)]);
  return (
    <div>
      <PageHeader eyebrow="Répertoire" title="Mes clients" text="Retrouvez leurs achats et les montants à encaisser." action={<ClientDialog autoOpen={nouveau === "1"} />} />
      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[
          { i: Users, v: `${stats.total} client${stats.total > 1 ? "s" : ""}`, s: `${stats.new_month} ajouté${stats.new_month > 1 ? "s" : ""} ce mois-ci` },
          { i: TrendingUp, v: money(stats.purchases), s: "Total des achats" },
          { i: Clock3, v: money(stats.receivable), s: "Solde à recevoir" },
        ].map((x) => (
          <div key={x.s} className="flex items-center gap-4 rounded-[14px] border border-line bg-white p-4 shadow-card">
            <span className="grid size-11 place-items-center rounded-xl bg-brand-tint text-brand"><x.i className="size-5" /></span>
            <span><b className="num block text-[18px] font-extrabold tracking-tight">{x.v}</b><small className="text-[13px] text-muted">{x.s}</small></span>
          </div>
        ))}
      </div>
      <Card className="p-4 sm:p-5">
        <Suspense><SearchBox label="Rechercher un client" placeholder="Rechercher par nom ou téléphone…" /></Suspense>
        {clients.length ? (
          <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
            {clients.map((c) => (
              <Link key={c.id} href={`/clients/${c.id}`} className="group rounded-xl border border-line p-4 transition hover:border-brand-soft hover:shadow-card">
                <div className="flex items-center gap-3">
                  <Avatar name={c.name} className="size-11" />
                  <span className="min-w-0 flex-1"><b className="block truncate text-[15px]">{c.name}</b><small className="block text-[13px] text-muted">{fmtPhone(c.phone) || "Pas de téléphone"}</small></span>
                </div>
                <dl className="mt-4 grid grid-cols-3 gap-2 border-t border-line pt-3 text-[13px]">
                  <div><dt className="text-[12px] text-muted">Achats</dt><dd className="num mt-0.5 font-bold">{money(c.purchases)}</dd></div>
                  <div><dt className="text-[12px] text-muted">Factures</dt><dd className="num mt-0.5 font-bold">{c.invoice_count}</dd></div>
                  <div><dt className="text-[12px] text-muted">À recevoir</dt><dd className={`num mt-0.5 font-bold ${c.receivable ? "text-warn" : "text-ok"}`}>{money(c.receivable)}</dd></div>
                </dl>
                <em className="mt-3 flex items-center gap-1.5 text-[13px] font-semibold not-italic text-brand">Voir le client <ArrowRight className="size-3.5 transition group-hover:translate-x-0.5" /></em>
              </Link>
            ))}
          </div>
        ) : q ? (
          <EmptyState icon={<Users />} title="Aucun client trouvé" text={`Aucun résultat pour « ${q} ». Vérifiez l’orthographe ou ajoutez ce client.`} action={<ClientDialog />} />
        ) : (
          <EmptyState icon={<Users />} title="Aucun client pour l’instant" text="Ajoutez vos clients habituels pour facturer en deux touches." action={<ClientDialog />} />
        )}
      </Card>
    </div>
  );
}
