import { z } from "zod";
import type { ActionState } from "./types";

export function fieldErrors(error: z.ZodError): ActionState {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = String(issue.path[0] ?? "_");
    if (!out[key]) out[key] = issue.message;
  }
  return { ok: false, fieldErrors: out, error: "Merci de corriger les champs signalés." };
}

/** Texte optionnel : chaîne vide → null. */
export const optText = (max = 200) =>
  z.string().trim().max(max, `${max} caractères maximum.`).transform((v) => (v === "" ? null : v)).nullable().optional()
    .transform((v) => v ?? null);

export const formStrings = (fd: FormData) => {
  const o: Record<string, string> = {};
  for (const [k, v] of fd.entries()) if (typeof v === "string") o[k] = v;
  return o;
};

export const parseAmount = (v: unknown) => {
  const n = Number(String(v ?? "").replace(/[\s  ]/g, "").replace(",", "."));
  return Number.isFinite(n) ? Math.round(n) : NaN;
};
