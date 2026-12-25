"use client";
import { useEffect, useRef } from "react";

/**
 * The hero's "lens": a field of cells seen through a microscope, in three depth layers that drift
 * with the pointer. Inside the lens the cells are magnified and drawn in detail. One cell has an
 * irregular nucleus; the lens ring lights up when it passes over it. It is decoration only
 * (aria-hidden). It holds still for reduced motion and pauses when off screen or in a hidden tab.
 */
type Cell = { x: number; y: number; z: number; r: number; rot: number; sq: number; nx: number; ny: number; nr: number; ph: number; dots: [number, number, number][]; odd?: boolean };

function rng(seed: number) { return () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646; }

function makeCells(w: number, h: number) {
  const r = rng(20261224), n = Math.round(Math.min(240, Math.max(90, (w * h) / 5200))), out: Cell[] = [];
  for (let i = 0; i < n; i++) {
    const z = i % 3 === 0 ? 0.35 + r() * 0.15 : i % 3 === 1 ? 0.6 + r() * 0.15 : 0.88 + r() * 0.12;
    out.push({ x: r() * w, y: r() * h, z, r: (10 + r() * 12) * (0.55 + z * 0.75), rot: r() * Math.PI, sq: 0.72 + r() * 0.26, nx: (r() - 0.5) * 0.35, ny: (r() - 0.5) * 0.35, nr: 0.3 + r() * 0.1, ph: r() * Math.PI * 2, dots: Array.from({ length: 5 }, () => [(r() - 0.5) * 0.5, (r() - 0.5) * 0.5, 0.05 + r() * 0.05]) });
  }
  // the one irregular cell sits in view, right of centre on wide screens
  const odd = out.find((c) => c.z > 0.85)!;
  Object.assign(odd, { x: w * (w > 900 ? 0.75 : 0.6), y: w > 900 ? h * 0.34 : Math.min(h * 0.2, 165), odd: true, nr: 0.52, r: 26 });
  return out.sort((a, b) => a.z - b.z);
}

function blob(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, rot: number, t: number, ph: number, wob: number) {
  ctx.beginPath();
  for (let k = 0; k <= 24; k++) {
    const a = (k / 24) * Math.PI * 2, f = 1 + Math.sin(a * 3 + t * 0.9 + ph) * wob + Math.sin(a * 5 - t * 0.6 + ph) * wob * 0.5;
    const px = Math.cos(a) * rx * f, py = Math.sin(a) * ry * f;
    const X = x + px * Math.cos(rot) - py * Math.sin(rot), Y = y + px * Math.sin(rot) + py * Math.cos(rot);
    k ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y);
  }
  ctx.closePath();
}

