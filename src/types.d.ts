declare module "@cornerstonejs/codec-openjpeg/decode" { const make: (o?: object) => Promise<{ J2KDecoder: new () => import("@/lib/dicom").Codec }>; export default make; }
declare module "@cornerstonejs/codec-charls/decode" { const make: (o?: object) => Promise<{ JpegLSDecoder: new () => import("@/lib/dicom").Codec }>; export default make; }
declare module "jpeg-lossless-decoder-js" { export class Decoder { decompress(b: ArrayBuffer, offset?: number, length?: number): ArrayBuffer | Uint8Array | Uint16Array; } }
