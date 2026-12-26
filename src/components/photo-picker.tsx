"use client";
import { useRef, useState, useTransition } from "react";
import { Camera, Trash } from "@phosphor-icons/react";
import { removePhoto, savePhoto } from "@/app/care-actions";
import { Avatar } from "./avatar";

/** Crops the middle of a photo to a small square. Redrawing it also drops hidden details such as where it was taken. */
async function square(file: File, side = 320) {
  const b = await createImageBitmap(file), s = Math.min(b.width, b.height), c = document.createElement("canvas");
  c.width = c.height = side;
  const g = c.getContext("2d")!;
  g.fillStyle = "#fff"; g.fillRect(0, 0, side, side); // see-through areas would turn black in a JPEG
  g.drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, side, side);
  return new Promise<Blob>((ok, no) => c.toBlob((x) => (x ? ok(x) : no(new Error("empty"))), "image/jpeg", 0.85));
}

export function PhotoPicker({ name, src, dark }: { name: string; src?: string; dark?: boolean }) {
  const input = useRef<HTMLInputElement>(null), [busy, go] = useTransition(), [note, setNote] = useState<{ ok?: boolean; message?: string }>({});
  const pick = (f?: File) => f && go(async () => {
    try { const form = new FormData(); form.set("photo", await square(f), "photo.jpg"); setNote(await savePhoto(form)); }
    catch { setNote({ message: "That file could not be opened as a photo. Try a JPEG, PNG or WebP image." }); }
    if (input.current) input.current.value = "";
  });
  const b = `inline-flex min-h-11 cursor-pointer items-center gap-1.5 text-[15px] font-semibold underline underline-offset-4 disabled:opacity-60 ${dark ? "text-white" : "text-ink"}`;
  return (
    <div className="shrink-0">
      <Avatar name={name} src={src} size="xl" className="ring-4 ring-white" />
      <input ref={input} id="profile-photo" type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
      <div className="mt-1 flex flex-wrap gap-x-4"><button type="button" disabled={busy} onClick={() => input.current?.click()} className={b}><Camera className="size-4" aria-hidden />{busy ? "Please wait" : src ? "Change photo" : "Add a photo"}</button>
        {src && <button type="button" disabled={busy} onClick={() => go(async () => setNote(await removePhoto()))} className={b}><Trash className="size-4" aria-hidden />Remove<span className="sr-only"> photo</span></button>}</div>
      {note.message && <p role={note.ok ? "status" : "alert"} className={`max-w-[26ch] text-[14px] ${note.ok ? "" : "rounded bg-alert-tint px-2 py-1 text-alert"}`}>{note.message}</p>}
    </div>
  );
}
