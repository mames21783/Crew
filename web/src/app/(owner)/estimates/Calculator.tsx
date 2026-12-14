"use client";

import { useState } from "react";
import Link from "next/link";
import type { Dict, Lang } from "@/lib/dictionary";
import { formatMoney } from "@/lib/money";
import {
  MATERIALS,
  fenceTakeoff,
  paintTakeoff,
  type PriceBook,
  type Settings,
  type TakeoffLine,
} from "@/lib/calculators";

type Tab = "fence" | "paint";
const num = (v: string) => {
  const n = Number(v.replace(",", "."));
  return Number.isFinite(n) && n > 0 ? n : 0;
};

function NumberField({ id, label, value, onChange, placeholder }: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label htmlFor={id} className="text-xs font-semibold text-muted">{label}</label>
      <input id={id} inputMode="decimal" className="field-input mt-1 px-2 py-2" value={value}
        placeholder={placeholder} onChange={(e) => onChange(e.target.value)}
        // Enter here shouldn't save the whole estimate.
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()} />
    </div>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium">
      <input type="checkbox" className="h-5 w-5 accent-brand" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

/** Measurements in, priced materials out, added to the estimate with one tap. */
export function Calculator({ t, lang, prices, settings, startTab, onAdd }: {
  t: Dict;
  lang: Lang;
  prices: PriceBook;
  settings: Settings;
  startTab: Tab;
  onAdd: (lines: TakeoffLine[]) => void;
}) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<Tab>(startTab);

  // Fence
  const [feet, setFeet] = useState("");
  const [panelWidth, setPanelWidth] = useState("8");
  const [material, setMaterial] = useState<"wood" | "vinyl">("wood");
  const [gates, setGates] = useState([{ width: "4", count: "0" }]);
  const [runs, setRuns] = useState("1");
  const [removeOld, setRemoveOld] = useState(false);

  // Paint
  const [length, setLength] = useState("");
  const [width, setWidth] = useState("");
  const [height, setHeight] = useState("8");
  const [doors, setDoors] = useState("1");
  const [windows, setWindows] = useState("1");
  const [wallSqft, setWallSqft] = useState("");
  const [ceiling, setCeiling] = useState(false);
  const [primer, setPrimer] = useState(false);
  const [rooms, setRooms] = useState("1");

  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)}
        className="flex w-full items-center justify-center gap-2 rounded-[14px] bg-brand-light px-4 py-3 font-bold text-brand-dark active:opacity-80">
        🧮 {t.calcOpen}
      </button>
    );
  }

  const fence = fenceTakeoff(
    {
      linearFeet: num(feet),
      panelWidth: num(panelWidth) || 8,
      material,
      gates: gates.map((g) => ({ width: num(g.width), count: Math.floor(num(g.count)) })),
      runs: Math.floor(num(runs)) || 1,
      removeOld,
    },
    settings,
    prices,
  );
  const paint = paintTakeoff(
    {
      length: num(length),
      width: num(width),
      height: num(height),
      doors: num(doors),
      windows: num(windows),
      wallSqft: num(wallSqft),
      ceiling,
      primer,
      rooms: Math.floor(num(rooms)) || 1,
    },
    settings,
    prices,
  );
  const lines = tab === "fence" ? fence.lines : paint.lines;
  const total = lines.reduce((sum, l) => sum + Math.round(l.quantity * l.unit_price_cents), 0);
  const summary =
    tab === "fence"
      ? t.calcSummaryFence
          .replace("{panels}", String(fence.panels + fence.extraPanels))
          .replace("{posts}", String(fence.posts))
          .replace("{bags}", String(fence.concreteBags))
      : t.calcSummaryPaint.replace("{area}", String(paint.paintArea)).replace("{gallons}", String(paint.gallons));

  return (
    <section className="card space-y-3 border-brand/40" aria-label={t.calcOpen}>
      <div className="flex items-center justify-between">
        <h3 className="font-bold">🧮 {t.calcOpen}</h3>
        <button type="button" onClick={() => setOpen(false)} className="text-sm font-semibold text-muted">{t.calcClose}</button>
      </div>

      <div className="flex rounded-full bg-[#eef1ef] p-[3px]" role="tablist">
        {([["fence", t.calcFence], ["paint", t.calcPaint]] as const).map(([value, label]) => (
          <button key={value} type="button" role="tab" aria-selected={tab === value} onClick={() => setTab(value)}
            className={`flex-1 rounded-full py-[7px] text-[13px] font-bold ${tab === value ? "bg-white text-ink shadow-sm" : "text-muted"}`}>
            {label}
          </button>
        ))}
      </div>

      {tab === "fence" ? (
        <div className="space-y-3">
          <NumberField id="calc-feet" label={t.linearFeet} value={feet} onChange={setFeet} placeholder="200" />
          <div className="grid grid-cols-2 gap-2">
            <NumberField id="calc-panel" label={t.panelWidth} value={panelWidth} onChange={setPanelWidth} />
            <div>
              <label htmlFor="calc-material" className="text-xs font-semibold text-muted">{t.fenceMaterial}</label>
              <select id="calc-material" className="field-input mt-1 px-2 py-2" value={material}
                onChange={(e) => setMaterial(e.target.value as "wood" | "vinyl")}>
                <option value="wood">{t.wood}</option>
                <option value="vinyl">{t.vinyl}</option>
              </select>
            </div>
          </div>
          <fieldset>
            <legend className="text-xs font-semibold text-muted">{t.gates}</legend>
            {gates.map((g, i) => (
              <div key={i} className="mt-1 grid grid-cols-2 gap-2">
                <NumberField id={`calc-gate-w-${i}`} label={t.gateWidth} value={g.width}
                  onChange={(v) => setGates((all) => all.map((x, j) => (j === i ? { ...x, width: v } : x)))} />
                <NumberField id={`calc-gate-n-${i}`} label={t.gateCount} value={g.count}
                  onChange={(v) => setGates((all) => all.map((x, j) => (j === i ? { ...x, count: v } : x)))} />
              </div>
            ))}
            <button type="button" className="mt-2 text-sm font-semibold text-brand"
              onClick={() => setGates((all) => [...all, { width: "10", count: "1" }])}>
              + {t.addGate}
            </button>
          </fieldset>
          <div>
            <NumberField id="calc-runs" label={t.runs} value={runs} onChange={setRuns} />
            <p className="mt-1 text-xs text-muted">{t.runsHelp}</p>
          </div>
          <Check label={t.removeOld} checked={removeOld} onChange={setRemoveOld} />
        </div>
      ) : (
        <div className="space-y-3">
          <div className="grid grid-cols-3 gap-2">
            <NumberField id="calc-len" label={t.roomLength} value={length} onChange={setLength} placeholder="12" />
            <NumberField id="calc-wid" label={t.roomWidth} value={width} onChange={setWidth} placeholder="14" />
            <NumberField id="calc-hgt" label={t.wallHeight} value={height} onChange={setHeight} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <NumberField id="calc-doors" label={t.doors} value={doors} onChange={setDoors} />
            <NumberField id="calc-windows" label={t.windows} value={windows} onChange={setWindows} />
            <NumberField id="calc-rooms" label={t.rooms} value={rooms} onChange={setRooms} />
          </div>
          <NumberField id="calc-area" label={t.orWallArea} value={wallSqft} onChange={setWallSqft} />
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <Check label={t.ceiling} checked={ceiling} onChange={setCeiling} />
            <Check label={t.primer} checked={primer} onChange={setPrimer} />
          </div>
        </div>
      )}

      {lines.length === 0 ? (
        <p className="text-sm text-muted">{t.calcEmpty}</p>
      ) : (
        <>
          <p className="rounded-xl bg-brand-light px-3 py-2 text-sm font-semibold text-brand-dark" aria-live="polite">{summary}</p>
          <ul className="divide-y divide-line" aria-live="polite">
            {lines.map((l) => (
              <li key={l.key + l.why_es} className="flex gap-2 py-2 text-sm">
                <span className="w-12 shrink-0 font-bold tabular-nums">{l.quantity}</span>
                <span className="min-w-0 flex-1">
                  {lang === "es" ? MATERIALS[l.key].es : MATERIALS[l.key].en}
                  <span className="block text-xs text-muted">{lang === "es" ? l.why_es : l.why_en}</span>
                </span>
                <span className="font-semibold tabular-nums">{formatMoney(Math.round(l.quantity * l.unit_price_cents), lang)}</span>
              </li>
            ))}
          </ul>
          <div className="flex justify-between font-bold">
            <span>{t.calcTotal}</span>
            <span className="tabular-nums">{formatMoney(total, lang)}</span>
          </div>
          <Link href="/settings/prices" target="_blank" className="block text-xs font-semibold text-brand">{t.pricesLink} →</Link>
          <button type="button" className="btn-primary" onClick={() => { onAdd(lines); setOpen(false); }}>
            {t.addToEstimate}
          </button>
        </>
      )}
    </section>
  );
}
