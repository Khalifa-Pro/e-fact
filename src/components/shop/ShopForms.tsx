"use client";

import { Check } from "lucide-react";
import { useActionState, useEffect, useRef } from "react";
import { changePassword } from "@/actions/auth";
import { updateBilling, updateShopInfo } from "@/actions/shop";
import { fmtPhone } from "@/lib/format";
import { SubmitButton } from "../forms";
import { ColorPicker } from "../ColorPicker";
import { LogoPicker } from "../LogoPicker";
import { useToast } from "../Toast";
import { Field, inputCls } from "../ui";
import type { ShopRow } from "@/lib/types";

function useSavedToast(state: { ok?: boolean; message?: string }, reset?: () => void) {
  const toast = useToast();
  useEffect(() => { if (state.ok && state.message) { toast(state.message); reset?.(); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [state]);
}
const Err = ({ s }: { s: { error?: string; fieldErrors?: Record<string, string> } }) =>
  s.error && !s.fieldErrors ? <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-[13.5px] font-medium text-danger">{s.error}</p> : null;

export function InfoForm({ shop }: { shop: ShopRow }) {
  const [s, action] = useActionState(updateShopInfo, {});
  useSavedToast(s);
  const fe = s.fieldErrors ?? {};
  const v = s.values;
  return (
    <form action={action} className="space-y-5" noValidate>
      <LogoPicker initial={shop.logo} removeName="removeLogo" />
      <ColorPicker initial={shop.brand_color} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Nom de la boutique" error={fe.name}><input name="name" defaultValue={v?.name ?? shop.name} className={inputCls} /></Field>
        <Field label="Nom du responsable" error={fe.ownerName}><input name="ownerName" defaultValue={v?.ownerName ?? shop.owner_name} className={inputCls} /></Field>
        <Field label="Téléphone" error={fe.phone}><input name="phone" type="tel" defaultValue={v?.phone ?? fmtPhone(shop.phone)} className={inputCls} /></Field>
        <Field label="E-mail (facultatif)" error={fe.email}><input name="email" type="email" defaultValue={v?.email ?? shop.email ?? ""} placeholder="contact@boutique.sn" className={inputCls} /></Field>
        <Field label="Adresse" error={fe.address} className="sm:col-span-2"><input name="address" defaultValue={v?.address ?? shop.address ?? ""} className={inputCls} /></Field>
        <Field label="Devise" hint="Le franc CFA est la seule devise disponible pour le moment."><select disabled className={inputCls}><option>FCFA (XOF)</option></select></Field>
      </div>
      <Err s={s} />
      <SubmitButton><Check className="size-[18px]" /> Enregistrer</SubmitButton>
    </form>
  );
}

export function BillingForm({ shop, year }: { shop: ShopRow; year: string }) {
  const [s, action] = useActionState(updateBilling, {});
  useSavedToast(s);
  const fe = s.fieldErrors ?? {};
  const v = s.values;
  return (
    <form action={action} className="space-y-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Préfixe des factures" error={fe.prefix}><input name="prefix" defaultValue={v?.prefix ?? shop.invoice_prefix} className={inputCls} /></Field>
        <Field label="Prochain numéro" error={fe.nextSeq} hint={`Exemple : ${shop.invoice_prefix}${year}-${String(shop.next_invoice_seq).padStart(3, "0")}`}><input name="nextSeq" inputMode="numeric" defaultValue={v?.nextSeq ?? shop.next_invoice_seq} className={inputCls} /></Field>
        <Field label="Délai de paiement par défaut" error={fe.dueDays} hint="Nombre de jours après la date de la facture. 0 = à réception."><div className="relative"><input name="dueDays" inputMode="numeric" defaultValue={v?.dueDays ?? shop.due_days} className={inputCls + " pr-14"} /><span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[12px] font-bold text-muted">jours</span></div></Field>
      </div>
      <Field label="Note par défaut sur les factures" error={fe.note}><textarea name="note" rows={3} maxLength={300} defaultValue={v?.note ?? shop.default_note} className={inputCls + " h-auto py-3"} /></Field>
      <Err s={s} />
      <SubmitButton><Check className="size-[18px]" /> Enregistrer</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [s, action] = useActionState(changePassword, {});
  const ref = useRef<HTMLFormElement>(null);
  useSavedToast(s, () => ref.current?.reset());
  const fe = s.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="max-w-md space-y-5" noValidate>
      <Field label="Mot de passe actuel" error={fe.current}><input name="current" type="password" autoComplete="current-password" className={inputCls} /></Field>
      <Field label="Nouveau mot de passe" error={fe.next} hint="8 caractères minimum."><input name="next" type="password" autoComplete="new-password" className={inputCls} /></Field>
      <Field label="Confirmer le nouveau mot de passe" error={fe.confirm}><input name="confirm" type="password" autoComplete="new-password" className={inputCls} /></Field>
      <Err s={s} />
      <SubmitButton><Check className="size-[18px]" /> Modifier le mot de passe</SubmitButton>
    </form>
  );
}
