
import "server-only";
import PDFDocument from "pdfkit";
import { fmtDate, fmtPhone, itemLabel } from "./format";
import {
  METHOD_LABEL,
  STATUS_LABEL,
  type InvoiceRow,
  type ItemRow,
  type PaymentRow,
  type ShopRow,
} from "./types";
import { readable } from "./brand";

const INK = "#24343b";
const MUTED = "#5f6e75";
const LINE = "#e5eaec";
const SURFACE = "#f5f7f7";

const brand = (shop: ShopRow) => readable(shop.brand_color);
const nf = new Intl.NumberFormat("fr-FR");

const m = (n: number) =>
  `${nf.format(n).replace(/[  ]/g, " ")} FCFA`;

// Dimensions et espaces de la facture A4
const A4 = {
  width: 595.28,
  height: 841.89,
  left: 48,
  right: 547,
  contentBottom: 770,
  footerLine: 790,
  footerText: 800,
};

// Dimensions du reçu A5
const A5 = {
  left: 40,
  right: 380,
  footerTop: 785,
};

/* -------------------------------------------------------------------------- */
/*                                PDF HELPERS                                 */
/* -------------------------------------------------------------------------- */

/**
 * Collecte les morceaux du flux PDF et renvoie le Buffer final.
 */
function collect(doc: PDFKit.PDFDocument): () => Promise<Buffer> {
  const chunks: Buffer[] = [];

  const result = new Promise<Buffer>((resolve, reject) => {
    doc.on("data", (chunk: Buffer) => chunks.push(chunk));
    doc.on("end", () => resolve(Buffer.concat(chunks)));
    doc.on("error", reject);
  });

  return () => {
    doc.end();
    return result;
  };
}

/**
 * Convertit le logo Base64 en Buffer.
 */
const logoBuffer = (logo: string | null) => {
  const match = logo?.match(/^data:image\/(png|jpeg);base64,(.+)$/);
  return match ? Buffer.from(match[2], "base64") : null;
};

/**
 * Mesure la hauteur d'un texte avec la police et la largeur indiquées.
 */
function measureText(
  doc: PDFKit.PDFDocument,
  value: string,
  options: {
    font?: string;
    fontSize?: number;
    width: number;
    lineGap?: number;
  },
): number {
  doc.font(options.font ?? "Helvetica");
  doc.fontSize(options.fontSize ?? 10);

  return doc.heightOfString(value || " ", {
    width: options.width,
    lineGap: options.lineGap ?? 0,
  });
}

/**
 * Dessine le pied de page.
 */
function drawFooter(
  doc: PDFKit.PDFDocument,
  shop: ShopRow,
  pageWidth: number,
) {
  const left = A4.left;
  const width = pageWidth - left * 2;

  doc
    .moveTo(left, A4.footerLine)
    .lineTo(pageWidth - left, A4.footerLine)
    .strokeColor(LINE)
    .lineWidth(0.7)
    .stroke();

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(8)
    .text(
      `${shop.name}  ·  ${fmtPhone(shop.phone)}  ·  Document généré avec E-FACT`,
      left,
      A4.footerText,
      {
        width,
        align: "center",
        lineBreak: false,
        ellipsis: true,
      },
    );
}

/* -------------------------------------------------------------------------- */
/*                              INVOICE HEADER                               */
/* -------------------------------------------------------------------------- */

function header(
  doc: PDFKit.PDFDocument,
  shop: ShopRow,
  title: string,
  number: string,
) {
  const L = A4.left;
  const img = logoBuffer(shop.logo);
  let x = L;

  try {
    if (img) {
      doc.image(img, L, 44, { fit: [44, 44] });
      x = L + 56;
    }
  } catch {
    // Logo illisible : on utilise le logo de remplacement.
  }

  if (x === L) {
    doc.roundedRect(L, 44, 44, 44, 10).fill(brand(shop));

    doc
      .fillColor("#ffffff")
      .font("Helvetica-Bold")
      .fontSize(18)
      .text(
        shop.name.replace(/[^\p{L}\p{N}]/gu, "").slice(0, 2).toUpperCase() || "EF",
        L,
        58,
        { width: 44, align: "center", lineBreak: false },
      );

    x = L + 56;
  }

  doc
    .fillColor(INK)
    .font("Helvetica-Bold")
    .fontSize(16)
    .text(shop.name, x, 48, {
      width: 270,
      lineBreak: false,
      ellipsis: true,
    });

  const shopDetails = [
    shop.address,
    fmtPhone(shop.phone),
    shop.email,
  ]
    .filter(Boolean)
    .join("  ·  ");

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(9.5)
    .text(shopDetails, x, 72, {
      width: 270,
      lineBreak: false,
      ellipsis: true,
    });

  doc
    .fillColor(brand(shop))
    .font("Helvetica-Bold")
    .fontSize(22)
    .text(title, 330, 46, {
      width: 217,
      align: "right",
      characterSpacing: 1.5,
      lineBreak: false,
    });

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(11)
    .text(number, 330, 74, {
      width: 217,
      align: "right",
      lineBreak: false,
    });

  doc
    .moveTo(L, 108)
    .lineTo(A4.right, 108)
    .strokeColor(LINE)
    .lineWidth(1)
    .stroke();
}

