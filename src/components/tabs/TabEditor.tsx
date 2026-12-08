"use client";

import { CalendarCheck, Loader2, Minus, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { addTabEntry, closeTab, discardTab, removeTabEntry } from "@/actions/tabs";
import { fmtWeekday, money } from "@/lib/format";
import { ProductThumb } from "../ProductThumb";
import { MoneyInput } from "../forms";
import { Modal } from "../Modal";
import { useToast } from "../Toast";
import { Card, Field, SectionHead, btn, inputCls } from "../ui";

type Entry = { id: string; name: string; unit_price: number; qty: number; line_total: number; entry_date: string | null };
type Product = { id: string; name: string; price: number; has_image: boolean; image_v: number };

export function TabEditor({ invoiceId, entries, products, start, today, total, shopNote }: {
  invoiceId: string; entries: Entry[]; products: Product[]; start: string; today: string; total: number; shopNote: string;
}) {
  const router = useRouter();
  const toast = useToast();
  const [pending, run] = useTransition();
  const [date, setDate] = useState(today);
  const [name, setName] = useState("");
  const [price, setPrice] = useState(0);
  const [qty, setQty] = useState(1);
  const [err, setErr] = useState("");
  const [closing, setClosing] = useState(false);

  const byDay = useMemo(() => {
    const m = new Map<string, Entry[]>();
    for (const e of entries) { const k = e.entry_date ?? start; m.set(k, [...(m.get(k) ?? []), e]); }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [entries, start]);

  const known = products.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
  const lineTotal = price * qty;

  const pickName = (v: string) => {
    setName(v); setErr("");
    const p = products.find((x) => x.name.toLowerCase() === v.trim().toLowerCase());
    if (p) setPrice(p.price);
  };
  const add = () => {
    if (!name.trim()) { setErr("Indiquez le produit."); return; }
    run(async () => {
      const r = await addTabEntry({ invoiceId, name, price, qty, date, saveProduct: !known && price > 0 });
      if (r.ok) { toast(`Ajouté : ${qty} × ${name.trim()}`); setName(""); setPrice(0); setQty(1); setErr(""); router.refresh(); }
      else setErr(r.error);
    });
  };

  return (
    <div className="min-w-0 space-y-5">
      <Card className="p-5">
        <SectionHead title="Ajouter une prise" text="Ce que le client a pris aujourd’hui (ou un jour passé)." />
        {products.length > 0 && (
          <div className="mb-4 grid grid-cols-4 gap-2 sm:grid-cols-6" aria-label="Produits fréquents">
            {products.slice(0, 12).map((p) => (
              <button key={p.id} type="button" onClick={() => { setName(p.name); setPrice(p.price); setErr(""); }} aria-pressed={name === p.name}
                className={"flex flex-col justify-start overflow-hidden rounded-xl border bg-white text-left transition active:scale-[.97] " + (name === p.name ? "border-brand ring-2 ring-brand/30" : "border-line hover:border-brand-soft")}>
                <ProductThumb id={p.id} name={p.name} hasImage={p.has_image} v={p.image_v} className="aspect-square w-full !rounded-none text-[28px]" />
                <span className="block truncate px-1.5 py-1 text-[11.5px] font-semibold">{p.name}</span>
              </button>
            ))}
          </div>
        )}
        <form onSubmit={(e) => { e.preventDefault(); add(); }} className="grid gap-3 sm:grid-cols-6" noValidate>
          <Field label="Produit" className="sm:col-span-4" error={err}>
            <input list="tab-products" value={name} onChange={(e) => pickName(e.target.value)} placeholder="Ex. Pain, lait, riz 5 kg…" className={inputCls} autoComplete="off" aria-invalid={!!err || undefined} />
            <datalist id="tab-products">{products.map((p) => <option key={p.id} value={p.name} />)}</datalist>
          </Field>
          <Field label="Date" className="sm:col-span-2"><input type="date" value={date} min={start} max={today} onChange={(e) => setDate(e.target.value || today)} className={inputCls} /></Field>
          <Field label="Prix unitaire" className="sm:col-span-3"><MoneyInput value={price} onValue={setPrice} /></Field>
          <Field label="Quantité" className="sm:col-span-3">
            <div className="flex">
              <button type="button" aria-label="Moins" onClick={() => setQty(Math.max(1, qty - 1))} className="grid h-11 w-11 place-items-center rounded-l-[10px] border border-r-0 border-line bg-surface hover:bg-brand-tint"><Minus className="size-4" /></button>
              <input inputMode="numeric" value={qty} onChange={(e) => setQty(Math.min(100000, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)))} className={inputCls + " num rounded-none text-center font-semibold"} aria-label="Quantité" />
              <button type="button" aria-label="Plus" onClick={() => setQty(qty + 1)} className="grid h-11 w-11 place-items-center rounded-r-[10px] border border-l-0 border-line bg-surface hover:bg-brand-tint"><Plus className="size-4" /></button>
            </div>
          </Field>
          <div className="flex items-center justify-between gap-3 sm:col-span-6">
            <span className="text-[14px] text-muted">Sous-total de la prise : <b className="num text-ink">{money(lineTotal)}</b></span>
            <button disabled={pending} className={btn("primary", "min-w-40")}>{pending ? <Loader2 className="size-4 animate-spin" /> : <><Plus className="size-[18px]" /> Ajouter au carnet</>}</button>
          </div>
        </form>
      </Card>

      <Card className="p-5">
        <SectionHead title="Prises du mois" text={entries.length ? `${entries.length} ligne${entries.length > 1 ? "s" : ""} · ${money(total)}` : "Aucune prise pour l’instant"} />
        {byDay.length === 0 && <p className="rounded-xl bg-surface px-4 py-6 text-center text-[14px] text-muted">Le carnet est vide. Ajoutez la première prise ci-dessus.</p>}
        <div className="space-y-5">
          {byDay.map(([day, list]) => (
            <section key={day}>
              <div className="mb-1.5 flex items-center justify-between border-b border-line pb-1.5">
                <h3 className="text-[13px] font-bold capitalize text-muted">{fmtWeekday(day)}</h3>
                <b className="num text-[13px] text-muted">{money(list.reduce((a, e) => a + e.line_total, 0))}</b>
              </div>
              <ul>
                {list.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 py-2">
                    {(() => { const pr = products.find((q) => q.name.toLowerCase() === e.name.toLowerCase()); return <ProductThumb id={pr?.id} name={e.name} hasImage={pr?.has_image} v={pr?.image_v} className="size-10 text-[15px]" />; })()}
                    <span className="min-w-0 flex-1"><b className="block truncate text-[14.5px]">{e.name}</b><small className="num text-[12.5px] text-muted">{e.qty} × {money(e.unit_price)}</small></span>
                    <b className="num text-[14.5px]">{money(e.line_total)}</b>
                    <button aria-label={`Retirer ${e.name}`} disabled={pending} onClick={() => run(async () => { const r = await removeTabEntry(e.id); if (r.ok) { toast("Ligne retirée."); router.refresh(); } else toast(r.error, "error"); })}
                      className="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger-tint hover:text-danger"><Trash2 className="size-4" /></button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </Card>

      <Card className="flex flex-wrap items-center justify-between gap-4 p-5">
        <div><b className="block text-[16px]">Fin de période ?</b><p className="text-[13.5px] text-muted">Clôturez le carnet pour générer la facture et son PDF. Les prises ne seront plus modifiables.</p></div>
        <div className="flex w-full flex-wrap gap-2.5 sm:w-auto">
          {entries.length === 0 && <DiscardButton invoiceId={invoiceId} />}
          <button onClick={() => setClosing(true)} disabled={entries.length === 0} className={btn("primary", "max-sm:w-full")}><CalendarCheck className="size-[18px]" /> Clôturer et facturer</button>
        </div>
      </Card>

      <CloseModal open={closing} onClose={() => setClosing(false)} invoiceId={invoiceId} total={total} start={start} today={today} shopNote={shopNote} />
    </div>
  );
}

function DiscardButton({ invoiceId }: { invoiceId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, run] = useTransition();
  return (
    <button disabled={pending} className={btn("danger", "max-sm:w-full")} onClick={() => run(async () => { const r = await discardTab(invoiceId); if (r.ok) { toast("Carnet supprimé."); router.push("/factures"); } else toast(r.error, "error"); })}>
      Supprimer le carnet
    </button>
  );
}

function CloseModal({ open, onClose, invoiceId, total, start, today, shopNote }: { open: boolean; onClose: () => void; invoiceId: string; total: number; start: string; today: string; shopNote: string }) {
  const router = useRouter();
  const toast = useToast();
  const [date, setDate] = useState(today);
  const [discount, setDiscount] = useState(0);
  const [group, setGroup] = useState(false);
  const [note, setNote] = useState("");
  const [err, setErr] = useState("");
  const [pending, run] = useTransition();
  return (
    <Modal open={open} onClose={onClose} eyebrow="Fin de période" title="Clôturer le carnet" size="sm">
      <form noValidate className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await closeTab({ invoiceId, issueDate: date, discount, group, note });
          if (r.ok) { toast(`Facture ${r.number} créée.`); onClose(); router.refresh(); } else setErr(r.error);
        });
      }}>
        <div className="flex items-center justify-between rounded-xl bg-brand-tint px-4 py-3"><span className="text-[13.5px] text-muted">Total du carnet</span><b className="num text-[18px]">{money(total)}</b></div>
        <Field label="Date de la facture"><input type="date" value={date} min={start} max={today} onChange={(e) => setDate(e.target.value || today)} className={inputCls} /></Field>
        <Field label="Remise (facultatif)"><MoneyInput value={discount} onValue={setDiscount} /></Field>
        <Field label="Note (facultatif)"><textarea rows={2} maxLength={300} value={note} onChange={(e) => setNote(e.target.value)} placeholder={shopNote} className={inputCls + " h-auto py-3"} /></Field>
        <label className="flex cursor-pointer items-start gap-3 text-[14px]">
          <input type="checkbox" checked={group} onChange={(e) => setGroup(e.target.checked)} className="mt-1 size-4 accent-[var(--color-brand)]" />
          <span><b className="block">Regrouper les produits identiques</b><small className="text-[12.5px] text-muted">Une seule ligne par produit au lieu d’une ligne par jour.</small></span>
        </label>
        {err && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-[13px] font-medium text-danger">{err}</p>}
        <div className="flex gap-3">
          <button type="button" onClick={onClose} className={btn("outline", "flex-1")}>Retour</button>
          <button disabled={pending} className={btn("primary", "flex-1")}>{pending ? <Loader2 className="size-4 animate-spin" /> : "Clôturer"}</button>
        </div>
      </form>
    </Modal>
  );
}