"use client";

import { Check, Pencil, Plus, Trash2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteClient, saveClient } from "@/actions/clients";
import { fmtPhone } from "@/lib/format";
import { SubmitButton } from "../forms";
import { Modal } from "../Modal";
import { useToast } from "../Toast";
import { Field, btn, inputCls } from "../ui";

type C = { id: string; name: string; phone: string | null; address: string | null };

export function ClientDialog({ client, autoOpen = false, variant = "add" }: { client?: C; autoOpen?: boolean; variant?: "add" | "edit" }) {
  const [open, setOpen] = useState(autoOpen);
  const toast = useToast();
  const router = useRouter();
  const [state, action] = useActionState(saveClient, {});
  const fe = state.fieldErrors ?? {};
  useEffect(() => {
    if (state.ok) { toast(state.message!); setOpen(false); if (autoOpen) router.replace("/clients"); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);
  return (
    <>
      {variant === "add"
        ? <button onClick={() => setOpen(true)} className={btn()}><Plus className="size-5" /> Ajouter un client</button>
        : <button onClick={() => setOpen(true)} className={btn("outline")}><Pencil className="size-4" /> Modifier</button>}
      <Modal open={open} onClose={() => { setOpen(false); if (autoOpen) router.replace("/clients"); }} eyebrow={client ? "Fiche client" : "Nouveau contact"} title={client ? "Modifier le client" : "Ajouter un client"} size="sm">
        <form action={action} className="space-y-4" noValidate>
          {client && <input type="hidden" name="id" value={client.id} />}
          <Field label="Nom du client" error={fe.name}><input name="name" autoFocus defaultValue={client?.name} placeholder="Ex. Aminata Sow" autoComplete="off" className={inputCls} aria-invalid={!!fe.name || undefined} /></Field>
          <Field label="Numéro de téléphone" error={fe.phone}><input name="phone" type="tel" inputMode="tel" defaultValue={fmtPhone(client?.phone)} placeholder="77 000 00 00" className={inputCls} aria-invalid={!!fe.phone || undefined} /></Field>
          <Field label="Adresse (facultatif)" error={fe.address}><input name="address" defaultValue={client?.address ?? ""} placeholder="Quartier, ville" className={inputCls} /></Field>
          {state.error && !state.fieldErrors && <p role="alert" className="text-[13px] font-medium text-danger">{state.error}</p>}
          <SubmitButton className="w-full"><Check className="size-[18px]" /> Enregistrer le client</SubmitButton>
        </form>
      </Modal>
    </>
  );
}

export function DeleteClientButton({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const toast = useToast();
  return (
    <>
      <button onClick={() => setOpen(true)} className={btn("danger")}><Trash2 className="size-4" /> Supprimer</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Supprimer ce client ?" size="sm">
        <p className="text-[14px] text-muted"><b className="text-ink">{name}</b> sera retiré de votre répertoire. Ses factures et paiements sont conservés.</p>
        <div className="mt-5 flex gap-3">
          <button onClick={() => setOpen(false)} className={btn("outline", "flex-1")}>Annuler</button>
          <button disabled={pending} onClick={() => start(async () => { const r = await deleteClient(id); toast(r.message ?? "Client supprimé."); router.push("/clients"); })} className={btn("danger", "flex-1 !bg-danger !text-white hover:!bg-[#b24d4d]")}>
            {pending ? <Loader2 className="size-4 animate-spin" /> : "Supprimer"}
          </button>
        </div>
      </Modal>
    </>
  );
}
