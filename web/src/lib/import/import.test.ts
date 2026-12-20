// Run with: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv } from "./csv.ts";
import { parseVcards } from "./vcard.ts";
import { readXlsx } from "./xlsx.ts";
import { guessApp, guessKind, guessMapping, readFile, toTable } from "./table.ts";
import { buildCustomers, buildPrices, priceCents, splitDuplicates } from "./build.ts";

const labels = { company: "Company", otherPhone: "Other phone", tags: "Tags", otherEmail: "Other email" };
const enc = (s: string) => new TextEncoder().encode(s);

test("CSV: quotes, commas and line breaks inside cells, BOM, semicolons", () => {
  const rows = parseCsv('\uFEFFName,Notes\r\n"Smith, Ann","Gate code 12\nBack yard ""big"""\r\n\r\nBob,\n');
  assert.deepEqual(rows, [["Name", "Notes"], ["Smith, Ann", 'Gate code 12\nBack yard "big"'], ["Bob", ""]]);
  assert.deepEqual(parseCsv("Nombre;Teléfono\nAna;914 555 0101"), [["Nombre", "Teléfono"], ["Ana", "914 555 0101"]]);
});

test("a Jobber-style client export becomes customers", () => {
  const csv = [
    "First Name,Last Name,Company Name,Main Phone,Mobile Phone,E-mail,Service Street 1,Service Street 2,Service City,Service State,Service Zip code,Billing Street 1,Lead Source,Tags",
    "Ann,Smith,,914-555-0101,(914) 555-0199,ann@example.com,12 Oak St,Apt 2,Rye,NY,10580,PO Box 1,Referral from neighbor,weekly",
    "Bob,Lee,Lee Dental,9145550102,,BOB@EXAMPLE.COM; bob2@example.com,5 Main St,,Harrison,NY,10528,,Google,",
  ].join("\n");
  const table = toTable(parseCsv(csv));
  assert.equal(guessKind(table.headers), "customers");
  assert.equal(guessApp("jobber_clients_2026.csv", table.headers), "Jobber");
  const m = guessMapping(table.headers, "customers");
  assert.equal(table.headers[m.street!], "Service Street 1", "service address beats billing");
  const [ann, bob] = buildCustomers(table, m, labels);
  assert.equal(ann.name, "Ann Smith");
  assert.equal(ann.phone, "(914) 555-0199", "mobile first");
  assert.equal(ann.address, "12 Oak St, Apt 2, Rye, NY 10580");
  assert.equal(ann.source, "referral");
  assert.match(ann.notes, /Other phone: \(914\) 555-0101/);
  assert.match(ann.notes, /Tags: weekly/);
  assert.equal(bob.email, "bob@example.com");
  assert.match(bob.notes, /Company: Lee Dental/);
  assert.match(bob.notes, /Other email: bob2@example.com/);
  assert.equal(bob.source, "google");
});

test("a QuickBooks report with a title above the headings", () => {
  const table = toTable(parseCsv("Customer Contact List\nAll Dates\n\nCustomer,Phone Numbers,Email,Full Name,Billing Address\nAcme Co,914-555-0103,a@acme.com,Jo Acme,\"1 Elm St, Rye, NY 10580\"\nTOTAL,,,,\n"));
  assert.equal(table.headers[0], "Customer");
  assert.equal(table.rows.length, 1);
  const [c] = buildCustomers(table, guessMapping(table.headers, "customers"), labels);
  assert.equal(c.name, "Acme Co");
  assert.equal(c.address, "1 Elm St, Rye, NY 10580");
});

test("Google Contacts and Spanish headings", () => {
  const g = toTable(parseCsv("Given Name,Family Name,Phone 1 - Type,Phone 1 - Value,E-mail 1 - Type,E-mail 1 - Value,Address 1 - Street,Address 1 - City\nMaria,Lopez,Mobile,+1 914 555 0104,Home,m@x.com,3 Pine Rd,Rye\n"));
  assert.equal(guessApp("contacts.csv", g.headers), "Google Contacts");
  const [maria] = buildCustomers(g, guessMapping(g.headers, "customers"), labels);
  assert.deepEqual([maria.name, maria.phone, maria.email, maria.address], ["Maria Lopez", "(914) 555-0104", "m@x.com", "3 Pine Rd, Rye"]);

  const es = toTable(parseCsv("Nombre,Celular,Correo,Dirección,Notas\nJosé Pérez,9145550105,,\"8 Ash Ave, Rye\",Perro grande\n"));
  const [jose] = buildCustomers(es, guessMapping(es.headers, "customers"), labels);
  assert.deepEqual([jose.name, jose.phone, jose.address, jose.notes], ["José Pérez", "(914) 555-0105", "8 Ash Ave, Rye", "Perro grande"]);
});

test("phone contacts (.vcf)", () => {
  const vcf = [
    "BEGIN:VCARD", "VERSION:3.0", "N:Garcia;Rosa;;;", "FN:Rosa Garcia", "item1.TEL;type=CELL:(914) 555-0106", "TEL;TYPE=HOME:914-555-0107",
    "EMAIL;type=INTERNET:rosa@x.com", "ADR;TYPE=HOME:;;4 Birch Ln;Rye;NY;10580;USA", "NOTE:Corner lot\\, side gate", "END:VCARD",
    "BEGIN:VCARD", "VERSION:2.1", "N;CHARSET=UTF-8;ENCODING=QUOTED-PRINTABLE:G=C3=B3mez;Luis", "TEL;CELL:9145550108", "END:VCARD",
  ].join("\r\n");
  const table = toTable(parseVcards(vcf));
  const [rosa, luis] = buildCustomers(table, guessMapping(table.headers, "customers"), labels);
  assert.equal(rosa.name, "Rosa Garcia");
  assert.equal(rosa.phone, "(914) 555-0106");
  assert.equal(rosa.address, "4 Birch Ln, Rye, NY 10580");
  assert.match(rosa.notes, /Corner lot, side gate/);
  assert.equal(luis.name, "Luis Gómez");
});

