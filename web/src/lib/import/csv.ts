// Reads a CSV (or tab/semicolon separated) file into rows of cells.
// Handles quotes, commas inside quotes, line breaks inside quotes,
// Windows line endings and the invisible "BOM" Excel puts at the start.

export function detectDelimiter(text: string): string {
  const firstLine = text.slice(0, 5000).split(/\r?\n/).find((l) => l.trim()) ?? "";
  const count = (d: string) => firstLine.split(d).length - 1;
  const options = [",", ";", "\t"];
  return options.reduce((best, d) => (count(d) > count(best) ? d : best), ",");
}

export function parseCsv(input: string, delimiter = detectDelimiter(input)): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') { cell += '"'; i++; }
        else quoted = false;
      } else cell += ch;
      continue;
    }
    if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      rows.push(row); row = [];
    } else cell += ch;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some((c) => c !== ""));
}
