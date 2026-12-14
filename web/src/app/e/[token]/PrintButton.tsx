"use client";

export function PrintButton({ label }: { label: string }) {
  return (
    <button type="button" onClick={() => window.print()}
      className="w-full rounded-xl py-3 text-sm font-semibold text-gray-600 active:bg-gray-100 print:hidden">
      {label}
    </button>
  );
}