test("duplicates: same phone, same email, or same name with nothing else", () => {
  const existing = [{ name: "Ann Smith", phone: "(914) 555-0199", email: "", address: "" }, { name: "Tom", phone: "", email: "", address: "" }];
  const drafts = [
    { name: "Ann S.", phone: "+1 914-555-0199", email: "", address: "", notes: "", source: "" as const },
    { name: "Tom", phone: "", email: "", address: "", notes: "", source: "" as const },
    { name: "Tom", phone: "914 555 0110", email: "", address: "", notes: "", source: "" as const },
    { name: "New", phone: "", email: "n@x.com", address: "", notes: "", source: "" as const },
    { name: "New again", phone: "", email: "N@x.com", address: "", notes: "", source: "" as const },
  ];
  const { fresh, dupes } = splitDuplicates(drafts.map((d) => ({ ...d, email: d.email.toLowerCase() })), existing);
  assert.deepEqual(fresh.map((d) => d.name), ["Tom", "New"]);
  assert.equal(dupes.length, 3);
});

test("a price list (Housecall Pro / Jobber products) becomes items", () => {
  const table = toTable(parseCsv("Category,Name,Description,Price,Cost,Taxable,unit_of_measure\nPaint,Interior wall,per room,\"$1,250.00\",400,yes,room\nPaint,Interior wall,dup,10,,,\nLabor,Service call,,95,,no,\nFees,No price,,,,,\n"));
  assert.equal(guessKind(table.headers), "prices");
  const m = guessMapping(table.headers, "prices");
  assert.equal(table.headers[m.price!], "Price", "selling price, not cost");
  const items = buildPrices(table, m);
  assert.deepEqual(items, [
    { name: "Interior wall", unit: "room", cents: 125000, kind: "material" },
    { name: "Service call", unit: "", cents: 9500, kind: "labor" },
  ]);
  assert.equal(priceCents("1.234,50"), 123450);
  assert.equal(priceCents("12,5"), 1250);
  assert.equal(priceCents("-5"), null);
  assert.equal(priceCents("abc"), null);
});

// A tiny .xlsx made by hand: a zip with "stored" (uncompressed) and deflated files.
async function makeXlsx(files: Record<string, string>, deflate: boolean): Promise<Uint8Array> {
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const nameBytes = enc(name);
    let data = enc(text);
    if (deflate) data = new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream("deflate-raw"))).arrayBuffer());
    const local = new Uint8Array(30 + nameBytes.length);
    const dv = new DataView(local.buffer);
    dv.setUint32(0, 0x04034b50, true);
    dv.setUint16(8, deflate ? 8 : 0, true);
    dv.setUint32(18, data.length, true);
    dv.setUint16(26, nameBytes.length, true);
    local.set(nameBytes, 30);
    const cen = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cen.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(10, deflate ? 8 : 0, true);
    cv.setUint32(20, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    cen.set(nameBytes, 46);
    parts.push(local, data);
    central.push(cen);
    offset += local.length + data.length;
  }
  const cenSize = central.reduce((s, c) => s + c.length, 0);
  const end = new Uint8Array(22);
  const ev = new DataView(end.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(10, central.length, true);
  ev.setUint32(12, cenSize, true);
  ev.setUint32(16, offset, true);
  const all = [...parts, ...central, end];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let p = 0;
  for (const a of all) { out.set(a, p); p += a.length; }
  return out;
}

test("Excel (.xlsx): shared and inline text, numbers, gaps between cells", async () => {
  for (const deflate of [false, true]) {
    const bytes = await makeXlsx({
      "xl/sharedStrings.xml": '<sst><si><t>Name</t></si><si><t>Phone</t></si><si><r><t>Ann </t></r><r><t>&amp; Bob</t></r></si></sst>',
      "xl/worksheets/sheet1.xml": '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" t="s"><v>1</v></c></row>' +
        '<row r="2"><c r="A2" t="s"><v>2</v></c><c r="C2"><v>9145550111</v></c></row><row r="3"><c r="A3" t="inlineStr"><is><t>Cy</t></is></c></row></sheetData></worksheet>',
    }, deflate);
    assert.deepEqual(await readXlsx(bytes), [["Name", "", "Phone"], ["Ann & Bob", "", "9145550111"], ["Cy"]]);
    const read = await readFile(bytes);
    assert.ok(read.ok);
    if (read.ok) assert.equal(buildCustomers(read.table, guessMapping(read.table.headers, "customers"), labels)[0].phone, "(914) 555-0111");
  }
});

test("old Excel and empty files are explained, not crashed on", async () => {
  assert.deepEqual(await readFile(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0, 0, 0, 0, 0])), { ok: false, reason: "oldExcel" });
  assert.deepEqual(await readFile(enc("Name,Phone\n")), { ok: false, reason: "empty" });
  const latin1 = new Uint8Array([...enc("Nombre\nJos"), 0xe9, 0x0a]);
  const r = await readFile(latin1);
  assert.ok(r.ok && r.table.rows[0][0] === "José");
});
