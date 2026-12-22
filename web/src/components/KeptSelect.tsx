"use client";

import { useEffect, useRef, type ComponentProps } from "react";

/**
 * A <select> that keeps its choice when the form comes back with an error.
 *
 * React resets a <form action> after every save, also when the save was refused.
 * Text boxes that React controls survive that, but a <select> jumps to the first
 * option on screen (even a controlled one), so the owner's choice looked cleared
 * and the next save sent the wrong one. Use this in any form with useActionState.
 */
export function KeptSelect(props: ComponentProps<"select">) {
  const ref = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    const select = ref.current;
    const form = select?.form;
    if (!select || !form) return;
    // "reset" fires just before the browser resets the fields: note the choice, then put it back.
    const keep = () => {
      const chosen = select.value;
      queueMicrotask(() => { select.value = chosen; });
    };
    form.addEventListener("reset", keep);
    return () => form.removeEventListener("reset", keep);
  }, []);
  return <select {...props} ref={ref} />;
}
