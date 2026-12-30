"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import type { Dict, Lang } from "@/lib/dictionary";
import { needsZip } from "@/lib/address";
import { unlockAloud } from "@/lib/aloud";
import { MissingGuide, type MissingItem } from "./MissingGuide";
import type { VoiceAnswer } from "./VoiceCommand";

type Box = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

const isBox = (e: Element): e is Box => e.matches("input:not([type=hidden]), textarea, select") && Boolean(e.id);
const nameOf = (b: Box) => (b.labels?.[0]?.textContent || b.getAttribute("aria-label") || b.name).trim();
const isMoney = (b: Box) => b.inputMode === "decimal";
/** Boxes that take the owner's words just as they said them. */
const takesWords = (b: Box) => b.tagName === "TEXTAREA" || (b.tagName === "INPUT" && b.type === "text");

/** Fills a box the way typing does, so React and everything listening notice. */
function typeIn(b: Box, value: string) {
  const proto = b.tagName === "TEXTAREA" ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(proto, "value")!.set!.call(b, value);
  b.dispatchEvent(new Event("input", { bubbles: true }));
}

/**
 * A <form> that, instead of refusing with a vague message, names what's missing and takes the
 * owner to it (MissingGuide). It reads the boxes themselves: `required`, their type, and their label.
 */
export function CheckedForm({ t, lang, serverVoice, errors, check, onWords, pending, children, ref, ...form }: ComponentProps<"form"> & {
  t: Dict;
  lang: Lang;
  /** Leave out on screens without a voice. */
  serverVoice?: boolean;
  /** Boxes (by name) the server refused. */
  errors?: Record<string, boolean>;
  /** Anything else that's wrong: box id -> what to do about it. */
  check?: (form: HTMLFormElement) => Record<string, string>;
  /** Fills in what the owner said. Without it, the words go in the box as they are. */
  onWords?: (text: string) => Promise<VoiceAnswer>;
  pending?: boolean;
}) {
  const el = useRef<HTMLFormElement>(null);
  const [items, setItems] = useState<MissingItem[]>([]);
  const [run, setRun] = useState(0);
  // What the server refused, with the value it had: wrong until it changes.
  const refused = useRef(new Map<string, string>());

  // An address without its town and ZIP is asked about once: not every owner has them.
  const askedAddress = useRef(new Map<string, string>());

  const scan = (saving = false): MissingItem[] => {
    const f = el.current;
    if (!f) return [];
    const extra = check?.(f) ?? {};
    return [...f.elements].filter(isBox).flatMap((b) => {
      const missing = b.required && (b.validity.valueMissing || !b.value.trim());
      const wrong = !b.validity.valid || refused.current.get(b.id) === b.value;
      const street = b.dataset.wholeAddress !== undefined && needsZip(b.value)
        && !(saving && askedAddress.current.get(b.id) === b.value);
      if (street && !wrong && !extra[b.id]) {
        if (saving) askedAddress.current.set(b.id, b.value);
        return [{ id: b.id, text: t.addressAskZip, talk: Boolean(onWords) }];
      }
      const own = missing ? undefined : extra[b.id];
      if (!missing && !wrong && !own) return [];
      const text = own ?? (missing ? t.missField : t.missFix).replace("{field}", () => nameOf(b));
      return [{ id: b.id, text, talk: Boolean(onWords) || isMoney(b) || (missing && takesWords(b)) }];
    });
  };
  const newest = useRef(scan);
  useEffect(() => {
    newest.current = scan;
  });

  // Only what was missing at the last save, so a box they haven't reached yet isn't called wrong.
  const refresh = () => setItems((old) => (old.length ? newest.current().filter((i) => old.some((o) => o.id === i.id)) : old));
  useEffect(() => {
    const f = el.current;
    if (!f) return;
    f.addEventListener("input", refresh);
    f.addEventListener("change", refresh);
    return () => {
      f.removeEventListener("input", refresh);
      f.removeEventListener("change", refresh);
    };
  }, []);

  useEffect(() => {
    const f = el.current;
    if (!f || !errors) return;
    const boxes = [...f.elements].filter(isBox).filter((b) => errors[b.name]);
    if (!boxes.length) return;
    refused.current = new Map(boxes.map((b) => [b.id, b.value]));
    setItems(newest.current());
    setRun((n) => n + 1);
  }, [errors]);

  const hear = async (text: string, item: MissingItem): Promise<VoiceAnswer> => {
    if (onWords) {
      const a = await onWords(text);
      refresh();
      return a;
    }
    const b = document.getElementById(item.id) as Box | null;
    if (!b) return { ok: false, said: [t.missNotCaught] };
    const value = isMoney(b) ? text.match(/\d[\d,]*(\.\d{1,2})?/)?.[0].replace(/,/g, "") : b.tagName === "INPUT" ? text.replace(/[.\s]+$/, "") : text;
    if (!value) return { ok: false, said: [t.missNotCaught] };
    typeIn(b, "maxLength" in b && b.maxLength > 0 ? value.slice(0, b.maxLength) : value);
    return { ok: true, said: [value] };
  };

  return (
    <form {...form} noValidate
      ref={(f) => {
        el.current = f;
        if (typeof ref === "function") ref(f);
        else if (ref) ref.current = f;
      }}
      onSubmit={(e) => {
        const found = scan(true);
        setItems(found);
        if (!found.length) return setRun(0);
        e.preventDefault();
        if (serverVoice !== undefined) unlockAloud(serverVoice);
        setRun((n) => n + 1);
      }}>
      {children}
      <MissingGuide t={t} lang={lang} serverVoice={serverVoice} items={items} run={run} pending={pending} onWords={hear} />
    </form>
  );
}