/**
 * En-tête des pages suivantes.
 */
function continuationHeader(
  doc: PDFKit.PDFDocument,
  shop: ShopRow,
  number: string,
  pageNumber: number,
) {
  doc
    .fillColor(INK)
    .font("Helvetica-Bold")
    .fontSize(13)
    .text(shop.name, 48, 42, {
      width: 240,
      lineBreak: false,
      ellipsis: true,
    });

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(9)
    .text(`FACTURE ${number} · Suite ${pageNumber}`, 300, 44, {
      width: 247,
      align: "right",
      lineBreak: false,
    });

  doc
    .moveTo(48, 76)
    .lineTo(547, 76)
    .strokeColor(LINE)
    .lineWidth(1)
    .stroke();
}

/* -------------------------------------------------------------------------- */
/*                              INVOICE PARTIES                              */
/* -------------------------------------------------------------------------- */

function drawParties(
  doc: PDFKit.PDFDocument,
  shop: ShopRow,
  inv: InvoiceRow,
) {
  const y0 = 128;

  const columns = [
    {
      x: 48,
      label: "ÉMETTEUR",
      name: shop.name,
      lines: [shop.address ?? "", fmtPhone(shop.phone)],
    },
    {
      x: 215,
      label: "FACTURÉ À",
      name: inv.client_name,
      lines: [inv.client_address ?? "", fmtPhone(inv.client_phone)],
    },
    {
      x: 382,
      label: "DATE",
      name: fmtDate(inv.issue_date),
      lines: inv.due_date
        ? [`Échéance : ${fmtDate(inv.due_date)}`]
        : [],
    },
  ];

  for (const column of columns) {
    doc
      .fillColor(MUTED)
      .font("Helvetica-Bold")
      .fontSize(8)
      .text(column.label, column.x, y0, {
        characterSpacing: 1,
        lineBreak: false,
      });

    doc
      .fillColor(INK)
      .font("Helvetica-Bold")
      .fontSize(11.5)
      .text(column.name, column.x, y0 + 14, {
        width: 150,
        lineBreak: false,
        ellipsis: true,
      });

    const details = column.lines.filter(Boolean).join("\n");

    if (details) {
      doc
        .fillColor(MUTED)
        .font("Helvetica")
        .fontSize(9.5)
        .text(details, column.x, y0 + 31, {
          width: 150,
        });
    }
  }
}

/* -------------------------------------------------------------------------- */
/*                              INVOICE TABLE                                */
/* -------------------------------------------------------------------------- */

function drawTableHeader(doc: PDFKit.PDFDocument, y: number): number {
  doc.roundedRect(48, y, 499, 26, 5).fill(SURFACE);

  doc.fillColor(MUTED).font("Helvetica-Bold").fontSize(8.5);

  doc.text("DÉSIGNATION", 60, y + 9, {
    characterSpacing: 0.6,
    lineBreak: false,
  });

  doc.text("QTÉ", 300, y + 9, {
    width: 40,
    align: "center",
    lineBreak: false,
  });

  doc.text("PRIX UNITAIRE", 345, y + 9, {
    width: 90,
    align: "right",
    lineBreak: false,
  });

  doc.text("TOTAL", 440, y + 9, {
    width: 98,
    align: "right",
    lineBreak: false,
  });

  return y + 34;
}

/**
 * Calcule la hauteur réelle de chaque article.
 * Cela permet de prévoir les sauts de page avant le dessin.
 */
function getItemHeight(
  doc: PDFKit.PDFDocument,
  item: ItemRow,
): number {
  const label = itemLabel(item.name, item.entry_date);

  const textHeight = measureText(doc, label, {
    font: "Helvetica-Bold",
    fontSize: 10.5,
    width: 230,
  });

  return Math.max(24, textHeight + 10);
}

