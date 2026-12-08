"use client";

import { ArrowRight, CheckCircle2, Eye, EyeOff } from "lucide-react";
import Link from "next/link";
import { useActionState, useEffect, useRef, useState } from "react";
import { login } from "@/actions/auth";
import { SubmitButton } from "@/components/forms";
import { Field, btn, inputCls } from "@/components/ui";
import * as m from "../authMobile";

export function LoginForm() {
  const [state, action] = useActionState(login, {});
  const [show, setShow] = useState(false);
  const phone = useRef<HTMLInputElement>(null);
  const fe = state.fieldErrors ?? {};
  // Focus automatique sur ordinateur seulement : sur mobile, le clavier masquerait la page.
  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) phone.current?.focus();
  }, []);
  return (
    <form action={action} className={m.card} noValidate>
      <div>
        <p className={m.eyebrow}>Heureux de vous revoir</p>
        <h1 className={"text-[28px] " + m.title}>Connectez-vous à <span className="whitespace-nowrap">E-FACT</span></h1>
        <p className="mt-1.5 text-muted max-lg:text-[14px]">Accédez à votre boutique et à vos factures.</p>
      </div>
      {state.error && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-[14px] font-medium text-danger">{state.error}</p>}
      <Field label="Numéro de téléphone" error={fe.phone}>
        <div className="flex">
          <span className={m.prefix}>+221</span>
          <input ref={phone} name="phone" type="tel" inputMode="tel" autoComplete="username" placeholder="77 000 00 00" defaultValue={state.values?.phone} aria-invalid={!!fe.phone || undefined} className={inputCls + m.input + " min-w-0 rounded-l-none"} />
        </div>
      </Field>
      <Field label="Mot de passe" error={fe.password}>
        <div className="relative">
          <input name="password" type={show ? "text" : "password"} autoComplete="current-password" aria-invalid={!!fe.password || undefined} className={inputCls + m.input + " pr-12"} />
          <button type="button" onClick={() => setShow(!show)} aria-label={show ? "Masquer le mot de passe" : "Afficher le mot de passe"} className={m.eye}>
            {show ? <EyeOff className="size-[18px]" /> : <Eye className="size-[18px]" />}
          </button>
        </div>
      </Field>
      <SubmitButton className={"w-full " + m.tall} pendingText="Connexion…">Se connecter <ArrowRight className="size-4" /></SubmitButton>
      <div className="flex items-center gap-3 text-[13px] text-muted"><span className="h-px flex-1 bg-line" />Nouveau sur E-FACT ?<span className="h-px flex-1 bg-line" /></div>
      <Link href="/inscription" className={btn("outline", "w-full " + m.tall + " " + m.outline)}>Créer mon compte</Link>
      <p className="flex items-center justify-center gap-2 text-[12.5px] text-muted"><CheckCircle2 className="size-4 text-ok" /> Connexion sécurisée et confidentielle</p>
    </form>
  );
}