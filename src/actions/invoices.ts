"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { query, queryOne, tx } from "@/lib/db";
import { todayISO } from "@/lib/format";
import { accessOf, lockedMessage } from "@/lib/billing";
import { requireSession } from "@/lib/session";
import type { ActionState } from "@/lib/types";
import { fieldErrors, formStrings, parseAmount } from "@/lib/validate";

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide.");

const createSchema = z.object({
  clientId: z.string().uuid().nullable(),
  walkIn: z.boolean(),
  clientName: z.string().trim().max(80),
  clientPhone: z.string().trim().max(30),
  clientAddress: z.string().trim().max(160),
  issueDate: isoDate,
  dueDate: isoDate.nullable(),
  note: z.string().trim().max(300),
  discount: z.number().int().min(0),
  saveProducts: z.boolean(),
  items: z.array(z.object({
    name: z.string().trim().min(1, "Nom du produit manquant.").max(120),
    price: z.number().int().min(0).max(100_000_000),
    qty: z.number().int().min(1).max(100_000),
  })).min(1, "Ajoutez au moins un produit.").max(100),
});
export type CreateInvoiceInput = z.input<typeof createSchema>;

export type CreateInvoiceResult =
  | { ok: true; invoice: { id: string; number: string; total: number; token: string; clientName: string; clientPhone: string | null } }
  | { ok: false; error: string };

export async function createInvoice(input: CreateInvoiceInput): Promise<CreateInvoiceResult> {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  if (lock) return { ok: false, error: lock };
  const p = createSchema.safeParse(input);
  if (!p.success) return { ok: false, error: p.error.issues[0].message };
  const d = p.data;
  const subtotal = d.items.reduce((a, i) => a + i.price * i.qty, 0);
  if (d.discount > subtotal) return { ok: false, error: "La remise ne peut pas dépasser le sous-total." };
  const total = subtotal - d.discount;
  if (total <= 0) return { ok: false, error: "Le total de la facture doit être supérieur à 0." };
  if (d.dueDate && d.dueDate < d.issueDate) return { ok: false, error: "La date limite ne peut pas précéder la date de la facture." };

  let client: { id: string | null; name: string; phone: string | null; address: string | null };
  if (d.walkIn || !d.clientId) {
    client = { id: null, name: d.clientName || "Client de passage", phone: null, address: null };
  } else {
    const c = await queryOne<{ id: string; name: string; phone: string | null; address: string | null }>(
      `SELECT id, name, phone, address FROM clients WHERE id=$1 AND shop_id=$2`, [d.clientId, s.shop.id]);
    if (!c) return { ok: false, error: "Client introuvable." };
    client = c;
  }

  const created = await tx(async (c) => {
    // Numérotation sans trou ni doublon : le verrou de ligne sérialise les créations concurrentes.
    const sh = await c.query(
      `UPDATE shops SET next_invoice_seq = next_invoice_seq + 1 WHERE id=$1 RETURNING invoice_prefix, next_invoice_seq - 1 AS seq`,
      [s.shop.id]);
    const { invoice_prefix, seq } = sh.rows[0];
    const number = `${invoice_prefix}${d.issueDate.slice(0, 4)}-${String(seq).padStart(3, "0")}`;
    const inv = await c.query(
      `INSERT INTO invoices (shop_id, client_id, number, client_name, client_phone, client_address, issue_date, due_date, note, subtotal, discount, total)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) RETURNING id, share_token`,
      [s.shop.id, client.id, number, client.name, client.phone, client.address, d.issueDate, d.dueDate, d.note || null, subtotal, d.discount, total]);
    const id = inv.rows[0].id as string;
    let pos = 0;
    for (const it of d.items) {
      await c.query(
        `INSERT INTO invoice_items (invoice_id, position, name, unit_price, qty, line_total) VALUES ($1,$2,$3,$4,$5,$6)`,
        [id, pos++, it.name, it.price, it.qty, it.price * it.qty]);
      if (d.saveProducts) {
        await c.query(
          `INSERT INTO products (shop_id, name, price)
           SELECT $1,$2,$3 WHERE NOT EXISTS (SELECT 1 FROM products WHERE shop_id=$1 AND lower(name)=lower($2) AND NOT archived)`,
          [s.shop.id, it.name, it.price]);
      }
    }
    return { id, number, token: inv.rows[0].share_token as string };
  });

  revalidatePath("/", "layout");
  return { ok: true, invoice: { ...created, total, clientName: client.name, clientPhone: client.phone } };
}

/* -------------------------------------- Paiements -------------------------------------- */

const paySchema = z.object({
  invoiceId: z.string().uuid(),
  amount: z.number({ error: "Montant invalide." }).int().min(1, "Le montant doit être supérieur à 0."),
  method: z.enum(["cash", "wave", "orange_money", "bank", "other"]),
  paidOn: isoDate,
  reference: z.string().trim().max(80),
  note: z.string().trim().max(200),
});

