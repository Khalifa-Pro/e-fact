import type { Metadata } from "next";
import { ChevronLeft, ChevronRight, FileText, Plus, Search } from "lucide-react";
import Link from "next/link";
import { Suspense } from "react";
import { InvoiceFilters } from "@/components/InvoiceFilters";
import { InvoiceList } from "@/components/InvoiceList";
import { Card, EmptyState, PageHeader, btn } from "@/components/ui";
import { money } from "@/lib/format";
import { PAGE_SIZE, listInvoices } from "@/lib/queries";
import { requireSession } from "@/lib/session";

export const metadata: Metadata = { title: "Factures" };
export const dynamic = "force-dynamic";

type SP = { q?: string; statut?: string; periode?: string; page?: string };

export default async function Page({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const { shop } = await requireSession();
  const page = Math.max(1, Number(sp.page) || 1);
  const { rows, count, pages, summary } = await listInvoices(shop.id, { q: sp.q, status: sp.statut, period: sp.periode, page });
  const filtered = !!(sp.q || sp.statut || sp.periode);
  const href = (p: number) => {
    const n = new URLSearchParams(Object.entries(sp).filter(([, v]) => v) as [string, string][]);
    n.set("page", String(p));
    return `/factures?${n}`;
  };

  return (
    <div>
      <PageHeader eyebrow="Facturation" title="Mes factures" text="Suivez vos factures et vos paiements en un coup d’œil."
        action={<Link href="/factures/nouvelle" className={btn()}><Plus className="size-5" /> Nouvelle facture</Link>} />

      <div className="mb-5 grid gap-3 sm:grid-cols-3">
        {[
          { l: "Ce mois-ci", v: money(summary.month_total), s: `${summary.month_count} facture${summary.month_count > 1 ? "s" : ""} émise${summary.month_count > 1 ? "s" : ""}`, c: "text-ink", href: "/factures?periode=month" },
          { l: "En attente", v: money(summary.pending), s: `${summary.pending_count} facture${summary.pending_count > 1 ? "s" : ""} à suivre`, c: "text-warn", href: "/factures?statut=unpaid" },
          { l: "En retard", v: money(summary.overdue), s: `${summary.overdue_count} facture${summary.overdue_count > 1 ? "s" : ""} en retard`, c: "text-danger", href: "/factures?statut=overdue" },
        ].map((x) => (
          <Link key={x.l} href={x.href} className="rounded-[14px] border border-line bg-white p-4 shadow-card transition hover:border-brand-soft">
            <small className="block text-[13px] font-medium text-muted">{x.l}</small>
            <b className={`num mt-1 block text-[21px] font-extrabold tracking-tight ${x.c}`}>{x.v}</b>
            <em className="mt-1 block text-[12.5px] not-italic text-muted">{x.s}</em>
          </Link>
        ))}
      </div>

      <Card className="p-4 sm:p-5">
        <Suspense><InvoiceFilters /></Suspense>
        {rows.length ? (
          <>
            <InvoiceList rows={rows} />
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4 text-[13.5px] text-muted">
              <span>{count} facture{count > 1 ? "s" : ""}{pages > 1 && ` · ${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, count)}`}</span>
              {pages > 1 && (
                <nav className="flex items-center gap-2" aria-label="Pagination">
                  {page > 1 ? <Link href={href(page - 1)} className={btn("outline", "min-h-10 px-3")}><ChevronLeft className="size-4" /> Précédent</Link> : <span />}
                  <span className="px-2 font-semibold text-ink">Page {page} / {pages}</span>
                  {page < pages ? <Link href={href(page + 1)} className={btn("outline", "min-h-10 px-3")}>Suivant <ChevronRight className="size-4" /></Link> : <span />}
                </nav>
              )}
            </div>
          </>
        ) : filtered ? (
          <EmptyState icon={<Search />} title="Aucune facture trouvée" text="Essayez un autre nom, un autre statut ou une autre période."
            action={<Link href="/factures" className={btn("outline")}>Réinitialiser les filtres</Link>} />
        ) : (
          <EmptyState icon={<FileText />} title="Votre première facture vous attend" text="Ajoutez vos produits, choisissez un client et envoyez la facture sur WhatsApp."
            action={<Link href="/factures/nouvelle" className={btn()}><Plus className="size-5" /> Nouvelle facture</Link>} />
        )}
      </Card>
    </div>
  );
}
