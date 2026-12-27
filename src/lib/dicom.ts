import dicomParser from "dicom-parser";

/** Reads DICOM scan files in the browser. Nothing leaves the page: every step runs on the viewer's own device. */
export type Codec = { getEncodedBuffer(n: number): Uint8Array; decode(): void; getFrameInfo(): { width: number; height: number; bitsPerSample: number; componentCount: number; isSigned?: boolean }; getDecodedBuffer(): Uint8Array; delete(): void };
export type Frame = { grey: Float32Array; low: number; high: number } | { rgba: Uint8ClampedArray };
export type Scan = {
  rows: number; cols: number; frames: number; colour: boolean; invert: boolean; centre: number | null; width: number | null;
  /** millimetres per pixel, down and across, when the file says */ spacing: [number, number] | null;
  modality: string; patient: string; date: string; description: string; slice: number;
  frame(i: number): Promise<Frame>;
};
export class ScanError extends Error {}
const LITTLE = "1.2.840.10008.1.2.1", IMPLICIT = "1.2.840.10008.1.2", BIG = "1.2.840.10008.1.2.2", RLE = "1.2.840.10008.1.2.5";
const JPEG8 = "1.2.840.10008.1.2.4.50", LOSSLESS = ["1.2.840.10008.1.2.4.57", "1.2.840.10008.1.2.4.70"], JLS = ["1.2.840.10008.1.2.4.80", "1.2.840.10008.1.2.4.81"], J2K = ["1.2.840.10008.1.2.4.90", "1.2.840.10008.1.2.4.91"];

