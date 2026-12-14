"use client";

import type { Dict } from "@/lib/dictionary";
import { deleteEstimate } from "../actions";

export function DeleteEstimateButton({ id, t }: { id: string; t: Dict }) {
  return (
    <form
      action={deleteEstimate}
      onSubmit={(e) => {
        if (!window.confirm(t.confirmDeleteEstimate)) e.preventDefault();
      }}
    >
      <input type="hidden" name="$id" value={id} />
      <button className="w-full rounded-xl py-3 font-semibold text-red-600 active:bg-red-50">{t.delete}</button>
    </form>
  );
}
