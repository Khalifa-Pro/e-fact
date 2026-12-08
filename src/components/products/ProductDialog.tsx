"use client";

import { Check, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { useActionState, useEffect, useState, useTransition } from "react";
import { deleteProduct, saveProduct } from "@/actions/products";
import { ImagePicker } from "../ImagePicker";
import { MoneyInput, SubmitButton } from "../forms";
import { Modal } from "../Modal";
import { useToast } from "../Toast";
import { Field, btn, inputCls } from "../ui";

export function ProductDialog({ product, variant = "add" }: { product?: { id: string; name: string; price: number; has_image?: boolean; image_v?: number }; variant?: "add" | "edit" }) {
  const [open, setOpen] = useState(false);
  const toast = useToast();
  const [state, action] = useActionState(saveProduct, {});
  const fe = state.fieldErrors ?? {};
  useEffect(() => { if (state.ok) { toast(state.message!); setOpen(false); } /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [state]);
  return (
    <>
      {variant === "add"
        ? <button onClick={() => setOpen(true)} className={btn()}><Plus className="size-5" /> Ajouter un produit</button>
        : <button onClick={() => setOpen(true)} aria-label={`Modifier ${product?.name}`} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-brand-tint hover:text-brand"><Pencil className="size-4" /></button>}
      {open && <Modal open={open} onClose={() => setOpen(false)} eyebrow="Catalogue" title={product ? "Modifier le produit" : "Ajouter un produit"} size="sm">
        <form action={action} className="space-y-4" noValidate>
          {product && <input type="hidden" name="id" value={product.id} />}
          <ImagePicker initial={product?.has_image ? `/produits/${product.id}/image?v=${product.image_v ?? 0}` : null} />
          <Field label="Nom du produit ou service" error={fe.name}><input name="name" autoFocus defaultValue={product?.name} placeholder="Ex. Riz parfumé 25 kg" className={inputCls} /></Field>
          <Field label="Prix unitaire" error={fe.price}><MoneyInput name="price" defaultValue={product?.price} invalid={!!fe.price} /></Field>
          {state.error && !state.fieldErrors && <p role="alert" className="text-[13px] font-medium text-danger">{state.error}</p>}
          <SubmitButton className="w-full"><Check className="size-[18px]" /> Enregistrer</SubmitButton>
        </form>
      </Modal>}
    </>
  );
}

export function DeleteProductButton({ id, name }: { id: string; name: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const toast = useToast();
  return (
    <>
      <button onClick={() => setOpen(true)} aria-label={`Retirer ${name}`} className="grid size-10 place-items-center rounded-lg text-muted hover:bg-danger-tint hover:text-danger"><Trash2 className="size-4" /></button>
      <Modal open={open} onClose={() => setOpen(false)} title="Retirer ce produit ?" size="sm">
        <p className="text-[14px] text-muted"><b className="text-ink">{name}</b> ne sera plus proposé dans le catalogue. Vos factures existantes ne changent pas.</p>
        <div className="mt-5 flex gap-3">
          <button onClick={() => setOpen(false)} className={btn("outline", "flex-1")}>Annuler</button>
          <button disabled={pending} onClick={() => start(async () => { const r = await deleteProduct(id); toast(r.message!); setOpen(false); })} className={btn("danger", "flex-1 !bg-danger !text-white hover:!bg-[#b24d4d]")}>{pending ? <Loader2 className="size-4 animate-spin" /> : "Retirer"}</button>
        </div>
      </Modal>
    </>
  );
}
