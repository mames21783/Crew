"use client";

import { useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import { fieldsFor, guessApp, guessKind, guessMapping, readFile, type Field, type Kind, type Mapping, type Table } from "@/lib/import/table";
import { MAX_IMPORT_CUSTOMERS, buildCustomers, buildPrices } from "@/lib/import/build";
import { FIELD_LABELS } from "@/lib/import/labels";
import { formatMoney } from "@/lib/money";
import { OFFER_APPS } from "@/config/switch";
import { importCustomers, importPrices, type ImportResult } from "./actions";

const fill = (text: string, n: number | string) => text.replace("{n}", String(n));
const MAX_BYTES = 15 * 1024 * 1024;

type Loaded = { fileName: string; app: string; table: Table };

export function ImportFlow({ t, lang, packs, startKind }: {
  t: Dict;
  lang: Lang;
  /** Calculators to put prices in: the owner's own trades first. */
  packs: { id: string; name: string }[];
  startKind?: Kind;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [kind, setKind] = useState<Kind>(startKind ?? "customers");
  const [mapping, setMapping] = useState<Mapping>({});
  const [customerLang, setCustomerLang] = useState<"en" | "es">("en");
  const [pack, setPack] = useState(packs[0]?.id ?? "");
  const [result, setResult] = useState<ImportResult | null>(null);
  const [pending, start] = useTransition();

  async function onFile(file: File | undefined) {
    setError("");
    setResult(null);
    if (!file) return;
    if (file.size > MAX_BYTES) { setError(t.importErrTooBig); return; }
    setReading(true);
    const read = await readFile(new Uint8Array(await file.arrayBuffer()));
    setReading(false);
    if (input.current) input.current.value = "";
    if (!read.ok) {
      setError(read.reason === "oldExcel" ? t.importErrOldExcel : read.reason === "empty" ? t.importErrEmpty : t.importErrUnreadable);
      return;
    }
    if (read.table.rows.length > MAX_IMPORT_CUSTOMERS) { setError(t.importErrTooBig); return; }
    const k = guessKind(read.table.headers);
    setKind(k);
    setMapping(guessMapping(read.table.headers, k));
    setLoaded({ fileName: file.name, app: guessApp(file.name, read.table.headers), table: read.table });
  }

  function changeKind(k: Kind) {
    setKind(k);
    if (loaded) setMapping(guessMapping(loaded.table.headers, k));
  }

  const labels = { company: t.noteCompany, otherPhone: t.noteOtherPhone, tags: t.noteTags, otherEmail: t.noteOtherEmail };
  const customers = useMemo(() => (loaded && kind === "customers" ? buildCustomers(loaded.table, mapping, labels) : []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [loaded, kind, mapping]);
  const prices = useMemo(() => (loaded && kind === "prices" ? buildPrices(loaded.table, mapping) : []), [loaded, kind, mapping]);
  const count = kind === "customers" ? customers.length : prices.length;

  function go() {
    if (!loaded || !count) return;
    start(async () => {
      const res = kind === "customers"
        ? await importCustomers(customers, loaded.app, customerLang)
        : await importPrices(prices, pack);
      setResult(res);
    });
  }

  function reset() {
    setLoaded(null);
    setResult(null);
    setError("");
  }

  const picker = (
    <div className="card mx-4">
      <p className="text-sm text-gray-700">{t.importIntro}</p>
      <input ref={input} type="file" className="sr-only" id="import-file" data-testid="import-file"
        accept=".csv,.tsv,.txt,.xlsx,.vcf,text/csv,text/vcard,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        onChange={(e) => onFile(e.target.files?.[0])} />
      <label htmlFor="import-file" className="btn-primary mt-3 cursor-pointer" aria-busy={reading}>
        {reading ? t.importReading : `📄 ${t.importPick}`}
      </label>
      <p className="mt-2 text-center text-xs text-muted">{t.importFormats}</p>
      <p className="mt-1 text-center text-xs text-muted">🔒 {t.importPrivacy}</p>
      {error && <p role="alert" className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">{error}</p>}
    </div>
  );

  if (result?.ok) {
    return (
      <div className="card mx-4 space-y-3" role="status" data-testid="import-done">
        <p className="text-lg font-bold text-brand-dark">✓ {fill(t.importDone, result.added)}</p>
        {result.skipped > 0 && <p className="text-sm text-gray-700">{fill(t.importSkipped, result.skipped)}</p>}
        {!!result.full && <p className="text-sm text-amber-900">{fill(t.importFull, result.full)}</p>}
        {result.offer && <p className="rounded-xl bg-brand-light px-3 py-2 text-sm font-semibold text-brand-dark" data-testid="import-offer">🎁 {t.importOffer.replace("{app}", result.offer)}</p>}
        <Link href={kind === "customers" ? "/customers" : `/settings/prices#pack-${pack}`} className="btn-primary">
          {kind === "customers" ? t.importSeeCustomers : t.importSeePrices}
        </Link>
        <button type="button" onClick={reset} className="btn-secondary">{t.importAnother}</button>
      </div>
    );
  }

  if (!loaded) return picker;

  const headers = loaded.table.headers;
  const fields = fieldsFor(kind);
  const select = "rounded-[10px] border border-line bg-white px-2 py-2 text-sm focus:border-brand focus:outline-none";
  const showFields = fields.filter((f) => mapping[f] !== undefined || ["name", "phone", "email", "street", "item", "price"].includes(f));

  return (
    <div className="space-y-4">
      <section className="card mx-4">
        <p className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{t.importFile}</p>
        <p className="truncate font-semibold">📄 {loaded.fileName}{loaded.app && loaded.app !== "contacts" ? ` · ${t.importFromApp.replace("{app}", loaded.app)}` : ""}</p>
        <button type="button" onClick={reset} className="mt-1 text-sm font-semibold text-brand">{t.importAnother}</button>
        {kind === "customers" && OFFER_APPS.includes(loaded.app) && (
          <p className="mt-2 rounded-xl bg-accent-light px-3 py-2 text-sm font-semibold">🎁 {t.importOfferBefore.replace("{app}", loaded.app)}</p>
        )}
      </section>

      <section className="card mx-4">
        <h2 className="font-bold">{t.importWhat}</h2>
        <div className="mt-2 grid grid-cols-2 gap-2" role="radiogroup" aria-label={t.importWhat}>
          {(["customers", "prices"] as const).map((k) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} onClick={() => changeKind(k)}
              className={`rounded-xl border px-3 py-2.5 text-sm font-bold ${kind === k ? "border-brand bg-brand-light text-brand-dark" : "border-line bg-white"}`}>
              {k === "customers" ? `👥 ${t.importKindCustomers}` : `🧮 ${t.importKindPrices}`}
            </button>
          ))}
        </div>
      </section>

      <section className="card mx-4">
        <h2 className="font-bold">{t.importColumns}</h2>
        <p className="mb-2 text-sm text-muted">{t.importColumnsHelp}</p>
        <ul className="divide-y divide-line">
          {showFields.map((f: Field) => (
            <li key={f} className="flex items-center gap-2 py-2">
              <label htmlFor={`map-${f}`} className="flex-1 text-sm font-semibold">{FIELD_LABELS[f][lang]}</label>
              <select id={`map-${f}`} className={`${select} max-w-[55%]`} value={mapping[f] ?? -1}
                onChange={(e) => {
                  const col = Number(e.target.value);
                  setMapping((m) => {
                    const next: Mapping = { ...m };
                    if (col < 0) delete next[f];
                    else next[f] = col;
                    return next;
                  });
                }}>
                <option value={-1}>{t.importNone}</option>
                {headers.map((h, i) => h && <option key={i} value={i}>{h}</option>)}
              </select>
            </li>
          ))}
        </ul>
      </section>

      <section className="card mx-4">
        <h2 className="font-bold">{t.importPreview}</h2>
        {count === 0 ? (
          <p role="alert" className="mt-2 rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">{t.importErrNoRows}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line" data-testid="import-preview">
            {kind === "customers"
              ? customers.slice(0, 5).map((c, i) => (
                <li key={i} className="py-2">
                  <p className="font-semibold">{c.name}</p>
                  <p className="text-sm text-muted">{[c.phone, c.email, c.address].filter(Boolean).join(" · ")}</p>
                </li>
              ))
              : prices.slice(0, 5).map((p, i) => (
                <li key={i} className="flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate font-semibold">{p.name}{p.unit ? <span className="font-normal text-muted"> ({p.unit})</span> : null}</span>
                  <span className="font-bold tabular-nums">{formatMoney(p.cents, lang)}</span>
                </li>
              ))}
            {count > 5 && <li className="pt-2 text-sm text-muted">{fill(t.importMore, count - 5)}</li>}
          </ul>
        )}
      </section>

      <section className="card mx-4 space-y-3">
        {kind === "customers" ? (
          <div className="flex items-center justify-between gap-2">
            <span className="text-sm font-semibold">{t.importCustomerLang}</span>
            <div className="inline-flex rounded-full bg-black/5 p-[3px] text-[13px] font-bold" role="radiogroup" aria-label={t.importCustomerLang}>
              {(["en", "es"] as const).map((l) => (
                <button key={l} type="button" role="radio" aria-checked={customerLang === l} onClick={() => setCustomerLang(l)}
                  className={`rounded-full px-3 py-1.5 ${customerLang === l ? "bg-white text-brand shadow-sm" : "text-gray-600"}`}>
                  {l === "en" ? t.importLangEn : t.importLangEs}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div>
            <label htmlFor="import-pack" className="field-label">{t.importTrade}</label>
            <select id="import-pack" className="field-input" value={pack} onChange={(e) => setPack(e.target.value)}>
              {packs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        )}
        {result && !result.ok && (
          <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">
            {result.error === "notready" ? t.customNotReady : t.errorGeneric}
          </p>
        )}
        <button type="button" className="btn-primary" disabled={!count || pending} onClick={go} data-testid="import-go">
          {pending ? t.importing : fill(t.importButton, count)}
        </button>
      </section>
    </div>
  );
}
