"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { queryOne, tx } from "@/lib/db";
import { accessOf, lockedMessage } from "@/lib/billing";
import { addDays, todayISO } from "@/lib/format";
import { requireSession } from "@/lib/session";

/** Carnet mensuel : une facture « ouverte » qu'on complète chaque jour, puis qu'on clôture en fin de mois. */

type Res<T = object> = ({ ok: true } & T) | { ok: false; error: string };
const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide.");

async function guard() {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  return { s, lock };
}

export async function openTab(clientId: string): Promise<Res<{ id: string }>> {
  const { s, lock } = await guard();
  if (lock) return { ok: false, error: lock };
  if (!z.string().uuid().safeParse(clientId).success) return { ok: false, error: "Client introuvable." };
  const c = await queryOne<{ id: string; name: string; phone: string | null; address: string | null }>(
    `SELECT id, name, phone, address FROM clients WHERE id=$1 AND shop_id=$2`, [clientId, s.shop.id]);
  if (!c) return { ok: false, error: "Client introuvable." };
  const existing = await queryOne<{ id: string }>(
    `SELECT id FROM invoices WHERE shop_id=$1 AND client_id=$2 AND is_open AND cancelled_at IS NULL`, [s.shop.id, c.id]);
  if (existing) return { ok: true, id: existing.id };
  const today = todayISO();
  const r = await queryOne<{ id: string }>(
    `INSERT INTO invoices (shop_id, client_id, number, client_name, client_phone, client_address, issue_date, period_start, subtotal, total, is_open)
     VALUES ($1,$2,'OUVERT-' || substr(gen_random_uuid()::text,1,8),$3,$4,$5,$6,$6,0,0,true) RETURNING id`,
    [s.shop.id, c.id, c.name, c.phone, c.address, today]);
  revalidatePath("/", "layout");
  return { ok: true, id: r!.id };
}

const entrySchema = z.object({
  invoiceId: z.string().uuid(),
  name: z.string().trim().min(1, "Indiquez le produit.").max(120),
  price: z.number().int().min(0).max(100_000_000),
  qty: z.number().int().min(1, "Quantité minimum : 1.").max(100_000),
  date: isoDate,
  saveProduct: z.boolean().optional(),
});
export type TabEntryInput = z.input<typeof entrySchema>;

/** Recalcule sous-total et total d'après les lignes (la remise éventuelle n'existe qu'à la clôture). */
async function recompute(c: { query: (q: string, p: unknown[]) => Promise<unknown> }, invoiceId: string) {
  await c.query(
    `UPDATE invoices SET subtotal=t.s, total=t.s, discount=0
     FROM (SELECT COALESCE(SUM(line_total),0)::int AS s FROM invoice_items WHERE invoice_id=$1) t WHERE invoices.id=$1`, [invoiceId]);
}

