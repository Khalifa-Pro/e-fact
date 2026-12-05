import "server-only";
import { PRICE_PER_MONTH } from "./billing";
import { query, queryOne } from "./db";

/** Statut d'abonnement calculé en SQL (même règle que `accessOf`). */
export const SUB_STATE = `CASE
  WHEN s.suspended_at IS NOT NULL THEN 'suspended'
  WHEN s.paid_until > now() THEN 'active'
  WHEN s.trial_ends_at > now() THEN 'trial'
  ELSE 'expired' END`;

export async function adminOverview() {
  const [k] = await query<{ total: number; trial: number; active: number; expired: number; suspended: number; pending: number; revenue_month: number; new_week: number; expiring: number }>(
    `SELECT
       COUNT(*)::int AS total,
       COUNT(*) FILTER (WHERE ${SUB_STATE} = 'trial')::int AS trial,
       COUNT(*) FILTER (WHERE ${SUB_STATE} = 'active')::int AS active,
       COUNT(*) FILTER (WHERE ${SUB_STATE} = 'expired')::int AS expired,
       COUNT(*) FILTER (WHERE ${SUB_STATE} = 'suspended')::int AS suspended,
       (SELECT COUNT(*) FROM subscription_payments WHERE status='pending')::int AS pending,
       COALESCE((SELECT SUM(amount) FROM subscription_payments WHERE status='confirmed' AND method <> 'admin_gift' AND reviewed_at >= date_trunc('month', now())),0)::int AS revenue_month,
       COUNT(*) FILTER (WHERE s.created_at > now() - interval '7 days')::int AS new_week,
       COUNT(*) FILTER (WHERE (s.paid_until BETWEEN now() AND now() + interval '5 days') OR (s.paid_until IS NULL AND s.trial_ends_at BETWEEN now() AND now() + interval '3 days'))::int AS expiring
     FROM shops s`);
  const recent = await query<{ id: string; name: string; owner_name: string; phone: string; created_at: Date; state: string }>(
    `SELECT s.id, s.name, s.owner_name, s.phone, s.created_at, ${SUB_STATE} AS state FROM shops s ORDER BY s.created_at DESC LIMIT 6`);
  return { k, recent, mrr: k.active * PRICE_PER_MONTH };
}

export async function adminShops(q?: string, state?: string) {
  const where: string[] = [];
  const params: unknown[] = [];
  if (q?.trim()) { params.push(`%${q.trim().replace(/[%_]/g, "\\$&")}%`); where.push(`(s.name ILIKE $${params.length} OR s.owner_name ILIKE $${params.length} OR s.phone ILIKE $${params.length})`); }
  if (state && ["trial", "active", "expired", "suspended"].includes(state)) where.push(`${SUB_STATE} = '${state}'`);
  return query<{ id: string; name: string; owner_name: string; phone: string; created_at: Date; trial_ends_at: Date; paid_until: Date | null; state: string; invoices: number; revenue: number }>(
    `SELECT s.id, s.name, s.owner_name, s.phone, s.created_at, s.trial_ends_at, s.paid_until, ${SUB_STATE} AS state,
            (SELECT COUNT(*) FROM invoices i WHERE i.shop_id = s.id)::int AS invoices,
            (SELECT COALESCE(SUM(total),0) FROM invoices i WHERE i.shop_id = s.id AND i.cancelled_at IS NULL)::int AS revenue
     FROM shops s ${where.length ? "WHERE " + where.join(" AND ") : ""} ORDER BY s.created_at DESC LIMIT 200`, params);
}

export async function adminShop(id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const shop = await queryOne<{ id: string; name: string; owner_name: string; phone: string; email: string | null; address: string | null; created_at: Date; trial_ends_at: Date; paid_until: Date | null; suspended_at: Date | null; suspended_note: string | null; state: string; invoices: number; clients: number; revenue: number; last_invoice: Date | null }>(
    `SELECT s.id, s.name, s.owner_name, s.phone, s.email, s.address, s.created_at, s.trial_ends_at, s.paid_until, s.suspended_at, s.suspended_note, ${SUB_STATE} AS state,
            (SELECT COUNT(*) FROM invoices i WHERE i.shop_id = s.id)::int AS invoices,
            (SELECT COUNT(*) FROM clients c WHERE c.shop_id = s.id)::int AS clients,
            (SELECT COALESCE(SUM(total),0) FROM invoices i WHERE i.shop_id = s.id AND i.cancelled_at IS NULL)::int AS revenue,
            (SELECT MAX(created_at) FROM invoices i WHERE i.shop_id = s.id) AS last_invoice
     FROM shops s WHERE s.id = $1`, [id]);
  if (!shop) return null;
  const payments = await query<{ id: string; amount: number; months: number; method: string; reference: string; status: string; reject_reason: string | null; created_at: Date; period_end: Date | null }>(
    `SELECT id, amount, months, method, reference, status, reject_reason, created_at, period_end FROM subscription_payments WHERE shop_id=$1 ORDER BY created_at DESC LIMIT 30`, [id]);
  return { shop, payments };
}

export async function adminPayments() {
  return query<{ id: string; shop_id: string; shop_name: string; shop_phone: string; amount: number; months: number; method: string; reference: string; payer_phone: string | null; status: string; reject_reason: string | null; created_at: Date; reviewed_at: Date | null }>(
    `SELECT p.id, p.shop_id, s.name AS shop_name, s.phone AS shop_phone, p.amount, p.months, p.method, p.reference, p.payer_phone, p.status, p.reject_reason, p.created_at, p.reviewed_at
     FROM subscription_payments p JOIN shops s ON s.id = p.shop_id
     ORDER BY (p.status = 'pending') DESC, p.created_at DESC LIMIT 200`);
}

export const adminAudit = () =>
  query<{ id: number; admin_email: string | null; action: string; shop_name: string | null; detail: Record<string, unknown> | null; ip: string | null; created_at: Date }>(
    `SELECT a.id, a.admin_email, a.action, s.name AS shop_name, a.detail, a.ip, a.created_at
     FROM admin_audit a LEFT JOIN shops s ON s.id = a.shop_id ORDER BY a.created_at DESC LIMIT 200`);

export const adminSessions = (adminId: string) =>
  query<{ id: string; created_at: Date; last_seen_at: Date; ip: string | null; user_agent: string | null }>(
    `SELECT id, created_at, last_seen_at, ip, user_agent FROM admin_sessions WHERE admin_id=$1 AND expires_at > now() ORDER BY last_seen_at DESC`, [adminId]);
