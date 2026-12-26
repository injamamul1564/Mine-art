import {
  BrushBlendMode,
  BrushPreset,
  BrushSettings,
  PressurePoint,
  SmudgeSettings,
  SymmetryMode,
  SymmetryState,
} from '../types/paint';
import { clamp, hexToRgb, lerpColor, rgbToHex, rgbToHsv, hsvToHex } from '../data/palettes';
import { drawStarPath, getProcessedTextureCanvas } from './textureGenerator';

export interface StrokePoint {
  x: number;
  y: number;
  pressure: number;
  tiltX?: number;
  tiltY?: number;
  time?: number;
}

function isCurveSorted(curve: PressurePoint[]): boolean {
  for (let i = 1; i < curve.length; i++) {
    if (curve[i].x < curve[i - 1].x) return false;
  }
  return true;
}

export function evaluatePressureCurve(input: number, curve: PressurePoint[]): number {
  const x = clamp(input, 0, 1);
  if (!curve || curve.length < 2) return x;
  const pts = isCurveSorted(curve) ? curve : [...curve].sort((a, b) => a.x - b.x);
  if (x <= pts[0].x) return clamp(pts[0].y, 0, 1);
  if (x >= pts[pts.length - 1].x) return clamp(pts[pts.length - 1].y, 0, 1);

  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i];
    const p1 = pts[i + 1];
    if (x >= p0.x && x <= p1.x) {
      const span = p1.x - p0.x;
      if (span < 0.0001) return clamp(p1.y, 0, 1);
      const t = (x - p0.x) / span;
      return clamp(p0.y + (p1.y - p0.y) * t, 0, 1);
    }
  }
  return x;
}

function mapBlendMode(mode: BrushBlendMode): GlobalCompositeOperation {
  switch (mode) {
    case 'multiply':
      return 'multiply';
    case 'screen':
      return 'screen';
    case 'overlay':
      return 'overlay';
    case 'darken':
      return 'darken';
    case 'lighten':
      return 'lighten';
    case 'lighter':
      return 'lighter';
    case 'color-dodge':
      return 'color-dodge';
    default:
      return 'source-over';
  }
}

// Lightweight LRU cache for parsed hex -> rgb so hot loops never re-parse hex strings
const rgbCache = new Map<string, { r: number; g: number; b: number }>();
function fastHexToRgb(hex: string): { r: number; g: number; b: number } {
  let cached = rgbCache.get(hex);
  if (cached) return cached;
  cached = hexToRgb(hex);
  if (rgbCache.size > 256) rgbCache.clear();
  rgbCache.set(hex, cached);
  return cached;
}

function computeDabColor(
  primaryHex: string,
  secondaryHex: string,
  settings: BrushSettings,
  pressure: number,
  seed: number
): string {
  const col = settings.color;
  if (!col.dynamicsEnabled && !col.pressureEnabled) return primaryHex;

  let base = primaryHex;
  const rand = (offset: number) => {
    const x = Math.sin(seed * 12.9898 + offset * 78.233) * 43758.5453;
    return x - Math.floor(x);
  };

  if (col.dynamicsEnabled) {
    if (col.secondaryColorMix > 0) {
      const mix = rand(1) * (col.secondaryColorMix / 100);
      base = lerpColor(base, secondaryHex, mix);
    }
    if (col.hueJitter > 0 || col.saturationJitter > 0 || col.brightnessJitter > 0) {
      const rgb = fastHexToRgb(base);
      const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
      const hShift = (rand(2) * 2 - 1) * col.hueJitter * 1.8;
      const sShift = (rand(3) * 2 - 1) * col.saturationJitter;
      const vShift = (rand(4) * 2 - 1) * col.brightnessJitter;
      base = hsvToHex(hsv.h + hShift, clamp(hsv.s + sShift, 0, 100), clamp(hsv.v + vShift, 0, 100));
    }
  }

  if (col.pressureEnabled) {
    const pFactor = clamp(pressure, col.pressureMin / 100, 1);
    if (col.pressureSecondaryColor > 0) {
      base = lerpColor(base, secondaryHex, pFactor * (col.pressureSecondaryColor / 100));
    }
    if (col.pressureHue > 0 || col.pressureSaturation > 0 || col.pressureBrightness > 0) {
      const rgb = fastHexToRgb(base);
      const hsv = rgbToHsv(rgb.r, rgb.g, rgb.b);
      base = hsvToHex(
        hsv.h + (1 - pFactor) * col.pressureHue * 1.2,
        clamp(hsv.s + (pFactor - 0.5) * col.pressureSaturation, 0, 100),
        clamp(hsv.v + (pFactor - 0.5) * col.pressureBrightness, 0, 100)
      );
    }
  }

  return base;
}

function getSymmetryPoints(
  x: number,
  y: number,
  width: number,
  height: number,
  symmetry: SymmetryMode,
  cxNorm = 0.5,
  cyNorm = 0.5
): Array<{ x: number; y: number; flipX: boolean; flipY: boolean; rot: number }> {
  const cx = width * cxNorm;
  const cy = height * cyNorm;
  const dx = x - cx;
  const dy = y - cy;
  const out: Array<{ x: number; y: number; flipX: boolean; flipY: boolean; rot: number }> = [
    { x, y, flipX: false, flipY: false, rot: 0 },
  ];

  if (symmetry === 'horizontal' || symmetry === 'quad') {
    out.push({ x: cx - dx, y, flipX: true, flipY: false, rot: 0 });
  }
  if (symmetry === 'vertical' || symmetry === 'quad') {
    out.push({ x, y: cy - dy, flipX: false, flipY: true, rot: 0 });
  }
  if (symmetry === 'quad') {
    out.push({ x: cx - dx, y: cy - dy, flipX: true, flipY: true, rot: 0 });
  }
  if (symmetry === 'diagonal-a') {
    out.push({ x: cx + dy, y: cy + dx, flipX: true, flipY: false, rot: Math.PI / 2 });
  }
  if (symmetry === 'diagonal-b') {
    out.push({ x: cx - dy, y: cy - dx, flipX: true, flipY: false, rot: -Math.PI / 2 });
  }
  if (symmetry === 'radial-6' || symmetry === 'radial-8') {
    const count = symmetry === 'radial-6' ? 6 : 8;
    for (let i = 1; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      const cos = Math.cos(a);
      const sin = Math.sin(a);
      out.push({
        x: cx + dx * cos - dy * sin,
        y: cy + dx * sin + dy * cos,
        flipX: false,
        flipY: false,
        rot: a,
      });
    }
  }
  return out;
}

