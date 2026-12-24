/** Line drawings for each centre. Breast: milk ducts meeting at the nipple. Prostate: glands around the urethra. */
export function Art({ theme, className = "" }: { theme: string; className?: string }) {
  const paths: string[] = [];
  const at = (r: number, a: number) => [200 + r * Math.cos(a), 200 + r * Math.sin(a)].map((n) => n.toFixed(1)).join(" ");
  if (theme === "blue") {
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2, w = 0.13, r = 132 + 18 * Math.sin(i * 2.1);
      paths.push(`M${at(16, a)} Q${at(70, a + 0.1)} ${at(r - 34, a)}`);
      for (const s of [-1, 0, 1]) { const b = a + s * w, e = r + (s ? 0 : 22); paths.push(`M${at(r - 34, a)} Q${at(r - 16, b)} ${at(e, b)} m-7 0 a7 7 0 1 0 14 0 a7 7 0 1 0 -14 0`); }
    }
  } else {
    [44, 78, 112, 146, 178].forEach((r, k) => {
      const n = 9 + k * 5;
      for (let i = 0; i < n; i++) { const a = ((i + (k % 2) / 2) / n) * Math.PI * 2, s = 9 + k * 1.1, [x, y] = at(r, a).split(" ").map(Number); paths.push(`M${x - s} ${y} q0 ${-s} ${s} ${-s} q${s * 0.9} 0 ${s} ${s * 0.9} q0 ${s} ${-s} ${s * 1.1} q${-s} 0 ${-s} ${-s}`); }
    });
    paths.push("M184 200a16 16 0 1 0 32 0a16 16 0 1 0 -32 0");
  }
  return <svg viewBox="0 0 400 400" aria-hidden className={`art ${className}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">{paths.map((d, i) => <path key={i} d={d} pathLength={1} style={{ "--i": Math.min(i, 60) } as React.CSSProperties} />)}</svg>;
}
