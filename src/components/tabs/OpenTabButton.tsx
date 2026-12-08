"use client";

import { BookOpen, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { openTab } from "@/actions/tabs";
import { Modal } from "../Modal";
import { useToast } from "../Toast";
import { btn, Field, inputCls } from "../ui";

/** Ouvre le carnet mensuel d'un client (ou le retrouve s'il existe déjà), puis va directement dessus. */
export function OpenTabButton({ clients, clientId, className, label = "Carnet mensuel", kind = "outline" }: {
  clients?: { id: string; name: string }[]; clientId?: string; className?: string; label?: string; kind?: "primary" | "outline";
}) {
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(clientId ?? "");
  const [err, setErr] = useState("");
  const [pending, start] = useTransition();
  const go = (id: string) => start(async () => {
    const r = await openTab(id);
    if (r.ok) { setOpen(false); router.push(`/factures/${r.id}`); } else { setErr(r.error); toast(r.error, "error"); }
  });
  return (
    <>
      <button type="button" className={btn(kind, className)} disabled={pending} onClick={() => { setErr(""); clientId ? go(clientId) : setOpen(true); }}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <BookOpen className="size-[18px]" />} {label}
      </button>
      {!clientId && (
        <Modal open={open} onClose={() => setOpen(false)} eyebrow="Client en abonnement" title="Ouvrir un carnet mensuel" size="sm">
          <p className="mb-4 rounded-xl bg-brand-tint px-4 py-3 text-[13px] text-muted">Chaque jour, ajoutez ce que le client a pris. En fin de mois, clôturez le carnet : il devient une facture avec son PDF, prête à être payée.</p>
          {clients?.length ? (
            <form onSubmit={(e) => { e.preventDefault(); if (!pick) { setErr("Choisissez un client."); return; } go(pick); }} className="space-y-4">
              <Field label="Client" error={err}>
                <select value={pick} onChange={(e) => { setPick(e.target.value); setErr(""); }} className={inputCls}>
                  <option value="">Choisir un client…</option>
                  {clients.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </Field>
              <button disabled={pending} className={btn("primary", "w-full")}>{pending ? <Loader2 className="size-4 animate-spin" /> : "Ouvrir le carnet"}</button>
            </form>
          ) : <p className="text-[14px] text-muted">Ajoutez d’abord un client dans la rubrique « Clients ».</p>}
        </Modal>
      )}
    </>
  );
}
