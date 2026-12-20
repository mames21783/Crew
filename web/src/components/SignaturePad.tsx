"use client";

import { useEffect, useRef, useState } from "react";

/**
 * A box to sign with a finger (or mouse). Puts the drawing, as a PNG data URL,
 * in a hidden input called `name`. Empty when nothing is drawn.
 * With `storageKey`, the drawing is kept in this tab (sessionStorage) and comes
 * back if the person leaves the page and returns.
 */
export function SignaturePad({ name, label, clearLabel, hint, storageKey }: { name: string; label: string; clearLabel: string; hint?: string; storageKey?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    const c = canvas.current;
    if (!c) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    c.width = c.offsetWidth * ratio;
    c.height = c.offsetHeight * ratio;
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio);
    ctx.lineWidth = 2.4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#13201b";
    const saved = storageKey ? sessionStorage.getItem(storageKey) : null;
    if (saved?.startsWith("data:image/png;base64,")) {
      const img = new Image();
      img.onload = () => {
        ctx.drawImage(img, 0, 0, c.offsetWidth, c.offsetHeight);
        setValue(saved);
      };
      img.src = saved;
    }
  }, [storageKey]);

  const keep = (v: string) => {
    setValue(v);
    if (!storageKey) return;
    try {
      if (v) sessionStorage.setItem(storageKey, v);
      else sessionStorage.removeItem(storageKey);
    } catch {
      // Storage full or blocked: the drawing still works, it just isn't kept.
    }
  };

  const point = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Some browsers refuse capture; drawing still works without it.
    }
    drawing.current = true;
    last.current = point(e);
    const ctx = e.currentTarget.getContext("2d")!;
    ctx.beginPath();
    ctx.arc(last.current.x, last.current.y, 1.1, 0, Math.PI * 2);
    ctx.fillStyle = "#13201b";
    ctx.fill();
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing.current || !last.current) return;
    const p = point(e);
    const ctx = e.currentTarget.getContext("2d")!;
    ctx.beginPath();
    ctx.moveTo(last.current.x, last.current.y);
    ctx.lineTo(p.x, p.y);
    ctx.stroke();
    last.current = p;
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    last.current = null;
    keep(canvas.current?.toDataURL("image/png") ?? "");
  };
  const clear = () => {
    const c = canvas.current;
    if (!c) return;
    c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    keep("");
  };

  return (
    <div>
      <div className="flex items-center justify-between">
        <span className="field-label">{label}</span>
        {value && (
          <button type="button" onClick={clear} className="text-sm font-semibold text-brand">{clearLabel}</button>
        )}
      </div>
      <canvas
        ref={canvas}
        aria-label={label}
        data-testid="signature-pad"
        className="h-36 w-full touch-none rounded-xl border-2 border-dashed border-line bg-white"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onPointerLeave={up}
      />
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
      <input type="hidden" name={name} value={value} />
    </div>
  );
}
