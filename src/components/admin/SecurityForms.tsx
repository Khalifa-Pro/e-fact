"use client";

import { Loader2 } from "lucide-react";
import { useActionState, useEffect, useRef, useTransition } from "react";
import { adminChangePassword, revokeOtherSessions } from "@/actions/admin-auth";
import { SubmitButton } from "../forms";
import { useToast } from "../Toast";
import { Field, btn, inputCls } from "../ui";

export function AdminPasswordForm() {
  const toast = useToast();
  const [s, action] = useActionState(adminChangePassword, {});
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (s.ok) { toast(s.message!); ref.current?.reset(); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [s]);
  const fe = s.fieldErrors ?? {};
  return (
    <form ref={ref} action={action} className="space-y-4" noValidate>
      <Field label="Mot de passe actuel" error={fe.current}><input name="current" type="password" autoComplete="current-password" className={inputCls} /></Field>
      <Field label="Nouveau mot de passe" error={fe.next} hint="14 caractères minimum, avec majuscule, minuscule et chiffre."><input name="next" type="password" autoComplete="new-password" className={inputCls} /></Field>
      <Field label="Confirmation" error={fe.confirm}><input name="confirm" type="password" autoComplete="new-password" className={inputCls} /></Field>
      <SubmitButton>Modifier</SubmitButton>
    </form>
  );
}

export function RevokeButton() {
  const toast = useToast();
  const [pending, start] = useTransition();
  return <button disabled={pending} onClick={() => start(async () => { const r = await revokeOtherSessions(); toast(r.message ?? r.error ?? ""); })} className={btn("outline", "min-h-9 px-3 text-[13px]")}>{pending ? <Loader2 className="size-4 animate-spin" /> : "Déconnecter les autres"}</button>;
}