export async function recordPayment(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  if (lock) return { ok: false, error: lock };
  const v = formStrings(fd);
  const p = paySchema.safeParse({ ...v, amount: parseAmount(v.amount) });
  if (!p.success) return { ...fieldErrors(p.error), values: v };
  const d = p.data;
  if (d.paidOn > todayISO()) return { ok: false, fieldErrors: { paidOn: "La date ne peut pas être dans le futur." }, values: v };

  const result = await tx(async (c) => {
    const inv = await c.query(
      `SELECT i.id, i.total, i.cancelled_at, i.is_open, i.issue_date, COALESCE((SELECT SUM(amount) FROM payments WHERE invoice_id=i.id),0)::int AS paid
       FROM invoices i WHERE i.id=$1 AND i.shop_id=$2 FOR UPDATE`, [d.invoiceId, s.shop.id]);
    const row = inv.rows[0];
    if (!row) return { ok: false as const, error: "Facture introuvable." };
    if (row.cancelled_at) return { ok: false as const, error: "Cette facture est annulée : aucun paiement possible." };
    if (row.is_open) return { ok: false as const, error: "Ce carnet est encore en cours : clôturez-le pour pouvoir encaisser." };
    const balance = row.total - row.paid;
    if (d.amount > balance)
      return { ok: false as const, fieldErrors: { amount: `Le montant dépasse le reste à payer (${balance.toLocaleString("fr-FR")} FCFA).` } };
    const sh = await c.query(`UPDATE shops SET next_receipt_seq = next_receipt_seq + 1 WHERE id=$1 RETURNING next_receipt_seq - 1 AS seq`, [s.shop.id]);
    const receipt = `REC-${d.paidOn.slice(0, 4)}-${String(sh.rows[0].seq).padStart(3, "0")}`;
    await c.query(
      `INSERT INTO payments (invoice_id, amount, method, paid_on, reference, note, receipt_number) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [d.invoiceId, d.amount, d.method, d.paidOn, d.reference || null, d.note || null, receipt]);
    return { ok: true as const, receipt, settled: d.amount === balance };
  });
  if (!result.ok) return { ok: false, error: "error" in result ? result.error : undefined, fieldErrors: "fieldErrors" in result ? result.fieldErrors : undefined, values: v };
  revalidatePath("/", "layout");
  return { ok: true, message: result.settled ? `Facture soldée. Reçu ${result.receipt} prêt.` : `Paiement enregistré. Reçu ${result.receipt} prêt.` };
}

export async function deletePayment(paymentId: string): Promise<ActionState> {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  if (lock) return { ok: false, error: lock };
  const r = await queryOne(
    `DELETE FROM payments p USING invoices i WHERE p.id=$1 AND p.invoice_id=i.id AND i.shop_id=$2 RETURNING p.id`,
    [paymentId, s.shop.id]);
  if (!r) return { ok: false, error: "Paiement introuvable." };
  revalidatePath("/", "layout");
  return { ok: true, message: "Le paiement a été supprimé." };
}

/* ----------------------------------- Modification / annulation ----------------------------------- */

export async function updateInvoiceMeta(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  if (lock) return { ok: false, error: lock };
  const v = formStrings(fd);
  const p = z.object({
    id: z.string().uuid(), dueDate: z.union([z.literal(""), isoDate]), note: z.string().trim().max(300, "300 caractères maximum."),
  }).safeParse(v);
  if (!p.success) return { ...fieldErrors(p.error), values: v };
  const r = await queryOne<{ issue_date: string }>(
    `UPDATE invoices SET due_date=$3, note=$4 WHERE id=$1 AND shop_id=$2 AND cancelled_at IS NULL
     RETURNING to_char(issue_date,'YYYY-MM-DD') AS issue_date`,
    [p.data.id, s.shop.id, p.data.dueDate || null, p.data.note || null]);
  if (!r) return { ok: false, error: "Facture introuvable ou annulée." };
  if (p.data.dueDate && p.data.dueDate < r.issue_date) {
    await query(`UPDATE invoices SET due_date=NULL WHERE id=$1`, [p.data.id]); // garde-fou, rétabli ci-dessous
    return { ok: false, fieldErrors: { dueDate: "La date limite ne peut pas précéder la date de la facture." }, values: v };
  }
  revalidatePath("/", "layout");
  return { ok: true, message: "La facture a été mise à jour." };
}

export async function cancelInvoice(id: string): Promise<ActionState> {
  const s = await requireSession();
  const lock = lockedMessage(accessOf(s.shop));
  if (lock) return { ok: false, error: lock };
  const inv = await queryOne<{ paid: number; status: string }>(
    `SELECT paid, status FROM invoice_overview WHERE id=$1 AND shop_id=$2 AND cancelled_at IS NULL`, [id, s.shop.id]);
  if (!inv) return { ok: false, error: "Facture introuvable." };
  if (inv.status === "open") return { ok: false, error: "Ce carnet est en cours : utilisez « Supprimer le carnet » (s’il est vide) ou clôturez-le." };
  if (inv.paid > 0) return { ok: false, error: "Cette facture a des paiements enregistrés. Supprimez-les d’abord pour pouvoir l’annuler." };
  await query(`UPDATE invoices SET cancelled_at=now() WHERE id=$1 AND shop_id=$2`, [id, s.shop.id]);
  revalidatePath("/", "layout");
  return { ok: true, message: "La facture a été annulée." };
}
