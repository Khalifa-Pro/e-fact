"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { z } from "zod";
import { query, queryOne, tx } from "@/lib/db";
import { normalizePhone } from "@/lib/format";
import { isHex, readable } from "@/lib/brand";
import { createSession, destroySession, requireSession } from "@/lib/session";
import type { ActionState } from "@/lib/types";
import { fieldErrors, formStrings, optText } from "@/lib/validate";
import { revalidatePath } from "next/cache";

// Limiteur très simple (par instance) contre les essais répétés de mots de passe.
const attempts = new Map<string, { n: number; until: number }>();
function throttled(key: string) {
  const a = attempts.get(key);
  return !!a && a.n >= 5 && a.until > Date.now();
}
function fail(key: string) {
  const a = attempts.get(key);
  const n = a && a.until > Date.now() ? a.n + 1 : 1;
  attempts.set(key, { n, until: Date.now() + 10 * 60_000 });
}

export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const v = formStrings(fd);
  const phone = normalizePhone(v.phone ?? "");
  if (!phone) return { ok: false, fieldErrors: { phone: "Entrez un numéro à 9 chiffres, ex. 77 000 00 00." }, values: v };
  if (!v.password) return { ok: false, fieldErrors: { password: "Entrez votre mot de passe." }, values: v };
  if (throttled(phone)) return { ok: false, error: "Trop de tentatives. Réessayez dans quelques minutes.", values: v };

  const user = await queryOne<{ id: string; password_hash: string }>("SELECT id, password_hash FROM users WHERE phone=$1", [phone]);
  const ok = await bcrypt.compare(v.password, user?.password_hash ?? "$2b$10$invalidinvalidinvalidinvalidinvalidinvalidinvalidinvalidi");
  if (!user || !ok) {
    fail(phone);
    return { ok: false, error: "Numéro ou mot de passe incorrect.", values: { phone: v.phone ?? "" } };
  }
  attempts.delete(phone);
  await createSession(user.id);
  redirect("/");
}

const registerSchema = z.object({
  shopName: z.string().trim().min(2, "Indiquez le nom de votre boutique.").max(80),
  ownerName: z.string().trim().min(2, "Indiquez votre nom complet.").max(80),
  phone: z.string().refine((p) => normalizePhone(p) !== null, "Entrez un numéro à 9 chiffres, ex. 77 000 00 00."),
  address: optText(160),
  password: z.string().min(8, "8 caractères minimum."),
  logo: z.string().max(3_000_000).optional(),
  brandColor: z.string().optional(),
});

export async function register(_: ActionState, fd: FormData): Promise<ActionState> {
  const v = formStrings(fd);
  const parsed = registerSchema.safeParse(v);
  if (!parsed.success) return { ...fieldErrors(parsed.error), values: { ...v, password: "" } };
  const d = parsed.data;
  const phone = normalizePhone(d.phone)!;
  const logo = d.logo && /^data:image\/(png|jpeg);base64,/.test(d.logo) ? d.logo : null;

  if (await queryOne("SELECT 1 FROM users WHERE phone=$1", [phone]))
    return { ok: false, fieldErrors: { phone: "Un compte existe déjà avec ce numéro." }, values: { ...v, password: "" } };

  const hash = await bcrypt.hash(d.password, 11);
  const userId = await tx(async (c) => {
    const u = await c.query("INSERT INTO users (phone, password_hash) VALUES ($1,$2) RETURNING id", [phone, hash]);
    await c.query(
      `INSERT INTO shops (user_id, name, owner_name, phone, address, logo, brand_color) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [u.rows[0].id, d.shopName, d.ownerName, phone, d.address, logo, readable(isHex(d.brandColor) ? d.brandColor : "")],
    );
    return u.rows[0].id as string;
  });
  await createSession(userId);
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/connexion");
}

export async function changePassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const s = await requireSession();
  const v = formStrings(fd);
  if (!v.current) return { ok: false, fieldErrors: { current: "Entrez votre mot de passe actuel." } };
  if ((v.next ?? "").length < 8) return { ok: false, fieldErrors: { next: "8 caractères minimum." } };
  if (v.next !== v.confirm) return { ok: false, fieldErrors: { confirm: "Les deux mots de passe ne correspondent pas." } };
  const row = await queryOne<{ password_hash: string }>("SELECT password_hash FROM users WHERE id=$1", [s.userId]);
  if (!row || !(await bcrypt.compare(v.current, row.password_hash)))
    return { ok: false, fieldErrors: { current: "Mot de passe actuel incorrect." } };
  await query("UPDATE users SET password_hash=$2 WHERE id=$1", [s.userId, await bcrypt.hash(v.next, 11)]);
  revalidatePath("/boutique");
  return { ok: true, message: "Votre mot de passe a été modifié." };
}
