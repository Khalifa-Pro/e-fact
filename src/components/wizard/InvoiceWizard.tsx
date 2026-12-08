"use client";

import {
  ArrowLeft, ArrowRight, Check, CheckCircle2, Clock3, Download, Loader2, MessageCircle, Minus, Pencil, Plus, Trash2, User, Users,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { createInvoice } from "@/actions/invoices";
import { cn } from "@/lib/cn";
import { addDays, fmtPhone, money, whatsappUrl } from "@/lib/format";
import type { ClientRow, ProductRow } from "@/lib/types";
import { MoneyInput } from "../forms";
import { ProductThumb } from "../ProductThumb";
import { InvoicePaper } from "../InvoicePaper";
import { Stepper } from "../Stepper";
import { Badge, Card, Field, SectionHead, btn, inputCls } from "../ui";
import { ClientPicker } from "./ClientPicker";
import { ProductPicker, type Draft } from "./ProductPicker";

type Props = {
  clients: ClientRow[];
  products: ProductRow[];
  shop: { name: string; phone: string; address: string | null; email: string | null; logo: string | null; dueDays: number; note: string };
  nextNumber: string;
  today: string;
  initial?: { items: { name: string; price: number; qty: number }[]; clientId: string | null; walkIn: boolean; discount: number };
};
type Done = { id: string; number: string; total: number; token: string; clientName: string; clientPhone: string | null };

const DRAFT_KEY = "efact:draft:v1";
let uid = 0;
const newId = () => `i${Date.now()}-${uid++}`;

export function InvoiceWizard({ clients: initialClients, products, shop, nextNumber, today, initial }: Props) {
  const [step, setStep] = useState(1);
  const [clients, setClients] = useState(initialClients);
  const [items, setItems] = useState<Draft[]>(() => (initial?.items ?? []).map((i) => ({ ...i, id: newId() })));
  const [discount, setDiscount] = useState(initial?.discount ?? 0);
  const [walkIn, setWalkIn] = useState(initial?.walkIn ?? false);
  const [clientId, setClientId] = useState<string | null>(initial?.clientId ?? null);
  const [issueDate, setIssueDate] = useState(today);
  const [dueDate, setDueDate] = useState(addDays(today, shop.dueDays));
  const [note, setNote] = useState(shop.note);
  const [saveProducts, setSaveProducts] = useState(true);
  const [error, setError] = useState("");
  const [done, setDone] = useState<Done | null>(null);
  const [pending, start] = useTransition();
  const focusLast = useRef(false);
  const hydrated = useRef(false);

  // Brouillon : survit à un rechargement ou à une coupure de réseau.
  useEffect(() => {
    if (!initial) {
      try {
        const raw = sessionStorage.getItem(DRAFT_KEY);
        if (raw) {
          const d = JSON.parse(raw);
          if (Array.isArray(d.items) && d.items.length) {
            setItems(d.items.map((i: Draft) => ({ ...i, id: newId() })));
            setDiscount(d.discount ?? 0);
            setClientId(d.clientId ?? null);
            setWalkIn(!!d.walkIn);
          }
        }
      } catch {}
    }
    hydrated.current = true;
  }, [initial]);
  useEffect(() => {
    if (!hydrated.current || done) return;
    try { sessionStorage.setItem(DRAFT_KEY, JSON.stringify({ items, discount, clientId, walkIn })); } catch {}
  }, [items, discount, clientId, walkIn, done]);

  const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0);
  const safeDiscount = Math.min(discount, subtotal);
  const total = subtotal - safeDiscount;
  const client = clients.find((c) => c.id === clientId) ?? null;
  const clientName = walkIn ? "Client de passage" : client?.name ?? "";
  const countArticles = items.reduce((s, i) => s + i.qty, 0);
  const canStep2 = items.length > 0 && items.every((i) => i.name.trim()) && total > 0;
  const canStep3 = walkIn || !!client;

  useEffect(() => { window.scrollTo({ top: 0, behavior: "smooth" }); }, [step]);

  const add = (p: { name: string; price: number }, qty = 1, manual = false) => {
    setItems((cur) => {
      const same = cur.find((i) => i.name.toLowerCase() === p.name.toLowerCase() && i.price === p.price);
      if (same) return cur.map((i) => (i === same ? { ...i, qty: i.qty + qty } : i));
      focusLast.current = manual || !p.name;
      return [...cur, { id: newId(), name: p.name, price: p.price, qty }];
    });
  };
  const patch = (id: string, v: Partial<Draft>) => setItems((cur) => cur.map((i) => (i.id === id ? { ...i, ...v } : i)));
  const remove = (id: string) => setItems((cur) => cur.filter((i) => i.id !== id));

  const submit = () => {
    setError("");
    start(async () => {
      const r = await createInvoice({
        clientId: walkIn ? null : clientId, walkIn, clientName: clientName, clientPhone: "", clientAddress: "",
        issueDate, dueDate: dueDate || null, note, discount: safeDiscount, saveProducts,
        items: items.map(({ name, price, qty }) => ({ name, price, qty })),
      });
      if (!r.ok) { setError(r.error); return; }
      try { sessionStorage.removeItem(DRAFT_KEY); } catch {}
      setDone(r.invoice);
    });
  };

  const paper = useMemo(() => ({
    shop: { name: shop.name, phone: shop.phone, address: shop.address, email: shop.email, logo: shop.logo },
    number: nextNumber, issueDate, dueDate: dueDate || null,
    client: { name: clientName || "—", phone: client?.phone, address: client?.address },
    items: items.map((i) => ({ name: i.name, qty: i.qty, unit: i.price, total: i.price * i.qty })),
    subtotal, discount: safeDiscount, total, note,
  }), [shop, nextNumber, issueDate, dueDate, clientName, client, items, subtotal, safeDiscount, total, note]);

  /* ------------------------------------ Écran de succès ------------------------------------ */
  if (done) {
    const link = `${typeof window !== "undefined" ? window.location.origin : ""}/f/${done.token}`;
    const msg = `Bonjour ${done.clientName}, voici votre facture ${done.number} d’un montant de ${money(done.total)} de ${shop.name}.\n${link}\nMerci pour votre confiance !`;
    return (
      <div className="mx-auto max-w-lg py-6 text-center sm:py-12">
        <span className="mx-auto mb-5 grid size-20 place-items-center rounded-full bg-ok-tint text-ok"><Check className="size-10" strokeWidth={2.5} /></span>
        <p className="eyebrow mb-2">Facture créée</p>
        <h1 className="text-[30px] font-extrabold tracking-tight">Votre facture est prête</h1>
        <p className="mt-2 text-muted">La facture <b className="text-ink">{done.number}</b> a été créée. Elle reste non payée jusqu’à l’enregistrement d’un paiement.</p>
        <div className="mx-auto mt-6 flex items-center justify-between rounded-xl border border-line bg-white p-4 text-left shadow-card">
          <span><small className="block text-[12.5px] text-muted">Montant total</small><b className="num text-[22px] font-extrabold">{money(done.total)}</b></span>
          <Badge status="unpaid" />
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <a href={`/factures/${done.id}/pdf`} target="_blank" className={btn("primary")}><Download className="size-[18px]" /> Télécharger le PDF</a>
          <a href={whatsappUrl(done.clientPhone, msg)} target="_blank" rel="noreferrer" className={btn("outline", "!border-ok/40 !text-ok hover:!bg-ok-tint")}>
           <svg
              xmlns="http://w3.org"
              viewBox="0 0 24 24"
              fill="currentColor"
              className="size-[22px] shrink-0"
            >
              <path d="M12.031 6.172c-3.181 0-5.767 2.586-5.768 5.766-.001 1.298.38 2.27 1.019 3.287l-.582 2.128 2.182-.573c.978.58 1.911.928 3.145.929 3.178 0 5.767-2.587 5.768-5.766.001-3.187-2.575-5.77-5.764-5.771zm3.392 8.244c-.144.405-.837.774-1.17.824-.299.045-.677.063-1.092-.069-.252-.08-.575-.187-.988-.365-1.739-.751-2.874-2.502-2.961-2.617-.087-.116-.708-.94-.708-1.793s.448-1.273.607-1.446c.159-.173.346-.217.462-.217l.332.006c.106.005.249-.04.39.298.144.347.491 1.2.534 1.287.043.087.072.188.014.304-.058.116-.087.188-.173.289l-.26.304c-.087.086-.177.18-.076.354.101.174.449.741.964 1.201.662.591 1.221.774 1.394.86s.274.072.376-.043c.101-.116.433-.506.549-.68.116-.173.231-.145.39-.087s1.011.477 1.184.564.289.13.332.202c.045.072.045.419-.1.824zm-3.423-14.416c-6.627 0-12 5.373-12 12s5.373 12 12 12 12-5.373 12-12-5.373-12-12-12zm.029 18.88c-1.161 0-2.305-.292-3.318-.844l-3.677.964.984-3.595c-.607-1.052-.927-2.246-.926-3.468.001-3.825 3.113-6.937 6.937-6.937 1.856.001 3.598.723 4.907 2.034 1.31 1.311 2.031 3.054 2.03 4.908-.001 3.825-3.113 6.938-6.937 6.938z" />
            </svg>
           Partager sur WhatsApp
          </a>
        </div>
        <div className="mt-5 flex flex-wrap justify-center gap-x-6 gap-y-2 text-[14px] font-semibold text-brand">
          <Link href={`/factures/${done.id}`} className="inline-flex items-center gap-1.5 hover:underline">Voir la facture <ArrowRight className="size-4" /></Link>
          <Link href="/factures/nouvelle" onClick={() => window.location.assign("/factures/nouvelle")} className="inline-flex items-center gap-1.5 hover:underline"><Plus className="size-4" /> Créer une autre facture</Link>
        </div>
      </div>
    );
  }

  const summary = (cta: React.ReactNode) => (
    <aside className="min-w-0 lg:sticky lg:top-6">
      <Card className="p-5">
        <h2 className="mb-4 text-[17px] font-bold">Résumé</h2>
        <dl className="space-y-2.5 text-[14px]">
          <div className="flex justify-between"><dt className="text-muted">Articles</dt><dd className="num font-semibold">{countArticles}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">Sous-total</dt><dd className="num font-semibold">{money(subtotal)}</dd></div>
          {step === 1 ? (
            <div className="pt-1"><Field label="Remise globale (facultatif)"><MoneyInput value={discount} onValue={setDiscount} /></Field></div>
          ) : safeDiscount > 0 && <div className="flex justify-between"><dt className="text-muted">Remise</dt><dd className="num font-semibold">− {money(safeDiscount)}</dd></div>}
          {clientName && step > 1 && <div className="flex justify-between"><dt className="text-muted">Client</dt><dd className="max-w-[60%] truncate font-semibold">{clientName}</dd></div>}
        </dl>
        <div className="mt-4 rounded-xl bg-brand-tint p-4"><small className="block text-[12.5px] font-medium text-muted">Total de la facture</small><b className="num text-[26px] font-extrabold leading-tight tracking-tight text-brand">{money(total)}</b></div>
        <p className="mt-3 flex items-center gap-2 text-[12.5px] font-medium text-ok"><CheckCircle2 className="size-4" /> Les calculs sont mis à jour automatiquement.</p>
        <div className="mt-4 grid gap-2.5">{cta}</div>
      </Card>
    </aside>
  );

  const back = step > 1 ? (
    <button type="button" onClick={() => setStep(step - 1)} className="mb-4 inline-flex min-h-10 items-center gap-2 text-[14px] font-semibold text-brand hover:underline"><ArrowLeft className="size-4" /> Étape précédente</button>
  ) : (
    <Link href="/factures" className="mb-4 inline-flex min-h-10 items-center gap-2 text-[14px] font-semibold text-brand hover:underline"><ArrowLeft className="size-4" /> Retour aux factures</Link>
  );

  return (
    <div>
      {back}
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="eyebrow mb-1.5">Création rapide</p>
          <h1 className="text-[28px] font-extrabold tracking-tight sm:text-[32px]">Nouvelle facture</h1>
          <p className="mt-1.5 text-muted">{step === 1 ? "Ajoutez les produits ou services vendus." : step === 2 ? "Indiquez à qui est destinée cette facture." : "Vérifiez les informations avant de créer la facture."}</p>
        </div>
        <Stepper step={step} labels={["Produits", "Client", "Récapitulatif"]} />
      </div>

      {step === 1 && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="p-5 sm:p-6">
            <SectionHead title="Produits et montants" text="Tapez le nom d’un produit, ou touchez un ajout rapide." />
            <ProductPicker products={products} onAdd={(p) => add(p)} onVoice={(name, price, qty) => add({ name, price }, qty)} />
            <div className="mt-6 space-y-3" aria-live="polite">
              {items.length === 0 && (
                <div className="rounded-xl border border-dashed border-brand-soft bg-brand-tint/40 p-6 text-center text-[14px] text-muted">
                  Aucun produit pour l’instant.<br />Recherchez un produit ci-dessus ou <button type="button" onClick={() => add({ name: "", price: 0 }, 1, true)} className="font-semibold text-brand underline">ajoutez une ligne manuellement</button>.
                </div>
              )}
              {items.map((x, idx) => (
                <div key={x.id} className="grid grid-cols-[28px_minmax(0,1fr)_44px] items-start gap-x-3 gap-y-3 rounded-xl border border-line p-3.5">
                  {(() => { const pr = products.find((q) => q.name.toLowerCase() === x.name.trim().toLowerCase()); return pr ? <ProductThumb id={pr.id} name={pr.name} hasImage={pr.has_image} v={pr.image_v} className="mt-7 size-7 !rounded-md text-[11px]" /> : <i className="mt-9 grid size-7 place-items-center rounded-full bg-brand-tint text-[12px] font-bold not-italic text-brand">{idx + 1}</i>; })()}
                  <Field label="Produit ou service" className="min-w-0">
                    <input value={x.name} placeholder="Nom du produit" ref={idx === items.length - 1 ? (el) => { if (el && focusLast.current) { el.focus(); focusLast.current = false; } } : undefined}
                      onChange={(e) => patch(x.id, { name: e.target.value })} className={inputCls} />
                  </Field>
                  <button type="button" onClick={() => remove(x.id)} aria-label={`Supprimer ${x.name || "la ligne"}`} className="mt-7 grid size-11 place-items-center rounded-[10px] text-muted transition hover:bg-danger-tint hover:text-danger"><Trash2 className="size-[18px]" /></button>
                  <div className="col-span-2 col-start-2 grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,1fr)_150px_minmax(0,1fr)] sm:items-end">
                    <Field label="Prix unitaire"><MoneyInput value={x.price} onValue={(n) => patch(x.id, { price: n })} /></Field>
                    <Field label="Quantité">
                      <div className="flex h-11 items-center overflow-hidden rounded-[10px] border border-line bg-white">
                        <button type="button" aria-label="Diminuer" onClick={() => patch(x.id, { qty: Math.max(1, x.qty - 1) })} className="grid h-full w-10 place-items-center text-brand hover:bg-brand-tint"><Minus className="size-4" /></button>
                        <input inputMode="numeric" value={x.qty} aria-label="Quantité" onFocus={(e) => e.target.select()} onChange={(e) => patch(x.id, { qty: Math.min(99999, Math.max(1, Number(e.target.value.replace(/\D/g, "")) || 1)) })} className="num h-full min-w-0 flex-1 text-center font-bold focus:outline-none" />
                        <button type="button" aria-label="Augmenter" onClick={() => patch(x.id, { qty: x.qty + 1 })} className="grid h-full w-10 place-items-center text-brand hover:bg-brand-tint"><Plus className="size-4" /></button>
                      </div>
                    </Field>
                    <div className="col-span-2 flex items-center justify-between rounded-lg bg-surface px-3 py-2 sm:col-span-1 sm:block sm:bg-transparent sm:p-0 sm:pb-2.5 sm:text-right">
                      <small className="text-[12px] text-muted sm:block">Sous-total</small><b className="num text-[15px]">{money(x.price * x.qty)}</b>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <button type="button" onClick={() => add({ name: "", price: 0 }, 1, true)} className={btn("outline", "mt-4 w-full sm:w-auto")}><Plus className="size-[18px]" /> Ajouter une ligne</button>
            {items.some((i) => i.name.trim() && !products.some((p) => p.name.toLowerCase() === i.name.trim().toLowerCase())) && (
              <label className="mt-5 flex cursor-pointer items-start gap-3 text-[13.5px]">
                <input type="checkbox" checked={saveProducts} onChange={(e) => setSaveProducts(e.target.checked)} className="mt-0.5 size-[18px] accent-[var(--color-brand)]" />
                <span>Enregistrer les nouveaux produits dans mon catalogue <span className="text-muted">— pour les retrouver en un geste la prochaine fois.</span></span>
              </label>
            )}
          </Card>
          {summary(<button type="button" disabled={!canStep2} onClick={() => setStep(2)} className={btn("primary")}>Continuer <ArrowRight className="size-4" /></button>)}
        </div>
      )}

      {step === 2 && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <Card className="p-5 sm:p-6">
            <SectionHead title="À qui est destinée cette facture ?" text="Choisissez un client ou continuez sans client." />
            <div className="mb-5 grid gap-3 sm:grid-cols-2" role="radiogroup">
              {[
                { w: false, icon: Users, t: "Client enregistré", s: "Retrouver ses informations" },
                { w: true, icon: User, t: "Client de passage", s: "Aucune information obligatoire" },
              ].map(({ w, icon: Icon, t, s }) => (
                <button key={t} type="button" role="radio" aria-checked={walkIn === w} onClick={() => setWalkIn(w)}
                  className={cn("flex min-h-[72px] items-center gap-3 rounded-xl border p-4 text-left transition", walkIn === w ? "border-brand bg-brand-tint ring-2 ring-brand/15" : "border-line hover:border-brand-soft")}>
                  <span className="grid size-10 place-items-center rounded-[10px] bg-white text-brand shadow-sm"><Icon className="size-5" /></span>
                  <span className="flex-1"><b className="block text-[14.5px]">{t}</b><small className="text-[12.5px] text-muted">{s}</small></span>
                  <CheckCircle2 className={cn("size-5", walkIn === w ? "text-brand" : "text-line")} />
                </button>
              ))}
            </div>
            {!walkIn && <ClientPicker clients={clients} selectedId={clientId} onSelect={setClientId} onCreated={(c) => { setClients((l) => [...l, c].sort((a, b) => a.name.localeCompare(b.name))); setClientId(c.id); }} />}

            <hr className="my-6 border-line" />
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Date de la facture"><input type="date" value={issueDate} max={today} onChange={(e) => { setIssueDate(e.target.value); if (e.target.value) setDueDate(addDays(e.target.value, shop.dueDays)); }} className={inputCls} /></Field>
              <Field label="Date limite (facultatif)" error={dueDate && dueDate < issueDate ? "Avant la date de la facture." : undefined}><input type="date" value={dueDate} min={issueDate} onChange={(e) => setDueDate(e.target.value)} className={inputCls} /></Field>
            </div>
            <div className="mt-3 flex flex-wrap gap-2" aria-label="Échéances rapides">
              {[["À réception", 0], ["7 jours", 7], ["15 jours", 15], ["30 jours", 30]].map(([l, d]) => (
                <button key={l} type="button" onClick={() => setDueDate(addDays(issueDate, d as number))} className={cn("min-h-9 rounded-full border px-3.5 text-[13px] font-semibold transition", dueDate === addDays(issueDate, d as number) ? "border-brand bg-brand text-white" : "border-line hover:bg-brand-tint")}>{l}</button>
              ))}
            </div>
            <Field label="Note (facultatif)" className="mt-5"><textarea value={note} onChange={(e) => setNote(e.target.value)} rows={3} maxLength={300} className={inputCls + " h-auto py-3"} /></Field>
          </Card>
          {summary(<>
            <button type="button" disabled={!canStep3 || (!!dueDate && dueDate < issueDate)} onClick={() => setStep(3)} className={btn("primary")}>Continuer <ArrowRight className="size-4" /></button>
            {!canStep3 && <p className="text-center text-[12.5px] text-muted">Choisissez un client ou « Client de passage ».</p>}
          </>)}
        </div>
      )}

      {step === 3 && (
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="order-2 min-w-0 lg:order-1"><InvoicePaper d={paper} /></div>
          <aside className="order-1 min-w-0 lg:sticky lg:top-6 lg:order-2">
            <Card className="space-y-4 p-5">
              <div className="flex gap-3 rounded-xl bg-ok-tint p-3.5"><CheckCircle2 className="size-6 shrink-0 text-ok" /><div><b className="block text-[14.5px]">Tout est prêt</b><p className="text-[13px] text-muted">Relisez les informations avant de continuer.</p></div></div>
              <dl className="divide-y divide-line text-[14px]">
                <div className="flex justify-between py-2.5"><dt className="text-muted">Client</dt><dd className="font-semibold">{clientName}</dd></div>
                {client?.phone && <div className="flex justify-between py-2.5"><dt className="text-muted">Téléphone</dt><dd className="font-semibold">{fmtPhone(client.phone)}</dd></div>}
                <div className="flex justify-between py-2.5"><dt className="text-muted">Articles</dt><dd className="num font-semibold">{countArticles}</dd></div>
                <div className="flex justify-between py-2.5"><dt className="text-muted">Total</dt><dd className="num font-extrabold">{money(total)}</dd></div>
              </dl>
              <div className="flex gap-3 rounded-xl bg-warn-tint p-3.5 text-[13px]"><Clock3 className="size-5 shrink-0 text-warn" /><p><b>La facture sera non payée.</b><br />Vous pourrez enregistrer un paiement ensuite.</p></div>
              {error && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-[13.5px] font-medium text-danger">{error}</p>}
              <button type="button" disabled={pending} onClick={submit} className={btn("primary", "w-full")}>{pending ? <><Loader2 className="size-4 animate-spin" /> Création…</> : <><Check className="size-[18px]" /> Créer la facture</>}</button>
              <button type="button" onClick={() => setStep(1)} className={btn("outline", "w-full")}><Pencil className="size-4" /> Modifier</button>
            </Card>
          </aside>
        </div>
      )}
    </div>
  );
}