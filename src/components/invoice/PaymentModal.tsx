"use client";


import Image from "next/image";
import { Check } from "lucide-react";
import { useActionState, useEffect, useState } from "react";
import { recordPayment } from "@/actions/invoices";
import { cn } from "@/lib/cn";
import { money, todayISO } from "@/lib/format";
import { METHOD_LABEL, METHOD_LOGO, type PayMethod } from "@/lib/types";
import { MoneyInput, SubmitButton } from "../forms";
import { Modal } from "../Modal";
import { useToast } from "../Toast";
import { Field, inputCls } from "../ui";

export function PaymentModal({ open, onClose, invoiceId, number, balance }: {
  open: boolean; onClose: () => void; invoiceId: string; number: string; balance: number;
}) {
  const toast = useToast();
  const [state, action] = useActionState(recordPayment, {});
  const [amount, setAmount] = useState(balance);
  const [method, setMethod] = useState<PayMethod>("cash");
  const fe = state.fieldErrors ?? {};

  useEffect(() => { if (open) { setAmount(balance); setMethod("cash"); } }, [open, balance]);
  useEffect(() => {
    if (state.ok) { toast(state.message ?? "Paiement enregistré."); onClose(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  const remaining = Math.max(0, balance - amount);
  return (
    <Modal open={open} onClose={onClose} eyebrow={`Facture ${number}`} title="Enregistrer un paiement">
      <form action={action} className="space-y-5" noValidate>
        <input type="hidden" name="invoiceId" value={invoiceId} />
        <input type="hidden" name="method" value={method} />
        {state.error && !state.fieldErrors && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-[14px] font-medium text-danger">{state.error}</p>}
        <div className="flex items-center justify-between rounded-xl bg-brand-tint px-4 py-3.5"><small className="text-[13px] font-medium text-muted">Reste à payer</small><b className="num text-[19px] font-extrabold text-brand">{money(balance)}</b></div>
        <Field label="Montant reçu" error={fe.amount}>
          <MoneyInput name="amount" value={amount} onValue={setAmount} large autoFocus invalid={!!fe.amount} />
        </Field>
        <div className="-mt-2 flex gap-2">
          <button type="button" onClick={() => setAmount(balance)} className="min-h-10 rounded-full border border-line px-4 text-[13px] font-semibold hover:bg-brand-tint">Tout payer</button>
          {balance >= 2 && <button type="button" onClick={() => setAmount(Math.round(balance / 2))} className="min-h-10 rounded-full border border-line px-4 text-[13px] font-semibold hover:bg-brand-tint">La moitié</button>}
        </div>
        <fieldset>
          <legend className="mb-1.5 text-[13px] font-semibold">Mode de paiement</legend>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {(Object.keys(METHOD_LABEL) as PayMethod[]).map((m) => (
              <button
                key={m}
                type="button"
                aria-pressed={method === m}
                onClick={() => setMethod(m)}
                className={cn(
                  "flex min-h-11 flex-col items-center justify-center gap-1.5 rounded-[10px] border p-3 text-center text-[13.5px] font-semibold transition",
                  method === m
                    ? "border-brand bg-brand text-white"
                    : "border-line bg-white hover:bg-brand-tint"
                )}
              >
                <div className="flex size-14 items-center justify-center rounded-lg bg-white p-1">
                  <Image
                    src={METHOD_LOGO[m]}
                    alt={METHOD_LABEL[m]}
                    width={56}
                    height={56}
                    className="size-full object-contain"
                  />
                </div>
                <span>{METHOD_LABEL[m]}</span>
              </button>
            ))}
          </div>
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date" error={fe.paidOn}><input type="date" name="paidOn" defaultValue={todayISO()} max={todayISO()} className={inputCls} /></Field>
          <Field label="Référence (facultatif)"><input name="reference" placeholder="Ex. transaction Wave" className={inputCls} /></Field>
        </div>
        <Field label="Note (facultatif)"><input name="note" placeholder="Ajouter une précision" className={inputCls} /></Field>
        <div className="flex items-center justify-between border-t border-line pt-4 text-[14px]"><span className="text-muted">Après ce paiement</span><b className={cn("num", remaining === 0 ? "text-ok" : "text-ink")}>{remaining === 0 ? "Facture soldée ✓" : `${money(remaining)} restant`}</b></div>
        <SubmitButton className="w-full" pendingText="Enregistrement…"><Check className="size-[18px]" /> Confirmer le paiement</SubmitButton>
        <p className="text-center text-[12px] leading-relaxed text-muted">Les paiements Wave et Orange Money sont déclarés manuellement et ne sont pas vérifiés automatiquement.</p>
      </form>
    </Modal>
  );
}
