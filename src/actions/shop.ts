"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { query } from "@/lib/db";
import { isHex, readable } from "@/lib/brand";
import { normalizePhone } from "@/lib/format";
import { requireSession } from "@/lib/session";
import type { ActionState } from "@/lib/types";
import { fieldErrors, formStrings, optText } from "@/lib/validate";

const infoSchema = z.object({
  name: z.string().trim().min(2, "Indiquez le nom de la boutique.").max(80),
  ownerName: z.string().trim().min(2, "Indiquez le nom du responsable.").max(80),
  phone: z.string().refine((p) => normalizePhone(p) !== null, "Entrez un numéro à 9 chiffres."),
  email: z.union([z.literal(""), z.email("Adresse e-mail invalide.")]).transform((v) => v || null),
  address: optText(160),
  logo: z.string().max(3_000_000).optional(),
  removeLogo: z.string().optional(),
  brandColor: z.string().optional(),
});

export async function updateShopInfo(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireSession();
  const v = formStrings(fd);
  const p = infoSchema.safeParse(v);
  if (!p.success) return { ...fieldErrors(p.error), values: v };
  const d = p.data;
  let logoSql = "logo";
  const params: unknown[] = [s.shop.id, d.name, d.ownerName, normalizePhone(d.phone), d.email, d.address, readable(isHex(d.brandColor) ? d.brandColor : s.shop.brand_color)];
  if (d.removeLogo === "1") logoSql = "NULL";
  else if (d.logo && /^data:image\/(png|jpeg);base64,/.test(d.logo)) {
    params.push(d.logo);
    logoSql = `$${params.length}`;
  }
  await query(
    `UPDATE shops SET name=$2, owner_name=$3, phone=$4, email=$5, address=$6, brand_color=$7, logo=${logoSql} WHERE id=$1`,
    params,
  );
  revalidatePath("/", "layout");
  return { ok: true, message: "Les informations ont été enregistrées." };
}

const billingSchema = z.object({
  prefix: z.string().trim().min(1, "Indiquez un préfixe.").max(10, "10 caractères maximum.").regex(/^[A-Za-z0-9\-_/]+$/, "Lettres, chiffres, - et _ uniquement."),
  nextSeq: z.coerce.number().int("Nombre entier requis.").min(1, "Minimum 1.").max(999999),
  dueDays: z.coerce.number().int().min(0, "Entre 0 et 365 jours.").max(365, "Entre 0 et 365 jours."),
  note: z.string().trim().max(300, "300 caractères maximum."),
});

export async function updateBilling(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireSession();
  const v = formStrings(fd);
  const p = billingSchema.safeParse({ prefix: v.prefix, nextSeq: v.nextSeq, dueDays: v.dueDays, note: v.note ?? "" });
  if (!p.success) return { ...fieldErrors(p.error), values: v };
  const d = p.data;
  const [{ max }] = await query<{ max: number }>(
    `SELECT COALESCE(MAX(NULLIF(regexp_replace(number, '^.*-', ''), '')::int), 0) AS max FROM invoices WHERE shop_id=$1 AND number ~ '-[0-9]+$'`,
    [s.shop.id]);
  if (d.nextSeq <= max && d.prefix === s.shop.invoice_prefix)
    return { ok: false, fieldErrors: { nextSeq: `Le numéro ${max} existe déjà : choisissez ${max + 1} ou plus.` }, values: v };
  await query(
    `UPDATE shops SET invoice_prefix=$2, next_invoice_seq=$3, due_days=$4, default_note=$5 WHERE id=$1`,
    [s.shop.id, d.prefix, d.nextSeq, d.dueDays, d.note],
  );
  revalidatePath("/boutique");
  return { ok: true, message: "Les préférences de facturation ont été enregistrées." };
}
