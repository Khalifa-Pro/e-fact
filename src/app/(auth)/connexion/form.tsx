"use client";

import { ArrowRight, CheckCircle2, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useActionState, useState } from "react";
import { login } from "@/actions/auth";
import { SubmitButton } from "@/components/forms";
import { Field, btn, inputCls } from "@/components/ui";

export function LoginForm() {
  const [state, action] = useActionState(login, {});
  const [show, setShow] = useState(false);
  const fe = state.fieldErrors ?? {};
  return (
    <form action={action} className="space-y-5" noValidate>
      <div>
        <p className="eyebrow mb-2">Heureux de vous revoir</p>
        <h1 className="text-[28px] font-extrabold tracking-tight">Connectez-vous à E-FACT</h1>
        <p className="mt-1.5 text-muted">Accédez à votre boutique et à vos factures.</p>
      </div>
      {state.error && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-[14px] font-medium text-danger">{state.error}</p>}
      <Field label="Numéro de téléphone" error={fe.phone}>
        <div className="flex">
          <span className="grid h-11 place-items-center rounded-l-[10px] border border-r-0 border-line bg-surface px-3.5 text-[14px] font-semibold text-muted">+221</span>
          <input name="phone" type="tel" inputMode="tel" autoComplete="username" autoFocus placeholder="77 000 00 00" defaultValue={state.values?.phone} aria-invalid={!!fe.phone || undefined} className={inputCls + " rounded-l-none"} />
        </div>
      </Field>
      <Field label="Mot de passe" error={fe.password}>
        <div className="relative">
          <input name="password" type={show ? "text" : "password"} autoComplete="current-password" aria-invalid={!!fe.password || undefined} className={inputCls + " pr-12"} />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} className="absolute right-1 top-1 grid size-9 place-items-center rounded-lg text-muted hover:bg-surface">
            {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
      </Field>
      <SubmitButton className="w-full" pendingText="Connexion…">Se connecter <ArrowRight className="size-4" /></SubmitButton>
      <div className="flex items-center gap-3 text-[13px] text-muted"><span className="h-px flex-1 bg-line" />Nouveau sur E-FACT ?<span className="h-px flex-1 bg-line" /></div>
      <Link href="/inscription" className={btn("outline", "w-full")}>Créer mon compte</Link>
      <p className="flex items-center justify-center gap-2 text-[12.5px] text-muted"><CheckCircle2 className="size-4 text-ok" /> Connexion sécurisée et confidentielle</p>
    </form>
  );
}
