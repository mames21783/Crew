"use client";

import { useState } from "react";
import { tidyMoney } from "@/lib/money";

/** A price box with its "$" always showing; the commas go in when the owner leaves the box. */
export function MoneyInput({ id, name, defaultValue, maxLength = 20, invalid }: {
  id: string;
  name: string;
  defaultValue?: string;
  maxLength?: number;
  invalid?: boolean;
}) {
  const [value, setValue] = useState(() => tidyMoney(defaultValue ?? ""));
  return (
    <div className="relative">
      <span aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-base text-ink">$</span>
      <input id={id} name={name} inputMode="decimal" className="field-input pl-7" placeholder="0" maxLength={maxLength}
        value={value} aria-invalid={invalid}
        // The box has its own "$": one that's typed or pasted isn't shown twice.
        onChange={(e) => setValue(e.target.value.replace(/\$/g, ""))}
        onBlur={() => setValue(tidyMoney)} />
    </div>
  );
}
