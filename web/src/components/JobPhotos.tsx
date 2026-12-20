"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addJobPhoto, changeJobPhoto } from "@/lib/job-photo-actions";

export type JobPhotoWords = {
  title: string; help: string; before: string; after: string; add: string; saving: string;
  customerSees: string; del: string; confirmDelete: string; none: string; error: string; full: string; notReady: string;
};
type Photo = { id: string; kind: "before" | "after"; show_customer: boolean; url: string | null };

/** Shrinks a phone photo to at most 1600 px as a JPEG, so it uploads fast on a job site. */
async function shrink(file: File): Promise<Blob> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(img.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(img.naturalHeight * scale));
    const ctx = canvas.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const jpg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!jpg) throw new Error("no image");
    return jpg;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Before and after photos on a job: the owner's job page and the crew's Mi día. */
export function JobPhotos({ jobId, photos, words, manager }: { jobId: string; photos: Photo[]; words: JobPhotoWords; manager: boolean }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [busy, setBusy] = useState<"before" | "after" | null>(null);
  const [error, setError] = useState("");
  const inputs = { before: useRef<HTMLInputElement>(null), after: useRef<HTMLInputElement>(null) };

  const upload = async (kind: "before" | "after", file: File | undefined) => {
    if (!file) return;
    setError("");
    setBusy(kind);
    try {
      const data = new FormData();
      data.set("job_id", jobId);
      data.set("kind", kind);
      data.set("photo", await shrink(file).catch(() => file), "photo.jpg");
      const result = await addJobPhoto(data);
      if (result.ok) router.refresh();
      else setError(result.error === "full" ? words.full : result.error === "not-ready" ? words.notReady : words.error);
    } catch {
      setError(words.error);
    } finally {
      setBusy(null);
      if (inputs[kind].current) inputs[kind].current.value = "";
    }
  };

  const change = (id: string, fields: Record<string, string>) => {
    const data = new FormData();
    data.set("id", id);
    for (const [k, v] of Object.entries(fields)) data.set(k, v);
    start(async () => {
      const result = await changeJobPhoto(data);
      if (result.ok) router.refresh();
      else setError(words.error);
    });
  };

  const column = (kind: "before" | "after", label: string) => {
    const list = photos.filter((p) => p.kind === kind);
    return (
      <div data-testid={`job-photos-${kind}`}>
        <h3 className="text-sm font-bold">{label} <span className="font-normal text-muted">· {list.length}</span></h3>
        {list.length === 0 && <p className="mt-1 text-xs text-muted">{words.none}</p>}
        <ul className="mt-1.5 space-y-2">
          {list.map((p) => (
            <li key={p.id} className="overflow-hidden rounded-xl border border-line bg-white" data-testid="job-photo">
              {p.url && (
                <a href={p.url} target="_blank" rel="noreferrer">
                  {/* eslint-disable-next-line @next/next/no-img-element -- a signed private link */}
                  <img src={p.url} alt={label} className={`aspect-[4/3] w-full object-cover ${p.show_customer ? "" : "opacity-50"}`} />
                </a>
              )}
              {manager && (
                <div className="flex items-center gap-2 px-2 py-1.5 text-xs">
                  <label className="flex flex-1 items-center gap-1.5">
                    <input type="checkbox" checked={p.show_customer} disabled={pending}
                      onChange={(e) => change(p.id, { show_customer: e.target.checked ? "1" : "0" })} className="h-4 w-4 accent-[var(--color-brand)]" />
                    {words.customerSees}
                  </label>
                  <button type="button" disabled={pending} onClick={() => confirm(words.confirmDelete) && change(p.id, { delete: "1" })}
                    className="font-semibold text-red-700">{words.del}</button>
                </div>
              )}
            </li>
          ))}
        </ul>
        <label className={`btn-secondary mt-2 cursor-pointer py-2.5 text-[15px] ${busy ? "pointer-events-none opacity-50" : ""}`}>
          📷 {busy === kind ? words.saving : words.add}
          <input ref={inputs[kind]} type="file" accept="image/*" capture="environment" className="sr-only" data-testid={`job-photo-input-${kind}`}
            onChange={(e) => upload(kind, e.target.files?.[0])} />
        </label>
      </div>
    );
  };

  return (
    <section className="card" data-testid="job-photos">
      <h2 className="font-bold">📸 {words.title}</h2>
      <p className="mt-0.5 text-sm text-muted">{words.help}</p>
      <div className="mt-3 grid grid-cols-2 gap-3">
        {column("before", words.before)}
        {column("after", words.after)}
      </div>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-700">{error}</p>}
    </section>
  );
}
