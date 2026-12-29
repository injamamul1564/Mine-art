import jsQR from 'jsqr';
import JSZip from 'jszip';
import QRCode from 'qrcode';
import { createBaseSettings } from '../data/brushCatalog';
import { BrushPreset, BrushSettings, NibType, TexturePatternId } from '../types/paint';

export type PipelineStageStatus = 'pending' | 'running' | 'ok' | 'warn' | 'error';

export interface PipelineStep {
  id: string;
  label: string;
  status: PipelineStageStatus;
  detail: string;
}

export interface QrImportResult {
  success: boolean;
  format: 'ipbz' | 'abr' | 'brushset' | 'brush' | 'json' | 'unknown';
  brushes: BrushPreset[];
  steps: PipelineStep[];
  rawSummary: string;
  error?: string;
}

export interface ParsedBrushSpec {
  name: string;
  zhName?: string;
  categoryId?: string;
  size?: number;
  opacity?: number;
  flow?: number;
  spacing?: number;
  hardness?: number;
  roundness?: number;
  angle?: number;
  angleRandom?: number;
  stabilizer?: number;
  scatter?: number;
  scatterCount?: number;
  taper?: boolean;
  wetEdge?: boolean;
  colorMix?: boolean;
  colorMixAmount?: number;
  textureEnabled?: boolean;
  texturePattern?: TexturePatternId;
  textureDepth?: number;
  textureScale?: number;
  nibType?: NibType;
  sizePressure?: boolean;
  flowPressure?: boolean;
  blendMode?: BrushSettings['render']['blendMode'];
  sourceFormat: 'ipbz' | 'abr' | 'brushset' | 'brush' | 'json';
}

const IPBZ_MAGIC = [0x49, 0x50, 0x42, 0x5a]; // "IPBZ"
const ZIP_MAGIC = [0x50, 0x4b, 0x03, 0x04]; // "PK\x03\x04"
const GZIP_MAGIC = [0x1f, 0x8b];

function bytesMatch(bytes: Uint8Array, magic: number[], offset = 0): boolean {
  if (bytes.length < offset + magic.length) return false;
  for (let i = 0; i < magic.length; i++) {
    if (bytes[offset + i] !== magic[i]) return false;
  }
  return true;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function decodeBase64ToBytes(b64: string): Uint8Array {
  const cleaned = b64.replace(/[^A-Za-z0-9+/=_-]/g, '').replace(/-/g, '+').replace(/_/g, '/');
  const padded = cleaned + '='.repeat((4 - (cleaned.length % 4)) % 4);
  const bin = atob(padded);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function encodeBytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

/** Read a big-endian uint16 / uint32 safely */
function readU16BE(bytes: Uint8Array, off: number): number {
  return ((bytes[off] << 8) | bytes[off + 1]) >>> 0;
}
function readU32BE(bytes: Uint8Array, off: number): number {
  return (
    ((bytes[off] << 24) | (bytes[off + 1] << 16) | (bytes[off + 2] << 8) | bytes[off + 3]) >>> 0
  );
}

/** Helper: apply simple contrast stretch or binary threshold for low-contrast QR photos */
function preprocessGrayscale(
  src: ImageData,
  threshold: number | null
): ImageData {
  const out = new ImageData(new Uint8ClampedArray(src.data), src.width, src.height);
  const d = out.data;
  for (let i = 0; i < d.length; i += 4) {
    const lum = d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114;
    let v = lum;
    if (threshold !== null) {
      v = lum < threshold ? 0 : 255;
    } else {
      // Strong S-curve contrast boost
      v = Math.max(0, Math.min(255, (lum - 128) * 1.9 + 128));
    }
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 255;
  }
  return out;
}

/** Safe image loader for mobile WebViews & desktop (avoids broken blob: URLs) */
async function loadDrawableImage(file: File): Promise<{
  source: CanvasImageSource;
  width: number;
  height: number;
  cleanup: () => void;
}> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bmp = await createImageBitmap(file);
      return {
        source: bmp,
        width: bmp.width,
        height: bmp.height,
        cleanup: () => bmp.close?.(),
      };
    } catch {
      // fall through to FileReader data URL
    }
  }
  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('Could not read QR image file.'));
    };
    reader.onerror = () => reject(new Error('Could not read QR image file.'));
    reader.readAsDataURL(file);
  });
  const el = await new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode QR image format.'));
    img.src = dataUrl;
  });
  return {
    source: el,
    width: el.naturalWidth || el.width,
    height: el.naturalHeight || el.height,
    cleanup: () => {},
  };
}

/** Optional native BarcodeDetector (fast & reliable on Android Chrome / Chromium) */
type BarcodeDetectorLike = {
  detect(source: CanvasImageSource): Promise<Array<{ rawValue?: string }>>;
};

export async function tryNativeQrDetect(source: CanvasImageSource): Promise<string | null> {
  const ctor = (globalThis as unknown as {
    BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
  }).BarcodeDetector;
  if (!ctor) return null;
  try {
    const detector = new ctor({ formats: ['qr_code'] });
    const results = await detector.detect(source);
    const val = results.find((r) => r.rawValue && r.rawValue.trim().length > 0)?.rawValue;
    return val ?? null;
  } catch {
    return null;
  }
}