export function HeroField() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current!, ctx = cv.getContext("2d")!;
    const still = matchMedia("(prefers-reduced-motion: reduce)").matches, fine = matchMedia("(pointer: fine)").matches;
    let w = 0, h = 0, cells: Cell[] = [], raf = 0, visible = true, last = performance.now(), t = 0;
    const ptr = { x: 0, y: 0, tx: 0, ty: 0, inside: false, lx: 0, ly: 0 };
    let hot = 0; // how lit the lens ring is, 0 to 1

    const size = () => {
      const b = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
      w = b.width; h = b.height; cv.width = Math.round(w * d); cv.height = Math.round(h * d); ctx.setTransform(d, 0, 0, d, 0, 0);
      cells = makeCells(w, h);
      ptr.lx = ptr.x = cx(); ptr.ly = ptr.y = cy();
    };
    const lensR = () => (w > 900 ? Math.max(110, Math.min(170, h * 0.2)) : Math.max(78, Math.min(110, w * 0.26)));
    const cx = () => w * (w > 900 ? 0.76 : 0.56), cy = () => (w > 900 ? h * 0.36 : Math.min(h * 0.2, 165));

    const drawCell = (c: Cell, x: number, y: number, s: number, detail: boolean) => {
      const a = detail ? 1 : 0.18 + c.z * 0.42, rx = c.r * s, ry = c.r * c.sq * s;
      blob(ctx, x, y, rx, ry, c.rot, t, c.ph, detail ? 0.045 : 0.03);
      ctx.fillStyle = `rgba(20,80,210,${(detail ? 0.22 : 0.1) * a})`; ctx.fill();
      ctx.lineWidth = detail ? 1.6 : 1; ctx.strokeStyle = c.odd && detail ? `rgba(140,184,255,${0.65 + hot * 0.35})` : `rgba(188,213,255,${0.55 * a})`; ctx.stroke();
      const nx = x + c.nx * rx, ny = y + c.ny * ry, nr = c.r * c.nr * s;
      blob(ctx, nx, ny, nr, nr * (c.odd ? 0.78 : 0.92), c.rot + 0.6, t * (c.odd ? 1.6 : 1), c.ph + 1, c.odd ? 0.16 : 0.04);
      ctx.fillStyle = c.odd && detail ? `rgba(140,184,255,${0.35 + hot * 0.25})` : `rgba(188,213,255,${(detail ? 0.3 : 0.16) * a})`; ctx.fill();
      if (detail) {
        ctx.fillStyle = "rgba(230,239,255,.55)";
        for (const [dx, dy, dr] of c.dots.slice(0, c.odd ? 5 : 3)) { ctx.beginPath(); ctx.arc(nx + dx * nr * 2, ny + dy * nr * 2, Math.max(0.8, dr * nr * 2), 0, 7); ctx.fill(); }
      }
    };

    const frame = (now: number) => {
      const dt = Math.min(64, now - last); last = now; if (!still) t += dt / 1000;
      // the lens follows the pointer, or wanders slowly on touch screens and when the pointer is away
      if (!fine || !ptr.inside) { ptr.tx = cx() + Math.sin(t * 0.23) * w * (w > 900 ? 0.12 : 0.2); ptr.ty = cy() + Math.sin(t * 0.37 + 1) * (w > 900 ? h * 0.12 : 30); }
      const k = still ? 1 : 1 - Math.pow(0.0025, dt / 1000);
      ptr.lx += (ptr.tx - ptr.lx) * k; ptr.ly += (ptr.ty - ptr.ly) * k;
      const px = (ptr.lx / w - 0.5) * 2, py = (ptr.ly / h - 0.5) * 2, L = lensR(), M = 1.75;

      ctx.clearRect(0, 0, w, h);
      const at = (c: Cell): [number, number] => [c.x - px * 26 * c.z + Math.sin(t * 0.3 + c.ph) * 3 * c.z, c.y - py * 18 * c.z + Math.cos(t * 0.25 + c.ph) * 3 * c.z];
      for (const c of cells) { const [x, y] = at(c); if (x > -40 && x < w + 40 && y > -40 && y < h + 40) drawCell(c, x, y, 1, false); }

      // the lens: glass, magnified cells, reticle
      ctx.save(); ctx.beginPath(); ctx.arc(ptr.lx, ptr.ly, L, 0, 7); ctx.clip();
      const bg = ctx.createRadialGradient(ptr.lx, ptr.ly, 0, ptr.lx, ptr.ly, L); bg.addColorStop(0, "rgba(28,70,170,.42)"); bg.addColorStop(1, "rgba(12,22,48,.92)"); ctx.fillStyle = bg; ctx.fillRect(ptr.lx - L, ptr.ly - L, L * 2, L * 2);
      let over = false;
      for (const c of cells) {
        const [x, y] = at(c), mx = ptr.lx + (x - ptr.lx) * M, my = ptr.ly + (y - ptr.ly) * M;
        if (Math.hypot(mx - ptr.lx, my - ptr.ly) > L + c.r * M) continue;
        drawCell(c, mx, my, M, true);
        if (c.odd && Math.hypot(mx - ptr.lx, my - ptr.ly) < L * 0.7) over = true;
      }
      const g = ctx.createRadialGradient(ptr.lx - L * 0.45, ptr.ly - L * 0.55, 0, ptr.lx, ptr.ly, L);
      g.addColorStop(0, "rgba(255,255,255,.14)"); g.addColorStop(0.45, "rgba(255,255,255,0)"); g.addColorStop(1, "rgba(0,0,0,.28)");
      ctx.fillStyle = g; ctx.fillRect(ptr.lx - L, ptr.ly - L, L * 2, L * 2); ctx.restore();
      hot += ((over ? 1 : 0) - hot) * (still ? 1 : Math.min(1, dt / 220));

      ctx.lineWidth = 1.5; ctx.strokeStyle = `rgba(${Math.round(188 - hot * 48)},${Math.round(213 - hot * 29)},255,${0.55 + hot * 0.4})`;
      ctx.beginPath(); ctx.arc(ptr.lx, ptr.ly, L, 0, 7); ctx.stroke();
      ctx.lineWidth = 1; ctx.strokeStyle = "rgba(188,213,255,.35)";
      for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2 + t * 0.05, l = i % 12 === 0 ? 12 : i % 4 === 0 ? 7 : 4; ctx.beginPath(); ctx.moveTo(ptr.lx + Math.cos(a) * (L + 4), ptr.ly + Math.sin(a) * (L + 4)); ctx.lineTo(ptr.lx + Math.cos(a) * (L + 4 + l), ptr.ly + Math.sin(a) * (L + 4 + l)); ctx.stroke(); }
      ctx.beginPath(); ctx.moveTo(ptr.lx - 9, ptr.ly); ctx.lineTo(ptr.lx + 9, ptr.ly); ctx.moveTo(ptr.lx, ptr.ly - 9); ctx.lineTo(ptr.lx, ptr.ly + 9); ctx.stroke();
      if (hot > 0.05) {
        ctx.font = "600 12px 'Hanken Grotesk Variable', system-ui, sans-serif"; ctx.textBaseline = "middle";
        const lab = "IRREGULAR NUCLEUS · NEEDS A CLOSER LOOK", tx = ptr.lx - ctx.measureText(lab).width / 2, ty = w > 900 ? ptr.ly + L + 30 : ptr.ly - L - 26;
        ctx.globalAlpha = hot; ctx.fillStyle = "rgba(140,184,255,1)"; ctx.fillText(lab, Math.max(8, Math.min(w - ctx.measureText(lab).width - 8, tx)), ty); ctx.globalAlpha = 1;
      }
      if (!still && visible) raf = requestAnimationFrame(frame);
    };
    const start = () => { cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(frame); };

    const move = (e: PointerEvent) => { if (e.pointerType !== "mouse") return; const b = cv.getBoundingClientRect(); ptr.tx = e.clientX - b.left; ptr.ty = e.clientY - b.top; ptr.inside = ptr.ty >= 0 && ptr.ty <= h; if (still) requestAnimationFrame(frame); };
    const leave = () => { ptr.inside = false; };
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; if (visible && !still) start(); else cancelAnimationFrame(raf); });
    const vis = () => { visible = !document.hidden; if (visible && !still) start(); else cancelAnimationFrame(raf); };
    const ro = new ResizeObserver(() => { size(); if (still) requestAnimationFrame(frame); });
    size(); ro.observe(cv); io.observe(cv);
    const host = cv.parentElement!;
    host.addEventListener("pointermove", move); host.addEventListener("pointerleave", leave); document.addEventListener("visibilitychange", vis);
    if (still) requestAnimationFrame(frame); else start();
    return () => { cancelAnimationFrame(raf); ro.disconnect(); io.disconnect(); host.removeEventListener("pointermove", move); host.removeEventListener("pointerleave", leave); document.removeEventListener("visibilitychange", vis); };
  }, []);
  return <canvas ref={ref} aria-hidden className="absolute inset-0 size-full" />;
}
