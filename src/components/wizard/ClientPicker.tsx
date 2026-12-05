"use client";

import { Check, Loader2, Plus, Search, UserPlus } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { quickCreateClient } from "@/actions/clients";
import { cn } from "@/lib/cn";
import { fmtPhone } from "@/lib/format";
import type { ClientRow } from "@/lib/types";
import { Avatar, Field, btn, inputCls } from "../ui";
import { useToast } from "../Toast";

const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function ClientPicker({ clients, selectedId, onSelect, onCreated }: {
  clients: ClientRow[]; selectedId: string | null; onSelect: (id: string) => void; onCreated: (c: ClientRow) => void;
}) {
  const [q, setQ] = useState("");
  const [creating, setCreating] = useState(false);
  const [f, setF] = useState({ name: "", phone: "", address: "" });
  const [err, setErr] = useState<string>("");
  const [pending, start] = useTransition();
  const toast = useToast();

  const list = useMemo(() => {
    const n = norm(q.trim());
    const l = n ? clients.filter((c) => norm(c.name).includes(n) || (c.phone ?? "").includes(n.replace(/\s/g, ""))) : clients;
    return l.slice(0, 6);
  }, [q, clients]);

  const create = () => {
    setErr("");
    start(async () => {
      const r = await quickCreateClient(f);
      if (!r.ok) { setErr(r.error); return; }
      onCreated(r.client);
      toast("Client ajouté et sélectionné.");
      setCreating(false); setF({ name: "", phone: "", address: "" });
    });
  };

  return (
    <div className="space-y-3">
      {!creating ? (
        <>
          <label className="relative block">
            <span className="sr-only">Rechercher un client</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-[18px] -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Rechercher par nom ou téléphone…" className={inputCls + " pl-10"} />
          </label>
          <ul className="grid gap-2" role="listbox" aria-label="Clients">
            {list.map((c) => (
              <li key={c.id}>
                <button type="button" role="option" aria-selected={selectedId === c.id} onClick={() => onSelect(c.id)}
                  className={cn("flex min-h-[60px] w-full items-center gap-3 rounded-xl border p-3 text-left transition", selectedId === c.id ? "border-brand bg-brand-tint ring-2 ring-brand/15" : "border-line bg-white hover:border-brand-soft")}>
                  <Avatar name={c.name} />
                  <span className="min-w-0 flex-1"><b className="block truncate text-[14.5px]">{c.name}</b><small className="block truncate text-[12.5px] text-muted">{[fmtPhone(c.phone), c.address].filter(Boolean).join(" · ") || "Aucune coordonnée"}</small></span>
                  {selectedId === c.id && <Check className="size-5 text-brand" />}
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="rounded-xl border border-dashed border-line p-4 text-center text-[13.5px] text-muted">Aucun client ne correspond à « {q} ».</li>}
          </ul>
          <button type="button" onClick={() => { setCreating(true); setF({ ...f, name: q.trim() }); }} className={btn("outline", "w-full")}>
            <UserPlus className="size-[18px]" /> Nouveau client{q.trim() && list.length === 0 ? ` « ${q.trim()} »` : ""}
          </button>
        </>
      ) : (
        <div className="space-y-4 rounded-xl border border-brand-soft bg-brand-tint/40 p-4">
          <b className="flex items-center gap-2 text-[14.5px]"><Plus className="size-4" /> Nouveau client</b>
          <Field label="Nom du client" error={err}><input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Ex. Aminata Sow" className={inputCls} /></Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Téléphone (facultatif)"><input value={f.phone} inputMode="tel" onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="77 000 00 00" className={inputCls} /></Field>
            <Field label="Adresse (facultatif)"><input value={f.address} onChange={(e) => setF({ ...f, address: e.target.value })} placeholder="Quartier, ville" className={inputCls} /></Field>
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={() => { setCreating(false); setErr(""); }} className={btn("outline")}>Annuler</button>
            <button type="button" disabled={pending || f.name.trim().length < 2} onClick={create} className={btn("primary", "flex-1")}>
              {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Enregistrer et choisir
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
