import "server-only";
import PDFDocument from "pdfkit";
import { fmtDate, fmtPhone } from "./format";
import { METHOD_LABEL, STATUS_LABEL, type InvoiceRow, type ItemRow, type PaymentRow, type ShopRow } from "./types";

const BRAND = "#344d59", INK = "#24343b", MUTED = "#5f6e75", LINE = "#e5eaec", SURFACE = "#f5f7f7";
const nf = new Intl.NumberFormat("fr-FR");
// Les polices PDF standard n'ont pas l'espace fine insécable : on utilise l'espace insécable classique.
const m = (n: number) => `${nf.format(n).replace(/[  ]/g, " ")} FCFA`;

/** Écoute le flux du document ; `finish()` clôt le PDF et renvoie le contenu. */
function collect(doc: PDFKit.PDFDocument): () => Promise<Buffer> {
  const chunks: Buffer[] = [];
  const result = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (c) => chunks.push(c));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });
  return () => { doc.end(); return result; };
}
const logoBuffer = (logo: string | null) => {
  const mm = logo?.match(/^data:image\/(png|jpeg);base64,(.+)$/);
  return mm ? Buffer.from(mm[2], "base64") : null;
};

function header(doc: PDFKit.PDFDocument, shop: ShopRow, title: string, number: string) {
  const L = 48;
  const img = logoBuffer(shop.logo);
  let x = L;
  try { if (img) { doc.image(img, L, 44, { fit: [44, 44] }); x = L + 56; } } catch { /* logo illisible : ignoré */ }
  if (x === L) {
    doc.roundedRect(L, 44, 44, 44, 10).fill(BRAND);
    doc.fillColor("#fff").font("Helvetica-Bold").fontSize(18).text(shop.name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "EF", L, 58, { width: 44, align: "center" });
    x = L + 56;
  }
  doc.fillColor(INK).font("Helvetica-Bold").fontSize(16).text(shop.name, x, 48, { width: 270 });
  doc.fillColor(MUTED).font("Helvetica").fontSize(9.5)
    .text([shop.address, fmtPhone(shop.phone), shop.email].filter(Boolean).join("  ·  "), x, doc.y + 2, { width: 270 });
  doc.fillColor(BRAND).font("Helvetica-Bold").fontSize(22).text(title, 330, 46, { width: 217, align: "right", characterSpacing: 1.5 });
  doc.fillColor(MUTED).font("Helvetica").fontSize(11).text(number, 330, 74, { width: 217, align: "right" });
  doc.moveTo(L, 108).lineTo(547, 108).strokeColor(LINE).lineWidth(1).stroke();
}

