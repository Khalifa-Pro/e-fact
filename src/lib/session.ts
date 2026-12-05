import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import { queryOne } from "./db";
import type { ShopRow } from "./types";

const COOKIE = "efact_session";
const MAX_AGE = 60 * 60 * 24 * 30;

function secret() {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET manquant ou trop court (32 caractères minimum).");
  return new TextEncoder().encode(s);
}

export async function createSession(userId: string) {
  const token = await new SignJWT({ uid: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production" && process.env.INSECURE_COOKIES !== "1",
    path: "/",
    maxAge: MAX_AGE,
  });
}

export async function destroySession() {
  (await cookies()).delete(COOKIE);
}

export type Session = { userId: string; phone: string; shop: ShopRow };

/** Session courante (mise en cache pour la durée de la requête), ou null. */
export const getSession = cache(async (): Promise<Session | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret());
    const uid = payload.uid as string;
    const row = await queryOne<ShopRow & { user_id: string; user_phone: string }>(
      `SELECT s.*, u.phone AS user_phone FROM shops s JOIN users u ON u.id = s.user_id WHERE u.id = $1`,
      [uid],
    );
    if (!row) return null;
    const { user_id, user_phone, ...shop } = row;
    return { userId: user_id, phone: user_phone, shop };
  } catch {
    return null;
  }
});

export async function requireSession(): Promise<Session> {
  const s = await getSession();
  if (!s) redirect("/connexion");
  return s;
}
