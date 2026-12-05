// Applique db/schema.sql. Option --reset : supprime tout d'abord (développement uniquement).
import fs from "node:fs";
import path from "node:path";
import pg from "pg";
import { loadEnv } from "./env.mjs";

loadEnv();
const reset = process.argv.includes("--reset");
if (reset && process.env.NODE_ENV === "production") {
  console.error("Refus : --reset efface TOUTE la base et est interdit en production.");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  if (reset) {
    await client.query("DROP SCHEMA public CASCADE; CREATE SCHEMA public;");
    console.log("Base réinitialisée.");
  }
  const sql = fs.readFileSync(path.resolve("db/schema.sql"), "utf8");
  await client.query(sql);
  console.log("Schéma appliqué.");
} finally {
  await client.end();
}
