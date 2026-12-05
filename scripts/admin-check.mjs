// Diagnostic de connexion administrateur (à lancer EN LOCAL, sur votre machine).
// Usage :  node scripts/admin-check.mjs votre@email.com            -> diagnostic
//          node scripts/admin-check.mjs votre@email.com --unlock   -> débloque le compte
import bcrypt from "bcryptjs";
import { createHmac } from "node:crypto";
import readline from "node:readline";
import pg from "pg";
import { loadEnv } from "./env.mjs";

loadEnv();
const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!email) { console.error("Usage : node scripts/admin-check.mjs votre@email.com [--unlock]"); process.exit(1); }

const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const b32 = (s) => { let bits = 0, v = 0; const o = []; for (const c of s.replace(/\s/g, "").toUpperCase()) { const i = A.indexOf(c); if (i < 0) continue; v = (v << 5) | i; bits += 5; if (bits >= 8) { o.push((v >>> (bits - 8)) & 255); bits -= 8; } } return Buffer.from(o); };
const totp = (secret, step) => { const c = Buffer.alloc(8); c.writeBigUInt64BE(BigInt(step)); const h = createHmac("sha1", b32(secret)).update(c).digest(); const o = h[h.length - 1] & 15; return String((((h[o] & 0x7f) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, "0"); };
const ask = (q) => new Promise((r) => { const rl = readline.createInterface({ input: process.stdin, output: process.stdout }); rl.question(q, (a) => { rl.close(); r(a); }); });

const c = new pg.Client({ connectionString: process.env.DATABASE_URL });
await c.connect();
try {
  const { rows } = await c.query("SELECT * FROM admins WHERE email=$1", [email]);
  const a = rows[0];
  console.log("\n=== Diagnostic administrateur ===");
  const host = (() => { try { const u = new URL(process.env.DATABASE_URL); return `${u.hostname}:${u.port || 5432}${u.pathname}`; } catch { return "(adresse illisible)"; } })();
  console.log("Base utilisée        :", host);
  if (!a) {
    const all = await c.query("SELECT email FROM admins");
    console.log("Compte trouvé        : NON");
    console.log("Comptes existants    :", all.rows.map((r) => r.email).join(", ") || "aucun");
    console.log("\n-> L'e-mail saisi n'existe pas dans CETTE base. Vérifiez l'orthographe ou recréez le compte.");
  } else {
    console.log("Compte trouvé        : OUI");
    console.log("Échecs consécutifs   :", a.failed_attempts);
    const locked = a.locked_until && a.locked_until > new Date();
    console.log("Verrouillé           :", locked ? `OUI jusqu'à ${a.locked_until.toISOString()}` : "non");
    if (process.argv.includes("--unlock")) {
      await c.query("UPDATE admins SET failed_attempts=0, locked_until=NULL WHERE id=$1", [a.id]);
      console.log("-> Compte débloqué.");
    }
    const pw = process.env.ADMIN_PASSWORD ?? await ask("Tapez votre mot de passe pour le tester (il s'affiche à l'écran, effacez-le ensuite) : ");
    console.log("Mot de passe         :", (await bcrypt.compare(pw, a.password_hash)) ? "CORRECT" : "INCORRECT");
    const now = Math.floor(Date.now() / 30000);
    console.log("Heure de ce serveur  :", new Date().toISOString(), "(UTC)");
    console.log("Code attendu MAINTENANT par le serveur :", totp(a.totp_secret, now));
    console.log("  (précédent :", totp(a.totp_secret, now - 1) + ", suivant :", totp(a.totp_secret, now + 1) + ")");
    console.log("\n-> Comparez avec le code affiché par votre application d'authentification.");
    console.log("   - Même code : la clé est la bonne ; si la connexion échoue, c'est le mot de passe.");
    console.log("   - Code différent : l'application contient une AUTRE clé (ancienne) ou l'heure du téléphone/PC est fausse.");
  }
} finally { await c.end(); }