export async function addTabEntry(input: TabEntryInput): Promise<Res> {
  const { s, lock } = await guard();
  if (lock) return { ok: false, error: lock };
  const p = entrySchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const d = p.data;
  if (d.date > todayISO()) return { ok: false, error: "La date ne peut pas être dans le futur." };
  return tx(async (c) => {
    const inv = await c.query(
      `SELECT id, to_char(COALESCE(period_start, issue_date),'YYYY-MM-DD') AS start FROM invoices
       WHERE id=$1 AND shop_id=$2 AND is_open AND cancelled_at IS NULL FOR UPDATE`, [d.invoiceId, s.shop.id]);
    if (!inv.rows[0]) return { ok: false as const, error: "Ce carnet est déjà clôturé ou introuvable." };
    if (d.date < inv.rows[0].start) return { ok: false as const, error: "Cette date est antérieure à l’ouverture du carnet." };
    const pos = await c.query(`SELECT COALESCE(MAX(position),-1)+1 AS n FROM invoice_items WHERE invoice_id=$1`, [d.invoiceId]);
    await c.query(
      `INSERT INTO invoice_items (invoice_id, position, name, unit_price, qty, line_total, entry_date) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [d.invoiceId, pos.rows[0].n, d.name, d.price, d.qty, d.price * d.qty, d.date]);
    if (d.saveProduct) {
      await c.query(
        `INSERT INTO products (shop_id, name, price)
         SELECT $1,$2,$3 WHERE NOT EXISTS (SELECT 1 FROM products WHERE shop_id=$1 AND lower(name)=lower($2) AND NOT archived)`,
        [s.shop.id, d.name, d.price]);
    }
    await recompute(c, d.invoiceId);
    return { ok: true as const };
  }).then((r) => { if (r.ok) revalidatePath("/", "layout"); return r; });
}

export async function removeTabEntry(itemId: string): Promise<Res> {
  const { s, lock } = await guard();
  if (lock) return { ok: false, error: lock };
  if (!z.string().uuid().safeParse(itemId).success) return { ok: false, error: "Ligne introuvable." };
  const r = await tx(async (c) => {
    const del = await c.query(
      `DELETE FROM invoice_items ii USING invoices i
       WHERE ii.id=$1 AND ii.invoice_id=i.id AND i.shop_id=$2 AND i.is_open AND i.cancelled_at IS NULL RETURNING ii.invoice_id`, [itemId, s.shop.id]);
    if (!del.rows[0]) return false;
    await recompute(c, del.rows[0].invoice_id);
    return true;
  });
  if (!r) return { ok: false, error: "Ligne introuvable ou carnet déjà clôturé." };
  revalidatePath("/", "layout");
  return { ok: true };
}

const closeSchema = z.object({
  invoiceId: z.string().uuid(),
  issueDate: isoDate,
  discount: z.number().int().min(0),
  group: z.boolean(),
  note: z.string().trim().max(300),
});
export type CloseTabInput = z.input<typeof closeSchema>;

/** Clôture : attribue le vrai numéro de facture, fige les lignes, calcule l'échéance. */
export async function closeTab(input: CloseTabInput): Promise<Res<{ id: string; number: string }>> {
  const { s, lock } = await guard();
  if (lock) return { ok: false, error: lock };
  const p = closeSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const d = p.data;
  if (d.issueDate > todayISO()) return { ok: false, error: "La date de la facture ne peut pas être dans le futur." };

  const r = await tx(async (c) => {
    const inv = await c.query(
      `SELECT id, to_char(COALESCE(period_start, issue_date),'YYYY-MM-DD') AS start FROM invoices
       WHERE id=$1 AND shop_id=$2 AND is_open AND cancelled_at IS NULL FOR UPDATE`, [d.invoiceId, s.shop.id]);
    if (!inv.rows[0]) return { ok: false as const, error: "Ce carnet est déjà clôturé ou introuvable." };
    if (d.issueDate < inv.rows[0].start) return { ok: false as const, error: "La date de la facture précède l’ouverture du carnet." };

    if (d.group) {
      // Regroupe les lignes identiques (même produit, même prix) : une ligne par produit.
      const g = await c.query(
        `SELECT name, unit_price, SUM(qty)::int AS qty, MIN(entry_date) AS first FROM invoice_items WHERE invoice_id=$1
         GROUP BY name, unit_price ORDER BY MIN(entry_date), MIN(position)`, [d.invoiceId]);
      await c.query(`DELETE FROM invoice_items WHERE invoice_id=$1`, [d.invoiceId]);
      let pos = 0;
      for (const row of g.rows)
        await c.query(
          `INSERT INTO invoice_items (invoice_id, position, name, unit_price, qty, line_total) VALUES ($1,$2,$3,$4,$5,$6)`,
          [d.invoiceId, pos++, row.name, row.unit_price, row.qty, row.unit_price * row.qty]);
    }
    const t = await c.query(`SELECT COALESCE(SUM(line_total),0)::int AS s FROM invoice_items WHERE invoice_id=$1`, [d.invoiceId]);
    const subtotal: number = t.rows[0].s;
    if (subtotal <= 0) return { ok: false as const, error: "Le carnet est vide : ajoutez au moins une prise avant de clôturer." };
    if (d.discount > subtotal) return { ok: false as const, error: "La remise ne peut pas dépasser le total." };

    const sh = await c.query(
      `UPDATE shops SET next_invoice_seq = next_invoice_seq + 1 WHERE id=$1 RETURNING invoice_prefix, due_days, next_invoice_seq - 1 AS seq`, [s.shop.id]);
    const { invoice_prefix, due_days, seq } = sh.rows[0];
    const number = `${invoice_prefix}${d.issueDate.slice(0, 4)}-${String(seq).padStart(3, "0")}`;
    await c.query(
      `UPDATE invoices SET is_open=false, number=$2, issue_date=$3, due_date=$4, subtotal=$5, discount=$6, total=$7, note=COALESCE(NULLIF($8::text,''), note, $9::text)
       WHERE id=$1`,
      [d.invoiceId, number, d.issueDate, addDays(d.issueDate, due_days), subtotal, d.discount, subtotal - d.discount, d.note, s.shop.default_note]);
    return { ok: true as const, number };
  });
  if (!r.ok) return r;
  revalidatePath("/", "layout");
  return { ok: true, id: d.invoiceId, number: r.number };
}

/** Un carnet vide peut être supprimé ; un carnet contenant des prises doit être clôturé ou vidé d'abord. */
export async function discardTab(invoiceId: string): Promise<Res> {
  const { s, lock } = await guard();
  if (lock) return { ok: false, error: lock };
  if (!z.string().uuid().safeParse(invoiceId).success) return { ok: false, error: "Carnet introuvable." };
  const r = await queryOne<{ id: string }>(
    `DELETE FROM invoices i WHERE i.id=$1 AND i.shop_id=$2 AND i.is_open
       AND NOT EXISTS (SELECT 1 FROM invoice_items WHERE invoice_id=i.id) RETURNING i.id`, [invoiceId, s.shop.id]);
  if (!r) return { ok: false, error: "Seul un carnet vide peut être supprimé. Retirez d’abord les prises." };
  revalidatePath("/", "layout");
  return { ok: true };
}
