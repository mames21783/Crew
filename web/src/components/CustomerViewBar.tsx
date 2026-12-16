"use client";

/**
 * Shown to the owner when they open a customer link (estimate or invoice).
 * Back returns to the app: the previous screen if there is one, otherwise `fallback`.
 */
export function CustomerViewBar({ title, help, back, fallback }: { title: string; help: string; back: string; fallback: string }) {
  const goBack = () => {
    const fromApp = document.referrer.startsWith(window.location.origin);
    if (fromApp && window.history.length > 1) window.history.back();
    else window.location.href = fallback;
  };
  return (
    <div className="sticky top-0 z-10 -mx-4 mb-4 flex items-center gap-3 border-b border-amber-200 bg-amber-50 px-4 pt-[max(env(safe-area-inset-top),0.75rem)] pb-3 print:hidden">
      <button type="button" onClick={goBack}
        className="shrink-0 rounded-full bg-white px-3 py-1.5 text-sm font-semibold text-amber-900 shadow-sm active:bg-amber-100">
        ← {back}
      </button>
      <div className="min-w-0">
        <p className="text-sm font-bold text-amber-900">👁️ {title}</p>
        <p className="text-xs text-amber-800">{help}</p>
      </div>
    </div>
  );
}
