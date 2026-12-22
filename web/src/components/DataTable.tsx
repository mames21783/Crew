"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

export type Column<T> = {
  key: string;
  label: string;
  /** What the column sorts by. Leave out for a column that doesn't sort. */
  sort?: (row: T) => string | number;
  cell: (row: T) => React.ReactNode;
  /** Right-aligned numbers (money, counts). */
  num?: boolean;
  className?: string;
};

export type Filter<T> = { key: string; label: string; test: (row: T) => boolean };

/**
 * The laptop table for estimates, invoices and customers: a search box,
 * filter chips, columns that sort when you click their heading, and rows
 * that open the record. Everything happens in the browser, so it's instant.
 */
export function DataTable<T>({
  rows, columns, rowKey, href, search, filters, searchLabel, allLabel, emptyLabel, countLabel, sumLabel, sum,
  defaultSort, testId,
}: {
  rows: T[];
  columns: Column<T>[];
  rowKey: (row: T) => string;
  href: (row: T) => string;
  /** The text a row is searched by. */
  search: (row: T) => string;
  filters?: Filter<T>[];
  searchLabel: string;
  allLabel: string;
  emptyLabel: string;
  /** "{n} in the list" */
  countLabel: string;
  sumLabel?: string;
  sum?: (rows: T[]) => string;
  defaultSort?: { key: string; desc: boolean };
  testId?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<{ key: string; desc: boolean } | null>(defaultSort ?? null);

  const shown = useMemo(() => {
    const words = q.trim().toLowerCase().split(/\s+/).filter(Boolean);
    const f = filters?.find((x) => x.key === filter);
    let list = rows.filter((r) => {
      if (f && !f.test(r)) return false;
      if (!words.length) return true;
      const text = search(r).toLowerCase();
      return words.every((w) => text.includes(w));
    });
    const col = sort && columns.find((c) => c.key === sort.key);
    if (col?.sort) {
      const by = col.sort;
      list = [...list].sort((a, b) => {
        const x = by(a), y = by(b);
        const c = typeof x === "number" && typeof y === "number" ? x - y : String(x).localeCompare(String(y), undefined, { sensitivity: "base", numeric: true });
        return sort!.desc ? -c : c;
      });
    }
    return list;
  }, [rows, q, filter, filters, sort, columns, search]);

  const clickSort = (key: string) =>
    setSort((s) => (s?.key === key ? { key, desc: !s.desc } : { key, desc: false }));

  return (
    <div data-testid={testId}>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchLabel} aria-label={searchLabel}
          className="min-w-64 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-[15px] focus:border-brand focus:ring-3 focus:ring-brand-light focus:outline-none" />
        {filters && filters.length > 0 && (
          <div className="flex flex-wrap gap-1.5" role="group">
            {[{ key: "", label: allLabel }, ...filters].map((f) => (
              <button key={f.key || "all"} type="button" aria-pressed={filter === f.key} onClick={() => setFilter(f.key)}
                className={`rounded-full px-3 py-1.5 text-sm font-semibold ${filter === f.key ? "bg-ink text-white" : "border border-line bg-white text-ink hover:bg-page"}`}>
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="overflow-x-auto rounded-2xl border border-line bg-white">
        <table className="w-full text-left text-sm">
          <thead>
            <tr>
              {columns.map((c) => {
                const active = sort?.key === c.key;
                return (
                  <th key={c.key} scope="col" aria-sort={active ? (sort!.desc ? "descending" : "ascending") : undefined}
                    className={`border-b border-line bg-[#f8faf9] px-3 py-2.5 text-xs font-bold whitespace-nowrap text-muted ${c.num ? "text-right" : ""} ${c.className ?? ""}`}>
                    {c.sort ? (
                      <button type="button" onClick={() => clickSort(c.key)} className={`inline-flex items-center gap-1 hover:text-ink ${active ? "text-ink" : ""}`}>
                        {c.label}
                        <span aria-hidden="true" className={active ? "" : "opacity-30"}>{active && sort!.desc ? "▼" : "▲"}</span>
                      </button>
                    ) : c.label}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {shown.map((r) => (
              <tr key={rowKey(r)} onClick={(e) => { if (!(e.target as HTMLElement).closest("a,button")) router.push(href(r)); }}
                className="cursor-pointer hover:bg-[#f8faf9]">
                {columns.map((c, i) => (
                  <td key={c.key} className={`border-b border-line px-3 py-2.5 align-middle ${c.num ? "text-right tabular-nums whitespace-nowrap" : ""} ${c.className ?? ""}`}>
                    {i === 0 ? <Link href={href(r)} className="font-semibold text-ink hover:text-brand">{c.cell(r)}</Link> : c.cell(r)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {shown.length === 0 && <p className="px-3 py-6 text-center text-sm text-muted">{emptyLabel}</p>}
      </div>
      <p className="mt-2 flex justify-between px-1 text-xs font-semibold text-muted">
        <span>{countLabel.replace("{n}", String(shown.length))}</span>
        {sum && sumLabel && <span>{sumLabel}: <b className="text-ink tabular-nums">{sum(shown)}</b></span>}
      </p>
    </div>
  );
}