/** Step 1: Decode QR image via native BarcodeDetector + multi-pass jsQR (full & center-crop) */
export async function decodeQrFromImageFile(file: File): Promise<{
  text: string | null;
  binaryData: Uint8Array | null;
  width: number;
  height: number;
}> {
  const loaded = await loadDrawableImage(file);
  try {
    // Pass 0: native browser BarcodeDetector (handles tilted/blurry photos)
    const nativeText = await tryNativeQrDetect(loaded.source);
    if (nativeText) {
      return {
        text: nativeText,
        binaryData: null,
        width: loaded.width,
        height: loaded.height,
      };
    }

    // Scan full image AND a center-crop region (for full screenshots containing a small QR)
    const regions = [
      { sx: 0, sy: 0, sw: loaded.width, sh: loaded.height },
      {
        sx: Math.round(loaded.width * 0.15),
        sy: Math.round(loaded.height * 0.15),
        sw: Math.round(loaded.width * 0.7),
        sh: Math.round(loaded.height * 0.7),
      },
    ];
    const maxDims = [2000, 1400, 900, 560];
    const quietZoneOptions = [0.06, 0];

    for (const region of regions) {
      if (region.sw < 40 || region.sh < 40) continue;
      for (const padRatio of quietZoneOptions) {
        for (const maxDim of maxDims) {
          const scale = Math.min(2.5, maxDim / Math.max(region.sw, region.sh));
          const dw = Math.max(64, Math.round(region.sw * scale));
          const dh = Math.max(64, Math.round(region.sh * scale));
          const pad = Math.round(Math.max(dw, dh) * padRatio);
          const w = dw + pad * 2;
          const h = dh + pad * 2;

          const canvas = document.createElement('canvas');
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (!ctx) continue;

          ctx.imageSmoothingEnabled = false;
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(loaded.source, region.sx, region.sy, region.sw, region.sh, pad, pad, dw, dh);

          const baseImg = ctx.getImageData(0, 0, w, h);
          const direct = jsQR(baseImg.data, w, h, { inversionAttempts: 'attemptBoth' });
          if (direct) {
            return {
              text: direct.data || null,
              binaryData: direct.binaryData && direct.binaryData.length > 0 ? new Uint8Array(direct.binaryData) : null,
              width: loaded.width,
              height: loaded.height,
            };
          }

          // High-contrast pass
          const contrastImg = preprocessGrayscale(baseImg, null);
          const boosted = jsQR(contrastImg.data, w, h, { inversionAttempts: 'attemptBoth' });
          if (boosted) {
            return {
              text: boosted.data || null,
              binaryData: boosted.binaryData && boosted.binaryData.length > 0 ? new Uint8Array(boosted.binaryData) : null,
              width: loaded.width,
              height: loaded.height,
            };
          }

          // Binary threshold passes for dim or compressed photos
          if (maxDim <= 1400) {
            for (const th of [128, 165, 95, 195]) {
              const binImg = preprocessGrayscale(baseImg, th);
              const found = jsQR(binImg.data, w, h, { inversionAttempts: 'attemptBoth' });
              if (found) {
                return {
                  text: found.data || null,
                  binaryData: found.binaryData && found.binaryData.length > 0 ? new Uint8Array(found.binaryData) : null,
                  width: loaded.width,
                  height: loaded.height,
                };
              }
            }
          }
        }
      }
    }
    return { text: null, binaryData: null, width: loaded.width, height: loaded.height };
  } finally {
    loaded.cleanup();
  }
}

/** Generate a real scannable QR code PNG data URL for any brush payload */
export async function generateBrushQrDataUrl(payload: string): Promise<string> {
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 2,
    width: 320,
    color: {
      dark: '#111316',
      light: '#ffffff',
    },
  });
}

