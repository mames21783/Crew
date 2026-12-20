import "server-only";
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";

// Builds the signed PDF: the document, the signatures, and a signing record.
// Uses the PDF standard fonts, which cover Spanish letters (á, ñ, ¿, ¡...).

export type PdfParagraph = { lead?: string; text: string; initials?: { initials: string; label: string } | null };
export type PdfSigner = { label: string; name: string; title?: string; signedAt: string; png: string; waiting?: string };
export type PdfEvent = { at: string; who: string; what: string; ip: string; device: string };

export type PdfInput = {
  title: string;
  intro: string;
  paragraphs: PdfParagraph[];
  closing?: string;
  signers: PdfSigner[];
  record: { heading: string; rows: [string, string][]; eventsHeading: string; events: PdfEvent[]; note: string };
  appendix?: { heading: string; title: string; intro: string; paragraphs: PdfParagraph[]; closing?: string };
  footer: string;
};

const W = 612;
const H = 792;
const M = 54;
const INK = rgb(0.1, 0.12, 0.11);
const MUTED = rgb(0.4, 0.43, 0.42);
const BRAND = rgb(0.055, 0.486, 0.353);

/** Swap characters the standard PDF fonts can't draw for close ones. */
function safe(text: string): string {
  return text
    .replace(/[→⇒]/g, "->")
    .replace(/[✓✔]/g, "v")
    .replace(/[\u2010-\u2012]/g, "-")
    .replace(/\u00a0|\u202f/g, " ")
    // Anything outside Latin-1 and the few extra WinAnsi characters becomes "?".
    .replace(/[^\x20-\x7e\xa0-\xff\u2013\u2014\u2018\u2019\u201c\u201d\u2022\u2026\u20ac\n]/g, "?");
}

function wrap(text: string, font: PDFFont, size: number, width: number, firstIndent = 0): string[] {
  const out: string[] = [];
  for (const para of safe(text).split("\n")) {
    let line = "";
    let limit = width - firstIndent;
    for (const word of para.split(/\s+/).filter(Boolean)) {
      const next = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= limit || !line) {
        line = next;
      } else {
        out.push(line);
        line = word;
        limit = width;
      }
    }
    out.push(line);
  }
  return out;
}

