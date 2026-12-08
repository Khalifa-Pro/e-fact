const nf = new Intl.NumberFormat("fr-FR");

/** 87500 → "87 500 FCFA" (espaces insécables) */
export const money = (n: number) => `${nf.format(Math.round(n))} FCFA`;
export const num = (n: number) => nf.format(Math.round(n));

const longDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "UTC" });
const weekday = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/** Les dates SQL (type `date`) arrivent en "YYYY-MM-DD". On les traite en UTC pour éviter tout décalage. */
function toUtc(d: string | Date) {
  if (d instanceof Date) return new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  return new Date(`${d.slice(0, 10)}T00:00:00Z`);
}
export const fmtDate = (d: string | Date) => longDate.format(toUtc(d));
export const fmtDateShort = (d: string | Date) => shortDate.format(toUtc(d));
export const fmtWeekday = (d: string | Date) => weekday.format(toUtc(d));

export function todayISO() {
  // Fuseau de Dakar = UTC : on s'appuie donc sur l'horloge UTC.
  return new Date().toISOString().slice(0, 10);
}
export function addDays(iso: string, days: number) {
  const d = toUtc(iso);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Numéro sénégalais : on garde les 9 chiffres nationaux. */
export function normalizePhone(input: string): string | null {
  let d = input.replace(/\D/g, "");
  if (d.startsWith("00221")) d = d.slice(5);
  else if (d.startsWith("221") && d.length === 12) d = d.slice(3);
  return /^\d{9}$/.test(d) ? d : null;
}
/** 772458109 → "77 245 81 09" */
export function fmtPhone(p?: string | null) {
  if (!p) return "";
  const d = p.replace(/\D/g, "");
  return d.length === 9 ? `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 7)} ${d.slice(7)}` : p;
}
export const whatsappUrl = (phone: string | null | undefined, text: string) => {
  const d = phone?.replace(/\D/g, "");
  const base = d && d.length === 9 ? `https://wa.me/221${d}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
};
export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : parts[0]?.[1] ?? "")).toUpperCase();
}

const dt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
export const fmtDateTime = (d: string | Date) => dt.format(new Date(d));

/** Ligne d'un carnet mensuel : « 03/12 · Pain » (la date de la prise précède le produit). */
export const itemLabel = (name: string, entryDate?: string | null) =>
  entryDate ? `${entryDate.slice(8, 10)}/${entryDate.slice(5, 7)} · ${name}` : name;
