"use client";

import type { Dict } from "@/lib/dictionary";
import { deleteJob } from "../actions";

export function DeleteJobButton({ id, t }: { id: string; t: Dict }) {
  return (
    <form action={deleteJob} onSubmit={(e) => { if (!window.confirm(t.jobConfirmDelete)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="w-full rounded-xl py-3 font-semibold text-red-600 active:bg-red-50">{t.delete}</button>
    </form>
  );
}