export async function buildSignedPdf(input: PdfInput): Promise<Uint8Array> {
  const pdf = await PDFDocument.create();
  pdf.setTitle(safe(input.title));
  pdf.setProducer("Cuadrix");
  pdf.setCreator("Cuadrix");
  const regular = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const italic = await pdf.embedFont(StandardFonts.TimesRomanItalic);

  let page: PDFPage = pdf.addPage([W, H]);
  let y = H - M;
  const pages: PDFPage[] = [page];
  const newPage = () => { page = pdf.addPage([W, H]); pages.push(page); y = H - M; };
  const need = (h: number) => { if (y - h < M + 24) newPage(); };

  const text = (t: string, opts: { font?: PDFFont; size?: number; color?: ReturnType<typeof rgb>; x?: number; width?: number; gap?: number } = {}) => {
    const font = opts.font ?? regular;
    const size = opts.size ?? 10.5;
    const x = opts.x ?? M;
    const lh = size * 1.35;
    for (const line of wrap(t, font, size, opts.width ?? W - 2 * M - (x - M))) {
      need(lh);
      page.drawText(line, { x, y: y - size, size, font, color: opts.color ?? INK });
      y -= lh;
    }
    y -= opts.gap ?? 6;
  };

  const paragraph = (p: PdfParagraph) => {
    const size = 10.5;
    const lh = size * 1.35;
    const boxW = p.initials ? 74 : 0;
    const width = W - 2 * M - boxW;
    const leadText = p.lead ? `${safe(p.lead)} ` : "";
    const leadW = leadText ? bold.widthOfTextAtSize(leadText, size) + 1.5 : 0;
    const lines = wrap(p.text, regular, size, width, leadW);
    need(Math.max(lh * Math.min(lines.length, 3), p.initials ? 34 : 0));
    const top = y;
    lines.forEach((line, i) => {
      need(lh);
      if (i === 0 && leadText) page.drawText(leadText, { x: M, y: y - size, size, font: bold, color: INK });
      page.drawText(line, { x: M + (i === 0 ? leadW : 0), y: y - size, size, font: regular, color: INK });
      y -= lh;
    });
    if (p.initials) {
      const bx = W - M - 64;
      const by = Math.min(top, H - M) - 30;
      page.drawRectangle({ x: bx, y: by, width: 64, height: 28, borderColor: BRAND, borderWidth: 1 });
      page.drawText(safe(p.initials.initials), { x: bx + 6, y: by + 11, size: 13, font: italic, color: INK });
      page.drawText(safe(p.initials.label), { x: bx + 2, y: by - 9, size: 6.5, font: regular, color: MUTED });
      y = Math.min(y, by - 12);
    }
    y -= 5;
  };

  const document = (title: string, intro: string, paragraphs: PdfParagraph[], closing?: string) => {
    text(title, { font: bold, size: 17, gap: 10 });
    text(intro, { gap: 10 });
    paragraphs.forEach(paragraph);
    if (closing) text(closing, { color: MUTED, size: 9.5, gap: 10 });
  };

  document(input.title, input.intro, input.paragraphs, input.closing);

  // Signatures, side by side.
  need(130);
  y -= 6;
  const colW = (W - 2 * M - 20) / 2;
  const top = y;
  let lowest = y;
  for (const [i, s] of input.signers.entries()) {
    const x = M + i * (colW + 20);
    let cy = top;
    page.drawText(safe(s.label), { x, y: cy - 9, size: 9, font: bold, color: MUTED });
    cy -= 16;
    if (s.png) {
      const img = await pdf.embedPng(Buffer.from(s.png.split(",")[1], "base64"));
      const scale = Math.min(colW / img.width, 50 / img.height);
      page.drawImage(img, { x, y: cy - img.height * scale, width: img.width * scale, height: img.height * scale });
      cy -= 52;
    } else if (s.signedAt) {
      page.drawText(safe(s.name), { x, y: cy - 30, size: 22, font: italic, color: INK });
      cy -= 52;
    } else {
      cy -= 52;
    }
    page.drawLine({ start: { x, y: cy }, end: { x: x + colW, y: cy }, thickness: 0.7, color: MUTED });
    cy -= 4;
    for (const line of [s.name, s.title ?? "", s.signedAt ? s.signedAt : s.waiting ?? ""].filter(Boolean)) {
      for (const l of wrap(line, regular, 9, colW)) {
        page.drawText(l, { x, y: cy - 9, size: 9, font: regular, color: INK });
        cy -= 12;
      }
    }
    lowest = Math.min(lowest, cy);
  }
  y = lowest - 10;

  // Signing record, on its own page.
  newPage();
  text(input.record.heading, { font: bold, size: 15, gap: 8 });
  for (const [k, v] of input.record.rows) {
    const kw = 130;
    const lines = wrap(v, regular, 9.5, W - 2 * M - kw);
    need(13 * lines.length);
    page.drawText(safe(k), { x: M, y: y - 9.5, size: 9.5, font: bold, color: MUTED });
    lines.forEach((l) => { page.drawText(l, { x: M + kw, y: y - 9.5, size: 9.5, font: regular, color: INK }); y -= 13; });
    y -= 3;
  }
  y -= 8;
  text(input.record.eventsHeading, { font: bold, size: 11, gap: 4 });
  for (const e of input.record.events) {
    text(`${e.at} - ${e.who}: ${e.what}`, { size: 9.5, gap: 0 });
    text(`IP ${e.ip || "?"} · ${e.device}`, { size: 8.5, color: MUTED, x: M + 12, gap: 5 });
  }
  y -= 6;
  text(input.record.note, { size: 8.5, color: MUTED });

  if (input.appendix) {
    newPage();
    text(input.appendix.heading, { size: 9, color: MUTED, gap: 8 });
    document(input.appendix.title, input.appendix.intro, input.appendix.paragraphs, input.appendix.closing);
  }

  pages.forEach((p, i) => {
    p.drawText(safe(`${input.footer} · ${i + 1}/${pages.length}`), { x: M, y: 28, size: 7.5, font: regular, color: MUTED });
  });
  return pdf.save();
}
