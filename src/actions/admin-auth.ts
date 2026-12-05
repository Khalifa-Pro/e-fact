"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { query, queryOne } from "@/lib/db";
import { audit, clientIp, createAdminSession, destroyAdminSession, enforceIpAllowlist, requireAdmin } from "@/lib/admin-session";
import { verifyTotp } from "@/lib/totp";
import type { ActionState } from "@/lib/types";
import { formStrings } from "@/lib/validate";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const DUMMY = bcrypt.hashSync("comparaison-factice", 12); // comparaison factice (temps constant)
const GENERIC = "Identifiants ou code incorrects.";

type AdminRow = { id: string; email: string; password_hash: string; totp_secret: string; totp_last_step: string; failed_attempts: number; locked_until: Date | null };

export async function adminLogin(_: ActionState, fd: FormData): Promise<ActionState> {
  await enforceIpAllowlist();
  const v = formStrings(fd);
  const email = (v.email ?? "").trim().toLowerCase();
  const code = (v.code ?? "").replace(/\s/g, "");
  const admin = email ? await queryOne<AdminRow>("SELECT * FROM admins WHERE email=$1", [email]) : null;

  // Toujours une comparaison bcrypt, que le compte existe ou non : pas de fuite par le temps de réponse.
  const passOk = await bcrypt.compare(v.password ?? "", admin?.password_hash ?? DUMMY);

  if (admin?.locked_until && admin.locked_until > new Date()) {
    await query(`INSERT INTO admin_audit (admin_id, admin_email, action, ip) VALUES ($1,$2,'login_locked',$3)`, [admin.id, admin.email, await clientIp()]);
    return { ok: false, error: "Compte temporairement verrouillé. Réessayez dans quelques minutes.", values: { email } };
  }

  const step = admin && passOk ? verifyTotp(admin.totp_secret, code, Number(admin.totp_last_step)) : null;

  if (!admin || !passOk || step === null) {
    if (admin) {
      const fails = admin.failed_attempts + 1;
      const lock = fails >= MAX_FAILS;
      await query(
        `UPDATE admins SET failed_attempts = $2, locked_until = CASE WHEN $3 THEN now() + make_interval(mins => $4) ELSE locked_until END WHERE id=$1`,
        [admin.id, lock ? 0 : fails, lock, LOCK_MINUTES]);
      await query(`INSERT INTO admin_audit (admin_id, admin_email, action, detail, ip) VALUES ($1,$2,'login_failed',$3,$4)`,
        [admin.id, admin.email, JSON.stringify({ reason: !passOk ? "password" : "code", locked: lock }), await clientIp()]);
    }
    return { ok: false, error: GENERIC, values: { email } };
  }

  await query(`UPDATE admins SET failed_attempts=0, locked_until=NULL, totp_last_step=$2, last_login_at=now() WHERE id=$1`, [admin.id, step]);
  await query(`DELETE FROM admin_sessions WHERE expires_at < now()`);
  await createAdminSession(admin.id);
  await audit({ adminId: admin.id, email: admin.email }, "login", null);
  redirect("/admin");
}

export async function adminLogout() {
  const a = await requireAdmin();
  await audit(a, "logout", null);
  await destroyAdminSession();
  redirect("/admin/connexion");
}

export async function adminChangePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const a = await requireAdmin();
  const v = formStrings(fd);
  const row = await queryOne<{ password_hash: string }>("SELECT password_hash FROM admins WHERE id=$1", [a.adminId]);
  if (!row || !(await bcrypt.compare(v.current ?? "", row.password_hash))) return { ok: false, fieldErrors: { current: "Mot de passe actuel incorrect." } };
  const n = v.next ?? "";
  if (n.length < 14 || !/[a-z]/.test(n) || !/[A-Z]/.test(n) || !/\d/.test(n)) return { ok: false, fieldErrors: { next: "14 caractères minimum, avec majuscule, minuscule et chiffre." } };
  if (n !== v.confirm) return { ok: false, fieldErrors: { confirm: "Les deux mots de passe ne correspondent pas." } };
  await query("UPDATE admins SET password_hash=$2 WHERE id=$1", [a.adminId, await bcrypt.hash(n, 12)]);
  await query("DELETE FROM admin_sessions WHERE admin_id=$1 AND id<>$2", [a.adminId, a.sessionId]);
  await audit(a, "password_changed", null);
  return { ok: true, message: "Mot de passe modifié. Les autres sessions ont été déconnectées." };
}

export async function revokeOtherSessions(): Promise<ActionState> {
  const a = await requireAdmin();
  await query("DELETE FROM admin_sessions WHERE admin_id=$1 AND id<>$2", [a.adminId, a.sessionId]);
  await audit(a, "sessions_revoked", null);
  return { ok: true, message: "Les autres sessions ont été déconnectées." };
}
