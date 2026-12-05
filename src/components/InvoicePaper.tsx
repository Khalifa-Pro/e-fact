import { fmtDate, fmtPhone, money } from "@/lib/format";
import { Badge } from "./ui";
import type { InvoiceStatus } from "@/lib/types";

export type PaperData = {
  shop: { name: string; phone: string; address: string | null; email?: string | null; logo: string | null };
  number: string;
  issueDate: string;
  dueDate: string | null;
  client: { name: string; phone?: string | null; address?: string | null };
  items: { name: string; qty: number; unit: number; total: number }[];
  subtotal: number;
  discount: number;
  total: number;
  paid?: number;
  note?: string | null;
  status?: InvoiceStatus;
};

/** Aperçu de la facture (identique au PDF généré côté serveur). */
export function InvoicePaper({ d }: { d: PaperData }) {
  return (
    <article className="overflow-hidden rounded-md border border-[#dfe5e7] bg-white p-6 shadow-[0_9px_30px_#24343b10] sm:p-9 print:border-0 print:shadow-none">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center overflow-hidden rounded-xl bg-brand text-[15px] font-extrabold text-white">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {d.shop.logo ? <img src={d.shop.logo} alt="" className="size-full object-cover" /> : d.shop.name.slice(0, 2).toUpperCase()}
          </span>
          <b className="text-[18px] font-extrabold tracking-tight">{d.shop.name}</b>
        </div>
        <div className="text-right">
          <b className="block text-[22px] font-extrabold tracking-[.06em] text-brand">FACTURE</b>
          <span className="num mt-1 block text-[14px] font-semibold text-muted">{d.number}</span>
          {d.status === "cancelled" && <span className="mt-2 inline-block"><Badge status="cancelled" /></span>}
        </div>
      </header>

      <div className="grid gap-6 py-6 text-[13.5px] sm:grid-cols-3">
        <div>
          <small className="eyebrow !text-[11px]">Émetteur</small>
          <b className="mt-1.5 block text-[15px]">{d.shop.name}</b>
          <p className="mt-1 leading-relaxed text-muted">{d.shop.address && <>{d.shop.address}<br /></>}{fmtPhone(d.shop.phone)}{d.shop.email && <><br />{d.shop.email}</>}</p>
        </div>
        <div>
          <small className="eyebrow !text-[11px]">Facturé à</small>
          <b className="mt-1.5 block text-[15px]">{d.client.name}</b>
          <p className="mt-1 leading-relaxed text-muted">{d.client.address && <>{d.client.address}<br /></>}{fmtPhone(d.client.phone)}</p>
        </div>
        <div>
          <small className="eyebrow !text-[11px]">Date</small>
          <b className="mt-1.5 block text-[15px]">{fmtDate(d.issueDate)}</b>
          {d.dueDate && <p className="mt-1 text-muted">Échéance : {fmtDate(d.dueDate)}</p>}
        </div>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[460px] text-[13.5px]">
          <thead>
            <tr className="bg-surface text-left text-[11.5px] font-bold uppercase tracking-wide text-muted">
              <th className="rounded-l-md px-3 py-2.5">Désignation</th><th className="px-3 py-2.5 text-center">Qté</th>
              <th className="px-3 py-2.5 text-right">Prix unitaire</th><th className="rounded-r-md px-3 py-2.5 text-right">Total</th>
            </tr>
          </thead>
          <tbody>
            {d.items.map((x, i) => (
              <tr key={i} className="border-b border-line/70 last:border-0">
                <td className="px-3 py-3 font-semibold">{x.name || <span className="text-muted">Sans nom</span>}</td>
                <td className="num px-3 py-3 text-center">{x.qty}</td>
                <td className="num px-3 py-3 text-right text-muted">{money(x.unit)}</td>
                <td className="num px-3 py-3 text-right font-bold">{money(x.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="ml-auto mt-5 w-full max-w-[300px] space-y-2 text-[14px]">
        <p className="flex justify-between text-muted"><span>Sous-total</span><b className="num text-ink">{money(d.subtotal)}</b></p>
        {d.discount > 0 && <p className="flex justify-between text-muted"><span>Remise</span><b className="num text-ink">− {money(d.discount)}</b></p>}
        <p className="flex items-center justify-between rounded-lg bg-brand px-4 py-3 text-white"><span className="text-[12px] font-bold tracking-wide">TOTAL À PAYER</span><b className="num text-[17px]">{money(d.total)}</b></p>
        {!!d.paid && d.paid > 0 && (
          <>
            <p className="flex justify-between text-ok"><span>Déjà payé</span><b className="num">{money(d.paid)}</b></p>
            <p className="flex justify-between font-bold"><span>Reste à payer</span><b className="num">{money(Math.max(0, d.total - d.paid))}</b></p>
          </>
        )}
      </div>

      {d.note && (
        <div className="mt-7 rounded-lg bg-surface p-4 text-[13.5px]"><b className="block text-[12px] uppercase tracking-wide text-muted">Note</b><p className="mt-1">{d.note}</p></div>
      )}
      <footer className="mt-8 border-t border-line pt-4 text-center text-[12px] text-muted">{d.shop.name} · {fmtPhone(d.shop.phone)} · Document généré avec E-FACT</footer>
    </article>
  );
}
