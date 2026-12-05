// Crée un administrateur avec double authentification (TOTP).
// Usage : npm run admin:create -- admin@exemple.com
import bcrypt from "bcryptjs";
import { randomBytes } from "node:crypto";
import readline from "node:readline";
import pg from "pg";
import { loadEnv } from "./env.mjs";

loadEnv();
const email = (process.argv[2] ?? "").trim().toLowerCase();
if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
  console.error("Usage : npm run admin:create -- adresse@email.com");
  process.exit(1);
}

const pending = [], lines = [];
let rlOpen = false;
function nextLine() {
  if (!rlOpen) {
    rlOpen = true;
    const rl = readline.createInterface({ input: process.stdin });
    rl.on("line", (l) => { const w = pending.shift(); w ? w(l) : lines.push(l); });
    rl.on("close", () => { while (pending.length) pending.shift()(undefined); });
  }
  return lines.length ? Promise.resolve(lines.shift()) : new Promise((r) => pending.push(r));
}

/** Saisie masquée (rien ne s'affiche, Windows / macOS / Linux / Docker). */
function askHidden(label) {
  return new Promise((resolve) => {
    if (!process.stdin.isTTY) {          // entrée redirigée (ex. docker exec sans terminal)
      process.stdout.write(label);
      return nextLine().then((l) => { process.stdout.write("\n"); resolve(l ?? ""); });
    }
    process.stdout.write(label);
    process.stdin.setRawMode(true);
    process.stdin.resume();
    process.stdin.setEncoding("utf8");
    let value = "";
    const onData = (ch) => {
      for (const c of ch) {
        if (c === "\u0003") { process.stdout.write("\n"); process.exit(130); }          // Ctrl+C
        if (c === "\r" || c === "\n") {
          process.stdin.setRawMode(false); process.stdin.pause(); process.stdin.off("data", onData);
          process.stdout.write("\n"); return resolve(value);
        }
        if (c === "\u007f" || c === "\b") value = value.slice(0, -1);
        else if (c >= " ") value += c;
      }
    };
    process.stdin.on("data", onData);
  });
}

let password = process.env.ADMIN_PASSWORD;
if (!password) {
  password = await askHidden("Mot de passe (14 caractères min., majuscule, minuscule, chiffre) : ");
  const again = await askHidden("Confirmez le mot de passe : ");
  if (again !== password) { console.error("Les deux mots de passe ne correspondent pas."); process.exit(1); }
}
if (password.length < 14 || !/[a-z]/.test(password) || !/[A-Z]/.test(password) || !/\d/.test(password)) {
  console.error("Mot de passe trop faible : 14 caractères minimum avec majuscule, minuscule et chiffre.");
  process.exit(1);
}

const ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
function base32(buf) {
  let bits = 0, value = 0, out = "";
  for (const b of buf) { value = (value << 8) | b; bits += 8; while (bits >= 5) { out += ALPHABET[(value >>> (bits - 5)) & 31]; bits -= 5; } }
  if (bits > 0) out += ALPHABET[(value << (5 - bits)) & 31];
  return out;
}
const secret = base32(randomBytes(20));

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  await client.query("INSERT INTO admins (email, password_hash, totp_secret) VALUES ($1,$2,$3)", [email, await bcrypt.hash(password, 12), secret]);
  const uri = `otpauth://totp/E-FACT%20Admin:${encodeURIComponent(email)}?secret=${secret}&issuer=E-FACT%20Admin&algorithm=SHA1&digits=6&period=30`;
  console.log(`\nAdministrateur créé : ${email}\n`);
  console.log("Double authentification — dans Google Authenticator / Authy / 1Password :");
  console.log("  « Saisir une clé de configuration » puis entrez cette clé (type : basé sur le temps) :\n");
  console.log(`  ${secret.match(/.{1,4}/g).join(" ")}\n`);
  console.log(`  ou ouvrez ce lien sur le téléphone : ${uri}\n`);
  console.log("Notez cette clé en lieu sûr : elle ne sera plus jamais affichée.");
  console.log("Connexion : /admin/connexion");
} catch (e) {
  console.error(e.code === "23505" ? "Cet administrateur existe déjà." : e.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
