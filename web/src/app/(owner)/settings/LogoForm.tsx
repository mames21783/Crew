"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { removeLogo, uploadLogo, type LogoResult } from "./actions";

type Words = {
  logoTitle: string; logoHelp: string; logoPick: string; logoChange: string; logoRemove: string;
  logoSaving: string; logoSaved: string; logoError: string; logoNotReady: string;
};

const MAX_SIDE = 600;
const PNG_BUDGET = 700 * 1024;

/** Shrinks a photo or image to at most 600 px, keeping see-through backgrounds when it can. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d")!;
    const toBlob = (type: string, quality?: number) =>
      new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, type, quality));
    if (file.type !== "image/jpeg") {
      ctx.drawImage(img, 0, 0, w, h);
      const png = await toBlob("image/png");
      if (png && png.size <= PNG_BUDGET) return png;
      ctx.clearRect(0, 0, w, h);
    }
    // Photos (and big PNGs): JPEG on white.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const jpg = await toBlob("image/jpeg", 0.88);
    if (!jpg) throw new Error("no image");
    return jpg;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Ajustes → Tu logo: pick from photos or take a picture, see it, remove it. */
export function LogoForm({ logoUrl, businessName, words }: { logoUrl: string | null; businessName: string; words: Words }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [status, setStatus] = useState<"idle" | "saved" | "invalid" | "not-ready" | "failed">("idle");

  function done(result: LogoResult) {
    setStatus(result.ok ? "saved" : result.error);
    if (result.ok) router.refresh();
  }

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    startTransition(async () => {
      try {
        const blob = await shrink(file);
        const data = new FormData();
        data.set("logo", new File([blob], blob.type === "image/png" ? "logo.png" : "logo.jpg", { type: blob.type }));
        done(await uploadLogo(data));
      } catch {
        setStatus("invalid");
      }
    });
  }

  return (
    <section className="card mx-4 mt-4">
      <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{words.logoTitle}</h2>
      <p className="mt-1 mb-3 text-sm text-gray-600">{words.logoHelp}</p>
      <div className="flex items-center gap-3">
        <div className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-line bg-white">
          {logoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logoUrl} alt={businessName} className="h-full w-full object-contain p-1" />
          ) : (
            <span className="text-3xl" aria-hidden="true">🖼️</span>
          )}
        </div>
        <div className="flex flex-1 flex-col gap-2">
          <input ref={input} type="file" accept="image/*" className="hidden" onChange={onPick}
            aria-label={logoUrl ? words.logoChange : words.logoPick} data-testid="logo-input" />
          <button type="button" className="btn-secondary" disabled={pending} onClick={() => input.current?.click()}>
            {pending ? words.logoSaving : logoUrl ? words.logoChange : words.logoPick}
          </button>
          {logoUrl && !pending && (
            <button type="button" className="text-sm font-semibold text-red-700"
              onClick={() => startTransition(async () => done(await removeLogo()))}>
              {words.logoRemove}
            </button>
          )}
        </div>
      </div>
      {status === "saved" && <p className="mt-2 text-sm font-semibold text-brand-dark">{words.logoSaved}</p>}
      {(status === "invalid" || status === "failed") && <p className="mt-2 text-sm text-red-600">{words.logoError}</p>}
      {status === "not-ready" && <p className="mt-2 text-sm text-red-600">{words.logoNotReady}</p>}
    </section>
  );
}