/**
 * Dessine une ligne d'article.
 */
function drawItem(
  doc: PDFKit.PDFDocument,
  item: ItemRow,
  y: number,
  rowHeight: number,
) {
  const label = itemLabel(item.name, item.entry_date);

  doc
    .fillColor(INK)
    .font("Helvetica-Bold")
    .fontSize(10.5)
    .text(label, 60, y, {
      width: 230,
    });

  doc
    .fillColor(INK)
    .font("Helvetica")
    .fontSize(10)
    .text(String(item.qty), 300, y, {
      width: 40,
      align: "center",
      lineBreak: false,
    });

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(10)
    .text(m(item.unit_price), 345, y, {
      width: 90,
      align: "right",
      lineBreak: false,
    });

  doc
    .fillColor(INK)
    .font("Helvetica-Bold")
    .fontSize(10)
    .text(m(item.line_total), 440, y, {
      width: 98,
      align: "right",
      lineBreak: false,
    });

  const separatorY = y + rowHeight - 5;

  doc
    .moveTo(48, separatorY)
    .lineTo(547, separatorY)
    .strokeColor(LINE)
    .lineWidth(0.6)
    .stroke();
}

/* -------------------------------------------------------------------------- */
/*                              INVOICE TOTALS                               */
/* -------------------------------------------------------------------------- */

/**
 * Calcule la hauteur nécessaire pour les totaux et la note.
 */
function getTotalsHeight(
  doc: PDFKit.PDFDocument,
  inv: InvoiceRow,
): number {
  let height = 8;

  height += 20; // Sous-total

  if (inv.discount > 0) {
    height += 20;
  }

  height += 48; // Bloc total

  if (inv.paid > 0) {
    height += 40; // Déjà payé + reste à payer
  }

  if (inv.status === "cancelled") {
    height += 24;
  }

  if (inv.note) {
    const noteHeight = measureText(doc, inv.note, {
      font: "Helvetica",
      fontSize: 10,
      width: 465,
    });

    height += 10 + noteHeight + 36;
  }

  return height;
}

/**
 * Dessine les totaux et les éventuelles notes.
 */
function drawTotals(
  doc: PDFKit.PDFDocument,
  shop: ShopRow,
  inv: InvoiceRow,
  startY: number,
): number {
  let y = startY + 8;

  const row = (
    label: string,
    value: string,
    color = MUTED,
    bold = false,
  ) => {
    doc
      .fillColor(color)
      .font(bold ? "Helvetica-Bold" : "Helvetica")
      .fontSize(10.5)
      .text(label, 330, y, {
        width: 120,
        lineBreak: false,
      });

    doc.text(value, 440, y, {
      width: 98,
      align: "right",
      lineBreak: false,
    });

    y += 20;
  };

  row("Sous-total", m(inv.subtotal));

  if (inv.discount > 0) {
    row("Remise", `- ${m(inv.discount)}`);
  }

  doc.roundedRect(325, y, 222, 34, 6).fill(brand(shop));

  doc
    .fillColor("#ffffff")
    .font("Helvetica-Bold")
    .fontSize(9)
    .text("TOTAL À PAYER", 337, y + 13, {
      characterSpacing: 0.6,
      lineBreak: false,
    });

  doc
    .font("Helvetica-Bold")
    .fontSize(13)
    .text(m(inv.total), 410, y + 10, {
      width: 128,
      align: "right",
      lineBreak: false,
    });

  y += 48;

  if (inv.paid > 0) {
    row("Déjà payé", m(inv.paid), "#23866b");

    row(
      "Reste à payer",
      m(Math.max(0, inv.total - inv.paid)),
      INK,
      true,
    );
  }

  if (inv.status === "cancelled") {
    doc
      .fillColor("#c65c5c")
      .font("Helvetica-Bold")
      .fontSize(11)
      .text(STATUS_LABEL.cancelled.toUpperCase(), 330, y + 4, {
        width: 217,
        align: "right",
        lineBreak: false,
      });

    y += 24;
  }

  if (inv.note) {
    y += 10;

    const noteHeight = measureText(doc, inv.note, {
      font: "Helvetica",
      fontSize: 10,
      width: 465,
    });

    const boxHeight = noteHeight + 36;

    doc.roundedRect(48, y, 499, boxHeight, 6).fill(SURFACE);

    doc
      .fillColor(MUTED)
      .font("Helvetica-Bold")
      .fontSize(8)
      .text("NOTE", 62, y + 10, {
        characterSpacing: 1,
        lineBreak: false,
      });

    doc
      .fillColor(INK)
      .font("Helvetica")
      .fontSize(10)
      .text(inv.note, 62, y + 23, {
        width: 465,
      });

    y += boxHeight;
  }

  return y;
}

