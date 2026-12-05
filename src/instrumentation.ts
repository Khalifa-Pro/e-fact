/**
 * Vérifications au démarrage en production : le serveur REFUSE de démarrer
 * avec une configuration dangereuse plutôt que de tourner de façon vulnérable.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME !== "nodejs" || process.env.NODE_ENV !== "production") return;
  if (process.env.NEXT_PHASE === "phase-production-build") return;

  const problems: string[] = [];
  const need = (name: string, min = 1) => {
    const v = process.env[name];
    if (!v || v.length < min) problems.push(`${name} est manquant${min > 1 ? ` ou trop court (${min} caractères minimum)` : ""}.`);
    return v ?? "";
  };
  const weak = /(remplacez|changeme|dev-secret|dev-admin|exemple|example|password|motdepasse)/i;

  need("DATABASE_URL");
  const s1 = need("SESSION_SECRET", 32);
  const s2 = need("ADMIN_SESSION_SECRET", 32);
  if (s1 && s1 === s2) problems.push("SESSION_SECRET et ADMIN_SESSION_SECRET doivent être différents.");
  for (const [n, v] of [["SESSION_SECRET", s1], ["ADMIN_SESSION_SECRET", s2]] as const)
    if (v && weak.test(v)) problems.push(`${n} contient une valeur d'exemple : générez-en une avec « openssl rand -base64 48 ».`);

  const app = process.env.APP_URL ?? "";
  if (process.env.INSECURE_COOKIES === "1" && !/^http:\/\/(localhost|127\.0\.0\.1)/.test(app))
    problems.push("INSECURE_COOKIES=1 est interdit en production (cookies sans HTTPS). Retirez cette variable.");

  if (problems.length) {
    throw new Error("Configuration de production invalide :\n" + problems.map((p) => "  - " + p).join("\n"));
  }
}
