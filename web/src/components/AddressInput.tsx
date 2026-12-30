"use client";

import { useEffect, useRef, useState } from "react";
import { MIN_ADDRESS_QUERY, needsZip } from "@/lib/address";

/**
 * Address box that suggests full addresses (with ZIP) as the owner types.
 * Tapping one fills the box. The owner can always ignore them and type freely.
 */
export function AddressInput({
  id,
  name,
  defaultValue,
  placeholder,
  maxLength,
  describedBy,
  fill,
}: {
  id: string;
  name: string;
  defaultValue?: string;
  placeholder?: string;
  maxLength?: number;
  describedBy?: string;
  /** An address from elsewhere (said out loud, or the chosen customer's): goes in the box, with the full addresses it could be. */
  fill?: { text: string; n: number };
}) {
  const [value, setValue] = useState(defaultValue ?? "");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  // A saved address without its ZIP: tapping the box offers the full ones.
  const typed = useRef(needsZip(defaultValue ?? ""));
  const root = useRef<HTMLDivElement>(null);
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
    setOpen(typed.current);
  }, [fill]);

  // The list can open without the box being tapped (see fill): a tap anywhere else closes it.
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  function pick(s: string) {
    typed.current = false;
    setValue(s);
    setSuggestions([]);
    setOpen(false);
  }

  const showList = open && suggestions.length > 0;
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
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        aria-describedby={describedBy}
        onChange={(e) => {
          typed.current = true;
          setValue(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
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
        <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-lg">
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
