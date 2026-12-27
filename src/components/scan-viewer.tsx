"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowsOutCardinal, CircleHalf, MagnifyingGlassMinus, MagnifyingGlassPlus, MapPinPlus, Ruler, ArrowCounterClockwise, SunHorizon } from "@phosphor-icons/react";
import { paint, readScan, ScanError, type Frame, type Scan } from "@/lib/dicom";

export type ViewMark = { x: number; y: number; label: string; f?: number };
type Tool = "light" | "move" | "measure" | "mark";
type Loaded = { scan: Scan } | { error: string };
const PRESETS: [string, number, number][] = [["Soft tissue", 40, 400], ["Lung", -600, 1500], ["Bone", 400, 1800], ["Brain", 40, 80], ["Liver", 60, 160]];

async function fetchScan(url: string, progress: (n: number) => void) {
  if (url.startsWith("data:")) { const s = atob(url.slice(url.indexOf(",") + 1)), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return readScan(b); }
  const r = await fetch(url);
  if (!r.ok || !r.body) throw new ScanError("The scan could not be opened. Reload the page to try again.");
  const total = Number(r.headers.get("x-file-size")) || 0, parts: Uint8Array[] = [], rd = r.body.getReader(); let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (total) progress(got / total); }
  const b = new Uint8Array(got); let at = 0; for (const p of parts) { b.set(p, at); at += p.length; }
  return readScan(b);
}

