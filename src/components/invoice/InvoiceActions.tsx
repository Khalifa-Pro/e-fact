"use client";

import { Ban, CircleDollarSign, Copy, Download, Loader2, MessageCircle, Pencil, Trash2 } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useState, useTransition } from "react";
import { cancelInvoice, deletePayment, updateInvoiceMeta } from "@/actions/invoices";
import { fmtDate, money, whatsappUrl } from "@/lib/format";
import { Modal } from "../Modal";
import { SubmitButton } from "../forms";
import { useToast } from "../Toast";
import { Field, btn, inputCls } from "../ui";
import { PaymentModal } from "./PaymentModal";

type Inv = { id: string; number: string; total: number; balance: number; paid: number; status: string; client_name: string; client_phone: string | null; due_date: string | null; note: string | null; token: string; shop: string };

export function InvoiceActions({ inv }: { inv: Inv }) {
  const [pay, setPay] = useState(false);
  const [edit, setEdit] = useState(false);
  const cancelled = inv.status === "cancelled";
  const settled = inv.balance <= 0;
  const [origin, setOrigin] = useState("");
  useEffect(() => setOrigin(window.location.origin), []);
  const link = `${origin}/f/${inv.token}`;
  const overdue = inv.status === "overdue";
  const msg = settled
    ? `Bonjour ${inv.client_name}, merci pour votre paiement ! Voici votre facture ${inv.number} de ${inv.shop} : ${link}`
    : overdue
      ? `Bonjour ${inv.client_name}, un petit rappel : la facture ${inv.number} (échue le ${inv.due_date ? fmtDate(inv.due_date) : "—"}) a un reste à payer de ${money(inv.balance)}. Voici la facture : ${link}\nMerci !`
      : `Bonjour ${inv.client_name}, voici votre facture ${inv.number} de ${inv.shop} d’un montant de ${money(inv.total)} : ${link}\nMerci pour votre confiance !`;

  return (
    <>
      <div className="flex flex-wrap gap-2.5">
        {!cancelled && !settled && <button onClick={() => setPay(true)} className={btn("primary", "order-first max-sm:w-full")}><CircleDollarSign className="size-[18px]" /> Enregistrer un paiement</button>}
        <a href={`/factures/${inv.id}/pdf`} target="_blank" className={btn("outline")}><Download className="size-[18px]" /> PDF</a>
        <a href={whatsappUrl(inv.client_phone, msg)} target="_blank" rel="noreferrer" className={btn("outline", "!border-ok/40 !text-ok hover:!bg-ok-tint")}>
          <MessageCircle className="size-[18px]" /> {overdue ? "Relancer" : "WhatsApp"}
        </a>
      </div>
      <PaymentModal open={pay} onClose={() => setPay(false)} invoiceId={inv.id} number={inv.number} balance={inv.balance} />
      <EditModal open={edit} onClose={() => setEdit(false)} inv={inv} />
      <MoreMenu inv={inv} onEdit={() => setEdit(true)} cancelled={cancelled} />
    </>
  );
}