export async function invoicePdf(args: { shop: ShopRow; invoice: InvoiceRow & { cancelled_at?: string | null }; items: ItemRow[] }) {
  const { shop, invoice: inv, items } = args;
  const doc = new PDFDocument({ size: "A4", margin: 48, info: { Title: `Facture ${inv.number}`, Author: shop.name, Producer: "E-FACT" } });
  const finish = collect(doc);
  header(doc, shop, "FACTURE", inv.number);

  // Parties
  const y0 = 128;
  const col = (x: number, label: string, name: string, lines: string[]) => {
    doc.fillColor(MUTED).font("Helvetica-Bold").fontSize(8).text(label, x, y0, { characterSpacing: 1 });
    doc.fillColor(INK).font("Helvetica-Bold").fontSize(11.5).text(name, x, y0 + 14, { width: 150 });
    doc.fillColor(MUTED).font("Helvetica").fontSize(9.5).text(lines.filter(Boolean).join("\n"), x, doc.y + 2, { width: 150 });
  };
  col(48, "ÉMETTEUR", shop.name, [shop.address ?? "", fmtPhone(shop.phone)]);
  col(215, "FACTURÉ À", inv.client_name, [inv.client_address ?? "", fmtPhone(inv.client_phone)]);
  col(382, "DATE", fmtDate(inv.issue_date), inv.due_date ? [`Échéance : ${fmtDate(inv.due_date)}`] : []);

  // Table
  let y = 215;
  doc.roundedRect(48, y, 499, 26, 5).fill(SURFACE);
  doc.fillColor(MUTED).font("Helvetica-Bold").fontSize(8.5);
  doc.text("DÉSIGNATION", 60, y + 9, { characterSpacing: .6 });
  doc.text("QTÉ", 300, y + 9, { width: 40, align: "center" });
  doc.text("PRIX UNITAIRE", 345, y + 9, { width: 90, align: "right" });
  doc.text("TOTAL", 440, y + 9, { width: 98, align: "right" });
  y += 34;
  for (const it of items) {
    if (y > 690) { doc.addPage(); y = 60; }
    doc.fillColor(INK).font("Helvetica-Bold").fontSize(10.5).text(it.name, 60, y, { width: 230 });
    const h = doc.y;
    doc.font("Helvetica").text(String(it.qty), 300, y, { width: 40, align: "center" });
    doc.fillColor(MUTED).text(m(it.unit_price), 345, y, { width: 90, align: "right" });
    doc.fillColor(INK).font("Helvetica-Bold").text(m(it.line_total), 440, y, { width: 98, align: "right" });
    y = Math.max(h, y + 14) + 10;
    doc.moveTo(48, y - 5).lineTo(547, y - 5).strokeColor(LINE).lineWidth(.6).stroke();
  }

  // Totaux
  if (y > 620) { doc.addPage(); y = 60; }
  y += 8;
  const row = (label: string, v: string, color = MUTED, bold = false) => {
    doc.fillColor(color).font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(10.5).text(label, 330, y, { width: 120 });
    doc.text(v, 440, y, { width: 98, align: "right" });
    y += 20;
  };
  row("Sous-total", m(inv.subtotal), MUTED);
  if (inv.discount > 0) row("Remise", `- ${m(inv.discount)}`, MUTED);
  doc.roundedRect(325, y, 222, 34, 6).fill(BRAND);
  doc.fillColor("#fff").font("Helvetica-Bold").fontSize(9).text("TOTAL À PAYER", 337, y + 13, { characterSpacing: .6 });
  doc.fontSize(13).text(m(inv.total), 410, y + 10, { width: 128, align: "right" });
  y += 48;
  if (inv.paid > 0) {
    row("Déjà payé", m(inv.paid), "#23866b");
    row("Reste à payer", m(Math.max(0, inv.total - inv.paid)), INK, true);
  }
  if (inv.status === "cancelled") {
    doc.fillColor("#c65c5c").font("Helvetica-Bold").fontSize(11).text(`${STATUS_LABEL.cancelled.toUpperCase()}`, 330, y + 4, { width: 217, align: "right" });
    y += 24;
  }
  if (inv.note) {
    y += 10;
    const h = doc.heightOfString(inv.note, { width: 465 }) + 36;
    doc.roundedRect(48, y, 499, h, 6).fill(SURFACE);
    doc.fillColor(MUTED).font("Helvetica-Bold").fontSize(8).text("NOTE", 62, y + 10, { characterSpacing: 1 });
    doc.fillColor(INK).font("Helvetica").fontSize(10).text(inv.note, 62, y + 23, { width: 465 });
  }
  doc.fillColor(MUTED).font("Helvetica").fontSize(8.5)
    .text(`${shop.name}  ·  ${fmtPhone(shop.phone)}  ·  Document généré avec E-FACT`, 48, 790, { width: 499, align: "center", lineBreak: false });
  return finish();
}

export async function receiptPdf(args: { shop: ShopRow; invoice: InvoiceRow; payment: PaymentRow }) {
  const { shop, invoice: inv, payment: p } = args;
  const doc = new PDFDocument({ size: "A5", margin: 40, info: { Title: `Reçu ${p.receipt_number}`, Author: shop.name, Producer: "E-FACT" } });
  const finish = collect(doc);
  const W = doc.page.width;
  doc.fillColor(INK).font("Helvetica-Bold").fontSize(15).text(shop.name, 40, 40, { width: W - 80 });
  doc.fillColor(MUTED).font("Helvetica").fontSize(9).text([shop.address, fmtPhone(shop.phone)].filter(Boolean).join("  ·  "), { width: W - 80 });
  doc.fillColor(BRAND).font("Helvetica-Bold").fontSize(20).text("REÇU DE PAIEMENT", 40, 100, { characterSpacing: 1 });
  doc.fillColor(MUTED).font("Helvetica").fontSize(10.5).text(`${p.receipt_number}  ·  ${fmtDate(p.paid_on)}`, 40, 126);
  doc.roundedRect(40, 156, W - 80, 70, 8).fill(SURFACE);
  doc.fillColor(MUTED).font("Helvetica-Bold").fontSize(8.5).text("MONTANT REÇU", 56, 170, { characterSpacing: 1 });
  doc.fillColor(BRAND).fontSize(24).text(m(p.amount), 56, 186);
  let y = 248;
  const line = (k: string, v: string) => {
    doc.fillColor(MUTED).font("Helvetica").fontSize(10.5).text(k, 40, y, { width: 120 });
    doc.fillColor(INK).font("Helvetica-Bold").text(v, 170, y, { width: W - 210 });
    y += 24;
  };
  line("Reçu de", inv.client_name);
  line("Pour la facture", inv.number);
  line("Mode de paiement", METHOD_LABEL[p.method]);
  if (p.reference) line("Référence", p.reference);
  line("Total facture", m(inv.total));
  line("Total payé à ce jour", m(inv.paid));
  line("Reste à payer", inv.balance > 0 ? m(inv.balance) : "Soldée");
  doc.fillColor(MUTED).font("Helvetica").fontSize(8.5).text("Merci pour votre confiance. Document généré avec E-FACT.", 40, doc.page.height - 56, { width: W - 80, align: "center", lineBreak: false });
  return finish();
}
