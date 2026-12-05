"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { accessOf, lockedMessage } from "@/lib/billing";
import { requireSession } from "@/lib/session";
import type { ActionState } from "@/lib/types";
import { fieldErrors, formStrings, parseAmount } from "@/lib/validate";

const schema = z.object({
  name: z.string().trim().min(2, "Indiquez le nom du produit.").max(120),
  price: z.number({ error: "Prix invalide." }).int().min(0, "Le prix ne peut pas être négatif.").max(100_000_000, "Prix trop élevé."),
});

export async function saveProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  if (lock) return { ok: false, error: lock };
  const v = formStrings(fd);
  const p = schema.safeParse({ name: v.name, price: parseAmount(v.price) });
  if (!p.success) return { ...fieldErrors(p.error), values: v };
  const d = p.data;
  if (v.id) {
    const r = await queryOne(`UPDATE products SET name=$3, price=$4 WHERE id=$1 AND shop_id=$2 RETURNING id`, [v.id, s.shop.id, d.name, d.price]);
    if (!r) return { ok: false, error: "Produit introuvable." };
  } else {
    const dup = await queryOne(`SELECT 1 FROM products WHERE shop_id=$1 AND lower(name)=lower($2) AND NOT archived`, [s.shop.id, d.name]);
    if (dup) return { ok: false, fieldErrors: { name: "Ce produit existe déjà dans votre catalogue." }, values: v };
    await query(`INSERT INTO products (shop_id, name, price) VALUES ($1,$2,$3)`, [s.shop.id, d.name, d.price]);
  }
  revalidatePath("/produits");
  return { ok: true, message: v.id ? "Le produit a été mis à jour." : "Le produit a été ajouté." };
}

export async function deleteProduct(id: string): Promise<ActionState> {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  if (lock) return { ok: false, error: lock };
  await query(`UPDATE products SET archived=true WHERE id=$1 AND shop_id=$2`, [id, s.shop.id]);
  revalidatePath("/produits");
  return { ok: true, message: "Le produit a été retiré du catalogue." };
}