/* -------------------------------------------------------------------------- */
/*                            INVOICE PAGINATION                             */
/* -------------------------------------------------------------------------- */

type InvoicePage = {
  start: number;
  end: number;
  totals: boolean;
};

/**
 * Organise les articles en pages.
 *
 * Les totaux sont réservés sur la dernière page.
 * On évite ainsi de créer une page supplémentaire uniquement
 * pour afficher les totaux et le pied de page.
 */
function paginateInvoice(
  doc: PDFKit.PDFDocument,
  items: ItemRow[],
  inv: InvoiceRow,
): InvoicePage[] {
  const heights = items.map((item) => getItemHeight(doc, item));
  const totalsHeight = getTotalsHeight(doc, inv);

  const pages: InvoicePage[] = [];

  let index = 0;
  let pageIndex = 0;

  while (index < items.length) {
    const startY = pageIndex === 0 ? 249 : 159;
    const available = A4.contentBottom - startY;
    const remaining = items.length - index;

    let usedWithTotals = 0;
    let fitWithTotals = 0;

    // Cherche combien d'articles peuvent tenir avec les totaux.
    for (let i = index; i < items.length; i++) {
      usedWithTotals += heights[i];

      if (usedWithTotals + totalsHeight > available) {
        break;
      }

      fitWithTotals++;
    }

    // Tout tient sur cette page : dernière page.
    if (fitWithTotals === remaining) {
      pages.push({
        start: index,
        end: items.length,
        totals: true,
      });

      break;
    }

    // Sinon, on remplit la page sans les totaux.
    let usedWithoutTotals = 0;
    let fitWithoutTotals = 0;

    for (let i = index; i < items.length; i++) {
      if (usedWithoutTotals + heights[i] > available) {
        break;
      }

      usedWithoutTotals += heights[i];
      fitWithoutTotals++;
    }

    // On garde au moins un article pour la page suivante
    // afin de réserver de la place aux totaux.
    let count = Math.min(fitWithoutTotals, remaining - 1);

    // Cas exceptionnel : une ligne est plus haute que la zone.
    if (count === 0) {
      count = 1;
    }

    pages.push({
      start: index,
      end: index + count,
      totals: false,
    });

    index += count;
    pageIndex++;
  }

  return pages;
}

/* -------------------------------------------------------------------------- */
/*                               INVOICE PDF                                 */
/* -------------------------------------------------------------------------- */

export async function invoicePdf(args: {
  shop: ShopRow;
  invoice: InvoiceRow & { cancelled_at?: string | null };
  items: ItemRow[];
}) {
  const { shop, invoice: inv, items } = args;

  const doc = new PDFDocument({
    size: "A4",
    margin: 0,
    info: {
      Title: `Facture ${inv.number}`,
      Author: shop.name,
      Producer: "E-FACT",
    },
  });

  const finish = collect(doc);

  // Première page
  header(doc, shop, "FACTURE", inv.number);
  drawParties(doc, shop, inv);

  const pages = paginateInvoice(doc, items, inv);

  // Même pour une facture sans article, on conserve une page.
  if (pages.length === 0) {
    pages.push({
      start: 0,
      end: 0,
      totals: true,
    });
  }

  for (let pageIndex = 0; pageIndex < pages.length; pageIndex++) {
    const page = pages[pageIndex];

    if (pageIndex > 0) {
      doc.addPage({
        size: "A4",
        margin: 0,
      });

      continuationHeader(
        doc,
        shop,
        inv.number,
        pageIndex + 1,
      );
    }

    let y = drawTableHeader(
      doc,
      pageIndex === 0 ? 215 : 125,
    );

    for (let i = page.start; i < page.end; i++) {
      const item = items[i];
      const height = getItemHeight(doc, item);

      drawItem(doc, item, y, height);

      y += height;
    }

    if (page.totals) {
      const totalsHeight = getTotalsHeight(doc, inv);

      // Sécurité supplémentaire : les totaux ne doivent
      // jamais chevaucher le pied de page.
      if (y + totalsHeight > A4.contentBottom) {
        doc.addPage({
          size: "A4",
          margin: 0,
        });

        continuationHeader(
          doc,
          shop,
          inv.number,
          pageIndex + 2,
        );

        y = drawTableHeader(doc, 125);
      }

      drawTotals(doc, shop, inv, y);
    }
  }

  // Pied de page sur chaque page réelle, jamais sur une page vide.
  const range = doc.bufferedPageRange();

  for (let i = range.start; i < range.start + range.count; i++) {
    doc.switchToPage(i);
    drawFooter(doc, shop, A4.width);
  }

  return finish();
}

