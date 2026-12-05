import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { notFound, redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { query, queryOne } from "./db";

const COOKIE = "efact_admin";
const MAX_HOURS = 8;          // durée maximale absolue d'une session
const IDLE_MINUTES = 30;      // déconnexion après 30 min d'inactivité

function secret() {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("ADMIN_SESSION_SECRET manquant ou trop court (32 caractères minimum).");
  return new TextEncoder().encode(s);
}

export async function clientIp(): Promise<string> {
  const h = await headers();
  // On prend la DERNIÈRE adresse : c'est celle que notre proxy (Caddy) a lui-même constatée.
  // Les adresses précédentes peuvent être inventées par le client.
  const xff = h.get("x-forwarded-for")?.split(",").map((x) => x.trim()).filter(Boolean);
  return xff?.[xff.length - 1] ?? h.get("x-real-ip") ?? "inconnue";
}

/** Liste blanche d'adresses IP facultative (ADMIN_ALLOWED_IPS="1.2.3.4,5.6.7.8"). Hors liste : 404. */
export async function enforceIpAllowlist() {
  const list = (process.env.ADMIN_ALLOWED_IPS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  if (list.length && !list.includes(await clientIp())) notFound();
}

export async function createAdminSession(adminId: string) {
  const h = await headers();
  const row = await queryOne<{ id: string }>(
    `INSERT INTO admin_sessions (admin_id, expires_at, ip, user_agent) VALUES ($1, now() + make_interval(hours => $2), $3, $4) RETURNING id`,
    [adminId, MAX_HOURS, await clientIp(), (h.get("user-agent") ?? "").slice(0, 200)]);
  const token = await new SignJWT({ sid: row!.id })
    .setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime(`${MAX_HOURS}h`).sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true, sameSite: "strict", path: "/admin", maxAge: MAX_HOURS * 3600,
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
  });
}

export async function destroyAdminSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) {
    try {
      const { payload } = await jwtVerify(token, secret());
      await query("DELETE FROM admin_sessions WHERE id=$1", [payload.sid]);
    } catch { /* jeton invalide : rien à révoquer */ }
  }
  jar.delete({ name: COOKIE, path: "/admin" });
}

export type AdminSession = { adminId: string; email: string; sessionId: string };

/** La session est vérifiée en base à chaque requête : elle peut donc être révoquée instantanément. */
export const getAdminSession = cache(async (): Promise<AdminSession | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const row = await queryOne<{ id: string; admin_id: string; email: string }>(
      `UPDATE admin_sessions s SET last_seen_at = now()
       FROM admins a
       WHERE s.id = $1 AND a.id = s.admin_id AND s.expires_at > now()
         AND s.last_seen_at > now() - make_interval(mins => $2)
       RETURNING s.id, s.admin_id, a.email`,
      [payload.sid, IDLE_MINUTES]);
    return row ? { adminId: row.admin_id, email: row.email, sessionId: row.id } : null;
  } catch {
    return null;
  }
});

/** À appeler en tête de chaque page ET de chaque action d'administration. */
export async function requireAdmin(): Promise<AdminSession> {
  await enforceIpAllowlist();
  const s = await getAdminSession();
  if (!s) redirect("/admin/connexion");
  return s;
}

export async function audit(a: { adminId: string; email: string }, action: string, shopId: string | null, detail?: Record<string, unknown>) {
  await query(
    `INSERT INTO admin_audit (admin_id, admin_email, action, shop_id, detail, ip) VALUES ($1,$2,$3,$4,$5,$6)`,
    [a.adminId, a.email, action, shopId, detail ? JSON.stringify(detail) : null, await clientIp()]);
}
