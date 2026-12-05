// Données de démonstration. Compte : 77 456 89 10 / demo1234
import bcrypt from "bcryptjs";
import pg from "pg";
import { loadEnv } from "./env.mjs";

loadEnv();
if (process.env.NODE_ENV === "production" && !process.argv.includes("--force")) {
  console.error("Refus : les données de démonstration ne doivent pas être créées en production.");
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

const PHONE = "774568910";
const day = (offset) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
};

try {
  await client.query("BEGIN");
  const existing = await client.query("SELECT id FROM users WHERE phone = $1", [PHONE]);
  if (existing.rowCount) {
    console.log("Le compte de démonstration existe déjà (77 456 89 10 / demo1234).");
    await client.query("ROLLBACK");
    process.exit(0);
  }

  const hash = await bcrypt.hash("demo1234", 10);
  const { rows: [user] } = await client.query(
    "INSERT INTO users (phone, password_hash) VALUES ($1, $2) RETURNING id", [PHONE, hash]);
  const { rows: [shop] } = await client.query(
    `INSERT INTO shops (user_id, name, owner_name, phone, address, due_days, default_note)
     VALUES ($1, 'Marché Diarra', 'Moussa Diarra', $2, '12, avenue Cheikh Anta Diop, Dakar', 7,
             'Paiement attendu sous 7 jours. Merci pour votre confiance.') RETURNING id`,
    [user.id, PHONE]);

  const clientsSeed = [
    ["Awa Diop", "772458109", "Ouakam, Dakar"],
    ["Boutique Ndeye", "769082241", "Médina, Dakar"],
    ["Mamadou Fall", "784551733", "Pikine, Dakar"],
    ["Chez Fatou", "776100472", "Grand Yoff, Dakar"],
    ["Ousmane Ba", "775330918", "Parcelles Assainies, Dakar"],
    ["Restaurant Teranga", "778814620", "Mermoz, Dakar"],
  ];
  const cid = {};
  for (const [name, phone, address] of clientsSeed) {
    const { rows: [c] } = await client.query(
      "INSERT INTO clients (shop_id, name, phone, address) VALUES ($1,$2,$3,$4) RETURNING id",
      [shop.id, name, phone, address]);
    cid[name] = c.id;
  }

  const productsSeed = [
    ["Riz parfumé 25 kg", 17500], ["Huile végétale 5 L", 6500], ["Sucre en poudre 1 kg", 800],
    ["Lait en poudre 400 g", 2200], ["Farine de blé 50 kg", 21000], ["Oignons 5 kg", 2500],
    ["Pâtes alimentaires 500 g", 600], ["Concentré de tomate 400 g", 900], ["Thé vert (boîte)", 1500],
    ["Eau minérale 1,5 L (pack de 6)", 1800], ["Savon de Marseille", 700], ["Mil local 10 kg", 5500],
  ];
  const price = {};
  for (const [name, p] of productsSeed) {
    await client.query("INSERT INTO products (shop_id, name, price) VALUES ($1,$2,$3)", [shop.id, name, p]);
    price[name] = p;
  }

  // [client, jours depuis aujourd'hui, échéance (jours depuis émission), remise, articles, paiements]
  const invoices = [
    ["Restaurant Teranga", -29, 7, 0, [["Riz parfumé 25 kg", 6], ["Huile végétale 5 L", 4], ["Oignons 5 kg", 10]], [[100, "bank"]]],
    ["Boutique Ndeye", -26, 7, 0, [["Sucre en poudre 1 kg", 40], ["Lait en poudre 400 g", 24]], [[100, "wave"]]],
    ["Awa Diop", -22, 7, 0, [["Riz parfumé 25 kg", 2], ["Thé vert (boîte)", 6]], [[100, "cash"]]],
    ["Ousmane Ba", -20, 7, 1000, [["Mil local 10 kg", 4], ["Savon de Marseille", 12]], [[100, "cash"]]],
    ["Chez Fatou", -17, 7, 0, [["Farine de blé 50 kg", 2], ["Huile végétale 5 L", 3]], [[100, "orange_money"]]],
    ["Mamadou Fall", -15, 7, 0, [["Pâtes alimentaires 500 g", 30], ["Concentré de tomate 400 g", 20]], [[100, "wave"]]],
    ["Boutique Ndeye", -13, 7, 0, [["Riz parfumé 25 kg", 4], ["Eau minérale 1,5 L (pack de 6)", 10]], [[100, "bank"]]],
    ["Awa Diop", -11, 7, 0, [["Oignons 5 kg", 6], ["Sucre en poudre 1 kg", 10]], [[100, "cash"]]],
    ["Restaurant Teranga", -9, 7, 2000, [["Riz parfumé 25 kg", 5], ["Farine de blé 50 kg", 1]], [[100, "bank"]]],
    ["Chez Fatou", -8, 7, 0, [["Riz parfumé 25 kg", 2], ["Pâtes alimentaires 500 g", 20], ["Concentré de tomate 400 g", 24]], [[20000 / 68000 * 100, "cash"]]], // en retard
    ["Ousmane Ba", -7, 7, 0, [["Mil local 10 kg", 2], ["Huile végétale 5 L", 3]], [[100, "wave"]]],
    ["Mamadou Fall", -2, 7, 0, [["Riz parfumé 25 kg", 1], ["Huile végétale 5 L", 4]], []],
    ["Boutique Ndeye", -2, 7, 0, [["Riz parfumé 25 kg", 5], ["Huile végétale 5 L", 5]], [[44000, "cash", true], [36000, "wave", true]]],
    ["Awa Diop", -1, 7, 0, [["Riz parfumé 25 kg", 2], ["Huile végétale 5 L", 3], ["Sucre en poudre 1 kg", 20], ["Lait en poudre 400 g", 5]], [[100, "wave"]]],
    ["Ousmane Ba", 0, 7, 0, [["Mil local 10 kg", 2], ["Thé vert (boîte)", 7], ["Savon de Marseille", 10]], [[100, "cash"]]],
  ];

  let seq = 1, rec = 1;
  const year = new Date().getFullYear();
  for (const [cname, off, dueDays, discount, items, pays] of invoices) {
    const lines = items.map(([n, q]) => ({ name: n, qty: q, unit: price[n], total: price[n] * q }));
    const subtotal = lines.reduce((s, l) => s + l.total, 0);
    const total = subtotal - discount;
    const c = clientsSeed.find((x) => x[0] === cname);
    const issue = day(off);
    const due = day(off + dueDays);
    const number = `FAC-${year}-${String(seq).padStart(3, "0")}`;
    seq++;
    const { rows: [inv] } = await client.query(
      `INSERT INTO invoices (shop_id, client_id, number, client_name, client_phone, client_address,
                             issue_date, due_date, note, subtotal, discount, total, created_at)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'Paiement attendu sous 7 jours. Merci pour votre confiance.',$9,$10,$11, $7::date + time '09:30')
       RETURNING id`,
      [shop.id, cid[cname], number, cname, c[1], c[2], issue, due, subtotal, discount, total]);
    let pos = 0;
    for (const l of lines) {
      await client.query(
        "INSERT INTO invoice_items (invoice_id, position, name, unit_price, qty, line_total) VALUES ($1,$2,$3,$4,$5,$6)",
        [inv.id, pos++, l.name, l.unit, l.qty, l.total]);
    }
    for (const [v, method, absolute] of pays) {
      const amount = absolute ? v : Math.round((total * v) / 100);
      const receipt = `REC-${year}-${String(rec++).padStart(3, "0")}`;
      await client.query(
        "INSERT INTO payments (invoice_id, amount, method, paid_on, receipt_number) VALUES ($1,$2,$3,$4,$5)",
        [inv.id, amount, method, day(Math.min(off + 1, 0)), receipt]);
    }
  }
  await client.query("UPDATE shops SET next_invoice_seq = $2, next_receipt_seq = $3 WHERE id = $1", [shop.id, seq, rec]);
  await client.query("COMMIT");
  console.log("Données de démonstration créées. Connexion : 77 456 89 10 / demo1234");
} catch (e) {
  await client.query("ROLLBACK");
  throw e;
} finally {
  await client.end();
}
