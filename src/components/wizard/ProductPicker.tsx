"use client";

import { Mic, Plus, Search } from "lucide-react";
import { useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import { money } from "@/lib/format";
import type { ProductRow } from "@/lib/types";
import { ProductThumb } from "../ProductThumb";
import { inputCls } from "../ui";
import { useToast } from "../Toast";

export type Draft = { id: string; name: string; price: number; qty: number };

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** Recherche dans le catalogue : clavier (↑ ↓ Entrée Échap), ajout en un geste, ajout manuel. */
export function ProductPicker({ products, onAdd, onVoice }: {
  products: ProductRow[]; onAdd: (p: { name: string; price: number }) => void; onVoice: (name: string, price: number, qty: number) => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [hi, setHi] = useState(0);
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [listening, setListening] = useState(false);

  const matches = useMemo(() => {
    const n = norm(q.trim());
    if (!n) return [];
    return products.filter((p) => norm(p.name).includes(n)).slice(0, 7);
  }, [q, products]);
  const hasExact = matches.some((m) => norm(m.name) === norm(q.trim()));
  const showManual = q.trim().length > 0 && !hasExact;
  const total = matches.length + (showManual ? 1 : 0);

  const choose = (i: number) => {
    if (i < matches.length) onAdd({ name: matches[i].name, price: matches[i].price });
    else if (showManual) onAdd({ name: q.trim(), price: 0 });
    setQ(""); setOpen(false); setHi(0);
    inputRef.current?.focus();
  };

  const voice = () => {
    type SR = { lang: string; start(): void; onresult: ((e: { results: { 0: { 0: { transcript: string } } } }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null };
    const W = window as unknown as { SpeechRecognition?: new () => SR; webkitSpeechRecognition?: new () => SR };
    const Rec = W.SpeechRecognition ?? W.webkitSpeechRecognition;
    if (!Rec) { toast("La saisie vocale n’est pas disponible sur ce navigateur. Essayez Chrome.", "error"); return; }
    const r = new Rec();
    r.lang = "fr-FR";
    setListening(true);
    r.onresult = (e) => {
      const text = e.results[0][0].transcript.toLowerCase();
      // Formats compris : « 2 riz à 17500 », « 3 huile 6500 », « riz 17500 »
      const m = text.match(/^(\d+)\s+(.+?)\s+(?:à|a|au prix de)?\s*(\d[\d\s]*)$/) ;
      if (m) {
        const [, qty, name, price] = m;
        const cat = products.find((p) => norm(p.name).includes(norm(name.trim())));
        onVoice(cat?.name ?? name.trim().replace(/^./, (c) => c.toUpperCase()), Number(price.replace(/\s/g, "")), Number(qty));
        toast(`Ajouté : ${qty} × ${cat?.name ?? name}`);
      } else {
        const cat = products.find((p) => norm(text).includes(norm(p.name).split(" ")[0]));
        if (cat) { onAdd({ name: cat.name, price: cat.price }); toast(`Ajouté : ${cat.name}`); }
        else toast("Je n’ai pas compris. Dites par exemple : « 2 riz à 17500 ».", "error");
      }
    };
    r.onerror = () => toast("Le micro n’a rien entendu. Réessayez.", "error");
    r.onend = () => setListening(false);
    r.start();
  };

  const [all, setAll] = useState(false);
  const quick = products.slice(0, all ? 60 : 12);

  return (
    <div>
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
          <input
            ref={inputRef} value={q} role="combobox" aria-expanded={open && total > 0} aria-controls="product-list" aria-autocomplete="list"
            placeholder="Rechercher ou saisir un produit…" autoComplete="off" enterKeyHint="done"
            onChange={(e) => { setQ(e.target.value); setOpen(true); setHi(0); }}
            onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 120)}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown") { e.preventDefault(); setHi((h) => Math.min(h + 1, total - 1)); }
              else if (e.key === "ArrowUp") { e.preventDefault(); setHi((h) => Math.max(h - 1, 0)); }
              else if (e.key === "Enter") { e.preventDefault(); if (total) choose(hi); }
              else if (e.key === "Escape") { setOpen(false); }
            }}
            className={inputCls + " pl-10"}
          />
          {open && total > 0 && (
            <ul id="product-list" role="listbox" className="absolute inset-x-0 top-full z-20 mt-1.5 overflow-hidden rounded-xl border border-line bg-white p-1.5 shadow-pop">
              {matches.map((p, i) => (
                <li key={p.id} role="option" aria-selected={i === hi} onMouseDown={(e) => { e.preventDefault(); choose(i); }} onMouseEnter={() => setHi(i)}
                  className={cn("flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 text-[14px]", i === hi && "bg-brand-tint")}>
                  <span className="flex min-w-0 items-center gap-3"><ProductThumb id={p.id} name={p.name} hasImage={p.has_image} v={p.image_v} className="size-9 text-[14px]" /><span className="truncate font-semibold">{p.name}</span></span><span className="num text-muted">{money(p.price)}</span>
                </li>
              ))}
              {showManual && (
                <li role="option" aria-selected={hi === matches.length} onMouseDown={(e) => { e.preventDefault(); choose(matches.length); }} onMouseEnter={() => setHi(matches.length)}
                  className={cn("flex min-h-11 cursor-pointer items-center gap-2 rounded-lg px-3 text-[14px] font-semibold text-brand", hi === matches.length && "bg-brand-tint")}>
                  <Plus className="size-4" /> Ajouter « {q.trim()} »
                </li>
              )}
            </ul>
          )}
        </div>
        <button type="button" onClick={voice} aria-label="Saisie vocale" title="Saisie vocale : « 2 riz à 17500 »"
          className={cn("inline-flex size-11 shrink-0 items-center justify-center gap-2 rounded-[10px] border transition sm:w-auto sm:px-4", listening ? "animate-pulse border-danger bg-danger-tint text-danger" : "border-line bg-white text-brand hover:bg-brand-tint")}>
          <Mic className="size-[18px]" /><span className="hidden text-[14px] font-semibold sm:inline">{listening ? "J’écoute…" : "Voix"}</span>
        </button>
      </div>
      {quick.length > 0 && (
        <div className="mt-4">
          <p className="mb-2 text-[12.5px] font-semibold text-muted">Touchez un produit pour l’ajouter</p>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-6">
            {quick.map((p) => (
              <button key={p.id} type="button" onClick={() => onAdd({ name: p.name, price: p.price })} aria-label={`Ajouter ${p.name}, ${money(p.price)}`}
                className="group flex flex-col justify-start overflow-hidden rounded-xl border border-line bg-white text-left transition hover:border-brand-soft hover:shadow-card active:scale-[.97]">
                <ProductThumb id={p.id} name={p.name} hasImage={p.has_image} v={p.image_v} className="aspect-square w-full !rounded-none text-[34px]" />
                <span className="block px-2 pb-2 pt-1.5"><b className="line-clamp-2 block min-h-[2.4em] text-[12.5px] leading-tight">{p.name}</b><small className="num text-[12px] text-muted">{money(p.price)}</small></span>
              </button>
            ))}
          </div>
          {products.length > 12 && <button type="button" onClick={() => setAll(!all)} className="mt-3 text-[13px] font-semibold text-brand hover:underline">{all ? "Voir moins" : `Voir tous les produits (${products.length})`}</button>}
        </div>
      )}
    </div>
  );
}