// Grow-only reusable scratch canvas for textured nib masking (avoids GPU realloc every dab)
let scratchCanvas: HTMLCanvasElement | null = null;
let scratchCtx: CanvasRenderingContext2D | null = null;
function getScratch(minSize: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  if (!scratchCanvas) {
    scratchCanvas = document.createElement('canvas');
    scratchCanvas.width = 256;
    scratchCanvas.height = 256;
    scratchCtx = scratchCanvas.getContext('2d')!;
  }
  const needed = Math.max(32, Math.ceil(minSize));
  if (scratchCanvas.width < needed || scratchCanvas.height < needed) {
    const nextDim = Math.ceil(needed / 128) * 128;
    scratchCanvas.width = Math.max(scratchCanvas.width, nextDim);
    scratchCanvas.height = Math.max(scratchCanvas.height, nextDim);
    scratchCtx = scratchCanvas.getContext('2d')!;
  }
  return { canvas: scratchCanvas, ctx: scratchCtx! };
}

// Reusable DOMMatrix for texture transform (zero per-dab allocations)
const sharedMatrix = typeof DOMMatrix !== 'undefined' ? new DOMMatrix() : null;

// Tiny 1x1 offscreen canvas so color sampling (smudge / mixing) never calls getImageData
// directly on the main layer canvas (which demotes the layer canvas to CPU rendering in Chromium).
let samplerCanvas: HTMLCanvasElement | null = null;
let samplerCtx: CanvasRenderingContext2D | null = null;
function samplePixelOffscreen(
  source: HTMLCanvasElement,
  ix: number,
  iy: number
): string | null {
  if (!samplerCanvas) {
    samplerCanvas = document.createElement('canvas');
    samplerCanvas.width = 1;
    samplerCanvas.height = 1;
    samplerCtx = samplerCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!samplerCtx) return null;
  samplerCtx.clearRect(0, 0, 1, 1);
  samplerCtx.drawImage(source, ix, iy, 1, 1, 0, 0, 1, 1);
  const data = samplerCtx.getImageData(0, 0, 1, 1).data;
  if (data[3] < 8) return null;
  return rgbToHex(data[0], data[1], data[2]);
}

