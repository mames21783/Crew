"use client";

import { useState, useTransition } from "react";
import { addCustomerNote, deleteCustomerNote } from "../actions";

export function NoteForm({ customerId, labels }: {
  customerId: string;
  labels: { placeholder: string; add: string; saving: string };
}) {
  const [text, setText] = useState("");
  const [pending, start] = useTransition();
  const save = () =>
    start(async () => {
      const res = await addCustomerNote(customerId, text);
      if (res.ok) setText("");
    });
  return (
    <div className="flex gap-2">
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000}
        placeholder={labels.placeholder} className="field-input flex-1"
        onKeyDown={(e) => { if (e.key === "Enter" && text.trim()) { e.preventDefault(); save(); } }} />
      <button type="button" onClick={save} disabled={pending || !text.trim()}
        className="rounded-xl bg-brand px-4 font-semibold text-white disabled:opacity-40">
        {pending ? labels.saving : labels.add}
      </button>
    </div>
  );
}

export function DeleteNoteButton({ customerId, noteId, label }: { customerId: string; noteId: string; label: string }) {
  const [pending, start] = useTransition();
  return (
    <button type="button" aria-label={label} title={label} disabled={pending}
      onClick={() => start(() => deleteCustomerNote(customerId, noteId))}
      className="-m-1 p-1 text-gray-400 active:text-red-600 disabled:opacity-40">
      ✕
    </button>
  );
}
