import { ChevronRight, FileText } from "lucide-react";
import Link from "next/link";
import { fmtDateShort, money } from "@/lib/format";
import type { InvoiceRow } from "@/lib/types";
import { Badge } from "./ui";

/** Liste de factures : tableau sur grand écran, cartes sur mobile. Chaque ligne est un vrai lien. */
export function InvoiceList({ rows, compact = false, hideClient = false }: { rows: InvoiceRow[]; compact?: boolean; hideClient?: boolean }) {
  const cols = compact
    ? "grid-cols-[1.3fr_1.4fr_1fr_1fr_1.3fr_24px]"
    : "grid-cols-[1.25fr_1.3fr_.9fr_1fr_1.35fr_1.3fr_24px]";
  return (
    <>
      <div className="hidden md:block" role="table" aria-label="Factures">
        <div role="row" className={`grid ${cols} gap-4 border-b border-line px-3 pb-3 text-[12px] font-bold uppercase tracking-wide text-muted`}>
          <span role="columnheader">Facture</span><span role="columnheader">Client</span><span role="columnheader">Date</span><span role="columnheader" className="text-right">Total</span>
          {!compact && <span role="columnheader" className="text-right">Payé / Reste</span>}
          <span role="columnheader">Statut</span><span />
        </div>
        {rows.map((x) => (
          <Link key={x.id} href={`/factures/${x.id}`} role="row" className={`group grid ${cols} items-center gap-4 border-b border-line/70 px-3 py-3.5 text-[14px] transition last:border-0 hover:bg-brand-tint/60`}>
            <span role="cell" className="flex items-center gap-2.5 font-bold"><FileText className="size-[18px] text-brand-soft group-hover:text-brand" />{x.is_open ? "Carnet mensuel" : x.number}</span>
            <span role="cell" className="truncate">{x.client_name}</span>
            <span role="cell" className="text-muted">{fmtDateShort(x.issue_date)}</span>
            <span role="cell" className="num text-right font-bold">{money(x.total)}</span>
            {!compact && (
              <span role="cell" className="num text-right leading-tight">
                <small className="block text-[12.5px] text-ok">{money(x.paid)} payé</small>
                <small className={`block text-[12.5px] ${x.status === "cancelled" ? "text-muted" : x.balance > 0 ? "text-warn" : "text-muted"}`}>{x.status === "cancelled" ? "—" : `${money(x.balance)} reste`}</small>
              </span>
            )}
            <span role="cell"><Badge status={x.status} /></span>
            <ChevronRight className="size-4 text-muted opacity-0 transition group-hover:opacity-100" />
          </Link>
        ))}
      </div>

      <ul className="grid gap-2.5 md:hidden">
        {rows.map((x) => (
          <li key={x.id}>
            <Link href={`/factures/${x.id}`} className="block rounded-xl border border-line bg-white p-3.5 transition active:bg-brand-tint">
              <div className="flex items-center gap-3">
                <span className="grid size-10 place-items-center rounded-xl bg-brand-tint text-brand"><FileText className="size-5" /></span>
                <span className="min-w-0 flex-1">
                  <b className="block text-[15px]">{x.is_open ? "Carnet mensuel" : x.number}</b>
                  <small className="block truncate text-[13px] text-muted">{hideClient ? "" : `${x.client_name} · `}{fmtDateShort(x.issue_date)}</small>
                </span>
                <ChevronRight className="size-4 text-muted" />
              </div>
              <div className="mt-3 flex items-end justify-between border-t border-line pt-3">
                <span><small className="block text-[12px] text-muted">Total</small><b className="num text-[16px]">{money(x.total)}</b></span>
                <span className="text-right">
                  <Badge status={x.status} />
                  {x.balance > 0 && x.status !== "cancelled" && x.paid > 0 && <small className="num mt-1 block text-[12px] text-warn">{money(x.balance)} reste</small>}
                </span>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
