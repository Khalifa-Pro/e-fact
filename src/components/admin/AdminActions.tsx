"use client";

import { Check, Gift, Loader2, Lock, LockOpen, Plus, X } from "lucide-react";
import { useState, useTransition } from "react";
import { confirmPayment, extendTrial, giftMonths, rejectPayment, setSuspended } from "@/actions/admin";
import { cn } from "@/lib/cn";
import type { ActionState } from "@/lib/types";
import { Modal } from "../Modal";
import { useToast } from "../Toast";
import { btn, inputCls } from "../ui";

function useRun() {
  const toast = useToast();
  const [pending, start] = useTransition();
  const run = (fn: () => Promise<ActionState>, after?: () => void) =>
    start(async () => { const r = await fn(); toast(r.ok ? r.message! : r.error!, r.ok ? "ok" : "error"); if (r.ok) after?.(); });
  return { pending, run };
}

export function PaymentButtons({ id, shop, amount }: { id: string; shop: string; amount: string }) {
  const { pending, run } = useRun();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <div className="flex gap-2">
      <button disabled={pending} onClick={() => run(() => confirmPayment(id))} className={btn("primary", "min-h-10 px-3.5 !bg-ok !border-ok hover:!brightness-95")}>
        {pending ? <Loader2 className="size-4 animate-spin" /> : <Check className="size-4" />} Confirmer
      </button>
      <button disabled={pending} onClick={() => setOpen(true)} className={btn("danger", "min-h-10 px-3.5")}><X className="size-4" /> Refuser</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Refuser ce paiement" eyebrow={`${shop} · ${amount}`} size="sm">
        <label className="block text-[13px] font-semibold">Motif (visible par le commerçant)
          <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Ex. Transaction introuvable" className={cn(inputCls, "mt-1.5 font-normal")} autoFocus />
        </label>
        <div className="mt-5 flex gap-3">
          <button onClick={() => setOpen(false)} className={btn("outline", "flex-1")}>Annuler</button>
          <button disabled={pending || reason.trim().length < 3} onClick={() => run(() => rejectPayment(id, reason), () => setOpen(false))} className={btn("danger", "flex-1 !bg-danger !text-white")}>Refuser</button>
        </div>
      </Modal>
    </div>
  );
}

export function ShopActions({ shopId, suspended }: { shopId: string; suspended: boolean }) {
  const { pending, run } = useRun();
  const [days, setDays] = useState(7);
  const [months, setMonths] = useState(1);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState("");
  const field = "h-10 w-20 rounded-lg border border-line px-2 text-center font-semibold";
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2"><span className="w-36 text-[13.5px] font-semibold">Prolonger l’essai</span>
        <input type="number" min={1} max={90} value={days} onChange={(e) => setDays(Number(e.target.value))} className={field} aria-label="Jours" /><span className="text-[13px] text-muted">jours</span>
        <button disabled={pending} onClick={() => run(() => extendTrial(shopId, days))} className={btn("outline", "min-h-10 px-3")}><Plus className="size-4" /> Ajouter</button></div>
      <div className="flex flex-wrap items-center gap-2"><span className="w-36 text-[13.5px] font-semibold">Offrir un abonnement</span>
        <input type="number" min={1} max={12} value={months} onChange={(e) => setMonths(Number(e.target.value))} className={field} aria-label="Mois" /><span className="text-[13px] text-muted">mois</span>
        <button disabled={pending} onClick={() => run(() => giftMonths(shopId, months))} className={btn("outline", "min-h-10 px-3")}><Gift className="size-4" /> Offrir</button></div>
      <div className="border-t border-line pt-3">
        {suspended
          ? <button disabled={pending} onClick={() => run(() => setSuspended(shopId, false, ""))} className={btn("outline")}><LockOpen className="size-4" /> Réactiver le compte</button>
          : <button disabled={pending} onClick={() => setOpen(true)} className={btn("danger")}><Lock className="size-4" /> Suspendre le compte</button>}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Suspendre ce compte ?" size="sm">
        <p className="mb-3 text-[14px] text-muted">Le commerçant n’aura plus accès à son espace tant que le compte reste suspendu. Ses données sont conservées.</p>
        <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Message affiché au commerçant (facultatif)" className={inputCls} />
        <div className="mt-5 flex gap-3"><button onClick={() => setOpen(false)} className={btn("outline", "flex-1")}>Annuler</button>
          <button disabled={pending} onClick={() => run(() => setSuspended(shopId, true, note), () => setOpen(false))} className={btn("danger", "flex-1 !bg-danger !text-white")}>Suspendre</button></div>
      </Modal>
    </div>
  );
}