/** Shows DICOM scans on the page: brightness, zoom, slices, measuring and marks. `files` can hold a whole series. */
export function ScanViewer({ files, start = 0, marks = [], onMark, markFile }: { files: { id: string; url: string; name: string }[]; start?: number; marks?: ViewMark[]; onMark?: (m: ViewMark) => void; markFile?: string }) {
  const [loaded, setLoaded] = useState<Record<string, Loaded>>({}), [pct, setPct] = useState(0), [at, setAt] = useState<{ file: number; frame: number }>({ file: start, frame: marks.find((m) => m.f)?.f ?? 0 });
  const [frame, setFrame] = useState<Frame | null>(null), [bad, setBad] = useState(""), [win, setWin] = useState<[number, number] | null>(null), [flip, setFlip] = useState(false), [tool, setTool] = useState<Tool>("light"), [view, setView] = useState({ z: 1, x: 0, y: 0 }), [line, setLine] = useState<[number, number, number, number] | null>(null), [size, setSize] = useState({ w: 600, h: 500 });
  const canvas = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), off = useRef<HTMLCanvasElement | null>(null), asked = useRef(new Set<string>()), touches = useRef(new Map<number, { x: number; y: number }>()), moved = useRef(false);
  const file = files[at.file], here = loaded[file.id], scan = here && "scan" in here ? here.scan : null;

  const load = useCallback((i: number, quiet = false) => {
    const f = files[i]; if (!f || asked.current.has(f.id)) return; asked.current.add(f.id);
    if (!quiet) setPct(0);
    fetchScan(f.url, quiet ? () => {} : setPct).then((s) => setLoaded((l) => ({ ...l, [f.id]: { scan: s } })), (e) => setLoaded((l) => ({ ...l, [f.id]: { error: e instanceof ScanError ? e.message : "The scan could not be opened." } })));
  }, [files]);
  useEffect(() => { load(at.file); }, [at.file, load]);
  useEffect(() => { if (scan) { load(at.file + 1, true); load(at.file - 1, true); } }, [scan, at.file, load]);
  // one slider runs through every slice of every file
  const slices = useMemo(() => files.flatMap((f, i) => { const l = loaded[f.id], n = l && "scan" in l ? l.scan.frames : 1; return Array.from({ length: n }, (_, k) => ({ file: i, frame: k })); }), [files, loaded]);
  const pos = Math.max(0, slices.findIndex((s) => s.file === at.file && s.frame === at.frame)), go = useCallback((n: number) => { const s = slices[Math.min(slices.length - 1, Math.max(0, n))]; if (s) setAt(s); }, [slices]);

  useEffect(() => {
    if (!scan) { setFrame(null); return; }
    let on = true; setBad("");
    scan.frame(at.frame).then((f) => { if (!on) return; setFrame(f); setWin((w) => w ?? ("grey" in f ? (scan.width ? [scan.centre ?? 0, scan.width] : [(f.low + f.high) / 2, Math.max(1, f.high - f.low)]) : [128, 256])); }, (e) => on && (setFrame(null), setBad(e instanceof ScanError ? e.message : "This slice could not be shown.")));
    return () => { on = false; };
  }, [scan, at.frame]);
  useEffect(() => { const o = new ResizeObserver(([e]) => { const w = e.contentRect.width; setSize({ w, h: Math.round(Math.min(innerHeight * 0.66, Math.max(300, w * 0.8))) }); }); o.observe(box.current!); return () => o.disconnect(); }, []);

  // how the picture sits in the box. Pixels that are not square are stretched to their true shape
  const fit = useMemo(() => { if (!scan) return null; const [r, c] = scan.spacing ?? [1, 1], w = scan.cols, h = scan.rows * (r / c), s = Math.min(size.w / w, size.h / h) * view.z; return { sx: s, sy: s * (r / c), x: (size.w - w * s) / 2 + view.x, y: (size.h - h * s) / 2 + view.y }; }, [scan, size, view]);
  useEffect(() => {
    if (!scan || !frame || !win) return;
    const o = (off.current ??= document.createElement("canvas")); o.width = scan.cols; o.height = scan.rows;
    const g = o.getContext("2d")!, img = g.createImageData(scan.cols, scan.rows); paint(frame, win[0], win[1], flip !== scan.invert, img.data); g.putImageData(img, 0, 0);
  }, [scan, frame, win, flip]);
  useEffect(() => {
    const c = canvas.current!, d = devicePixelRatio || 1; c.width = size.w * d; c.height = size.h * d; const g = c.getContext("2d")!; g.scale(d, d); g.fillStyle = "#05070b"; g.fillRect(0, 0, size.w, size.h);
    if (!fit || !frame || !off.current || !scan) return;
    g.imageSmoothingEnabled = fit.sx < 4; g.drawImage(off.current, fit.x, fit.y, scan.cols * fit.sx, scan.rows * fit.sy);
    const px = (x: number, y: number) => [fit.x + x * scan.cols * fit.sx, fit.y + y * scan.rows * fit.sy] as const;
    if (!markFile || markFile === file.id) marks.forEach((m, i) => { if ((m.f ?? 0) !== at.frame) return; const [x, y] = px(m.x, m.y); g.beginPath(); g.arc(x, y, 14, 0, 7); g.fillStyle = "#1450d2"; g.fill(); g.lineWidth = 2; g.strokeStyle = "#fff"; g.stroke(); g.fillStyle = "#fff"; g.font = "700 13px sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(String(i + 1), x, y + 0.5); });
    if (line) { const [a, b] = px(line[0], line[1]), [x, y] = px(line[2], line[3]); g.beginPath(); g.moveTo(a, b); g.lineTo(x, y); g.lineWidth = 2; g.strokeStyle = "#ffd54a"; g.stroke(); for (const [p, q] of [[a, b], [x, y]]) { g.beginPath(); g.arc(p, q, 4, 0, 7); g.fillStyle = "#ffd54a"; g.fill(); } }
  }, [fit, frame, win, flip, size, marks, line, scan, at.frame, file.id, markFile]);

  const spot = (e: { clientX: number; clientY: number }) => { const r = canvas.current!.getBoundingClientRect(); return [(e.clientX - r.left - fit!.x) / (scan!.cols * fit!.sx), (e.clientY - r.top - fit!.y) / (scan!.rows * fit!.sy)] as const; };
  const inside = (x: number, y: number) => x >= 0 && x <= 1 && y >= 0 && y <= 1;
  const zoom = (k: number) => setView((v) => { const z = Math.min(12, Math.max(1, v.z * k)); return z === 1 ? { z, x: 0, y: 0 } : { z, x: v.x * (z / v.z), y: v.y * (z / v.z) }; });
  const down = (e: React.PointerEvent) => { if (!fit) return; canvas.current!.setPointerCapture(e.pointerId); touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); moved.current = false; if (tool === "measure" && touches.current.size === 1) { const [x, y] = spot(e); if (inside(x, y)) setLine([x, y, x, y]); } };
  const move = (e: React.PointerEvent) => {
    const was = touches.current.get(e.pointerId); if (!was || !fit) return;
    const dx = e.clientX - was.x, dy = e.clientY - was.y; if (Math.abs(dx) + Math.abs(dy) > 2) moved.current = true;
    if (touches.current.size === 2) { const other = [...touches.current].find(([k]) => k !== e.pointerId)![1], d0 = Math.hypot(was.x - other.x, was.y - other.y), d1 = Math.hypot(e.clientX - other.x, e.clientY - other.y); if (d0 > 0) zoom(d1 / d0); }
    else if (tool === "light" && frame) { const k = win![1] / 300; setWin((v) => v && [v[0] + dy * k, Math.max(1, v[1] + dx * k)]); }
    else if (tool === "move") setView((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
    else if (tool === "measure") { const [x, y] = spot(e); setLine((l) => l && [l[0], l[1], Math.min(1, Math.max(0, x)), Math.min(1, Math.max(0, y))]); }
    touches.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  const up = (e: React.PointerEvent) => { const one = touches.current.size === 1; touches.current.delete(e.pointerId); if (tool === "mark" && one && !moved.current && onMark && fit && (!markFile || markFile === file.id)) { const [x, y] = spot(e); if (inside(x, y)) onMark({ x: +x.toFixed(4), y: +y.toFixed(4), label: "", f: at.frame }); } };
  useEffect(() => { const c = canvas.current!, f = (e: WheelEvent) => { e.preventDefault(); if (e.ctrlKey || slices.length < 2) zoom(e.deltaY < 0 ? 1.12 : 0.89); else go(pos + (e.deltaY > 0 ? 1 : -1)); }; c.addEventListener("wheel", f, { passive: false }); return () => c.removeEventListener("wheel", f); }, [slices.length, go, pos]);
  const reset = () => { setView({ z: 1, x: 0, y: 0 }); setLine(null); setFlip(false); setWin(scan?.width ? [scan.centre ?? 0, scan.width] : frame && "grey" in frame ? [(frame.low + frame.high) / 2, Math.max(1, frame.high - frame.low)] : [128, 256]); };
  const length = line && scan ? scan.spacing ? `${Math.hypot((line[2] - line[0]) * scan.cols * scan.spacing[1], (line[3] - line[1]) * scan.rows * scan.spacing[0]).toFixed(1)} mm` : `${Math.round(Math.hypot((line[2] - line[0]) * scan.cols, (line[3] - line[1]) * scan.rows))} pixels (this file does not give its real size)` : null;
  const grey = frame && "grey" in frame ? frame : null, error = here && "error" in here ? here.error : bad;
  const tools: [Tool, string, typeof Ruler][] = [["light", "Brightness", SunHorizon], ["move", "Move", ArrowsOutCardinal], ["measure", "Measure", Ruler], ...(onMark ? [["mark", "Mark", MapPinPlus] as [Tool, string, typeof Ruler]] : [])];
  const chip = (on: boolean) => `inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-[15px] font-semibold ${on ? "bg-sky text-ink" : "bg-white/10 text-white hover:bg-white/20"}`;
  return (
    <section aria-label="Scan viewer" className="overflow-hidden rounded-box bg-deep text-white">
      <div className="flex flex-wrap items-center gap-2 p-3" role="toolbar" aria-label="Scan tools">
        {tools.map(([k, t, I]) => <button key={k} type="button" aria-pressed={tool === k} className={chip(tool === k)} onClick={() => setTool(k)}><I className="size-5" aria-hidden />{t}</button>)}
        <span className="mx-1 hidden h-6 w-px bg-white/20 sm:block" aria-hidden />
        <button type="button" className={chip(false)} aria-label="Zoom out" onClick={() => zoom(0.8)}><MagnifyingGlassMinus className="size-5" aria-hidden /></button><button type="button" className={chip(false)} aria-label="Zoom in" onClick={() => zoom(1.25)}><MagnifyingGlassPlus className="size-5" aria-hidden /></button>
        <button type="button" aria-pressed={flip} className={chip(flip)} onClick={() => setFlip(!flip)}><CircleHalf className="size-5" aria-hidden />Invert</button><button type="button" className={chip(false)} onClick={reset}><ArrowCounterClockwise className="size-5" aria-hidden />Reset</button>
      </div>
      <div ref={box} className="relative">
        <canvas ref={canvas} role="img" aria-label={scan ? `${scan.modality || "Medical"} scan${slices.length > 1 ? `, slice ${pos + 1} of ${slices.length}` : ""}` : "Scan"} style={{ width: size.w, height: size.h }} className={`block touch-none ${tool === "move" ? "cursor-grab" : tool === "light" ? "cursor-ns-resize" : "cursor-crosshair"}`} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={(e) => touches.current.delete(e.pointerId)} />
        {!frame && <div role="status" className="absolute inset-0 grid place-items-center p-6 text-center">{error ? <p className="max-w-[40ch]">{error}</p> : <p>Opening the scan{pct > 0 && pct < 1 ? `, ${Math.round(pct * 100)}%` : ""}</p>}</div>}
        {length && <p role="status" className="absolute left-3 top-3 rounded-ctl bg-ink/80 px-3 py-1.5 font-semibold text-[#ffd54a]">{length}</p>}
      </div>
      <div className="grid gap-4 p-4 text-[15px]">
        {slices.length > 1 && <label className="grid gap-1"><span className="flex justify-between"><span className="font-semibold">Slice</span><span className="tabular-nums">{pos + 1} of {slices.length}</span></span><input type="range" min={0} max={slices.length - 1} value={pos} onChange={(e) => go(+e.target.value)} className="w-full accent-sky" /></label>}
        {grey && win && <div className="grid gap-4 sm:grid-cols-2"><label className="grid gap-1"><span className="font-semibold">Brightness</span><input type="range" min={0} max={1000} value={Math.round((1 - (win[0] - grey.low) / (grey.high - grey.low || 1)) * 1000)} onChange={(e) => setWin([grey.low + (1 - +e.target.value / 1000) * (grey.high - grey.low), win[1]])} className="w-full accent-sky" /></label><label className="grid gap-1"><span className="font-semibold">Contrast</span><input type="range" min={0} max={1000} value={Math.round((1 - win[1] / (2 * (grey.high - grey.low) || 1)) * 1000)} onChange={(e) => setWin([win[0], Math.max(1, (1 - +e.target.value / 1000) * 2 * (grey.high - grey.low))])} className="w-full accent-sky" /></label></div>}
        {grey && scan?.modality === "CT" && <div className="flex flex-wrap items-center gap-2"><span className="font-semibold">Show</span>{PRESETS.map(([t, c, w]) => <button key={t} type="button" aria-pressed={win?.[0] === c && win[1] === w} className={chip(win?.[0] === c && win[1] === w)} onClick={() => setWin([c, w])}>{t}</button>)}</div>}
        {scan && <p className="text-white/70">{[scan.modality, scan.description, scan.date, `${scan.cols} × ${scan.rows}`].filter(Boolean).join(" · ")}{scan.patient && <span className="block">Name inside the file: <strong className="text-white">{scan.patient}</strong>. Check it is the right person.</span>}</p>}
        <p className="text-white/70">For viewing and discussion only. A diagnosis needs a medical-grade display.</p>
      </div>
    </section>
  );
}
