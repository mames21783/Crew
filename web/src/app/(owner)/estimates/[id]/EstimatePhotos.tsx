"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { MeasureButton, type MeasureWords } from "@/components/MeasureButton";
import { addEstimatePhoto, deleteEstimatePhoto, updateEstimatePhoto, type PhotoResult } from "./photo-actions";

export type PhotoWords = MeasureWords & {
  photosTitle: string; photosHelp: string; photoTake: string; photoPick: string; photoSaving: string;
  photoCaptionPh: string; photoCustomerSees: string; photoDelete: string; photoConfirmDelete: string;
  photoError: string; photoFull: string; photoNotReady: string; photoSaveNote: string;
};

type Photo = { id: string; caption: string; show_customer: boolean; url: string | null };

const MAX_SIDE = 1600;

/** Shrinks a phone photo to at most 1600 px as a JPEG, so it uploads fast on a job site. */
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
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    const jpg = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    if (!jpg) throw new Error("no image");
    return jpg;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function PhotoCard({ photo, words, canEdit }: { photo: Photo; words: PhotoWords; canEdit: boolean }) {
  const router = useRouter();
  const [caption, setCaption] = useState(photo.caption);
  const [pending, start] = useTransition();
  const changed = caption.trim() !== photo.caption;

  function save(fields: Record<string, string>) {
    const data = new FormData();
    data.set("id", photo.id);
    for (const [k, v] of Object.entries(fields)) data.set(k, v);
    start(async () => {
      const result = fields.delete ? await deleteEstimatePhoto(data) : await updateEstimatePhoto(data);
      if (result.ok) router.refresh();
    });
  }

  return (
    <li className="overflow-hidden rounded-xl border border-line bg-white" data-testid="estimate-photo">
      {photo.url ? (
        <a href={photo.url} target="_blank" rel="noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element -- a signed private link */}
          <img src={photo.url} alt={photo.caption || words.photosTitle} className="aspect-[4/3] w-full bg-gray-100 object-cover" />
        </a>
      ) : (
        <div className="grid aspect-[4/3] place-items-center bg-gray-100 text-3xl" aria-hidden="true">🖼️</div>
      )}
      {canEdit ? (
        <div className="space-y-1.5 p-2">
          <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={200}
            placeholder={words.photoCaptionPh} aria-label={words.photoCaptionPh}
            className="field-input py-1.5" />
          {changed && (
            <button type="button" className="w-full rounded-lg bg-brand py-1.5 text-sm font-semibold text-white"
              disabled={pending} onClick={() => save({ caption })}>
              {words.photoSaveNote}
            </button>
          )}
          <label className="flex items-center gap-2 text-xs text-gray-700">
            <input type="checkbox" checked={photo.show_customer} disabled={pending}
              onChange={(e) => save({ show_customer: e.target.checked ? "1" : "0" })} />
            {words.photoCustomerSees}
          </label>
          <button type="button" className="text-xs font-semibold text-red-700" disabled={pending}
            onClick={() => { if (window.confirm(words.photoConfirmDelete)) save({ delete: "1" }); }}>
            {words.photoDelete}
          </button>
        </div>
      ) : (
        photo.caption && <p className="p-2 text-sm">{photo.caption}</p>
      )}
    </li>
  );
}

/** "Photos & measurements" on an estimate: take a picture, pick from the phone, or open the tape measure. */
export function EstimatePhotos({ estimateId, photos, words, canEdit, limit }: {
  estimateId: string; photos: Photo[]; words: PhotoWords; canEdit: boolean; limit: number;
}) {
  const camera = useRef<HTMLInputElement>(null);
  const library = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [pending, start] = useTransition();
  const [error, setError] = useState<"" | "invalid" | "full" | "not-ready" | "failed">("");

  function onPick(event: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []).slice(0, Math.max(0, limit - photos.length));
    event.target.value = "";
    if (files.length === 0) {
      if (photos.length >= limit) setError("full");
      return;
    }
    setError("");
    start(async () => {
      let result: PhotoResult = { ok: true };
      for (const file of files) {
        try {
          const blob = await shrink(file);
          const data = new FormData();
          data.set("estimate_id", estimateId);
          data.set("photo", new File([blob], "photo.jpg", { type: "image/jpeg" }));
          result = await addEstimatePhoto(data);
        } catch {
          result = { ok: false, error: "invalid" };
        }
        if (!result.ok) break;
      }
      if (!result.ok) setError(result.error);
      router.refresh();
    });
  }

  return (
    <section className="card mx-4 mt-3" data-testid="estimate-photos">
      <h2 className="text-xs font-semibold tracking-wide text-gray-500 uppercase">{words.photosTitle}</h2>
      {canEdit && (
        <>
          <p className="mt-1 text-sm text-gray-600">{words.photosHelp}</p>
          {/* capture opens the camera right away; the other input lets them pick several from Photos. */}
          <input ref={camera} type="file" accept="image/*" capture="environment" className="hidden"
            onChange={onPick} data-testid="photo-camera-input" />
          <input ref={library} type="file" accept="image/*" multiple className="hidden"
            onChange={onPick} data-testid="photo-input" />
          <div className="mt-3 grid grid-cols-3 gap-2">
            <button type="button" className="btn-secondary px-1 text-sm" disabled={pending} onClick={() => camera.current?.click()}>
              {words.photoTake}
            </button>
            <button type="button" className="btn-secondary px-1 text-sm" disabled={pending} onClick={() => library.current?.click()}>
              {words.photoPick}
            </button>
            <MeasureButton words={words} className="btn-secondary px-1 text-sm" />
          </div>
          {pending && <p role="status" className="mt-2 text-sm font-semibold text-brand-dark">{words.photoSaving}</p>}
          {error && (
            <p role="alert" className="mt-2 text-sm text-red-600">
              {error === "full" ? words.photoFull.replace("{n}", String(limit))
                : error === "not-ready" ? words.photoNotReady : words.photoError}
            </p>
          )}
        </>
      )}
      {photos.length > 0 && (
        <ul className="mt-3 grid grid-cols-2 gap-2">
          {photos.map((p) => <PhotoCard key={p.id} photo={p} words={words} canEdit={canEdit} />)}
        </ul>
      )}
    </section>
  );
}
