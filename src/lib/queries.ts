import "server-only";
import { query, queryOne } from "./db";
import { addDays, todayISO } from "./format";
import type { ClientRow, InvoiceRow, InvoiceStatus, ItemRow, PaymentRow, ProductRow } from "./types";

const INVOICE_COLS = `id, number, client_id, client_name, client_phone, client_address,
  to_char(issue_date,'YYYY-MM-DD') AS issue_date, to_char(due_date,'YYYY-MM-DD') AS due_date,
  note, subtotal, discount, total, paid, balance, status, share_token, is_open,
  to_char(period_start,'YYYY-MM-DD') AS period_start`;

/* ---------------------------------- Tableau de bord ---------------------------------- */

export async function getDashboard(shopId: string) {
  const today = todayISO();
  const from = addDays(today, -6);

  const [kpi] = await query<{
    sales_today: number; invoices_today: number; sales_yesterday: number;
    received_today: number; payments_today: number; outstanding: number; pending_count: number; overdue_count: number;
  }>(
    `SELECT
       COALESCE(SUM(total) FILTER (WHERE issue_date = $2 AND cancelled_at IS NULL AND NOT is_open),0)::int AS sales_today,
       COUNT(*) FILTER (WHERE issue_date = $2 AND cancelled_at IS NULL AND NOT is_open)::int AS invoices_today,
       COALESCE(SUM(total) FILTER (WHERE issue_date = $2::date - 1 AND cancelled_at IS NULL AND NOT is_open),0)::int AS sales_yesterday,
       (SELECT COALESCE(SUM(p.amount),0) FROM payments p JOIN invoices i ON i.id=p.invoice_id
          WHERE i.shop_id=$1 AND p.paid_on=$2)::int AS received_today,
       (SELECT COUNT(*) FROM payments p JOIN invoices i ON i.id=p.invoice_id
          WHERE i.shop_id=$1 AND p.paid_on=$2)::int AS payments_today,
       COALESCE((SELECT SUM(balance) FROM invoice_overview WHERE shop_id=$1 AND status IN ('unpaid','partial','overdue')),0)::int AS outstanding,
       (SELECT COUNT(*) FROM invoice_overview WHERE shop_id=$1 AND status IN ('unpaid','partial','overdue'))::int AS pending_count,
       (SELECT COUNT(*) FROM invoice_overview WHERE shop_id=$1 AND status = 'overdue')::int AS overdue_count
     FROM invoices WHERE shop_id = $1`,
    [shopId, today],
  );

  const series = await query<{ day: string; total: number }>(
    `SELECT to_char(d,'YYYY-MM-DD') AS day,
            COALESCE((SELECT SUM(total) FROM invoices WHERE shop_id=$1 AND issue_date=d AND cancelled_at IS NULL AND NOT is_open),0)::int AS total
     FROM generate_series($2::date, $3::date, '1 day') AS d ORDER BY d`,
    [shopId, from, today],
  );

  const recent = await query<InvoiceRow>(
    `SELECT ${INVOICE_COLS} FROM invoice_overview WHERE shop_id=$1 ORDER BY issue_date DESC, created_at DESC LIMIT 5`,
    [shopId],
  );
  const toChase = await query<InvoiceRow>(
    `SELECT ${INVOICE_COLS} FROM invoice_overview WHERE shop_id=$1 AND status='overdue' ORDER BY due_date ASC LIMIT 3`,
    [shopId],
  );
  return { kpi, series, recent, toChase };
}

/* ------------------------------------- Factures ------------------------------------- */

export type InvoiceFilters = { q?: string; status?: string; period?: string; page?: number };
export const PAGE_SIZE = 15;

function periodRange(period?: string): [string, string] | null {
  const today = todayISO();
  switch (period) {
    case "today": return [today, today];
    case "7d": return [addDays(today, -6), today];
    case "month": return [`${today.slice(0, 7)}-01`, today];
    case "lastmonth": {
      const first = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
      first.setUTCMonth(first.getUTCMonth() - 1);
      const last = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
      last.setUTCDate(0);
      return [first.toISOString().slice(0, 10), last.toISOString().slice(0, 10)];
    }
    default: return null;
  }
}

