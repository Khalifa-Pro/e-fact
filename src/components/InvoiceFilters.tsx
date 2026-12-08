"use client";

import { CalendarDays, Search, X } from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { cn } from "@/lib/cn";
import { inputCls } from "./ui";

const STATUSES = [
  ["", "Toutes"], ["paid", "Payée"], ["partial", "Partiellement payée"], ["unpaid", "Non payée"], ["open", "En cours"], ["overdue", "En retard"], ["cancelled", "Annulée"],
] as const;
const PERIODS = [
  ["", "Toutes les dates"], ["today", "Aujourd’hui"], ["7d", "7 derniers jours"], ["month", "Ce mois-ci"], ["lastmonth", "Mois dernier"],
] as const;

/** Les filtres vivent dans l'URL : lien partageable, bouton Retour fonctionnel, rechargement sans perte. */
export function InvoiceFilters() {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  const [pending, start] = useTransition();
  const [q, setQ] = useState(sp.get("q") ?? "");
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const status = sp.get("statut") ?? "";
  const period = sp.get("periode") ?? "";

  const push = (patch: Record<string, string>) => {
    const next = new URLSearchParams(sp.toString());
    for (const [k, v] of Object.entries(patch)) v ? next.set(k, v) : next.delete(k);
    next.delete("page");
    start(() => router.replace(`${path}${next.size ? `?${next}` : ""}`, { scroll: false }));
  };
  useEffect(() => () => clearTimeout(timer.current), []);

  return (
    <div className={cn("mb-5 space-y-3 transition-opacity", pending && "opacity-70")}>
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="relative flex-1">
          <span className="sr-only">Rechercher une facture</span>
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
          <input
            type="search" value={q} placeholder="N° de facture ou nom du client"
            onChange={(e) => { setQ(e.target.value); clearTimeout(timer.current); timer.current = setTimeout(() => push({ q: e.target.value.trim() }), 300); }}
            className={inputCls + " pl-10 pr-10"}
          />
          {q && <button type="button" aria-label="Effacer" onClick={() => { setQ(""); push({ q: "" }); }} className="absolute right-1.5 top-1.5 grid size-8 place-items-center rounded-lg text-muted hover:bg-surface"><X className="size-4" /></button>}
        </label>
        <label className="relative sm:w-56">
          <span className="sr-only">Période</span>
          <CalendarDays className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
          <select value={period} onChange={(e) => push({ periode: e.target.value })} className={inputCls + " appearance-none pl-10 font-medium"}>
            {PERIODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </label>
      </div>
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0" role="group" aria-label="Filtrer par statut">
        {STATUSES.map(([v, l]) => (
          <button key={v} type="button" onClick={() => push({ statut: v })} aria-pressed={status === v}
            className={cn("min-h-10 whitespace-nowrap rounded-full border px-4 text-[13.5px] font-semibold transition", status === v ? "border-brand bg-brand text-white" : "border-line bg-white text-ink hover:border-brand-soft hover:bg-brand-tint")}>
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}