function EditModal({ open, onClose, inv }: { open: boolean; onClose: () => void; inv: Inv }) {
  const toast = useToast();
  const [state, action] = useActionState(updateInvoiceMeta, {});
  useEffect(() => { if (state.ok) { toast(state.message!); onClose(); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [state]);
  return (
    <Modal open={open} onClose={onClose} eyebrow={`Facture ${inv.number}`} title="Modifier la facture" size="sm">
      <form action={action} className="space-y-4" noValidate>
        <input type="hidden" name="id" value={inv.id} />
        <p className="rounded-xl bg-brand-tint px-4 py-3 text-[13px] text-muted">Pour garantir la fiabilité de vos documents, les produits et montants d’une facture émise ne se modifient pas. Pour les changer : annulez la facture, puis dupliquez-la.</p>
        <Field label="Date limite" error={state.fieldErrors?.dueDate}><input type="date" name="dueDate" defaultValue={inv.due_date ?? ""} className={inputCls} /></Field>
        <Field label="Note" error={state.fieldErrors?.note}><textarea name="note" rows={3} defaultValue={inv.note ?? ""} maxLength={300} className={inputCls + " h-auto py-3"} /></Field>
        {state.error && !state.fieldErrors && <p role="alert" className="text-[13px] font-medium text-danger">{state.error}</p>}
        <SubmitButton className="w-full">Enregistrer</SubmitButton>
      </form>
    </Modal>
  );
}

function MoreMenu({ inv, onEdit, cancelled }: { inv: Inv; onEdit: () => void; cancelled: boolean }) {
  const toast = useToast();
  const [confirm, setConfirm] = useState(false);
  const [pending, start] = useTransition();
  const [err, setErr] = useState("");
  return (
    <div className="mt-4 grid gap-1 border-t border-line pt-3">
      {!cancelled && <button onClick={onEdit} className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-left text-[14px] font-semibold hover:bg-surface"><Pencil className="size-[18px] text-brand" /> Modifier l’échéance ou la note</button>}
      <Link href={`/factures/nouvelle?copie=${inv.id}`} className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-[14px] font-semibold hover:bg-surface"><Copy className="size-[18px] text-brand" /> Dupliquer cette facture</Link>
      {!cancelled && <button onClick={() => { setErr(""); setConfirm(true); }} className="flex min-h-11 items-center gap-3 rounded-lg px-2 text-left text-[14px] font-semibold text-danger hover:bg-danger-tint"><Ban className="size-[18px]" /> Annuler la facture</button>}
      <Modal open={confirm} onClose={() => setConfirm(false)} title="Annuler cette facture ?" size="sm">
        <p className="text-[14px] text-muted">La facture <b className="text-ink">{inv.number}</b> sera marquée « Annulée » et ne comptera plus dans vos ventes. Cette action est définitive.</p>
        {err && <p role="alert" className="mt-3 rounded-xl bg-danger-tint px-4 py-3 text-[13px] font-medium text-danger">{err}</p>}
        <div className="mt-5 flex gap-3">
          <button onClick={() => setConfirm(false)} className={btn("outline", "flex-1")}>Garder la facture</button>
          <button disabled={pending} onClick={() => start(async () => { const r = await cancelInvoice(inv.id); if (r.ok) { toast(r.message!); setConfirm(false); } else setErr(r.error!); })} className={btn("danger", "flex-1 !bg-danger !text-white hover:!bg-[#b24d4d]")}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : "Annuler la facture"}
          </button>
        </div>
      </Modal>
    </div>
  );
}

export function DeletePaymentButton({ id, receipt }: { id: string; receipt: string }) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={`Supprimer le paiement ${receipt}`} className="grid size-9 place-items-center rounded-lg text-muted hover:bg-danger-tint hover:text-danger"><Trash2 className="size-4" /></button>
      <Modal open={open} onClose={() => setOpen(false)} title="Supprimer ce paiement ?" size="sm">
        <p className="text-[14px] text-muted">Le paiement <b className="text-ink">{receipt}</b> sera retiré et le reste à payer de la facture sera recalculé.</p>
        <div className="mt-5 flex gap-3">
          <button onClick={() => setOpen(false)} className={btn("outline", "flex-1")}>Annuler</button>
          <button disabled={pending} onClick={() => start(async () => { const r = await deletePayment(id); toast(r.ok ? r.message! : r.error!, r.ok ? "ok" : "error"); setOpen(false); })} className={btn("danger", "flex-1 !bg-danger !text-white hover:!bg-[#b24d4d]")}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : "Supprimer"}
          </button>
        </div>
      </Modal>
    </>
  );
}

export function OpenPayment({ inv, className, children }: { inv: Inv; className?: string; children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  return (<><button onClick={() => setOpen(true)} className={className}>{children}</button><PaymentModal open={open} onClose={() => setOpen(false)} invoiceId={inv.id} number={inv.number} balance={inv.balance} /></>);
}
export type { Inv };