export async function listInvoices(shopId: string, f: InvoiceFilters) {
  const where = ["shop_id = $1"];
  const params: unknown[] = [shopId];
  if (f.q?.trim()) {
    params.push(`%${f.q.trim().replace(/[%_]/g, "\\$&")}%`);
    where.push(`(number ILIKE $${params.length} OR client_name ILIKE $${params.length})`);
  }
  if (f.status && ["paid", "partial", "unpaid", "overdue", "cancelled", "open"].includes(f.status)) {
    params.push(f.status);
    where.push(`status = $${params.length}`);
  }
  const range = periodRange(f.period);
  if (range) {
    params.push(range[0], range[1]);
    where.push(`issue_date BETWEEN $${params.length - 1} AND $${params.length}`);
  }
  const clause = where.join(" AND ");
  const page = Math.max(1, f.page ?? 1);

  const rows = await query<InvoiceRow>(
    `SELECT ${INVOICE_COLS} FROM invoice_overview WHERE ${clause}
     ORDER BY issue_date DESC, created_at DESC LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    params,
  );
  const [{ count }] = await query<{ count: number }>(`SELECT COUNT(*)::int AS count FROM invoice_overview WHERE ${clause}`, params);

  const today = todayISO();
  const [summary] = await query<{ month_total: number; month_count: number; pending: number; pending_count: number; overdue: number; overdue_count: number }>(
    `SELECT
       COALESCE(SUM(total) FILTER (WHERE issue_date >= $2 AND status NOT IN ('cancelled','open')),0)::int AS month_total,
       COUNT(*) FILTER (WHERE issue_date >= $2 AND status NOT IN ('cancelled','open'))::int AS month_count,
       COALESCE(SUM(balance) FILTER (WHERE status IN ('unpaid','partial','overdue')),0)::int AS pending,
       COUNT(*) FILTER (WHERE status IN ('unpaid','partial','overdue'))::int AS pending_count,
       COALESCE(SUM(balance) FILTER (WHERE status = 'overdue'),0)::int AS overdue,
       COUNT(*) FILTER (WHERE status = 'overdue')::int AS overdue_count
     FROM invoice_overview WHERE shop_id = $1`,
    [shopId, `${today.slice(0, 7)}-01`],
  );
  return { rows, count, page, pages: Math.max(1, Math.ceil(count / PAGE_SIZE)), summary };
}

export async function getInvoice(shopId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const invoice = await queryOne<InvoiceRow & { cancelled_at: string | null }>(
    `SELECT ${INVOICE_COLS}, cancelled_at FROM invoice_overview WHERE shop_id=$1 AND id=$2`, [shopId, id]);
  if (!invoice) return null;
  const [items, payments] = await Promise.all([
    query<ItemRow>(`SELECT id, name, unit_price, qty, line_total, to_char(entry_date,'YYYY-MM-DD') AS entry_date FROM invoice_items WHERE invoice_id=$1 ORDER BY entry_date NULLS FIRST, position`, [id]),
    query<PaymentRow>(
      `SELECT id, amount, method, to_char(paid_on,'YYYY-MM-DD') AS paid_on, reference, note, receipt_number
       FROM payments WHERE invoice_id=$1 ORDER BY paid_on, created_at`, [id]),
  ]);
  const client = invoice.client_id
    ? await queryOne<ClientRow>(`SELECT id, name, phone, address FROM clients WHERE id=$1 AND shop_id=$2`, [invoice.client_id, shopId])
    : null;
  return { invoice, items, payments, client };
}

/** Pour le lien public du PDF (WhatsApp) : accès par jeton, sans session. */
export async function getInvoiceByToken(token: string) {
  if (!/^[0-9a-f]{32}$/.test(token)) return null;
  const row = await queryOne<{ id: string; shop_id: string }>(`SELECT id, shop_id FROM invoices WHERE share_token=$1 AND NOT is_open`, [token]);
  if (!row) return null;
  const data = await getInvoice(row.shop_id, row.id);
  const shop = await queryOne<import("./types").ShopRow>(`SELECT * FROM shops WHERE id=$1`, [row.shop_id]);
  return data && shop ? { ...data, shop } : null;
}

/* --------------------------------------- Clients -------------------------------------- */

export type ClientSummary = ClientRow & { invoice_count: number; purchases: number; receivable: number };

export async function listClients(shopId: string, q?: string) {
  const params: unknown[] = [shopId];
  let filter = "";
  if (q?.trim()) {
    params.push(`%${q.trim().replace(/[%_]/g, "\\$&")}%`);
    filter = `AND (c.name ILIKE $2 OR c.phone ILIKE $2)`;
  }
  return query<ClientSummary>(
    `SELECT c.id, c.name, c.phone, c.address,
            COUNT(i.id) FILTER (WHERE i.status NOT IN ('cancelled','open'))::int AS invoice_count,
            COALESCE(SUM(i.total) FILTER (WHERE i.status NOT IN ('cancelled','open')),0)::int AS purchases,
            COALESCE(SUM(i.balance) FILTER (WHERE i.status IN ('unpaid','partial','overdue')),0)::int AS receivable
     FROM clients c LEFT JOIN invoice_overview i ON i.client_id = c.id
     WHERE c.shop_id = $1 ${filter}
     GROUP BY c.id ORDER BY lower(c.name)`,
    params,
  );
}

export async function getClientStats(shopId: string) {
  const [r] = await query<{ total: number; new_month: number; purchases: number; receivable: number }>(
    `SELECT (SELECT COUNT(*) FROM clients WHERE shop_id=$1)::int AS total,
            (SELECT COUNT(*) FROM clients WHERE shop_id=$1 AND created_at >= date_trunc('month', now()))::int AS new_month,
            COALESCE((SELECT SUM(total) FROM invoice_overview WHERE shop_id=$1 AND client_id IS NOT NULL AND status NOT IN ('cancelled','open')),0)::int AS purchases,
            COALESCE((SELECT SUM(balance) FROM invoice_overview WHERE shop_id=$1 AND client_id IS NOT NULL AND status IN ('unpaid','partial','overdue')),0)::int AS receivable`,
    [shopId]);
  return r;
}

export async function getClient(shopId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const client = await queryOne<ClientSummary>(
    `SELECT c.id, c.name, c.phone, c.address,
            COUNT(i.id) FILTER (WHERE i.status NOT IN ('cancelled','open'))::int AS invoice_count,
            COALESCE(SUM(i.total) FILTER (WHERE i.status NOT IN ('cancelled','open')),0)::int AS purchases,
            COALESCE(SUM(i.balance) FILTER (WHERE i.status IN ('unpaid','partial','overdue')),0)::int AS receivable
     FROM clients c LEFT JOIN invoice_overview i ON i.client_id = c.id
     WHERE c.shop_id=$1 AND c.id=$2 GROUP BY c.id`, [shopId, id]);
  if (!client) return null;
  const invoices = await query<InvoiceRow>(
    `SELECT ${INVOICE_COLS} FROM invoice_overview WHERE shop_id=$1 AND client_id=$2 ORDER BY issue_date DESC, created_at DESC LIMIT 50`,
    [shopId, id]);
  return { client, invoices };
}

export const allClients = (shopId: string) =>
  query<ClientRow>(`SELECT id, name, phone, address FROM clients WHERE shop_id=$1 ORDER BY lower(name)`, [shopId]);

/* --------------------------------------- Produits -------------------------------------- */

export const listProducts = (shopId: string, includeArchived = false) =>
  query<ProductRow & { archived: boolean; times_sold: number }>(
    `SELECT p.id, p.name, p.price, p.archived, (p.image IS NOT NULL) AS has_image, p.image_v,
            (SELECT COALESCE(SUM(ii.qty),0)::int FROM invoice_items ii JOIN invoices i ON i.id=ii.invoice_id
              WHERE i.shop_id=p.shop_id AND lower(ii.name)=lower(p.name) AND i.cancelled_at IS NULL) AS times_sold
     FROM products p WHERE p.shop_id=$1 ${includeArchived ? "" : "AND NOT p.archived"} ORDER BY lower(p.name)`,
    [shopId]);

export const catalogForPicker = (shopId: string) =>
  query<ProductRow>(
    `SELECT p.id, p.name, p.price, (p.image IS NOT NULL) AS has_image, p.image_v FROM products p WHERE p.shop_id=$1 AND NOT p.archived
     ORDER BY (SELECT COALESCE(SUM(ii.qty),0) FROM invoice_items ii JOIN invoices i ON i.id=ii.invoice_id
                WHERE i.shop_id=p.shop_id AND lower(ii.name)=lower(p.name)) DESC, lower(p.name) LIMIT 1000`, [shopId]);

export type { InvoiceStatus };

/* ------------------------------------ Carnets mensuels ------------------------------------ */

export type OpenTab = { id: string; client_id: string | null; client_name: string; total: number; period_start: string; entries: number; last_entry: string | null };

export const listOpenTabs = (shopId: string) =>
  query<OpenTab>(
    `SELECT i.id, i.client_id, i.client_name, i.total, to_char(COALESCE(i.period_start, i.issue_date),'YYYY-MM-DD') AS period_start,
            (SELECT COUNT(*)::int FROM invoice_items WHERE invoice_id=i.id) AS entries,
            (SELECT to_char(MAX(entry_date),'YYYY-MM-DD') FROM invoice_items WHERE invoice_id=i.id) AS last_entry
     FROM invoices i WHERE i.shop_id=$1 AND i.is_open AND i.cancelled_at IS NULL
     ORDER BY lower(i.client_name)`, [shopId]);

export const openTabOfClient = (shopId: string, clientId: string) =>
  queryOne<{ id: string }>(`SELECT id FROM invoices WHERE shop_id=$1 AND client_id=$2 AND is_open AND cancelled_at IS NULL`, [shopId, clientId]);
