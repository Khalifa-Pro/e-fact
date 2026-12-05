"use client";

import { ArrowLeft, ArrowRight, Check, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { register } from "@/actions/auth";
import { SubmitButton } from "@/components/forms";
import { LogoPicker } from "@/components/LogoPicker";
import { Field, btn, inputCls } from "@/components/ui";

export function RegisterForm() {
  const [state, action] = useActionState(register, {});
  const [step, setStep] = useState(1);
  const [show, setShow] = useState(false);
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};
  // Si le serveur signale une erreur sur l'étape 1, on y revient.
  const shown = fe.shopName || fe.ownerName ? 1 : step;
  const [vals, setVals] = useState({ shopName: v.shopName ?? "", ownerName: v.ownerName ?? "" });
  const canNext = vals.shopName.trim().length >= 2 && vals.ownerName.trim().length >= 2;

  return (
    <form action={action} className="space-y-5" noValidate>
      <Link href="/connexion" className="inline-flex items-center gap-2 text-[14px] font-semibold text-brand hover:underline"><ArrowLeft className="size-4" /> Retour à la connexion</Link>
      <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={shown} aria-valuemin={1} aria-valuemax={2}><span className="block h-full rounded-full bg-brand transition-all" style={{ width: `${shown * 50}%` }} /></div>
      <div>
        <p className="eyebrow mb-2">Étape {shown} sur 2</p>
        <h1 className="text-[26px] font-extrabold tracking-tight">{shown === 1 ? "Parlez-nous de votre boutique" : "Vos coordonnées"}</h1>
        <p className="mt-1.5 text-muted">{shown === 1 ? "Ces informations apparaîtront sur vos documents." : "Elles permettent à vos clients de vous contacter et à vous de vous connecter."}</p>
      </div>
      {state.error && !state.fieldErrors && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-[14px] font-medium text-danger">{state.error}</p>}

      <div hidden={shown !== 1} className="space-y-5">
        <LogoPicker />
        <Field label="Nom de la boutique" error={fe.shopName}>
          <input name="shopName" placeholder="Ex. Marché Diarra" autoComplete="organization" value={vals.shopName} onChange={(e) => setVals({ ...vals, shopName: e.target.value })} className={inputCls} aria-invalid={!!fe.shopName || undefined} />
        </Field>
        <Field label="Nom du responsable" error={fe.ownerName}>
          <input name="ownerName" placeholder="Votre nom complet" autoComplete="name" value={vals.ownerName} onChange={(e) => setVals({ ...vals, ownerName: e.target.value })} className={inputCls} aria-invalid={!!fe.ownerName || undefined} />
        </Field>
        <button type="button" disabled={!canNext} onClick={() => setStep(2)} className={btn("primary", "w-full")}>Continuer <ArrowRight className="size-4" /></button>
      </div>

      <div hidden={shown !== 2} className="space-y-5">
        <Field label="Numéro de téléphone" error={fe.phone} hint="Il servira d’identifiant pour vous connecter.">
          <div className="flex">
            <span className="grid h-11 place-items-center rounded-l-[10px] border border-r-0 border-line bg-surface px-3.5 text-[14px] font-semibold text-muted">+221</span>
            <input name="phone" type="tel" inputMode="tel" autoComplete="username" placeholder="77 000 00 00" defaultValue={v.phone} className={inputCls + " rounded-l-none"} aria-invalid={!!fe.phone || undefined} />
          </div>
        </Field>
        <Field label="Adresse (facultatif)" error={fe.address}>
          <input name="address" placeholder="Quartier, ville" autoComplete="street-address" defaultValue={v.address} className={inputCls} />
        </Field>
        <Field label="Mot de passe" error={fe.password} hint="8 caractères minimum.">
          <div className="relative">
            <input name="password" type={show ? "text" : "password"} autoComplete="new-password" className={inputCls + " pr-12"} aria-invalid={!!fe.password || undefined} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Masquer" : "Afficher"} className="absolute right-1 top-1 grid size-9 place-items-center rounded-lg text-muted hover:bg-surface">{show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}</button>
          </div>
        </Field>
        <div className="flex gap-3">
          <button type="button" onClick={() => setStep(1)} className={btn("outline")}><ArrowLeft className="size-4" /> Retour</button>
          <SubmitButton className="flex-1" pendingText="Création…">Terminer la configuration <Check className="size-4" /></SubmitButton>
        </div>
      </div>
    </form>
  );
}
