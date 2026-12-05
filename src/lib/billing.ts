export const PRICE_PER_MONTH = 3000;
export const TRIAL_DAYS = 14;
export const PERIOD_DAYS = 30;

export type AccessState = "trial" | "active" | "expired" | "suspended";
export type Access = { state: AccessState; until: Date | null; daysLeft: number };

type Dates = { trial_ends_at: Date | string; paid_until: Date | string | null; suspended_at: Date | string | null };

const DAY = 86_400_000;

/** État d'accès d'une boutique : essai gratuit, abonnement payé, expiré ou suspendu. */
export function accessOf(s: Dates, now = new Date()): Access {
  const trial = new Date(s.trial_ends_at);
  const paid = s.paid_until ? new Date(s.paid_until) : null;
  const left = (d: Date) => Math.max(0, Math.ceil((d.getTime() - now.getTime()) / DAY));
  if (s.suspended_at) return { state: "suspended", until: null, daysLeft: 0 };
  if (paid && paid > now) return { state: "active", until: paid, daysLeft: left(paid) };
  if (trial > now) return { state: "trial", until: trial, daysLeft: left(trial) };
  return { state: "expired", until: paid && paid > trial ? paid : trial, daysLeft: 0 };
}

export const canWrite = (a: Access) => a.state === "trial" || a.state === "active";

export function lockedMessage(a: Access): string | null {
  if (canWrite(a)) return null;
  return a.state === "suspended"
    ? "Votre compte est suspendu. Contactez le support."
    : "Votre période d’essai ou votre abonnement est terminé. Réactivez votre abonnement pour continuer.";
}

export const PLANS = [
  { months: 1, label: "1 mois" },
  { months: 3, label: "3 mois" },
  { months: 6, label: "6 mois" },
  { months: 12, label: "12 mois" },
] as const;
