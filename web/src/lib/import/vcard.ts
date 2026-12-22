// Reads contacts exported from a phone, Google Contacts, iCloud or Jobber (.vcf)
// into a table with the same columns a spreadsheet would have.

const HEADERS = ["Name", "Company", "Mobile", "Phone", "Email", "Address", "Notes"];

function decodeQuotedPrintable(s: string): string {
  const bytes: number[] = [];
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "=" && /^[0-9A-F]{2}$/i.test(s.slice(i + 1, i + 3))) {
      bytes.push(parseInt(s.slice(i + 1, i + 3), 16));
      i += 2;
    } else bytes.push(s.charCodeAt(i) & 0xff);
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
}

const unescape = (s: string) => s.replace(/\\n/gi, " ").replace(/\\([,;\\])/g, "$1").trim();

export function looksLikeVcard(text: string): boolean {
  return /BEGIN:VCARD/i.test(text.slice(0, 2000));
}

export function parseVcards(input: string): string[][] {
  // Long lines are folded onto the next line starting with a space; quoted-printable
  // lines end with "=" when they continue.
  const lines = input.replace(/\r\n/g, "\n").replace(/\n[ \t]/g, "").replace(/=\n/g, "").split("\n");
  const rows: string[][] = [HEADERS];
  let card: Record<string, string[]> | null = null;
  for (const line of lines) {
    const colon = line.indexOf(":");
    if (colon < 0) continue;
    const left = line.slice(0, colon);
    let value = line.slice(colon + 1);
    const params = left.split(";");
    // "item1.TEL" (Apple) → "TEL"
    const key = params[0].replace(/^item\d+\./i, "").toUpperCase();
    if (key === "BEGIN" && /vcard/i.test(value)) { card = {}; continue; }
    if (!card) continue;
    if (key === "END") {
      const phones = card.TEL ?? [];
      const mobile = card.MOBILE?.[0] ?? "";
      const name = card.FN?.[0] || card.N?.[0] || "";
      const org = card.ORG?.[0] ?? "";
      rows.push([name, org, mobile, phones.find((p) => p !== mobile) ?? "", card.EMAIL?.[0] ?? "", card.ADR?.[0] ?? "", card.NOTE?.[0] ?? ""]);
      card = null;
      continue;
    }
    const lowerParams = left.toLowerCase();
    if (/encoding=quoted-printable/.test(lowerParams)) value = decodeQuotedPrintable(value);
    let clean: string;
    if (key === "N") {
      const [last, first, middle] = value.split(";").map(unescape);
      clean = [first, middle, last].filter(Boolean).join(" ");
    } else if (key === "ADR") {
      // PO box; extended; street; city; region; zip; country
      const p = value.split(";").map(unescape);
      const cityLine = [p[3], [p[4], p[5]].filter(Boolean).join(" ")].filter(Boolean).join(", ");
      clean = [p[2], p[1], cityLine].filter(Boolean).join(", ");
    } else if (key === "ORG") {
      clean = value.split(";").map(unescape).filter(Boolean).join(" ");
    } else clean = unescape(value);
    if (!clean) continue;
    (card[key] ??= []).push(clean);
    if (key === "TEL" && /cell|mobile|iphone/.test(lowerParams)) (card.MOBILE ??= []).push(clean);
  }
  return rows;
}