export function readScan(bytes: Uint8Array): Scan {
  let d: dicomParser.DataSet;
  try { d = dicomParser.parseDicom(bytes); } catch { throw new ScanError("This file could not be read as a scan. It may be damaged or incomplete."); }
  const syntax = d.string("x00020010") ?? IMPLICIT, px = d.elements.x7fe00010;
  const rows = d.uint16("x00280010") ?? 0, cols = d.uint16("x00280011") ?? 0;
  if (!px || !rows || !cols) throw new ScanError("This DICOM file has no picture in it. It may be a report or an index.");
  const spp = d.uint16("x00280002") ?? 1, alloc = d.uint16("x00280100") ?? 16, stored = d.uint16("x00280101") ?? alloc, signed = d.uint16("x00280103") === 1, planar = d.uint16("x00280006") === 1;
  const light = (d.string("x00280004") ?? "MONOCHROME2").trim(), frames = Math.max(1, parseInt(d.string("x00280008") ?? "1") || 1);
  const num = (t: string, i = 0) => { const s = d.string(t, i), v = s === undefined ? NaN : parseFloat(s); return Number.isFinite(v) ? v : null; };
  const slope = num("x00281053") ?? 1, intercept = num("x00281052") ?? 0, palette = light === "PALETTE COLOR", colour = spp > 1 || palette, big = syntax === BIG;
  const n = rows * cols, count = n * spp;

  /** One frame as plain little-endian samples, or a picture the browser already turned into colours. */
  async function raw(i: number): Promise<{ data: Uint8Array; bits: number; interleaved: boolean; signed: boolean; rgb?: boolean } | { rgba: Uint8ClampedArray }> {
    if ([LITTLE, IMPLICIT, BIG].includes(syntax)) {
      const two = light === "YBR_FULL_422" ? 2 / 3 : 1, size = alloc === 1 ? Math.ceil(n / 8) : count * two * (alloc / 8), at = alloc === 1 ? px.dataOffset + Math.floor((i * n) / 8) : px.dataOffset + i * size;
      if (at + size > bytes.length + 1) throw new ScanError("Part of this scan is missing. Ask for the file again.");
      let data = bytes.slice(at, at + size);
      if (big && alloc > 8) { const w = alloc / 8, o = new Uint8Array(data.length); for (let k = 0; k + w <= data.length; k += w) for (let b = 0; b < w; b++) o[k + b] = data[k + w - 1 - b]; data = o; }
      return { data, bits: alloc, interleaved: !planar, signed };
    }
    if (!px.encapsulatedPixelData || !px.fragments) throw new ScanError("This scan is saved in a way we cannot show yet. You can still download it.");
    const enc = px.basicOffsetTable?.length ? dicomParser.readEncapsulatedImageFrame(d, px, i) : frames === 1 ? dicomParser.readEncapsulatedPixelDataFromFragments(d, px, 0, px.fragments.length) : px.fragments.length === frames ? dicomParser.readEncapsulatedPixelDataFromFragments(d, px, i) : dicomParser.readEncapsulatedImageFrame(d, px, i, dicomParser.createJPEGBasicOffsetTable(d, px));
    if (syntax === RLE) return { data: unRle(enc, count, spp, alloc / 8), bits: alloc, interleaved: true, signed };
    if (syntax === JPEG8) return browserJpeg(enc, rows, cols);
    if (LOSSLESS.includes(syntax)) { const { Decoder } = await import("jpeg-lossless-decoder-js"); const out = new Decoder().decompress(enc.buffer as ArrayBuffer, enc.byteOffset, enc.byteLength); return { data: new Uint8Array(out as ArrayBuffer), bits: alloc, interleaved: true, signed, rgb: true }; }
    const j2k = J2K.includes(syntax);
    if (j2k || JLS.includes(syntax)) {
      const c = j2k ? new (await (await import("@cornerstonejs/codec-openjpeg/decode")).default()).J2KDecoder() : new (await (await import("@cornerstonejs/codec-charls/decode")).default()).JpegLSDecoder();
      try { c.getEncodedBuffer(enc.length).set(enc); c.decode(); const f = c.getFrameInfo(), out = c.getDecodedBuffer().slice(); return { data: out, bits: f.bitsPerSample > 8 ? 16 : 8, interleaved: true, signed: f.isSigned ?? signed, rgb: true }; } finally { c.delete(); }
    }
    throw new ScanError("This scan uses a type of compression we cannot show yet. You can still download it.");
  }
  async function frame(i: number): Promise<Frame> {
    const r = await raw(Math.min(Math.max(0, i), frames - 1));
    if ("rgba" in r) { if (colour) return r; const g = new Float32Array(n); for (let k = 0; k < n; k++) g[k] = r.rgba[k * 4] * slope + intercept; return range(g); }
    if (palette) return { rgba: fromPalette(d, r.data, n, r.bits, big) };
    const v = new DataView(r.data.buffer, r.data.byteOffset, r.data.byteLength), read = reader(v, r.bits, r.signed, stored);
    if (!colour) { const g = new Float32Array(n), max = r.bits === 1 ? r.data.length * 8 : Math.floor(r.data.length / (r.bits / 8)); for (let k = 0; k < Math.min(n, max); k++) g[k] = read(k) * slope + intercept; return range(g); }
    const rgba = new Uint8ClampedArray(n * 4), down = r.bits === 32 ? 2 ** 24 : r.bits === 16 ? 2 ** Math.max(0, stored - 8) : 1, ybr = light.startsWith("YBR_FULL") && !r.rgb || light.startsWith("YBR_FULL") && JLS.includes(syntax), half = light === "YBR_FULL_422" && r.data.length < n * 3;
    for (let k = 0; k < n; k++) {
      let a, b, c;
      if (half) { const q = (k >> 1) * 4; a = read(q + (k & 1)); b = read(q + 2); c = read(q + 3); }
      else if (r.interleaved) { a = read(k * spp); b = read(k * spp + 1); c = read(k * spp + 2); } else { a = read(k); b = read(n + k); c = read(2 * n + k); }
      if (down > 1) { a /= down; b /= down; c /= down; }
      if (ybr) { const y = a, cb = b - 128, cr = c - 128; a = y + 1.402 * cr; b = y - 0.344136 * cb - 0.714136 * cr; c = y + 1.772 * cb; }
      rgba[k * 4] = a; rgba[k * 4 + 1] = b; rgba[k * 4 + 2] = c; rgba[k * 4 + 3] = 255;
    }
    return { rgba };
  }
  const sp = d.string("x00280030") ? "x00280030" : d.string("x00181164") ? "x00181164" : null, s0 = sp ? num(sp, 0) : null, s1 = sp ? num(sp, 1) : null, date = d.string("x00080020") ?? "";
  return { rows, cols, frames, colour, invert: light === "MONOCHROME1", centre: num("x00281050"), width: num("x00281051"), spacing: s0 && s1 ? [s0, s1] : null, modality: d.string("x00080060") ?? "", patient: (d.string("x00100010") ?? "").replace(/\^+/g, " ").trim(), date: /^\d{8}$/.test(date) ? `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)}` : "", description: d.string("x0008103e") ?? d.string("x00081030") ?? "", slice: num("x00200013") ?? 0, frame };
}

