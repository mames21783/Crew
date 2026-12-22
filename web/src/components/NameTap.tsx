"use client";

/**
 * "I am Jane Smith": fills in the signer's name with one tap, for people who'd rather
 * not type. It only fills the box; checking the consent box and signing stay theirs.
 */
export function NameTap({ name, label, value, onPick, disabled }: {
  name: string; label: string; value: string; onPick: (name: string) => void; disabled?: boolean;
}) {
  if (!name.trim()) return null;
  const picked = value.trim() === name.trim();
  return (
    <button type="button" onClick={() => onPick(name.trim())} aria-pressed={picked} disabled={disabled} data-testid="name-tap"
      className={`mb-2 flex w-full items-center gap-3 rounded-xl border-2 px-3 py-3 text-left text-lg font-bold disabled:opacity-60 ${picked ? "border-brand bg-brand-light text-brand-dark" : "border-dashed border-amber-400 bg-amber-50 text-amber-900"}`}>
      <span className="text-2xl leading-none" aria-hidden="true">{picked ? "✓" : "👤"}</span>
      {label.replace("{name}", name.trim())}
    </button>
  );
}
