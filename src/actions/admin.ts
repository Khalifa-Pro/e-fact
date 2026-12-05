"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { audit, requireAdmin } from "@/lib/admin-session";
import { PERIOD_DAYS } from "@/lib/billing";
import { query, queryOne, tx } from "@/lib/db";
import type { ActionState } from "@/lib/types";

const uuid = z.string().uuid();

/** Confirme un paiement : prolonge l'abonnement de N × 30 jours, à la suite de la période en cours. */
export async function confirmPayment(id: string): Promise<ActionState> {
  const a = await requireAdmin();
  if (!uuid.safeParse(id).success) return { ok: false, error: "Paiement invalide." };
  const r = await tx(async (c) => {
    const p = (await c.query(`SELECT id, shop_id, months, amount, status FROM subscription_payments WHERE id=$1 FOR UPDATE`, [id])).rows[0];
    if (!p) return { error: "Paiement introuvable." };
    if (p.status !== "pending") return { error: "Ce paiement a déjà été traité." };
    const shop = (await c.query(
      `SELECT GREATEST(now(), COALESCE(paid_until, now()), trial_ends_at) AS start FROM shops WHERE id=$1 FOR UPDATE`, [p.shop_id])).rows[0];
    const end = (await c.query(`SELECT $1::timestamptz + make_interval(days => $2) AS e`, [shop.start, PERIOD_DAYS * p.months])).rows[0].e;
    await c.query(`UPDATE subscription_payments SET status='confirmed', period_start=$2, period_end=$3, reviewed_at=now(), reviewed_by=$4 WHERE id=$1`, [id, shop.start, end, a.adminId]);
    await c.query(`UPDATE shops SET paid_until=$2 WHERE id=$1`, [p.shop_id, end]);
    return { shopId: p.shop_id as string, amount: p.amount as number, months: p.months as number };
  });
  if ("error" in r) return { ok: false, error: r.error };
  await audit(a, "payment_confirmed", r.shopId, { paymentId: id, amount: r.amount, months: r.months });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Paiement confirmé. L’abonnement est activé." };
}

export async function rejectPayment(id: string, reason: string): Promise<ActionState> {
  const a = await requireAdmin();
  const why = reason.trim().slice(0, 200);
  if (!uuid.safeParse(id).success || why.length < 3) return { ok: false, error: "Indiquez un motif (3 caractères minimum)." };
  const r = await queryOne<{ shop_id: string }>(
    `UPDATE subscription_payments SET status='rejected', reject_reason=$2, reviewed_at=now(), reviewed_by=$3 WHERE id=$1 AND status='pending' RETURNING shop_id`,
    [id, why, a.adminId]);
  if (!r) return { ok: false, error: "Ce paiement a déjà été traité." };
  await audit(a, "payment_rejected", r.shop_id, { paymentId: id, reason: why });
  revalidatePath("/admin", "layout");
  return { ok: true, message: "Paiement refusé." };
}

export async function extendTrial(shopId: string, days: number): Promise<ActionState> {
  const a = await requireAdmin();
  if (!uuid.safeParse(shopId).success || !Number.isInteger(days) || days < 1 || days > 90) return { ok: false, error: "Durée invalide (1 à 90 jours)." };
  const r = await queryOne(`UPDATE shops SET trial_ends_at = GREATEST(trial_ends_at, now()) + make_interval(days => $2) WHERE id=$1 RETURNING id`, [shopId, days]);
  if (!r) return { ok: false, error: "Commerce introuvable." };
  await audit(a, "trial_extended", shopId, { days });
  revalidatePath("/admin", "layout");
  return { ok: true, message: `Essai prolongé de ${days} jours.` };
}

/** Offre des mois d'abonnement (geste commercial) : tracé comme paiement « admin_gift ». */
export async function giftMonths(shopId: string, months: number): Promise<ActionState> {
  const a = await requireAdmin();
  if (!uuid.safeParse(shopId).success || !Number.isInteger(months) || months < 1 || months > 12) return { ok: false, error: "Durée invalide (1 à 12 mois)." };
  const ok = await tx(async (c) => {
    const shop = (await c.query(`SELECT GREATEST(now(), COALESCE(paid_until, now()), trial_ends_at) AS start FROM shops WHERE id=$1 FOR UPDATE`, [shopId])).rows[0];
    if (!shop) return false;
    const end = (await c.query(`SELECT $1::timestamptz + make_interval(days => $2) AS e`, [shop.start, PERIOD_DAYS * months])).rows[0].e;
    await c.query(
      `INSERT INTO subscription_payments (shop_id, amount, months, method, reference, status, period_start, period_end, reviewed_at, reviewed_by)
       VALUES ($1, 1, $2, 'admin_gift', 'GIFT-' || gen_random_uuid(), 'confirmed', $3, $4, now(), $5)`, [shopId, months, shop.start, end, a.adminId]);
    await c.query(`UPDATE shops SET paid_until=$2 WHERE id=$1`, [shopId, end]);
    return true;
  });
  if (!ok) return { ok: false, error: "Commerce introuvable." };
  await audit(a, "months_gifted", shopId, { months });
  revalidatePath("/admin", "layout");
  return { ok: true, message: `${months} mois offert${months > 1 ? "s" : ""}.` };
}

export async function setSuspended(shopId: string, suspend: boolean, note: string): Promise<ActionState> {
  const a = await requireAdmin();
  if (!uuid.safeParse(shopId).success) return { ok: false, error: "Commerce invalide." };
  const r = suspend
    ? await queryOne(`UPDATE shops SET suspended_at=now(), suspended_note=$2 WHERE id=$1 RETURNING id`, [shopId, note.trim().slice(0, 200) || null])
    : await queryOne(`UPDATE shops SET suspended_at=NULL, suspended_note=NULL WHERE id=$1 RETURNING id`, [shopId]);
  if (!r) return { ok: false, error: "Commerce introuvable." };
  await audit(a, suspend ? "shop_suspended" : "shop_reactivated", shopId, { note: note.trim().slice(0, 200) });
  revalidatePath("/admin", "layout");
  return { ok: true, message: suspend ? "Compte suspendu." : "Compte réactivé." };
}

export async function listAuditFor(shopId: string) {
  await requireAdmin();
  return query(`SELECT action, admin_email, detail, created_at FROM admin_audit WHERE shop_id=$1 ORDER BY created_at DESC LIMIT 30`, [shopId]);
}