function reader(v: DataView, bits: number, signed: boolean, stored: number): (i: number) => number {
  if (bits === 1) return (i) => (v.getUint8(i >> 3) >> (i & 7)) & 1;
  if (bits === 8) return signed ? (i) => v.getInt8(i) : (i) => v.getUint8(i);
  if (bits === 32) return signed ? (i) => v.getInt32(i * 4, true) : (i) => v.getUint32(i * 4, true);
  // fewer than 16 bits may be in use: drop the rest, then restore the sign
  const s = Math.min(16, stored), mask = 2 ** s - 1, top = 2 ** (s - 1);
  return signed ? (i) => { const x = v.getUint16(i * 2, true) & mask; return x >= top ? x - 2 ** s : x; } : (i) => v.getUint16(i * 2, true) & mask;
}
function range(grey: Float32Array): Frame { let low = Infinity, high = -Infinity; for (const x of grey) { if (x < low) low = x; if (x > high) high = x; } return { grey, low, high }; }
/** DICOM run-length encoding: one segment for each byte of each sample, highest byte first. */
function unRle(e: Uint8Array, count: number, spp: number, w: number) {
  const v = new DataView(e.buffer, e.byteOffset, e.byteLength), segs = v.getUint32(0, true), n = count / spp, out = new Uint8Array(count * w);
  for (let s = 0; s < segs; s++) {
    let i = v.getUint32(4 + s * 4, true), k = 0; const end = s + 1 < segs ? v.getUint32(8 + s * 4, true) : e.length, sample = Math.floor(s / w), byte = w - 1 - (s % w);
    const put = (b: number) => { if (k < n) out[(k * spp + sample) * w + byte] = b; k++; };
    while (i < end && k < n) { const c = v.getInt8(i++); if (c >= 0) for (let j = 0; j <= c && i < end; j++) put(e[i++]); else if (c !== -128) { const b = e[i++]; for (let j = 0; j < 1 - c; j++) put(b); } }
  }
  return out;
}
async function browserJpeg(e: Uint8Array, rows: number, cols: number) {
  if (typeof createImageBitmap === "undefined") throw new ScanError("This browser cannot show the scan.");
  const img = await createImageBitmap(new Blob([new Uint8Array(e)], { type: "image/jpeg" })).catch(() => { throw new ScanError("This scan uses a type of compression we cannot show yet. You can still download it."); });
  const c = document.createElement("canvas"); c.width = cols; c.height = rows;
  const g = c.getContext("2d", { willReadFrequently: true })!; g.drawImage(img, 0, 0);
  return { rgba: g.getImageData(0, 0, cols, rows).data };
}
function fromPalette(d: dicomParser.DataSet, data: Uint8Array, n: number, bits: number, big: boolean) {
  const v = new DataView(data.buffer, data.byteOffset, data.byteLength), out = new Uint8ClampedArray(n * 4), whole = new DataView(d.byteArray.buffer, d.byteArray.byteOffset, d.byteArray.byteLength);
  const luts = ["1", "2", "3"].map((c) => { const len = d.uint16(`x0028110${c}`, 0) || 65536, first = d.uint16(`x0028110${c}`, 1) ?? 0, deep = d.uint16(`x0028110${c}`, 2) ?? 16, el = d.elements[`x0028120${c}`]; const wide = el.length >= len * 2;
    return (i: number) => { const k = Math.min(len - 1, Math.max(0, i - first)); return wide ? whole.getUint16(el.dataOffset + k * 2, !big) >> (deep > 8 ? 8 : 0) : d.byteArray[el.dataOffset + k]; }; });
  for (let k = 0; k < n; k++) { const i = bits === 16 ? v.getUint16(k * 2, true) : v.getUint8(k); for (let c = 0; c < 3; c++) out[k * 4 + c] = luts[c](i); out[k * 4 + 3] = 255; }
  return out;
}
/** Turns measured values into screen greys for a chosen centre and width. */
export function paint(f: Frame, centre: number, width: number, invert: boolean, out: Uint8ClampedArray) {
  if ("rgba" in f) { out.set(f.rgba); if (invert) for (let i = 0; i < out.length; i++) if (i % 4 !== 3) out[i] = 255 - out[i]; return; }
  const lo = centre - width / 2, k = 255 / Math.max(width, 1e-6);
  for (let i = 0, j = 0; i < f.grey.length; i++, j += 4) { const g = (f.grey[i] - lo) * k, x = invert ? 255 - g : g; out[j] = out[j + 1] = out[j + 2] = x; out[j + 3] = 255; }
}
