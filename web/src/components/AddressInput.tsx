"use client";

import { useEffect, useRef, useState } from "react";
import { jobAddress, MIN_ADDRESS_QUERY, needsZip } from "@/lib/address";

/**
 * Address box that suggests full addresses (with ZIP) as the owner types.
 * Tapping one fills the box. The owner can always ignore them and type freely.
 *
 * iPhones fill in only the street ("25 Midland Ave") and often leave the box right after, so an
 * address without its ZIP keeps its suggestions under the box until it's whole. CheckedForm
 * asks for what's missing before saving (data-whole-address).
 */
export function AddressInput({
  id,
  name,
  defaultValue,
  placeholder,
  maxLength,
  describedBy,
  fill,
  known,
  which,
}: {
  id: string;
  name: string;
  defaultValue?: string;
  placeholder?: string;
  maxLength?: number;
  describedBy?: string;
  /** An address from elsewhere (said out loud, or the chosen customer's): goes in the box, with the full addresses it could be. */
  fill?: { text: string; n: number };
  /** The whole address when it's already on file: finishes one that only has its first part. */
  known?: string;
  /** Heading over the full addresses when the box was left without a ZIP. */
  which: string;
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // A saved address without its ZIP: tapping the box offers the full ones.
  const typed = useRef(needsZip(defaultValue ?? ""));
  const root = useRef<HTMLDivElement>(null);
  // Set a moment after the box is left, so the page doesn't move under a tap on something else.
  const [left, setLeft] = useState(false);
  useEffect(() => {
    if (open) return;
    const timer = setTimeout(() => setLeft(true), 300);
    return () => {
      clearTimeout(timer);
      setLeft(false);
    };
  }, [open]);
  // Tell the form when the box was filled by code: typing does that by itself.
  useEffect(() => {
    root.current?.dispatchEvent(new Event("input", { bubbles: true }));
  }, [value]);
  const cache = useRef(new Map<string, string[]>());

  useEffect(() => {
    const q = value.trim();
    if (!typed.current || q.length < MIN_ADDRESS_QUERY) {
      setSuggestions([]);
      return;
    }
    const hit = cache.current.get(q);
    if (hit) {
      setSuggestions(hit);
      return;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/address?q=${encodeURIComponent(q)}`, { signal: ctrl.signal });
        if (!res.ok) return;
        const { suggestions: list } = (await res.json()) as { suggestions?: string[] };
        cache.current.set(q, list ?? []);
        setSuggestions(list ?? []);
        setActive(-1);
      } catch {
        // Offline or cancelled: the box keeps working as plain text.
      }
    }, 300);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [value]);

  const filled = useRef(0);
  useEffect(() => {
    if (!fill || fill.n === filled.current) return;
    filled.current = fill.n;
    // Already complete with its ZIP: nothing to suggest.
    typed.current = needsZip(fill.text);
    setValue(fill.text);
  }, [fill]);

  /** "25 Midland Ave" when the whole address is on file: use that one. */
  const finish = (text: string) => (known && text.trim() ? jobAddress(text, known) : text);

  function pick(s: string) {
    typed.current = false;
    setValue(s);
    setSuggestions([]);
    setOpen(false);
  }

  const waiting = !open && left && needsZip(value);
  const showList = (open || waiting) && suggestions.length > 0;
  const listId = `${id}-suggestions`;

  return (
    <div ref={root} className="relative">
      <input
        id={id}
        name={name}
        className="field-input"
        value={value}
        maxLength={maxLength}
        placeholder={placeholder}
        // Our own list replaces the browser's saved-address list.
        autoComplete="off"
        data-whole-address=""
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-describedby={describedBy}
        onChange={(e) => {
          typed.current = true;
          // Filled in by the phone while the owner is in another box: don't cover what's below.
          const here = document.activeElement === e.target;
          setValue(here ? e.target.value : finish(e.target.value));
          setOpen(here);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => {
          setOpen(false);
          setValue(finish);
        }}
        onKeyDown={(e) => {
          if (!showList) return;
          if (e.key === "ArrowDown") {
            e.preventDefault();
            setActive((a) => (a + 1) % suggestions.length);
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setActive((a) => (a <= 0 ? suggestions.length - 1 : a - 1));
          } else if (e.key === "Enter" && active >= 0) {
            e.preventDefault();
            pick(suggestions[active]);
          } else if (e.key === "Escape") {
            setOpen(false);
          }
        }}
      />
      {showList && (
        <div className={`mt-1 overflow-hidden rounded-xl border bg-white ${waiting ? "border-amber-400" : "absolute inset-x-0 top-full z-20 border-gray-200 shadow-lg"}`}>
          {waiting && <p className="bg-amber-50 px-3 py-2 text-sm font-bold text-amber-900">{which}</p>}
          <ul id={listId} role="listbox">
            {suggestions.map((s, i) => (
              <li
                key={s}
                id={`${listId}-${i}`}
                role="option"
                aria-selected={i === active}
                // Keep the box focused so the tap lands before the list closes.
                onPointerDown={(e) => e.preventDefault()}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(s)}
                className={`cursor-pointer border-b border-gray-100 px-3 py-3 text-sm last:border-b-0 ${i === active ? "bg-brand-light" : "active:bg-brand-light"}`}
              >
                {s}
              </li>
            ))}
          </ul>
          <p className="bg-gray-50 px-3 py-1 text-right text-[10px] text-gray-400"
            onPointerDown={(e) => e.preventDefault()} onMouseDown={(e) => e.preventDefault()}>
            <a href="https://www.geoapify.com/" target="_blank" rel="noopener noreferrer">Powered by Geoapify</a>
          </p>
        </div>
      )}
    </div>
  );
}