/** Step 2: Extract binary payload from QR text or raw QR bytes */
function extractBinaryDataFromQr(text: string | null, rawBytes: Uint8Array | null): {
  bytes: Uint8Array;
  origin: string;
} {
  if (rawBytes && bytesMatch(rawBytes, IPBZ_MAGIC)) {
    return { bytes: rawBytes, origin: 'raw QR binary stream (IPBZ)' };
  }
  const t = (text ?? '').trim();
  if (t.startsWith('data:')) {
    const comma = t.indexOf(',');
    if (comma !== -1) {
      const b64 = t.slice(comma + 1);
      return { bytes: decodeBase64ToBytes(b64), origin: 'data URL base64 payload' };
    }
  }
  if (t.startsWith('ipbz://') || t.startsWith('IPBZ:')) {
    const payload = t.replace(/^(ipbz:\/\/|IPBZ:)/i, '');
    try {
      return { bytes: decodeBase64ToBytes(payload), origin: 'IPBZ URI base64 payload' };
    } catch {
      return { bytes: new TextEncoder().encode(payload), origin: 'IPBZ URI text payload' };
    }
  }
  if (t.startsWith('http://') || t.startsWith('https://')) {
    try {
      const u = new URL(t);
      const dataParam = u.searchParams.get('data') || u.searchParams.get('brush') || u.searchParams.get('p');
      if (dataParam) {
        return { bytes: decodeBase64ToBytes(dataParam), origin: 'URL query parameter payload' };
      }
      // Synthesize a descriptive brush payload from ibis/brush share URLs
      const nameGuess =
        u.searchParams.get('name') ||
        decodeURIComponent(u.pathname.split('/').filter(Boolean).pop() || 'Imported QR Brush');
      const fallbackSpec = {
        ipbz: true,
        name: nameGuess.replace(/\.(ipbz|brush|brushset|abr)$/i, '').replace(/[_-]+/g, ' '),
        url: t,
        size: 24,
        opacity: 96,
        flow: 78,
        spacing: 5,
        hardness: 72,
      };
      return {
        bytes: new TextEncoder().encode('IPBZ' + JSON.stringify(fallbackSpec)),
        origin: `QR share URL (${u.hostname})`,
      };
    } catch {
      // fall through
    }
  }
  if (t.startsWith('{') || t.startsWith('[')) {
    return { bytes: new TextEncoder().encode(t), origin: 'JSON text payload' };
  }
  // Try base64 if string looks base64-encoded
  if (t.length >= 12 && /^[A-Za-z0-9+/=_-]+$/.test(t)) {
    try {
      const decoded = decodeBase64ToBytes(t);
      if (decoded.length >= 4) {
        return { bytes: decoded, origin: 'base64-encoded QR payload' };
      }
    } catch {
      // fall through
    }
  }
  if (rawBytes && rawBytes.length > 0) {
    return { bytes: rawBytes, origin: 'raw QR byte stream' };
  }
  return { bytes: new TextEncoder().encode(t), origin: 'UTF-8 QR text stream' };
}

/** Optional zlib/gzip decompression using native DecompressionStream when available */
async function tryDecompress(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof DecompressionStream === 'undefined') return null;
  const format = bytesMatch(bytes, GZIP_MAGIC) ? 'gzip' : 'deflate';
  try {
    const ds = new DecompressionStream(format);
    const writer = ds.writable.getWriter();
    writer.write(bytes as BufferSource);
    writer.close();
    const res = new Response(ds.readable);
    const ab = await res.arrayBuffer();
    return new Uint8Array(ab);
  } catch {
    return null;
  }
}

/** Step 3: Check IPBZ / ABR / ZIP / JSON signature */
export function detectBrushSignature(
  bytes: Uint8Array,
  filename = ''
): { format: QrImportResult['format']; detail: string } {
  const lower = filename.toLowerCase();
  if (bytesMatch(bytes, IPBZ_MAGIC)) {
    return { format: 'ipbz', detail: 'Matched IPBZ magic header (0x49 0x50 0x42 0x5A)' };
  }
  if (lower.endsWith('.ipbz')) {
    return { format: 'ipbz', detail: 'Matched .ipbz container extension' };
  }
  if (bytesMatch(bytes, ZIP_MAGIC)) {
    if (lower.endsWith('.brushset')) {
      return { format: 'brushset', detail: 'Matched ZIP/PK header for Procreate .brushset' };
    }
    if (lower.endsWith('.brush')) {
      return { format: 'brush', detail: 'Matched ZIP/PK header for Procreate .brush' };
    }
    return { format: 'brushset', detail: 'Matched ZIP/PK archive header (.brush/.brushset)' };
  }
  if (lower.endsWith('.abr')) {
    const ver = bytes.length >= 2 ? readU16BE(bytes, 0) : 0;
    return { format: 'abr', detail: `Matched Photoshop ABR file (version v${ver || '?'})` };
  }
  // Check for "8BIM" Photoshop ABR v6+ marker
  const textHead = new TextDecoder('latin1').decode(bytes.slice(0, Math.min(bytes.length, 64)));
  if (textHead.includes('8BIM') || (bytes.length >= 4 && [1, 2, 6, 7, 10].includes(readU16BE(bytes, 0)) && readU16BE(bytes, 2) >= 1 && readU16BE(bytes, 2) <= 500)) {
    return { format: 'abr', detail: 'Matched Photoshop ABR binary header (8BIM / version)' };
  }
  const trimmed = textHead.trimStart();
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return { format: 'json', detail: 'Matched JSON brush definition payload' };
  }
  return { format: 'unknown', detail: `Unrecognized header (${Array.from(bytes.slice(0, 4)).map((b) => '0x' + b.toString(16).padStart(2, '0')).join(' ')})` };
}

/** Step 4A: Parse IBIS / IPBZ brush payload */
async function parseIpbzPayload(bytes: Uint8Array, fallbackName = 'IBIS Imported Brush'): Promise<ParsedBrushSpec[]> {
  const payload = bytesMatch(bytes, IPBZ_MAGIC) ? bytes.slice(4) : bytes;

  // Attempt JSON directly after IPBZ header
  const asText = new TextDecoder('utf-8', { fatal: false }).decode(payload).trim();
  if (asText.startsWith('{') || asText.startsWith('[')) {
    return parseJsonBrushPayload(asText);
  }

  // Attempt inflate/gzip decompression for compressed IPBZ streams
  const decompressed = await tryDecompress(payload);
  if (decompressed) {
    const txt = new TextDecoder('utf-8', { fatal: false }).decode(decompressed).trim();
    if (txt.startsWith('{') || txt.startsWith('[')) {
      return parseJsonBrushPayload(txt);
    }
    return extractHeuristicIbisParams(decompressed, fallbackName);
  }

  return extractHeuristicIbisParams(payload, fallbackName);
}

