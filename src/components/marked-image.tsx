/** An image with numbered marks a clinician placed. x and y run from 0 to 1. */
export function MarkedImage({ src, alt, marks }: { src: string; alt: string; marks: { x: number; y: number; label: string }[] }) {
  return (
    <figure>
      <div className="flex justify-center overflow-hidden rounded-box bg-ink"><div className="relative">
        {/* eslint-disable-next-line @next/next/no-img-element -- private, encrypted file served by our own route */}
        <img src={src} alt={alt} className="block max-h-[70vh] w-auto max-w-full" />
        {marks.map((m, i) => <span key={i} aria-hidden style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }} className="absolute grid size-7 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white bg-brand text-[13px] font-bold text-white shadow">{i + 1}</span>)}
      </div></div>
      {marks.length > 0 && <figcaption className="mt-3"><ol className="space-y-1 text-[15px]">{marks.map((m, i) => <li key={i} className="flex gap-2"><span className="grid size-6 shrink-0 place-items-center rounded-full bg-brand text-[12px] font-bold text-white">{i + 1}</span>{m.label || "Marked area"}</li>)}</ol></figcaption>}
    </figure>
  );
}
