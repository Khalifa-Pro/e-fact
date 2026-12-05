"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { query, queryOne } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { PRICE_PER_MONTH } from "@/lib/billing";
import { requireSession } from "@/lib/session";
import type { ActionState } from "@/lib/types";
import { fieldErrors, formStrings } from "@/lib/validate";

const schema = z.object({
  method: z.enum(["wave", "orange_money"], { error: "Choisissez Wave ou Orange Money." }),
  months: z.coerce.number().int().min(1).max(12),
  reference: z.string().trim().min(6, "Entrez le numéro de transaction reçu par SMS (6 caractères minimum).").max(40),
  payerPhone: z.string().refine((p) => normalizePhone(p) !== null, "Numéro à 9 chiffres, ex. 77 000 00 00."),
});

/** Le commerçant déclare un paiement Mobile Money ; l'administrateur le vérifie puis active l'abonnement. */
export async function declareSubscriptionPayment(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireSession();
  const v = formStrings(fd);
  const p = schema.safeParse(v);
  if (!p.success) return { ...fieldErrors(p.error), values: v };
  const d = p.data;

  const pending = await queryOne<{ n: number }>(
    `SELECT COUNT(*)::int AS n FROM subscription_payments WHERE shop_id=$1 AND status='pending'`, [s.shop.id]);
  if ((pending?.n ?? 0) >= 3) return { ok: false, error: "Vous avez déjà plusieurs paiements en attente de vérification.", values: v };

  const dup = await queryOne(
    `SELECT 1 FROM subscription_payments WHERE method=$1 AND lower(reference)=lower($2) AND status <> 'rejected'`, [d.method, d.reference]);
  if (dup) return { ok: false, fieldErrors: { reference: "Cette transaction a déjà été déclarée." }, values: v };

  await query(
    `INSERT INTO subscription_payments (shop_id, amount, months, method, reference, payer_phone) VALUES ($1,$2,$3,$4,$5,$6)`,
    [s.shop.id, PRICE_PER_MONTH * d.months, d.months, d.method, d.reference, normalizePhone(d.payerPhone)]);
  revalidatePath("/abonnement");
  return { ok: true, message: "Paiement déclaré. Nous le vérifions sous 24 h et activons votre abonnement." };
}