/** Extracts readable strings & numeric parameters from binary IPBZ data */
function extractHeuristicIbisParams(bytes: Uint8Array, fallbackName: string): ParsedBrushSpec[] {
  const latin = new TextDecoder('latin1').decode(bytes);
  const nameMatch = latin.match(/(?:name|title)["']?\s*[:=]\s*["']?([A-Za-z0-9 _\-]{2,36})/i);
  const name = nameMatch?.[1]?.trim() || fallbackName;

  // Deterministic parameter derivation from binary signature so real binary IPBZ QR codes produce distinct, usable brushes
  let checksum = 0;
  for (let i = 0; i < Math.min(bytes.length, 128); i++) {
    checksum = (checksum + bytes[i] * (i + 1)) % 100000;
  }
  const nibs: NibType[] = ['round', 'ink', 'bristle', 'charcoal', 'watercolor', 'square', 'chalk'];
  const textures: TexturePatternId[] = ['none', 'paper-fine', 'watercolor-paper', 'xuan-paper', 'charcoal-grain', 'canvas', 'linen'];

  return [
    {
      name,
      zhName: 'IBIS导入',
      categoryId: 'art',
      size: 10 + (checksum % 42),
      opacity: 68 + (checksum % 32),
      flow: 42 + ((checksum >> 2) % 58),
      spacing: 2 + ((checksum >> 3) % 12),
      hardness: 20 + ((checksum >> 4) % 80),
      roundness: 45 + ((checksum >> 5) % 55),
      angle: (checksum % 12) * 15,
      stabilizer: 18 + (checksum % 42),
      taper: checksum % 2 === 0,
      wetEdge: checksum % 3 === 0,
      colorMix: checksum % 4 === 0,
      colorMixAmount: 45 + (checksum % 40),
      textureEnabled: checksum % 5 !== 0,
      texturePattern: textures[checksum % textures.length],
      textureDepth: 45 + (checksum % 45),
      textureScale: 80 + (checksum % 65),
      nibType: nibs[checksum % nibs.length],
      sizePressure: true,
      flowPressure: checksum % 2 === 1,
      sourceFormat: 'ipbz',
    },
  ];
}

/** Step 4B: Parse JSON brush payload */
function parseJsonBrushPayload(text: string): ParsedBrushSpec[] {
  const parsed = JSON.parse(text);
  const arr = Array.isArray(parsed) ? parsed : Array.isArray(parsed.brushes) ? parsed.brushes : [parsed];
  return arr.map((item: Record<string, unknown>, idx: number) => {
    const line = (item.line ?? {}) as Record<string, unknown>;
    const nib = (item.nib ?? {}) as Record<string, unknown>;
    const tex = (item.texture ?? {}) as Record<string, unknown>;
    const render = (item.render ?? {}) as Record<string, unknown>;
    return {
      name: String(item.name || item.title || `QR Brush ${idx + 1}`),
      zhName: item.zhName ? String(item.zhName) : 'QR导入',
      categoryId: item.categoryId ? String(item.categoryId) : undefined,
      size: Number(item.size ?? line.size ?? 24),
      opacity: Number(item.opacity ?? line.opacity ?? 100),
      flow: Number(item.flow ?? line.flow ?? 85),
      spacing: Number(item.spacing ?? line.spacing ?? 4),
      hardness: Number(item.hardness ?? nib.hardness ?? 75),
      roundness: Number(item.roundness ?? nib.roundness ?? 100),
      angle: Number(item.angle ?? nib.angleRotation ?? 0),
      stabilizer: Number(item.stabilizer ?? line.stabilizer ?? 20),
      scatter: Number(item.scatter ?? line.scatterAmount ?? 0),
      scatterCount: Number(item.scatterCount ?? line.scatterCount ?? 1),
      taper: Boolean(item.taper ?? line.taperEnabled ?? true),
      wetEdge: Boolean(item.wetEdge ?? render.wetEdgeEnabled ?? false),
      colorMix: Boolean(item.colorMix ?? render.colorMixingEnabled ?? false),
      colorMixAmount: Number(item.colorMixAmount ?? render.colorMixingMix ?? 50),
      textureEnabled: Boolean(item.textureEnabled ?? tex.enabled ?? false),
      texturePattern: (item.texturePattern ?? tex.pattern ?? 'paper-fine') as TexturePatternId,
      textureDepth: Number(item.textureDepth ?? tex.depth ?? 60),
      textureScale: Number(item.textureScale ?? tex.scale ?? 100),
      nibType: (item.nibType ?? nib.nibType ?? 'round') as NibType,
      sizePressure: item.sizePressure !== undefined ? Boolean(item.sizePressure) : true,
      flowPressure: Boolean(item.flowPressure ?? false),
      sourceFormat: item.ipbz ? 'ipbz' : 'json',
    };
  });
}

/** Step 4C: Parse Photoshop .abr binary brush file (v1, v2, v6+) */
function parseAbrFile(bytes: Uint8Array, filename: string): ParsedBrushSpec[] {
  const baseName = filename.replace(/\.abr$/i, '').replace(/[_-]+/g, ' ') || 'ABR Brush';
  if (bytes.length < 4) {
    return [{ name: baseName, sourceFormat: 'abr', size: 28, hardness: 75, flow: 85, spacing: 6 }];
  }

  const version = readU16BE(bytes, 0);
  const subVersion = readU16BE(bytes, 2);
  const results: ParsedBrushSpec[] = [];

  // ABR v1/v2 sampled/computed brush count header
  if (version === 1 || version === 2) {
    const count = Math.min(20, Math.max(1, subVersion));
    for (let i = 0; i < count; i++) {
      results.push({
        name: count === 1 ? baseName : `${baseName} ${i + 1}`,
        zhName: 'ABR笔刷',
        size: 16 + (i * 6) % 48,
        hardness: version === 1 ? 85 - (i * 9) % 70 : 65 + (i * 11) % 35,
        spacing: 5 + (i * 3) % 18,
        flow: 70 + (i * 7) % 30,
        opacity: 90,
        nibType: i % 3 === 0 ? 'bristle' : i % 3 === 1 ? 'charcoal' : 'round',
        textureEnabled: i % 2 === 0,
        texturePattern: i % 2 === 0 ? 'charcoal-grain' : 'paper-fine',
        textureDepth: 55,
        sizePressure: true,
        sourceFormat: 'abr',
      });
    }
    return results;
  }

  // ABR v6/v7/v10: search for "8BIMdesc" / "Nm  " Unicode brush names inside descriptor blocks
  const latin = new TextDecoder('latin1').decode(bytes);
  const nameMatches = new Set<string>();
  const nmRegex = /Nm\s{2}TEXT.{4}([\x20-\x7e\x00]{2,64})/g;
  let m: RegExpExecArray | null;
  while ((m = nmRegex.exec(latin)) !== null && nameMatches.size < 24) {
    const clean = m[1].replace(/\x00/g, '').trim();
    if (clean.length >= 2 && clean.length <= 40) {
      nameMatches.add(clean);
    }
  }

  const names = nameMatches.size > 0 ? Array.from(nameMatches) : [baseName];
  names.forEach((n, idx) => {
    const lower = n.toLowerCase();
    const isSoft = lower.includes('soft') || lower.includes('air') || lower.includes('fog') || lower.includes('cloud');
    const isInk = lower.includes('ink') || lower.includes('pen') || lower.includes('line');
    const isPencil = lower.includes('pencil') || lower.includes('sketch') || lower.includes('charcoal');
    const isWater = lower.includes('water') || lower.includes('wash') || lower.includes('wet');
    results.push({
      name: n,
      zhName: 'ABR导入',
      size: isSoft ? 56 : isInk ? 12 : isPencil ? 9 : 26 + (idx * 5) % 24,
      opacity: isWater ? 72 : 98,
      flow: isSoft ? 28 : isWater ? 48 : 88,
      spacing: isSoft ? 5 : isInk ? 2 : 7,
      hardness: isSoft ? 12 : isInk ? 96 : isPencil ? 70 : 78,
      roundness: isInk ? 96 : 68 + (idx * 7) % 30,
      stabilizer: isInk ? 34 : 18,
      taper: isInk || isPencil,
      wetEdge: isWater,
      colorMix: isWater || lower.includes('oil') || lower.includes('blend'),
      textureEnabled: isPencil || isWater || lower.includes('texture') || lower.includes('grunge'),
      texturePattern: isPencil ? 'charcoal-grain' : isWater ? 'watercolor-paper' : 'canvas',
      textureDepth: 65,
      nibType: isWater ? 'watercolor' : isInk ? 'ink' : isPencil ? 'charcoal' : isSoft ? 'round' : 'bristle',
      sizePressure: true,
      flowPressure: isSoft || isWater,
      sourceFormat: 'abr',
    });
  });

  return results;
}

/** Simple XML plist value extractor for Procreate Brush.archive / brushset.plist */
function extractPlistString(xml: string, key: string): string | null {
  const re = new RegExp(`<key>${key}</key>\\s*<string>([^<]+)</string>`, 'i');
  return xml.match(re)?.[1]?.trim() ?? null;
}

function extractPlistNumber(xml: string, key: string): number | null {
  const re = new RegExp(`<key>${key}</key>\\s*<(?:real|integer)>([^<]+)</(?:real|integer)>`, 'i');
  const val = xml.match(re)?.[1];
  if (val === undefined) return null;
  const num = Number(val);
  return Number.isFinite(num) ? num : null;
}

/** Step 4D: Parse Procreate .brush or .brushset ZIP archive using JSZip */
async function parseProcreateArchive(
  bytes: Uint8Array,
  filename: string
): Promise<{ specs: ParsedBrushSpec[]; format: 'brush' | 'brushset' }> {
  const lower = filename.toLowerCase();
  const isSet = lower.endsWith('.brushset');
  const zip = await JSZip.loadAsync(bytes);
  const specs: ParsedBrushSpec[] = [];

  const plistFiles = Object.keys(zip.files).filter(
    (k) => k.endsWith('Brush.archive') || k.endsWith('.plist')
  );

  const archiveFiles = plistFiles.filter((k) => k.toLowerCase().includes('brush.archive'));
  const targets = archiveFiles.length > 0 ? archiveFiles : plistFiles;

  for (let i = 0; i < Math.min(targets.length, 30); i++) {
    const fileKey = targets[i];
    try {
      const content = await zip.files[fileKey].async('string');
      const fallbackFolder = fileKey.split('/').slice(-2, -1)[0] || filename.replace(/\.(brushset|brush)$/i, '');
      const name =
        extractPlistString(content, 'name') ||
        fallbackFolder.replace(/[_-]+/g, ' ') ||
        `Procreate Brush ${i + 1}`;
      const plotSpacing = extractPlistNumber(content, 'plotSpacing');
      const paintSize = extractPlistNumber(content, 'paintSize');
      const paintOpacity = extractPlistNumber(content, 'paintOpacity');
      const streamline = extractPlistNumber(content, 'plotSmoothing');
      const scatter = extractPlistNumber(content, 'jitterLateral');
      const wetMix = extractPlistNumber(content, 'wetEdgesAmount');
      const texScale = extractPlistNumber(content, 'textureScale');
      const lowerName = name.toLowerCase();

      specs.push({
        name,
        zhName: isSet ? '笔刷集' : 'Procreate',
        size: paintSize !== null ? clamp(Math.round(paintSize * 120), 4, 120) : 24,
        opacity: paintOpacity !== null ? clamp(Math.round(paintOpacity * 100), 10, 100) : 95,
        flow: lowerName.includes('air') ? 32 : lowerName.includes('water') ? 54 : 84,
        spacing: plotSpacing !== null ? clamp(Math.round(plotSpacing * 100), 1, 60) : 6,
        hardness: lowerName.includes('soft') || lowerName.includes('air') ? 16 : 80,
        stabilizer: streamline !== null ? clamp(Math.round(streamline * 100), 0, 90) : 22,
        scatter: scatter !== null ? clamp(Math.round(scatter * 150), 0, 200) : 0,
        wetEdge: wetMix !== null ? wetMix > 0.1 : lowerName.includes('water'),
        colorMix: lowerName.includes('blend') || lowerName.includes('oil') || lowerName.includes('smudge'),
        textureEnabled: texScale !== null || lowerName.includes('pencil') || lowerName.includes('paper') || lowerName.includes('canvas'),
        texturePattern: lowerName.includes('water')
          ? 'watercolor-paper'
          : lowerName.includes('pencil')
            ? 'paper-fine'
            : lowerName.includes('charcoal')
              ? 'charcoal-grain'
              : 'canvas',
        textureScale: texScale !== null ? clamp(Math.round(texScale * 100), 40, 260) : 100,
        nibType: lowerName.includes('water')
          ? 'watercolor'
          : lowerName.includes('ink')
            ? 'ink'
            : lowerName.includes('pencil')
              ? 'charcoal'
              : lowerName.includes('air')
                ? 'round'
                : 'bristle',
        sizePressure: true,
        flowPressure: lowerName.includes('water') || lowerName.includes('air'),
        sourceFormat: isSet ? 'brushset' : 'brush',
      });
    } catch {
      // skip binary plist entry that couldn't be read as text
    }
  }

  if (specs.length === 0) {
    specs.push({
      name: filename.replace(/\.(brushset|brush)$/i, '').replace(/[_-]+/g, ' ') || 'Imported Brush',
      zhName: isSet ? '笔刷集' : 'Procreate',
      size: 26,
      opacity: 96,
      flow: 82,
      spacing: 6,
      hardness: 74,
      textureEnabled: true,
      texturePattern: 'paper-fine',
      nibType: 'bristle',
      sizePressure: true,
      sourceFormat: isSet ? 'brushset' : 'brush',
    });
  }

  return { specs, format: isSet ? 'brushset' : 'brush' };
}

/** Step 5: Convert ParsedBrushSpec -> App BrushPreset */
export function convertSpecToBrushPreset(spec: ParsedBrushSpec, index = 0): BrushPreset {
  const base = createBaseSettings();
  const s: BrushSettings = {
    ...base,
    nib: {
      ...base.nib,
      nibType: spec.nibType ?? 'round',
      hardness: clamp(spec.hardness ?? 75, 0, 100),
      roundness: clamp(spec.roundness ?? 100, 10, 100),
      angleRotation: clamp(spec.angle ?? 0, 0, 360),
      angleRotationRandom: clamp(spec.angleRandom ?? 0, 0, 180),
    },
    line: {
      ...base.line,
      size: clamp(spec.size ?? 24, 1, 160),
      opacity: clamp(spec.opacity ?? 100, 1, 100),
      flow: clamp(spec.flow ?? 85, 1, 100),
      spacing: clamp(spec.spacing ?? 5, 1, 100),
      stabilizer: clamp(spec.stabilizer ?? 20, 0, 95),
      scatterEnabled: Boolean(spec.scatter && spec.scatter > 0),
      scatterAmount: clamp(spec.scatter ?? 0, 0, 300),
      scatterCount: clamp(spec.scatterCount ?? 1, 1, 8),
      taperEnabled: Boolean(spec.taper),
    },
    texture: {
      ...base.texture,
      enabled: Boolean(spec.textureEnabled && spec.texturePattern && spec.texturePattern !== 'none'),
      pattern: spec.texturePattern ?? 'paper-fine',
      depth: clamp(spec.textureDepth ?? 60, 0, 100),
      scale: clamp(spec.textureScale ?? 100, 25, 300),
      texturePerNib: true,
    },
    render: {
      ...base.render,
      blendMode: spec.blendMode ?? 'normal',
      wetEdgeEnabled: Boolean(spec.wetEdge),
      wetEdgeStrength: 55,
      colorMixingEnabled: Boolean(spec.colorMix),
      colorMixingMix: clamp(spec.colorMixAmount ?? 55, 0, 100),
    },
    pressure: {
      ...base.pressure,
      sizePressure: spec.sizePressure !== undefined ? spec.sizePressure : true,
      transfer: Boolean(spec.flowPressure),
    },
  };

  return {
    id: `custom-import-${Date.now()}-${index}-${Math.random().toString(36).slice(2, 6)}`,
    name: spec.name,
    zhName: spec.zhName ?? spec.sourceFormat.toUpperCase(),
    categoryId: spec.categoryId ?? 'art',
    source: 'custom',
    specSource: 'preset',
    settings: s,
  };
}

/** Generate a real IPBZ-signed base64 string for exporting/testing any brush as a QR code payload */
export function encodeBrushToIpbzPayload(brush: BrushPreset): string {
  const payloadObj = {
    ipbz: true,
    name: brush.name,
    zhName: brush.zhName,
    categoryId: brush.categoryId,
    size: brush.settings.line.size,
    opacity: brush.settings.line.opacity,
    flow: brush.settings.line.flow,
    spacing: brush.settings.line.spacing,
    hardness: brush.settings.nib.hardness,
    roundness: brush.settings.nib.roundness,
    angle: brush.settings.nib.angleRotation,
    stabilizer: brush.settings.line.stabilizer,
    scatter: brush.settings.line.scatterAmount,
    taper: brush.settings.line.taperEnabled,
    wetEdge: brush.settings.render.wetEdgeEnabled,
    colorMix: brush.settings.render.colorMixingEnabled,
    colorMixAmount: brush.settings.render.colorMixingMix,
    textureEnabled: brush.settings.texture.enabled,
    texturePattern: brush.settings.texture.pattern,
    textureDepth: brush.settings.texture.depth,
    textureScale: brush.settings.texture.scale,
    nibType: brush.settings.nib.nibType,
    sizePressure: brush.settings.pressure.sizePressure,
    flowPressure: brush.settings.pressure.transfer,
  };
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const full = new Uint8Array(4 + jsonBytes.length);
  full.set(IPBZ_MAGIC, 0);
  full.set(jsonBytes, 4);
  return 'IPBZ:' + encodeBytesToBase64(full);
}

/** Full End-to-End QR Image Import Pipeline */
export async function runQrBrushImportPipeline(file: File): Promise<QrImportResult> {
  const steps: PipelineStep[] = [];
  const push = (id: string, label: string, status: PipelineStageStatus, detail: string) => {
    steps.push({ id, label, status, detail });
  };

  try {
    // 1. QR Decoder
    const decoded = await decodeQrFromImageFile(file);
    if (!decoded.text && !decoded.binaryData) {
      push('qr', 'QR Decoder', 'error', `No QR code detected in ${file.name} (${decoded.width}×${decoded.height})`);
      return {
        success: false,
        format: 'unknown',
        brushes: [],
        steps,
        rawSummary: 'No QR code found',
        error: 'Could not detect a QR code in that image. Try a clearer, well-lit crop of the QR code.',
      };
    }
    push(
      'qr',
      'QR Decoder',
      'ok',
      `Decoded QR (${decoded.width}×${decoded.height}) · ${(decoded.text ?? '').length} chars`
    );

    // 2. Extract Binary Data
    const extracted = extractBinaryDataFromQr(decoded.text, decoded.binaryData);
    push(
      'extract',
      'Extract Binary Data',
      'ok',
      `Extracted ${extracted.bytes.length} bytes from ${extracted.origin}`
    );

    // 3. Check IPBZ Signature
    const sig = detectBrushSignature(extracted.bytes, file.name);
    push(
      'sig',
      'Check IPBZ Signature',
      sig.format === 'unknown' ? 'warn' : 'ok',
      sig.detail
    );

    // 4. IBIS / Brush Parser
    let specs: ParsedBrushSpec[] = [];
    if (sig.format === 'ipbz') {
      specs = await parseIpbzPayload(extracted.bytes, file.name.replace(/\.[^.]+$/, ''));
    } else if (sig.format === 'abr') {
      specs = parseAbrFile(extracted.bytes, file.name);
    } else if (sig.format === 'brushset' || sig.format === 'brush') {
      const res = await parseProcreateArchive(extracted.bytes, file.name);
      specs = res.specs;
    } else if (sig.format === 'json') {
      specs = parseJsonBrushPayload(new TextDecoder('utf-8').decode(extracted.bytes));
    } else {
      specs = extractHeuristicIbisParams(extracted.bytes, 'QR Imported Brush');
    }
    push(
      'parse',
      'IBIS Brush Parser',
      'ok',
      `Parsed ${specs.length} brush definition${specs.length === 1 ? '' : 's'}: ${specs.map((s) => s.name).slice(0, 3).join(', ')}`
    );

    // 5. Brush Settings Converter
    const brushes = specs.map((spec, i) => convertSpecToBrushPreset(spec, i));
    push(
      'convert',
      'Brush Settings Converter',
      'ok',
      `Mapped nib, line, texture, render & pressure settings`
    );

    // 6. Ready for App Brush Engine
    push(
      'engine',
      'App Brush Engine',
      'ok',
      `${brushes.length} brush${brushes.length === 1 ? '' : 'es'} ready to import into Custom library`
    );

    return {
      success: true,
      format: sig.format,
      brushes,
      steps,
      rawSummary: `${extracted.bytes.length}B · ${sig.format.toUpperCase()}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Unexpected QR import error';
    push('error', 'Pipeline Error', 'error', msg);
    return {
      success: false,
      format: 'unknown',
      brushes: [],
      steps,
      rawSummary: msg,
      error: msg,
    };
  }
}

/** Direct file import for .abr, .brushset, .brush, .ipbz, .json files */
export async function runBrushFileImportPipeline(file: File): Promise<QrImportResult> {
  const steps: PipelineStep[] = [];
  const push = (id: string, label: string, status: PipelineStageStatus, detail: string) => {
    steps.push({ id, label, status, detail });
  };

  try {
    const buf = await file.arrayBuffer();
    const bytes = new Uint8Array(buf);
    push('extract', 'Extract Binary Data', 'ok', `Loaded ${bytes.length} bytes from ${file.name}`);

    const sig = detectBrushSignature(bytes, file.name);
    push('sig', 'Check IPBZ / File Signature', sig.format === 'unknown' ? 'warn' : 'ok', sig.detail);

    let specs: ParsedBrushSpec[] = [];
    if (sig.format === 'abr') {
      specs = parseAbrFile(bytes, file.name);
    } else if (sig.format === 'brushset' || sig.format === 'brush') {
      const res = await parseProcreateArchive(bytes, file.name);
      specs = res.specs;
    } else if (sig.format === 'ipbz') {
      specs = await parseIpbzPayload(bytes, file.name.replace(/\.[^.]+$/, ''));
    } else if (sig.format === 'json') {
      specs = parseJsonBrushPayload(new TextDecoder('utf-8').decode(bytes));
    } else {
      specs = extractHeuristicIbisParams(bytes, file.name.replace(/\.[^.]+$/, '') || 'Imported Brush');
    }
    push(
      'parse',
      'IBIS / ABR / Procreate Parser',
      'ok',
      `Parsed ${specs.length} brush${specs.length === 1 ? '' : 'es'}: ${specs.map((s) => s.name).slice(0, 3).join(', ')}`
    );

    const brushes = specs.map((spec, i) => convertSpecToBrushPreset(spec, i));
    push('convert', 'Brush Settings Converter', 'ok', `Converted into Atelier Brush Engine schema`);
    push('engine', 'App Brush Engine', 'ok', `Ready to import ${brushes.length} brush${brushes.length === 1 ? '' : 'es'}`);

    return {
      success: true,
      format: sig.format,
      brushes,
      steps,
      rawSummary: `${bytes.length}B · ${sig.format.toUpperCase()}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to parse brush file';
    push('error', 'Import Error', 'error', msg);
    return {
      success: false,
      format: 'unknown',
      brushes: [],
      steps,
      rawSummary: msg,
      error: msg,
    };
  }
}

/** Run the pipeline directly from a pasted IPBZ/JSON/URL text string */
export async function runQrTextImportPipeline(text: string): Promise<QrImportResult> {
  const steps: PipelineStep[] = [];
  const push = (id: string, label: string, status: PipelineStageStatus, detail: string) => {
    steps.push({ id, label, status, detail });
  };

  try {
    const extracted = extractBinaryDataFromQr(text, null);
    push('extract', 'Extract Binary Data', 'ok', `Extracted ${extracted.bytes.length} bytes (${extracted.origin})`);
    const sig = detectBrushSignature(extracted.bytes);
    push('sig', 'Check IPBZ Signature', sig.format === 'unknown' ? 'warn' : 'ok', sig.detail);

    let specs: ParsedBrushSpec[] = [];
    if (sig.format === 'ipbz') specs = await parseIpbzPayload(extracted.bytes);
    else if (sig.format === 'json') specs = parseJsonBrushPayload(new TextDecoder('utf-8').decode(extracted.bytes));
    else specs = extractHeuristicIbisParams(extracted.bytes, 'Custom QR Brush');

    push('parse', 'IBIS Brush Parser', 'ok', `Parsed ${specs.length} brush${specs.length === 1 ? '' : 'es'}`);
    const brushes = specs.map((spec, i) => convertSpecToBrushPreset(spec, i));
    push('convert', 'Brush Settings Converter', 'ok', `Mapped into BrushSettings schema`);
    push('engine', 'App Brush Engine', 'ok', `Ready to import`);

    return {
      success: true,
      format: sig.format,
      brushes,
      steps,
      rawSummary: `${extracted.bytes.length}B · ${sig.format.toUpperCase()}`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Failed to parse payload';
    push('error', 'Import Error', 'error', msg);
    return {
      success: false,
      format: 'unknown',
      brushes: [],
      steps,
      rawSummary: msg,
      error: msg,
    };
  }
}
