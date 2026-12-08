"use client";

import { ArrowLeft, ArrowRight, Check, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { register } from "@/actions/auth";
import { SubmitButton } from "@/components/forms";
import { ColorPicker } from "@/components/ColorPicker";
import { LogoPicker } from "@/components/LogoPicker";
import { Field, btn, inputCls } from "@/components/ui";
import * as m from "../authMobile";

// Les boutons suivent les champs, sans jamais les recouvrir.
const bar = "flex gap-3";

export function RegisterForm() {
  const [state, action] = useActionState(register, {});
  const [step, setStep] = useState(1);
  const [show, setShow] = useState(false);
  const fe = state.fieldErrors ?? {};
  const v = state.values ?? {};
  const [vals, setVals] = useState({ shopName: v.shopName ?? "", ownerName: v.ownerName ?? "" });
  const canNext = vals.shopName.trim().length >= 2 && vals.ownerName.trim().length >= 2;
  // Si le serveur signale une erreur sur l'étape 1, on y revient (sans y rester bloqué).
  const [seen, setSeen] = useState(state);
  if (seen !== state) {
    setSeen(state);
    if (fe.shopName || fe.ownerName) setStep(1);
  }

  return (
    <form
      action={action}
      className={m.card}
      noValidate
      onKeyDown={(e) => {
        if (step === 1 && e.key === "Enter" && e.target instanceof HTMLInputElement) {
          e.preventDefault();
          if (canNext) setStep(2);
        }
      }}
    >
      <Link href="/connexion" className="inline-flex items-center gap-2 text-[14px] font-semibold text-brand hover:underline max-lg:min-h-11"><ArrowLeft className="size-4" /> Retour à la connexion</Link>
      <div className="h-1.5 overflow-hidden rounded-full bg-line" role="progressbar" aria-valuenow={step} aria-valuemin={1} aria-valuemax={2}><span className="block h-full rounded-full bg-brand transition-all" style={{ width: `${step * 50}%` }} /></div>
      <div>
        <p className={m.eyebrow}>Étape {step} sur 2</p>
        <h1 className={"text-[26px] " + m.title}>{step === 1 ? "Parlez-nous de votre boutique" : "Vos coordonnées"}</h1>
        <p className="mt-1.5 text-muted max-lg:text-[14px]">{step === 1 ? "Ces informations apparaîtront sur vos documents." : "Elles permettent à vos clients de vous contacter et à vous de vous connecter."}</p>
      </div>
      {state.error && !state.fieldErrors && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-[14px] font-medium text-danger">{state.error}</p>}

      <div hidden={step !== 1} className="space-y-5">
        <LogoPicker />
        <ColorPicker />
        <Field label="Nom de la boutique" error={fe.shopName}>
          <input name="shopName" placeholder="Ex. Marché Diarra" autoComplete="organization" value={vals.shopName} onChange={(e) => setVals({ ...vals, shopName: e.target.value })} className={inputCls + m.input} aria-invalid={!!fe.shopName || undefined} />
        </Field>
        <Field label="Nom du responsable" error={fe.ownerName}>
          <input name="ownerName" placeholder="Votre nom complet" autoComplete="name" value={vals.ownerName} onChange={(e) => setVals({ ...vals, ownerName: e.target.value })} className={inputCls + m.input} aria-invalid={!!fe.ownerName || undefined} />
        </Field>
        <div className={bar}>
          <button type="button" disabled={!canNext} onClick={() => setStep(2)} className={btn("primary", "w-full " + m.tall)}>Continuer <ArrowRight className="size-4" /></button>
        </div>
      </div>

      <div hidden={step !== 2} className="space-y-5">
        <Field label="Numéro de téléphone" error={fe.phone} hint="Il servira d’identifiant pour vous connecter.">
          <div className="flex">
            <span className={m.prefix}>+221</span>
            <input name="phone" type="tel" inputMode="tel" autoComplete="username" placeholder="77 000 00 00" defaultValue={v.phone} className={inputCls + m.input + " min-w-0 rounded-l-none"} aria-invalid={!!fe.phone || undefined} />
          </div>
        </Field>
        <Field label="Adresse (facultatif)" error={fe.address}>
          <input name="address" placeholder="Quartier, ville" autoComplete="street-address" defaultValue={v.address} className={inputCls + m.input} />
        </Field>
        <Field label="Mot de passe" error={fe.password} hint="8 caractères minimum.">
          <div className="relative">
            <input name="password" type={show ? "text" : "password"} autoComplete="new-password" className={inputCls + m.input + " pr-12"} aria-invalid={!!fe.password || undefined} />
            <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Masquer" : "Afficher"} className={m.eye}>{show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}</button>
          </div>
        </Field>
        <div className={bar}>
          <button type="button" onClick={() => setStep(1)} className={btn("outline", m.tall + " " + m.outline)}><ArrowLeft className="size-4" /> Retour</button>
          <SubmitButton className={"flex-1 " + m.tall} pendingText="Création…"><span className="lg:hidden">Terminer</span><span className="max-lg:hidden">Terminer la configuration</span> <Check className="size-4" /></SubmitButton>
        </div>
      </div>
    </form>
  );
}