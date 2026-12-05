"use client";

import { ShieldCheck } from "lucide-react";
import { useActionState } from "react";
import { adminLogin } from "@/actions/admin-auth";
import { SubmitButton } from "@/components/forms";
import { Field, inputCls } from "@/components/ui";

export function AdminLoginForm() {
  const [s, action] = useActionState(adminLogin, {});
  return (
    <form action={action} className="w-full max-w-[400px] space-y-5 rounded-2xl bg-white p-7 shadow-pop" noValidate autoComplete="off">
      <div>
        <span className="mb-4 grid size-12 place-items-center rounded-xl bg-brand text-white"><ShieldCheck className="size-6" /></span>
        <h1 className="text-[22px] font-extrabold tracking-tight">Administration E-FACT</h1>
        <p className="mt-1 text-[13.5px] text-muted">Accès réservé. Toute tentative est enregistrée.</p>
      </div>
      {s.error && <p role="alert" className="rounded-xl bg-danger-tint px-4 py-3 text-[13.5px] font-medium text-danger">{s.error}</p>}
      <Field label="Adresse e-mail"><input name="email" type="email" autoComplete="username" autoFocus defaultValue={s.values?.email} className={inputCls} /></Field>
      <Field label="Mot de passe"><input name="password" type="password" autoComplete="current-password" className={inputCls} /></Field>
      <Field label="Code à 6 chiffres" hint="Ouvrez votre application d’authentification (Google Authenticator, Authy…)."><input name="code" inputMode="numeric" pattern="[0-9 ]*" maxLength={7} autoComplete="one-time-code" placeholder="000 000" className={inputCls + " num text-center text-[18px] font-bold tracking-[.3em]"} /></Field>
      <SubmitButton className="w-full" pendingText="Vérification…">Se connecter</SubmitButton>
    </form>
  );
}
