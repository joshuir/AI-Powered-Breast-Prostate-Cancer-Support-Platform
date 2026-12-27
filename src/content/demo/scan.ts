/**
 * A practice MRI series for the demo, drawn by this code: soft ovals with a small bright ball in the middle slices.
 * It is geometry, not a picture of a person. Written as a standard DICOM file so the scan viewer treats it like any other.
 */
export const SLICES = 20, SIZE = 144;
export function practiceScan(): Buffer {
  const te = new TextEncoder(), parts: Buffer[] = [];
  const el = (g: number, e: number, vr: string, value: string | Buffer | number[]) => {
    let v = typeof value === "string" ? Buffer.from(te.encode(value)) : Buffer.isBuffer(value) ? value : Buffer.from(new Uint16Array(value).buffer);
    if (v.length % 2) v = Buffer.concat([v, Buffer.from(vr === "UI" ? "\0" : " ")]);
    const long = vr === "OW" || vr === "OB", h = Buffer.alloc(long ? 12 : 8);
    h.writeUInt16LE(g, 0); h.writeUInt16LE(e, 2); h.write(vr, 4, "latin1"); if (long) h.writeUInt32LE(v.length, 8); else h.writeUInt16LE(v.length, 6);
    return Buffer.concat([h, v]);
  };
  const cls = "1.2.840.10008.5.1.4.1.1.7.3", uid = "1.2.826.0.1.3680043.8.498.20261227", syntax = "1.2.840.10008.1.2.1";
  const meta = Buffer.concat([el(2, 1, "OB", Buffer.from([0, 1])), el(2, 2, "UI", cls), el(2, 3, "UI", uid), el(2, 0x10, "UI", syntax), el(2, 0x12, "UI", "1.2.826.0.1.3680043.8.498.1")]);
  const len = Buffer.alloc(4); len.writeUInt32LE(meta.length);
  parts.push(Buffer.alloc(128), Buffer.from("DICM"), el(2, 0, "UL", len), meta);
  parts.push(el(8, 0x16, "UI", cls), el(8, 0x18, "UI", uid), el(8, 0x60, "CS", "MR"), el(8, 0x103e, "LO", "Practice series, computer made"), el(0x10, 0x10, "PN", "PRACTICE^SCAN"), el(0x10, 0x20, "LO", "PRACTICE"), el(0x20, 0xd, "UI", `${uid}.1`), el(0x20, 0xe, "UI", `${uid}.2`));
  parts.push(el(0x28, 2, "US", [1]), el(0x28, 4, "CS", "MONOCHROME2"), el(0x28, 8, "IS", String(SLICES)), el(0x28, 0x10, "US", [SIZE]), el(0x28, 0x11, "US", [SIZE]), el(0x28, 0x100, "US", [16]), el(0x28, 0x101, "US", [12]), el(0x28, 0x102, "US", [11]), el(0x28, 0x103, "US", [0]), el(0x28, 0x1050, "DS", "900"), el(0x28, 0x1051, "DS", "1800"));
  const px = new Uint16Array(SLICES * SIZE * SIZE); let seed = 11, at = 0;
  const noise = () => ((seed = (seed * 48271) % 2147483647) / 2147483647 - 0.5) * 60, soft = (d: number) => Math.min(1, Math.max(0, (1 - d) * 9));
  for (let z = 0; z < SLICES; z++) { const s = Math.sqrt(Math.max(0.05, 1 - ((z - 9.5) / 11) ** 2));
    for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) {
      const u = (x / SIZE - 0.5) * 2, v = (y / SIZE - 0.5) * 2, oval = (cx: number, cy: number, rx: number, ry: number) => Math.hypot((u - cx) / (rx * s), (v - cy) / (ry * s));
      const wave = 0.5 + 0.5 * Math.sin(u * 9 + Math.sin(v * 7 + z * 0.4) * 2), ball = Math.hypot((u - 0.3) / 0.12, (v + 0.14) / 0.12, (z - 10) / 3.4);
      let g = 40 + noise() * 0.5; g += soft(oval(0, 0, 0.9, 0.76)) * 760; g += soft(oval(0, 0.02, 0.8, 0.66)) * (wave * 260 - 330); g += soft(oval(-0.32, 0.12, 0.2, 0.28)) * 260; g += soft(oval(0.08, 0.38, 0.16, 0.12)) * -220; g += soft(ball) * 980 + noise();
      px[at++] = Math.max(0, Math.min(4095, Math.round(g)));
    } }
  parts.push(el(0x7fe0, 0x10, "OW", Buffer.from(px.buffer)));
  return Buffer.concat(parts);
}
