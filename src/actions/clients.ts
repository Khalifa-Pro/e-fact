"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { accessOf, lockedMessage } from "@/lib/billing";
import { requireSession } from "@/lib/session";
import type { ActionState } from "@/lib/types";
import { fieldErrors, formStrings, optText } from "@/lib/validate";

const schema = z.object({
  name: z.string().trim().min(2, "Indiquez le nom du client.").max(80),
  phone: z.string().trim().refine((p) => p === "" || normalizePhone(p) !== null, "Numéro invalide (9 chiffres)."),
  address: optText(160),
});

export async function saveClient(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  if (lock) return { ok: false, error: lock };
  const v = formStrings(fd);
  const p = schema.safeParse(v);
  if (!p.success) return { ...fieldErrors(p.error), values: v };
  const d = p.data;
  const phone = d.phone ? normalizePhone(d.phone) : null;
  if (v.id) {
    const r = await queryOne(
      `UPDATE clients SET name=$3, phone=$4, address=$5 WHERE id=$1 AND shop_id=$2 RETURNING id`,
      [v.id, s.shop.id, d.name, phone, d.address]);
    if (!r) return { ok: false, error: "Client introuvable." };
    revalidatePath("/clients"); revalidatePath(`/clients/${v.id}`);
    return { ok: true, message: "Les informations du client ont été mises à jour." };
  }
  await query(`INSERT INTO clients (shop_id, name, phone, address) VALUES ($1,$2,$3,$4)`, [s.shop.id, d.name, phone, d.address]);
  revalidatePath("/clients");
  return { ok: true, message: "Le client a été ajouté." };
}

/** Création rapide depuis l'assistant de facture : renvoie le client créé. */
export async function quickCreateClient(input: { name: string; phone: string; address: string }) {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  if (lock) return { ok: false as const, error: lock };
  const p = schema.safeParse(input);
  if (!p.success) return { ok: false as const, error: p.error.issues[0].message };
  const d = p.data;
  const c = await queryOne<{ id: string; name: string; phone: string | null; address: string | null }>(
    `INSERT INTO clients (shop_id, name, phone, address) VALUES ($1,$2,$3,$4) RETURNING id, name, phone, address`,
    [s.shop.id, d.name, d.phone ? normalizePhone(d.phone) : null, d.address]);
  revalidatePath("/clients");
  return { ok: true as const, client: c! };
}

export async function deleteClient(id: string): Promise<ActionState> {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  if (lock) return { ok: false, error: lock };
  // Les factures déjà émises conservent le nom et les coordonnées du client (copie figée).
  await query(`DELETE FROM clients WHERE id=$1 AND shop_id=$2`, [id, s.shop.id]);
  revalidatePath("/clients");
  return { ok: true, message: "Le client a été supprimé. Ses factures sont conservées." };
}
