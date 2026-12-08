/** Couleur de l'espace d'un commerçant : palette, dérivation des nuances, garantie de lisibilité (texte blanc). */

export const DEFAULT_BRAND = "#344d59";

export const BRAND_PRESETS: { hex: string; name: string }[] = [
  { hex: "#344d59", name: "Ardoise" },
  { hex: "#0f766e", name: "Émeraude" },
  { hex: "#15803d", name: "Vert" },
  { hex: "#1d4ed8", name: "Bleu" },
  { hex: "#6d28d9", name: "Violet" },
  { hex: "#be185d", name: "Rose" },
  { hex: "#be123c", name: "Rouge" },
  { hex: "#c2410c", name: "Orange" },
  { hex: "#a16207", name: "Or" },
  { hex: "#111827", name: "Noir" },
];

export const isHex = (v: unknown): v is string => typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
const toHex = (c: number[]) => "#" + c.map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, "0")).join("");

function luminance(hex: string) {
  const [r, g, b] = rgb(hex).map((v) => { const c = v / 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** Mélange `hex` avec `other` (t = part de `other`, de 0 à 1). */
export function mix(hex: string, other: string, t: number) {
  const a = rgb(hex), b = rgb(other);
  return toHex(a.map((v, i) => v + (b[i] - v) * t));
}

/** Le texte blanc posé sur la couleur doit rester lisible (contraste ≥ 4,5:1) : on fonce la couleur si besoin. */
export function readable(hex: string) {
  let c = isHex(hex) ? hex.toLowerCase() : DEFAULT_BRAND;
  for (let i = 0; i < 12 && 1.05 / (luminance(c) + 0.05) < 4.5; i++) c = mix(c, "#000000", 0.12);
  return c;
}

/** Variables CSS qui remplacent la palette « brand » du thème. */
export function brandVars(hex: string): Record<string, string> {
  const c = readable(hex);
  return {
    "--color-brand": c,
    "--color-brand-dark": mix(c, "#000000", 0.22),
    "--color-brand-soft": mix(c, "#ffffff", 0.68),
    "--color-brand-tint": mix(c, "#ffffff", 0.92),
  };
}