function drawRadialNibDirect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  kind: 'soft' | 'watercolor' | 'ink',
  color: string,
  hardness: number,
  wetEdgeEnabled: boolean,
  wetEdgeStrength: number
) {
  const rgb = fastHexToRgb(color);
  const h = clamp(hardness, 0, 100) / 100;
  let g: CanvasGradient;
  if (kind === 'watercolor' || kind === 'ink') {
    g = ctx.createRadialGradient(x, y, r * Math.max(0, h * 0.42), x, y, r);
    g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},${kind === 'watercolor' ? 0.58 : 0.94})`);
    g.addColorStop(0.58, `rgba(${rgb.r},${rgb.g},${rgb.b},${kind === 'watercolor' ? 0.48 : 0.84})`);
    if (wetEdgeEnabled && wetEdgeStrength > 0) {
      g.addColorStop(0.78, `rgba(${rgb.r},${rgb.g},${rgb.b},${kind === 'watercolor' ? 0.44 : 0.72})`);
      g.addColorStop(
        0.91,
        `rgba(${Math.max(0, rgb.r - 32)},${Math.max(0, rgb.g - 32)},${Math.max(0, rgb.b - 32)},${clamp((wetEdgeStrength / 100) * 0.9, 0, 0.95)})`
      );
    }
    g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
  } else {
    // True Gaussian-style multi-stop falloff for realistic airbrush & soft shading
    const innerStop = clamp(h * 0.86, 0, 0.88);
    g = ctx.createRadialGradient(x, y, r * innerStop, x, y, r);
    g.addColorStop(0, `rgba(${rgb.r},${rgb.g},${rgb.b},1)`);
    g.addColorStop(0.28, `rgba(${rgb.r},${rgb.g},${rgb.b},${0.68 + h * 0.25})`);
    g.addColorStop(0.56, `rgba(${rgb.r},${rgb.g},${rgb.b},${0.28 + h * 0.35})`);
    g.addColorStop(0.82, `rgba(${rgb.r},${rgb.g},${rgb.b},${0.06 + h * 0.14})`);
    g.addColorStop(1, `rgba(${rgb.r},${rgb.g},${rgb.b},0)`);
  }
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

function paintSpecialNib(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  diameter: number,
  color: string,
  secondaryColor: string,
  angle: number,
  settings: BrushSettings,
  alpha: number,
  dabIndex: number,
  prevPoint?: { x: number; y: number }
) {
  const r = Math.max(0.5, diameter / 2);
  const special = settings.properties.specialStyle ?? 'none';

  ctx.save();
  ctx.globalAlpha = clamp(alpha, 0, 1);

  if (special === 'pixel') {
    const grid = Math.max(1, Math.round(diameter));
    const px = Math.floor(x / grid) * grid;
    const py = Math.floor(y / grid) * grid;
    ctx.fillStyle = color;
    ctx.fillRect(px, py, grid, grid);
    ctx.restore();
    return;
  }

  if (special === 'cream' || special === 'cream-shadow') {
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (special === 'cream-shadow') {
      ctx.fillStyle = 'rgba(0,0,0,0.16)';
      ctx.beginPath();
      ctx.arc(r * 0.22, r * 0.26, r * 1.02, 0, Math.PI * 2);
      ctx.fill();
    }
    const g = ctx.createRadialGradient(-r * 0.3, -r * 0.3, r * 0.08, 0, 0, r);
    const hi = lerpColor(color, '#ffffff', 0.65);
    const lo = lerpColor(color, '#22242d', 0.28);
    g.addColorStop(0, hi);
    g.addColorStop(0.55, color);
    g.addColorStop(1, lo);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.beginPath();
    ctx.ellipse(-r * 0.28, -r * 0.32, r * 0.26, r * 0.12, -0.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (special === 'banana') {
    ctx.translate(x, y);
    ctx.rotate(angle);
    const g = ctx.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, '#fff2a6');
    g.addColorStop(0.45, color === '#141619' ? '#f5cf38' : color);
    g.addColorStop(1, '#c9931c');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(0, 0, r, r * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(110,72,12,0.4)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (special === 'tape') {
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = color;
    ctx.globalAlpha = clamp(alpha * 0.65, 0, 1);
    ctx.fillRect(-r * 0.32, -r, r * 0.64, r * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    ctx.strokeRect(-r * 0.32, -r, r * 0.64, r * 2);
    ctx.restore();
    return;
  }

  if (special === 'graffiti-3d' || special === 'cartoon') {
    ctx.fillStyle = '#181a20';
    ctx.beginPath();
    ctx.arc(x + r * 0.2, y + r * 0.24, r * 1.04, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = secondaryColor === color ? lerpColor(color, '#111111', 0.75) : secondaryColor;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x - r * 0.05, y - r * 0.05, r * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (special === 'blocks') {
    const s = diameter;
    ctx.translate(x, y);
    ctx.fillStyle = lerpColor(color, '#ffffff', 0.28);
    ctx.beginPath();
    ctx.moveTo(0, -s * 0.5);
    ctx.lineTo(s * 0.45, -s * 0.24);
    ctx.lineTo(0, 0);
    ctx.lineTo(-s * 0.45, -s * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(-s * 0.45, -s * 0.24);
    ctx.lineTo(0, 0);
    ctx.lineTo(0, s * 0.48);
    ctx.lineTo(-s * 0.45, s * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = lerpColor(color, '#000000', 0.28);
    ctx.beginPath();
    ctx.moveTo(s * 0.45, -s * 0.24);
    ctx.lineTo(0, 0);
    ctx.lineTo(0, s * 0.48);
    ctx.lineTo(s * 0.45, s * 0.24);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    return;
  }

  if (special === 'balloon') {
    const g = ctx.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.05, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.9)');
    g.addColorStop(0.28, lerpColor(color, '#ffffff', 0.35));
    g.addColorStop(0.85, color);
    g.addColorStop(1, lerpColor(color, '#ffffff', 0.65));
    ctx.fillStyle = g;
    ctx.globalAlpha = clamp(alpha * 0.55, 0, 1);
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (special === 'neon-single' || special === 'light-strip' || special === 'halo') {
    const glowR = special === 'halo' ? r * 2.2 : r * 1.7;
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, glowR);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(special === 'halo' ? 0.2 : 0.32, color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, glowR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (special === 'neon-double') {
    const perp = angle + Math.PI / 2;
    const off = r * 0.68;
    for (const dir of [-1, 1]) {
      const cx = x + Math.cos(perp) * off * dir;
      const cy = y + Math.sin(perp) * off * dir;
      const g = ctx.createRadialGradient(cx, cy, r * 0.05, cx, cy, r * 0.85);
      g.addColorStop(0, '#ffffff');
      g.addColorStop(0.35, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.85, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (special === 'colored-lights') {
    const hue = (dabIndex * 42) % 360;
    const c = hsvToHex(hue, 88, 100);
    const g = ctx.createRadialGradient(x, y, r * 0.1, x, y, r * 1.8);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.32, c);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r * 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  if (special === 'double-line') {
    const perp = angle + Math.PI / 2;
    const off = r * 0.55;
    ctx.fillStyle = color;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(x + Math.cos(perp) * off * dir, y + Math.sin(perp) * off * dir, Math.max(1, r * 0.22), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (special === 'two-color-outline') {
    ctx.fillStyle = secondaryColor === color ? '#ffffff' : secondaryColor;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  void prevPoint;
  ctx.restore();
}

function drawStandardNibShape(
  ctx: CanvasRenderingContext2D,
  r: number,
  color: string,
  settings: BrushSettings,
  seed: number
) {
  const { nibType, hardness, roundness, hollowness } = settings.nib;
  const h = clamp(hardness, 0, 100) / 100;
  const rand = (k: number) => {
    const v = Math.sin(seed * 91.3 + k * 41.7) * 43758.5453;
    return v - Math.floor(v);
  };

  const roundScale = clamp(roundness, 5, 100) / 100;
  const scaled = roundScale < 0.99;
  if (scaled) {
    ctx.save();
    if (settings.nib.roundnessDirection === 'horizontal') {
      ctx.scale(1, roundScale);
    } else {
      ctx.scale(roundScale, 1);
    }
  }

  if (nibType === 'square' || nibType === 'chisel') {
    ctx.fillStyle = color;
    ctx.fillRect(-r, -r, r * 2, r * 2);
  } else if (nibType === 'star') {
    ctx.fillStyle = color;
    drawStarPath(ctx, 0, 0, 5, r, r * 0.42);
    ctx.fill();
  } else if (nibType === 'flower') {
    ctx.fillStyle = color;
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * r * 0.44, Math.sin(a) * r * 0.44, r * 0.36, r * 0.26, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = lerpColor(color, '#ffd966', 0.65);
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  } else if (nibType === 'leaf') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.8, 0, 0, r);
    ctx.quadraticCurveTo(-r * 0.8, 0, 0, -r);
    ctx.fill();
  } else if (nibType === 'bristle') {
    ctx.fillStyle = color;
    const hairs = Math.max(5, Math.min(12, Math.round(r * 0.6)));
    for (let i = 0; i < hairs; i++) {
      const t = (i / (hairs - 1)) * 2 - 1;
      const hr = Math.max(0.8, r * (0.1 + rand(i) * 0.14));
      ctx.beginPath();
      ctx.arc(t * r * 0.82, (rand(i + 37) - 0.5) * r * 0.38, hr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (nibType === 'spray') {
    ctx.fillStyle = color;
    const dots = Math.max(8, Math.min(20, Math.round(r * 0.9)));
    for (let i = 0; i < dots; i++) {
      const dist = Math.sqrt(rand(i)) * r;
      const ang = rand(i + 53) * Math.PI * 2;
      const dotR = Math.max(0.75, (0.75 + rand(i + 97) * 1.45) * (r / 16 + 0.5));
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (nibType === 'splatter') {
    ctx.fillStyle = color;
    const blobs = 5 + Math.floor(rand(1) * 5);
    for (let i = 0; i < blobs; i++) {
      const dist = rand(i + 2) * r * 0.85;
      const ang = rand(i + 17) * Math.PI * 2;
      const br = Math.max(1, r * (0.12 + rand(i + 31) * 0.32));
      ctx.beginPath();
      ctx.ellipse(
        Math.cos(ang) * dist,
        Math.sin(ang) * dist,
        br,
        br * (0.6 + rand(i + 47) * 0.5),
        rand(i + 61) * Math.PI,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  } else if (nibType === 'charcoal' || nibType === 'chalk' || nibType === 'crayon') {
    ctx.fillStyle = color;
    const specks = Math.max(9, Math.min(22, Math.round(r * 1.1)));
    for (let i = 0; i < specks; i++) {
      const dist = Math.pow(rand(i), 0.65) * r;
      const ang = rand(i + 29) * Math.PI * 2;
      const sr = Math.max(1, r * (0.13 + rand(i + 13) * 0.25));
      ctx.fillRect(Math.cos(ang) * dist - sr * 0.5, Math.sin(ang) * dist - sr * 0.5, sr, sr * 0.85);
    }
  } else if (nibType === 'crack') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, r * 0.08);
    for (let i = 0; i < 4; i++) {
      const ang = rand(i + 5) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(ang) * r * 0.5, Math.sin(ang) * r * 0.5);
      ctx.lineTo(Math.cos(ang + (rand(i + 12) - 0.5)) * r, Math.sin(ang + (rand(i + 12) - 0.5)) * r);
      ctx.stroke();
    }
  } else if (nibType === 'hatching') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, r * 0.09);
    const lines = 6;
    for (let i = 0; i < lines; i++) {
      const off = ((i / (lines - 1)) * 2 - 1) * r * 0.85;
      ctx.beginPath();
      ctx.moveTo(off, -r * 0.8);
      ctx.lineTo(off + r * 0.25, r * 0.8);
      ctx.stroke();
    }
  } else if (nibType === 'grid') {
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(1, r * 0.08);
    ctx.strokeRect(-r * 0.75, -r * 0.75, r * 1.5, r * 1.5);
    ctx.beginPath();
    ctx.moveTo(-r * 0.75, 0);
    ctx.lineTo(r * 0.75, 0);
    ctx.moveTo(0, -r * 0.75);
    ctx.lineTo(0, r * 0.75);
    ctx.stroke();
  } else if (nibType === 'polka') {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fill();
  } else if (nibType === 'watercolor' || nibType === 'ink') {
    drawRadialNibDirect(
      ctx,
      0,
      0,
      r,
      nibType,
      color,
      hardness,
      settings.render.wetEdgeEnabled,
      settings.render.wetEdgeStrength
    );
  } else {
    // Round or Ellipse
    if (hollowness > 0) {
      const innerR = r * clamp(hollowness / 100, 0, 0.92);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.arc(0, 0, innerR, 0, Math.PI * 2, true);
      ctx.fill();
    } else if (h >= 0.96) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    } else {
      drawRadialNibDirect(ctx, 0, 0, r, 'soft', color, hardness, false, 0);
    }
  }

  if (scaled) {
    ctx.restore();
  }
}

export class BrushStrokeSession {
  private ctx: CanvasRenderingContext2D;
  private width: number;
  private height: number;
  private settings: BrushSettings;
  private sortedCurve: PressurePoint[];
  private color: string;
  private secondaryColor: string;
  private alphaLock: boolean;
  private forceEraser: boolean;
  private forceSmudge: boolean;
  private symmetry: SymmetryMode;
  private symmetryCenterX = 0.5;
  private symmetryCenterY = 0.5;
  private smudgeSettings: SmudgeSettings;
  private stabilizerOverride: number | null = null;
  private compositeOp: GlobalCompositeOperation;
  private isHeavyNib: boolean;
  private isGradientNib: boolean;
  private texCanvas: HTMLCanvasElement | null = null;
  private texPattern: CanvasPattern | null = null;
  private selectionClipSaved = false;

  private lastSmoothed: StrokePoint | null = null;
  private lastRawPoint: StrokePoint | null = null;
  private lastDabPos: { x: number; y: number } | null = null;
  private dabIndex = 0;
  private carriedColor: string;
  private activeDabColor: string;
  private distanceAccum = 0;
  private stepCount = 0;
  private sampleDistAccum = 0;
  public rawPoints: StrokePoint[] = [];

  constructor(options: {
    ctx: CanvasRenderingContext2D;
    width: number;
    height: number;
    brush: BrushPreset;
    color: string;
    secondaryColor: string;
    alphaLock: boolean;
    forceEraser?: boolean;
    forceSmudge?: boolean;
    symmetry?: SymmetryMode;
    symmetryState?: SymmetryState;
    smudgeSettings?: SmudgeSettings;
    stabilizerOverride?: number | null;
    sizeOverride?: number;
    opacityOverride?: number;
    selectionPath?: Array<{ x: number; y: number }> | null;
    selectionInverted?: boolean;
  }) {
    this.ctx = options.ctx;
    this.width = options.width;
    this.height = options.height;
    this.settings = options.brush.settings;
    if (options.sizeOverride !== undefined || options.opacityOverride !== undefined) {
      this.settings = {
        ...this.settings,
        line: {
          ...this.settings.line,
          size: options.sizeOverride ?? this.settings.line.size,
          opacity: options.opacityOverride ?? this.settings.line.opacity,
        },
      };
    }

    // Apply Lasso selection clipping mask when active
    if (options.selectionPath && options.selectionPath.length >= 3) {
      this.ctx.save();
      this.selectionClipSaved = true;
      this.ctx.beginPath();
      if (options.selectionInverted) {
        this.ctx.rect(0, 0, this.width, this.height);
      }
      const pts = options.selectionPath;
      this.ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) {
        this.ctx.lineTo(pts[i].x, pts[i].y);
      }
      this.ctx.closePath();
      this.ctx.clip(options.selectionInverted ? 'evenodd' : 'nonzero');
    }

    // Pre-sort pressure curve once per stroke
    const rawCurve = this.settings.pressure.curve;
    this.sortedCurve =
      rawCurve && rawCurve.length >= 2 && !isCurveSorted(rawCurve)
        ? [...rawCurve].sort((a, b) => a.x - b.x)
        : rawCurve;

    this.color = options.color;
    this.secondaryColor = options.secondaryColor;
    this.carriedColor = options.color;
    this.activeDabColor = options.color;
    this.alphaLock = options.alphaLock;
    this.forceEraser = Boolean(options.forceEraser || this.settings.properties.isEraser);
    this.forceSmudge = Boolean(options.forceSmudge);
    this.symmetry = options.symmetryState?.mode ?? options.symmetry ?? 'none';
    this.symmetryCenterX = options.symmetryState?.x ?? 0.5;
    this.symmetryCenterY = options.symmetryState?.y ?? 0.5;
    this.smudgeSettings = options.smudgeSettings ?? {
      strength: 65,
      pull: 68,
      dilution: 22,
      blur: 45,
      charge: 10,
      brushMix: 60,
    };
    this.stabilizerOverride =
      options.stabilizerOverride !== undefined ? options.stabilizerOverride : null;

    this.compositeOp = this.forceEraser
      ? 'destination-out'
      : this.alphaLock
        ? 'source-atop'
        : mapBlendMode(this.settings.render.blendMode);

    const nib = this.settings.nib.nibType;
    const special = this.settings.properties.specialStyle ?? 'none';
    const hasTexture =
      !this.forceEraser && this.settings.texture.enabled && this.settings.texture.pattern !== 'none';

    this.isHeavyNib =
      hasTexture ||
      special !== 'none' ||
      nib === 'spray' ||
      nib === 'charcoal' ||
      nib === 'chalk' ||
      nib === 'crayon' ||
      nib === 'bristle' ||
      nib === 'splatter' ||
      nib === 'flower';

    this.isGradientNib =
      nib === 'watercolor' || nib === 'ink' || (this.settings.nib.hardness < 96 && this.settings.nib.hollowness <= 0);

    // Pre-create reusable processed texture pattern once per stroke
    if (hasTexture) {
      this.texCanvas = getProcessedTextureCanvas(
        this.settings.texture.pattern,
        this.settings.texture.contrast,
        this.settings.texture.brightness,
        this.settings.texture.invertPattern
      );
      if (this.texCanvas) {
        const { ctx: sctx } = getScratch(64);
        this.texPattern = sctx.createPattern(this.texCanvas, 'repeat');
      }
    }
  }

  private sampleCanvasColor(x: number, y: number): string | null {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return null;
    try {
      return samplePixelOffscreen(this.ctx.canvas, ix, iy);
    } catch {
      return null;
    }
  }

  public begin(pt: StrokePoint) {
    this.lastSmoothed = { ...pt };
    this.lastRawPoint = { ...pt };
    this.lastDabPos = { x: pt.x, y: pt.y };
    this.rawPoints = [{ ...pt }];
    this.distanceAccum = 0;
    this.sampleDistAccum = 0;
    this.dabIndex = 0;
    this.stepCount = 0;

    if (this.forceSmudge) {
      const sampled = this.sampleCanvasColor(pt.x, pt.y);
      const chargeAmt = clamp(this.smudgeSettings.charge / 100, 0, 1);
      if (sampled) {
        this.carriedColor = chargeAmt > 0 ? lerpColor(sampled, this.color, chargeAmt * 0.5) : sampled;
      }
      this.activeDabColor = this.carriedColor;
    } else if (this.settings.render.colorMixingEnabled) {
      const sampled = this.sampleCanvasColor(pt.x, pt.y);
      if (sampled) {
        this.carriedColor = lerpColor(
          this.color,
          sampled,
          (this.settings.render.colorMixingMix / 100) * (this.smudgeSettings.brushMix / 100) * 0.72
        );
      }
    }

    this.stampAt(pt.x, pt.y, pt.pressure, 0, pt.tiltX ?? 0, pt.tiltY ?? 0);
  }

  public move(pt: StrokePoint) {
    if (!this.lastSmoothed) {
      this.begin(pt);
      return;
    }

    this.lastRawPoint = { ...pt };
    if (this.rawPoints.length < 240) {
      this.rawPoints.push({ ...pt });
    }
    const baseStab =
      this.stabilizerOverride !== null ? this.stabilizerOverride : this.settings.line.stabilizer;
    const stab = clamp(baseStab, 0, 96) / 100;
    const factor = 1 - stab * 0.62;
    const sx = this.lastSmoothed.x + (pt.x - this.lastSmoothed.x) * factor;
    const sy = this.lastSmoothed.y + (pt.y - this.lastSmoothed.y) * factor;

    const dx = sx - this.lastSmoothed.x;
    const dy = sy - this.lastSmoothed.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.35) return;

    let effectivePressure = pt.pressure;
    if (this.settings.pressure.speedSimulatesPressure && pt.time && this.lastSmoothed.time) {
      const dt = Math.max(4, pt.time - this.lastSmoothed.time);
      const speed = dist / dt;
      effectivePressure = clamp(1 - speed * 0.38, 0.12, 1);
    }
    const sp = this.lastSmoothed.pressure + (effectivePressure - this.lastSmoothed.pressure) * factor;

    const angle = Math.atan2(dy, dx);
    const baseSize = Math.max(1, this.settings.line.size * (this.settings.properties.maxSize / 100));
    const spacingPct = Math.max(1, this.settings.line.spacing) / 100;
    const spacingJitter =
      this.settings.line.spacingRandom > 0
        ? 1 + (Math.random() * 2 - 1) * (this.settings.line.spacingRandom / 100) * 0.5
        : 1;

    // Performance-smart minimum spacing floors that preserve buttery smooth strokes and texture teeth
    const hasTex = !this.forceEraser && this.settings.texture.enabled && this.settings.texture.pattern !== 'none';
    const minStep = this.settings.properties.specialStyle === 'pixel'
      ? Math.max(1, Math.round(baseSize * 0.45))
      : hasTex
        ? Math.max(2.5, baseSize * 0.14)
        : this.isHeavyNib
          ? Math.max(2, baseSize * 0.09)
          : this.isGradientNib
            ? Math.max(1.5, baseSize * 0.065)
            : Math.max(1.25, baseSize * 0.045);

    const stepSize = Math.max(minStep, baseSize * spacingPct * spacingJitter);

    const prevX = this.lastSmoothed.x;
    const prevY = this.lastSmoothed.y;
    const prevP = this.lastSmoothed.pressure;

    let d = stepSize - this.distanceAccum;
    while (d <= dist) {
      const t = dist > 0 ? d / dist : 0;
      const ix = prevX + dx * t;
      const iy = prevY + dy * t;
      const ip = prevP + (sp - prevP) * t;
      this.stepCount++;
      this.sampleDistAccum += stepSize;
      this.stampAt(ix, iy, ip, angle, pt.tiltX ?? 0, pt.tiltY ?? 0);
      d += stepSize;
    }
    this.distanceAccum = dist - (d - stepSize);
    this.lastSmoothed = {
      x: sx,
      y: sy,
      pressure: sp,
      time: pt.time,
      tiltX: pt.tiltX,
      tiltY: pt.tiltY,
    };
  }

  public end() {
    // Flush trailing segment cleanly up to the exact finger-lift coordinate
    if (this.lastSmoothed && this.lastRawPoint) {
      const dx = this.lastRawPoint.x - this.lastSmoothed.x;
      const dy = this.lastRawPoint.y - this.lastSmoothed.y;
      if (Math.hypot(dx, dy) > 1) {
        const angle = Math.atan2(dy, dx);
        this.stampAt(
          this.lastRawPoint.x,
          this.lastRawPoint.y,
          this.lastRawPoint.pressure,
          angle,
          this.lastRawPoint.tiltX ?? 0,
          this.lastRawPoint.tiltY ?? 0
        );
      }
    }
    // Always restore canvas context state so undo/redo/clear/drawImage never inherit stale alpha or blend mode
    if (this.selectionClipSaved) {
      this.ctx.restore();
      this.selectionClipSaved = false;
    }
    this.ctx.globalAlpha = 1;
    this.ctx.globalCompositeOperation = 'source-over';
    this.lastSmoothed = null;
    this.lastRawPoint = null;
    this.lastDabPos = null;
    this.texPattern = null;
  }

  private stampAt(
    x: number,
    y: number,
    rawPressure: number,
    strokeAngle: number,
    tiltX: number,
    tiltY: number
  ) {
    const s = this.settings;
    const curvedP = evaluatePressureCurve(rawPressure, this.sortedCurve);
    const maxScale = s.properties.maxSize / 100;

    let taperSize = 1;
    let taperOpacity = 1;
    if (s.line.taperEnabled && this.stepCount < 14) {
      const t = this.stepCount / 14;
      taperSize = 1 - (s.line.taperSizeStrength / 100) * (1 - t) * 0.75;
      taperOpacity = 1 - (s.line.taperOpacityStrength / 100) * (1 - t) * 0.65;
    }

    let sizeFactor = 1;
    if (s.pressure.sizePressure) {
      const minD = s.pressure.sizeMinDiameter / 100;
      const infl = s.pressure.sizeInfluence / 100;
      sizeFactor = (minD + (1 - minD) * curvedP) * infl + (1 - infl);
    }

    let tiltBoost = 1;
    if (s.pressure.tiltEnabled && (Math.abs(tiltX) > 10 || Math.abs(tiltY) > 10)) {
      const tiltMag = clamp(Math.hypot(tiltX, tiltY) / 60, 0, 1);
      tiltBoost = 1 + tiltMag * (s.pressure.tiltSpread / 100) * 1.4;
    }

    const flowBase = s.line.flow / 100;
    const flowMin = s.pressure.flowMin / 100;
    const flowInfl = s.pressure.flowInfluence / 100;
    const pressureFlow = (flowMin + (1 - flowMin) * curvedP) * flowInfl + (1 - flowInfl);

    let transferOpacity = 1;
    if (s.pressure.transfer) {
      const minOp = s.pressure.transferMinOpacity / 100;
      transferOpacity = minOp + (1 - minOp) * curvedP;
    }

    // Cap scatter stamps per dab to prevent frame drops on heavy scatter presets
    const scatterCount = s.line.scatterEnabled
      ? clamp(
          Math.round(
            s.line.scatterCount *
              (1 + (Math.random() - 0.5) * (s.line.scatterCountRandom / 100))
          ),
          1,
          8
        )
      : 1;

    // Sample canvas color sparingly (every >= 6px) so GPU doesn't stall on every dab
    if ((this.forceSmudge || (s.render.colorMixingEnabled && !this.forceEraser)) && this.sampleDistAccum >= 6) {
      this.sampleDistAccum = 0;
      const sampled = this.sampleCanvasColor(x, y);
      if (sampled) {
        if (this.forceSmudge) {
          const pullFactor = clamp(this.smudgeSettings.pull / 100, 0.05, 0.96);
          const pickRate = clamp((1 - pullFactor * 0.78) * (this.smudgeSettings.strength / 100), 0.06, 0.85);
          const chargeAmt = clamp(this.smudgeSettings.charge / 100, 0, 1);
          const targetColor = chargeAmt > 0 ? lerpColor(sampled, this.color, chargeAmt * 0.35) : sampled;
          this.carriedColor = lerpColor(this.carriedColor, targetColor, pickRate);
        } else {
          const stretch = clamp(s.render.colorMixingStretch / 100, 0.05, 0.98);
          const mixAmt =
            clamp(s.render.colorMixingMix / 100, 0, 1) * clamp(this.smudgeSettings.brushMix / 100, 0, 1);
          this.carriedColor = lerpColor(
            this.carriedColor,
            lerpColor(this.color, sampled, mixAmt * 0.75),
            1 - stretch * 0.74
          );
        }
      }
      this.activeDabColor = this.carriedColor;
    } else if (!this.forceSmudge && !s.render.colorMixingEnabled) {
      this.activeDabColor = this.color;
    }

    const symPoints =
      this.symmetry === 'none'
        ? [{ x, y, flipX: false, flipY: false, rot: 0 }]
        : getSymmetryPoints(
            x,
            y,
            this.width,
            this.height,
            this.symmetry,
            this.symmetryCenterX,
            this.symmetryCenterY
          );

    for (let c = 0; c < scatterCount; c++) {
      this.dabIndex++;
      const seed = this.dabIndex;

      let sx = 0;
      let sy = 0;
      if (s.line.scatterEnabled && s.line.scatterAmount > 0) {
        const amt = (s.line.scatterAmount / 100) * s.line.size * 0.6;
        if (s.line.scatterTwoAxis) {
          sx = (Math.random() * 2 - 1) * amt;
          sy = (Math.random() * 2 - 1) * amt;
        } else {
          const perp = strokeAngle + Math.PI / 2;
          const off = (Math.random() * 2 - 1) * amt;
          sx = Math.cos(perp) * off;
          sy = Math.sin(perp) * off;
        }
      }

      const sizeJitter =
        s.line.sizeRandom > 0 ? 1 + (Math.random() * 2 - 1) * (s.line.sizeRandom / 100) * 0.55 : 1;
      const flowJitter =
        s.line.flowRandom > 0 ? 1 + (Math.random() * 2 - 1) * (s.line.flowRandom / 100) * 0.5 : 1;

      const diameter = Math.max(
        1,
        s.line.size * maxScale * sizeFactor * taperSize * tiltBoost * sizeJitter
      );

      const smudgeAlphaMod = this.forceSmudge
        ? clamp(
            (this.smudgeSettings.strength / 100) * (1 - (this.smudgeSettings.dilution / 100) * 0.55),
            0.05,
            1
          )
        : 1;

      const dabAlpha = clamp(
        (s.line.opacity / 100) *
          flowBase *
          pressureFlow *
          transferOpacity *
          taperOpacity *
          flowJitter *
          smudgeAlphaMod,
        0.005,
        1
      );

      let angle = (s.nib.angleRotation * Math.PI) / 180;
      if (s.nib.rotationMode === 'stroke-direction') {
        angle += strokeAngle;
      } else if (s.nib.rotationMode === 'random') {
        angle = Math.random() * Math.PI * 2;
      }
      if (s.nib.angleRotationRandom > 0) {
        angle += ((Math.random() * 2 - 1) * s.nib.angleRotationRandom * Math.PI) / 180;
      }

      const dabColor = this.forceEraser
        ? '#000000'
        : this.forceSmudge
          ? this.activeDabColor
          : computeDabColor(this.activeDabColor, this.secondaryColor, s, curvedP, seed);

      for (const sp of symPoints) {
        const tx = sp.x + (sp.flipX ? -sx : sx);
        const ty = sp.y + (sp.flipY ? -sy : sy);
        const localAngle = (sp.flipX ? Math.PI - angle : sp.flipY ? -angle : angle) + sp.rot;
        this.renderDab(tx, ty, diameter, dabColor, localAngle, dabAlpha, seed);
      }
    }

    this.lastDabPos = { x, y };
  }

  private renderDab(
    x: number,
    y: number,
    diameter: number,
    color: string,
    angle: number,
    alpha: number,
    seed: number
  ) {
    const s = this.settings;
    const ctx = this.ctx;

    ctx.globalCompositeOperation = this.compositeOp;

    // Special styles (3D, neon, pixel, two-color outline, double line)
    if (!this.forceEraser && s.properties.specialStyle && s.properties.specialStyle !== 'none') {
      paintSpecialNib(
        ctx,
        x,
        y,
        diameter,
        color,
        this.secondaryColor,
        angle,
        s,
        alpha,
        seed,
        this.lastDabPos ?? undefined
      );
      return;
    }

    // Pixel eraser shortcut
    if (this.forceEraser && s.nib.nibType === 'pixel') {
      const grid = Math.max(1, Math.round(diameter));
      ctx.globalAlpha = 1;
      ctx.fillRect(Math.floor(x / grid) * grid, Math.floor(y / grid) * grid, grid, grid);
      return;
    }

    // Textured nib path using grow-only scratch canvas + cached pattern + reused DOMMatrix
    if (this.texPattern && this.texCanvas && diameter >= 4) {
      const pad = 4;
      const size = Math.ceil(diameter) + pad * 2;
      const { canvas: sc, ctx: sctx } = getScratch(size);
      sctx.clearRect(0, 0, size, size);
      sctx.globalCompositeOperation = 'source-over';
      sctx.globalAlpha = 1;
      sctx.save();
      sctx.translate(size / 2, size / 2);
      if (angle !== 0) sctx.rotate(angle);
      drawStandardNibShape(sctx, diameter / 2, color, s, seed);
      sctx.restore();

      const scale = clamp(s.texture.scale / 100, 0.25, 4);
      const offX =
        s.texture.texturePerNib && s.texture.randomOffset ? (seed * 37) % 128 : -(x / scale);
      const offY =
        s.texture.texturePerNib && s.texture.randomOffset ? (seed * 53) % 128 : -(y / scale);
      if (sharedMatrix) {
        sharedMatrix.a = scale;
        sharedMatrix.b = 0;
        sharedMatrix.c = 0;
        sharedMatrix.d = scale;
        sharedMatrix.e = offX;
        sharedMatrix.f = offY;
        this.texPattern.setTransform(sharedMatrix);
      }
      sctx.globalCompositeOperation = 'destination-in';
      const depthAlpha = clamp((s.texture.depth / 100) * 0.88 + 0.12, 0.12, 1);
      sctx.globalAlpha = depthAlpha;
      sctx.fillStyle = this.texPattern;
      sctx.fillRect(0, 0, size, size);

      // Edge blend halo for textured brushes (e.g. watercolor / gouache / outline)
      if (!this.forceEraser && s.render.edgeBlendEnabled && s.render.edgeBlendStrength > 0) {
        const edgeRgb = fastHexToRgb(color);
        const darkFactor = 0.52 + (s.render.edgeBlendBrightness / 100) * 0.25;
        ctx.save();
        ctx.globalAlpha = alpha * (s.render.edgeBlendStrength / 100) * 0.38;
        ctx.globalCompositeOperation = s.render.edgeBlendMode === 'normal' ? 'source-over' : s.render.edgeBlendMode;
        ctx.strokeStyle = `rgb(${Math.round(edgeRgb.r * darkFactor)},${Math.round(edgeRgb.g * darkFactor)},${Math.round(edgeRgb.b * darkFactor)})`;
        ctx.lineWidth = Math.max(1, diameter * 0.08);
        ctx.beginPath();
        ctx.arc(x, y, diameter * 0.48, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      ctx.globalAlpha = alpha;
      ctx.drawImage(sc, 0, 0, size, size, x - size / 2, y - size / 2, size, size);
      return;
    }

    // Optional edge-blend outline ring for non-textured render/outline brushes
    if (!this.forceEraser && s.render.edgeBlendEnabled && s.render.edgeBlendStrength > 0 && diameter >= 4) {
      const edgeRgb = fastHexToRgb(color);
      const darkFactor = 0.5 + (s.render.edgeBlendBrightness / 100) * 0.25;
      ctx.save();
      ctx.globalAlpha = alpha * (s.render.edgeBlendStrength / 100) * 0.45;
      ctx.globalCompositeOperation = s.render.edgeBlendMode === 'normal' ? 'source-over' : s.render.edgeBlendMode;
      ctx.strokeStyle = `rgb(${Math.round(edgeRgb.r * darkFactor)},${Math.round(edgeRgb.g * darkFactor)},${Math.round(edgeRgb.b * darkFactor)})`;
      ctx.lineWidth = Math.max(1, diameter * 0.085);
      ctx.beginPath();
      ctx.arc(x, y, diameter * 0.49, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Ultra-fast direct nib rendering (no save/restore when unrotated/unflipped)
    ctx.globalAlpha = alpha;
    const flipH = s.nib.randomFlipH && seed % 2 === 0;
    const flipV = s.nib.randomFlipV && seed % 3 === 0;
    if (angle === 0 && !flipH && !flipV && (s.nib.nibType === 'round' || s.nib.nibType === 'ellipse' || s.nib.nibType === 'watercolor' || s.nib.nibType === 'ink') && s.nib.roundness >= 99) {
      const r = diameter / 2;
      if (s.nib.hollowness <= 0 && s.nib.nibType === 'round' && s.nib.hardness >= 96 && !s.render.wetEdgeEnabled) {
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        return;
      }
      const kind = s.nib.nibType === 'watercolor' ? 'watercolor' : s.nib.nibType === 'ink' ? 'ink' : 'soft';
      drawRadialNibDirect(
        ctx,
        x,
        y,
        r,
        s.render.wetEdgeEnabled && kind === 'soft' ? 'watercolor' : kind,
        color,
        s.nib.hardness,
        s.render.wetEdgeEnabled,
        s.render.wetEdgeStrength
      );
      return;
    }

    ctx.save();
    ctx.translate(x, y);
    if (angle !== 0) ctx.rotate(angle);
    if (flipH) ctx.scale(-1, 1);
    if (flipV) ctx.scale(1, -1);
    drawStandardNibShape(ctx, diameter / 2, color, s, seed);
    ctx.restore();
  }
}

export function renderBrushPreview(
  canvas: HTMLCanvasElement,
  brush: BrushPreset,
  color = '#eceef2',
  secondaryColor = '#4c8dff'
) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const w = canvas.width;
  const h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const isLightEffect = brush.categoryId === 'light-effects';
  const strokeColor = isLightEffect ? '#4c8dff' : brush.settings.properties.isEraser ? '#8d95a3' : color;
  const displayColor = brush.settings.properties.isEraser ? '#8d95a3' : strokeColor;

  const previewBrush: BrushPreset = {
    ...brush,
    settings: {
      ...brush.settings,
      properties: { ...brush.settings.properties, isEraser: false },
      line: {
        ...brush.settings.line,
        size: clamp(brush.settings.line.size * 0.65, 3, Math.min(20, h * 0.56)),
        stabilizer: 0,
      },
    },
  };

  const session = new BrushStrokeSession({
    ctx,
    width: w,
    height: h,
    brush: previewBrush,
    color: displayColor,
    secondaryColor,
    alphaLock: false,
  });

  const steps = 32;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const x = 10 + t * (w - 20);
    const y = h / 2 - Math.sin(t * Math.PI * 2) * (h * 0.26);
    const pressure = Math.sin(t * Math.PI) * 0.85 + 0.15;
    if (i === 0) session.begin({ x, y, pressure });
    else session.move({ x, y, pressure });
  }
  session.end();
}

/**
 * Analyzes a freehand stroke and returns a clean snapped shape path
 * (straight line, ellipse/circle, or rectangle) for the Shape Stabilizer feature.
 */
export function snapStrokeToShape(
  points: StrokePoint[]
): { kind: 'line' | 'ellipse' | 'rect'; points: StrokePoint[] } | null {
  if (points.length < 4) return null;
  const first = points[0];
  const last = points[points.length - 1];
  const directDist = Math.hypot(last.x - first.x, last.y - first.y);

  let minX = Infinity;
  let maxX = -Infinity;
  let minY = Infinity;
  let maxY = -Infinity;
  let totalLen = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
    if (i > 0) {
      totalLen += Math.hypot(p.x - points[i - 1].x, p.y - points[i - 1].y);
    }
  }

  const w = maxX - minX;
  const h = maxY - minY;
  const diag = Math.hypot(w, h);
  if (diag < 18 || totalLen < 18) return null;

  const avgP = points.reduce((acc, p) => acc + p.pressure, 0) / points.length;

  // 1. Straight line detection
  if (directDist / totalLen > 0.86) {
    const steps = 28;
    const out: StrokePoint[] = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      out.push({
        x: first.x + (last.x - first.x) * t,
        y: first.y + (last.y - first.y) * t,
        pressure: avgP,
      });
    }
    return { kind: 'line', points: out };
  }

  // 2. Closed shape detection (circle/ellipse vs rectangle)
  if (directDist < diag * 0.34 && w > 12 && h > 12) {
    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const rx = w / 2;
    const ry = h / 2;

    let ellipseErr = 0;
    let rectErr = 0;
    for (const p of points) {
      const nx = (p.x - cx) / rx;
      const ny = (p.y - cy) / ry;
      ellipseErr += Math.abs(Math.hypot(nx, ny) - 1);
      rectErr += Math.min(Math.abs(Math.abs(nx) - 1), Math.abs(Math.abs(ny) - 1));
    }
    ellipseErr /= points.length;
    rectErr /= points.length;

    if (ellipseErr < rectErr * 1.15 && ellipseErr < 0.3) {
      // Snap to circle if nearly round
      const isCircle = Math.abs(rx - ry) / Math.max(rx, ry) < 0.22;
      const finalRx = isCircle ? (rx + ry) / 2 : rx;
      const finalRy = isCircle ? (rx + ry) / 2 : ry;
      const steps = 48;
      const out: StrokePoint[] = [];
      for (let i = 0; i <= steps; i++) {
        const a = (i / steps) * Math.PI * 2;
        out.push({
          x: cx + Math.cos(a) * finalRx,
          y: cy + Math.sin(a) * finalRy,
          pressure: avgP,
        });
      }
      return { kind: 'ellipse', points: out };
    }

    if (rectErr < 0.24) {
      const corners = [
        { x: minX, y: minY },
        { x: maxX, y: minY },
        { x: maxX, y: maxY },
        { x: minX, y: maxY },
        { x: minX, y: minY },
      ];
      const out: StrokePoint[] = [];
      for (let e = 0; e < 4; e++) {
        const a = corners[e];
        const b = corners[e + 1];
        for (let i = 0; i < 10; i++) {
          const t = i / 10;
          out.push({
            x: a.x + (b.x - a.x) * t,
            y: a.y + (b.y - a.y) * t,
            pressure: avgP,
          });
        }
      }
      out.push({ ...corners[0], pressure: avgP });
      return { kind: 'rect', points: out };
    }
  }

  return null;
}
