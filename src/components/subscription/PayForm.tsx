"use client";

import { Check, Copy } from "lucide-react";
import { useActionState, useEffect, useRef, useState } from "react";
import { declareSubscriptionPayment } from "@/actions/subscription";
import { PLANS, PRICE_PER_MONTH } from "@/lib/billing";
import { cn } from "@/lib/cn";
import { money } from "@/lib/format";
import { SubmitButton } from "../forms";
import { useToast } from "../Toast";
import { Field, inputCls } from "../ui";

type Method = "wave" | "orange_money";

export function PayForm({ numbers }: { numbers: { wave: string; orange_money: string; name: string } }) {
  const toast = useToast();
  const [s, action] = useActionState(declareSubscriptionPayment, {});
  const [method, setMethod] = useState<Method>("wave");
  const [months, setMonths] = useState(1);
  const ref = useRef<HTMLFormElement>(null);
  const fe = s.fieldErrors ?? {};
  useEffect(() => { if (s.ok) { toast(s.message!); ref.current?.reset(); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [s]);
  const total = PRICE_PER_MONTH * months;
  const number = numbers[method];

  return (
    <form ref={ref} action={action} className="space-y-6" noValidate>
      <input type="hidden" name="method" value={method} />
      <input type="hidden" name="months" value={months} />

      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold">1. Choisissez la durée</legend>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {PLANS.map((p) => (
            <button key={p.months} type="button" aria-pressed={months === p.months} onClick={() => setMonths(p.months)}
              className={cn("rounded-xl border p-3 text-left transition", months === p.months ? "border-brand bg-brand-tint ring-2 ring-brand/15" : "border-line hover:border-brand-soft")}>
              <b className="block text-[14px]">{p.label}</b>
              <small className="num text-[12.5px] text-muted">{money(PRICE_PER_MONTH * p.months)}</small>
            </button>
          ))}
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-2 text-[13px] font-semibold">2. Envoyez {money(total)} par Mobile Money</legend>
        <div className="grid grid-cols-2 gap-2">
          {([["wave", "Wave"], ["orange_money", "Orange Money"]] as const).map(([m, l]) => (
            <button key={m} type="button" aria-pressed={method === m} onClick={() => setMethod(m)}
              className={cn("min-h-12 rounded-xl border px-4 text-[14px] font-semibold transition", method === m ? "border-brand bg-brand text-white" : "border-line hover:bg-brand-tint")}>{l}</button>
          ))}
        </div>
        <div className="mt-3 flex items-center justify-between gap-3 rounded-xl bg-brand-tint p-4">
          <div><small className="block text-[12.5px] text-muted">Numéro {method === "wave" ? "Wave" : "Orange Money"} · {numbers.name}</small><b className="num text-[20px] tracking-wide">{number}</b></div>
          <button type="button" onClick={() => { navigator.clipboard?.writeText(number.replace(/\s/g, "")); toast("Numéro copié."); }} className="inline-flex min-h-10 items-center gap-2 rounded-lg border border-line bg-white px-3 text-[13px] font-semibold hover:bg-white/70"><Copy className="size-4" /> Copier</button>
        </div>
      </fieldset>

      <div>
        <p className="mb-2 text-[13px] font-semibold">3. Indiquez la transaction</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="N° de transaction (reçu par SMS)" error={fe.reference}><input name="reference" autoComplete="off" placeholder="Ex. TXN123456" className={inputCls} defaultValue={s.values?.reference} /></Field>
          <Field label="Numéro qui a payé" error={fe.payerPhone}><input name="payerPhone" type="tel" inputMode="tel" placeholder="77 000 00 00" className={inputCls} defaultValue={s.values?.payerPhone} /></Field>
        </div>
      </div>
      {s.error && !s.fieldErrors && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-[13.5px] font-medium text-danger">{s.error}</p>}
      <SubmitButton className="w-full sm:w-auto" pendingText="Envoi…"><Check className="size-[18px]" /> J’ai payé — {money(total)}</SubmitButton>
    </form>
  );
}