/* -------------------------------------------------------------------------- */
/*                                RECEIPT PDF                                */
/* -------------------------------------------------------------------------- */

export async function receiptPdf(args: {
  shop: ShopRow;
  invoice: InvoiceRow;
  payment: PaymentRow;
}) {
  const { shop, invoice: inv, payment: p } = args;

  const doc = new PDFDocument({
    size: "A5",
    margin: 0,
    info: {
      Title: `Reçu ${p.receipt_number}`,
      Author: shop.name,
      Producer: "E-FACT",
    },
  });

  const finish = collect(doc);
  const W = doc.page.width;
  const contentWidth = W - 80;

  // Boutique
  doc
    .fillColor(INK)
    .font("Helvetica-Bold")
    .fontSize(15)
    .text(shop.name, 40, 40, {
      width: contentWidth,
      lineBreak: false,
      ellipsis: true,
    });

  const shopDetails = [
    shop.address,
    fmtPhone(shop.phone),
  ]
    .filter(Boolean)
    .join("  ·  ");

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(9)
    .text(shopDetails, 40, 62, {
      width: contentWidth,
      lineBreak: false,
      ellipsis: true,
    });

  // Titre
  doc
    .fillColor(brand(shop))
    .font("Helvetica-Bold")
    .fontSize(20)
    .text("REÇU DE PAIEMENT", 40, 100, {
      characterSpacing: 1,
      lineBreak: false,
    });

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(10.5)
    .text(`${p.receipt_number}  ·  ${fmtDate(p.paid_on)}`, 40, 126, {
      lineBreak: false,
    });

  // Montant
  doc.roundedRect(40, 156, W - 80, 70, 8).fill(SURFACE);

  doc
    .fillColor(MUTED)
    .font("Helvetica-Bold")
    .fontSize(8.5)
    .text("MONTANT REÇU", 56, 170, {
      characterSpacing: 1,
      lineBreak: false,
    });

  doc
    .fillColor(brand(shop))
    .font("Helvetica-Bold")
    .fontSize(24)
    .text(m(p.amount), 56, 186, {
      lineBreak: false,
      ellipsis: true,
    });

  // Informations du paiement
  let y = 248;

  const line = (label: string, value: string) => {
    const valueHeight = measureText(doc, value, {
      font: "Helvetica-Bold",
      fontSize: 10.5,
      width: W - 210,
    });

    const height = Math.max(24, valueHeight);

    doc
      .fillColor(MUTED)
      .font("Helvetica")
      .fontSize(10.5)
      .text(label, 40, y, {
        width: 120,
        lineBreak: false,
      });

    doc
      .fillColor(INK)
      .font("Helvetica-Bold")
      .fontSize(10.5)
      .text(value, 170, y, {
        width: W - 210,
      });

    y += height + 4;
  };

  line("Reçu de", inv.client_name);
  line("Pour la facture", inv.number);
  line("Mode de paiement", METHOD_LABEL[p.method]);

  if (p.reference) {
    line("Référence", p.reference);
  }

  line("Total facture", m(inv.total));
  line("Total payé à ce jour", m(inv.paid));

  line(
    "Reste à payer",
    inv.balance > 0 ? m(inv.balance) : "Soldée",
  );

  // Pied de page du reçu
  doc
    .moveTo(40, A5.footerTop)
    .lineTo(W - 40, A5.footerTop)
    .strokeColor(LINE)
    .lineWidth(0.7)
    .stroke();

  doc
    .fillColor(MUTED)
    .font("Helvetica")
    .fontSize(8.5)
    .text(
      "Merci pour votre confiance. Document généré avec E-FACT.",
      40,
      A5.footerTop + 12,
      {
        width: contentWidth,
        align: "center",
        lineBreak: false,
      },
    );

  return finish();
}
