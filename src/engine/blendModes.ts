import { LayerBlendMode } from '../types/paint';

export interface BlendModeOption {
  value: LayerBlendMode;
  label: string;
  abbr: string;
}

export interface BlendModeGroup {
  label: string;
  modes: BlendModeOption[];
}

/**
 * All 27 Procraft layer blend modes in Procraft's grouped order
 * (Darken, Normal, Lighten, Contrast, Difference, Colour).
 */
export const PROCRAFT_BLEND_MODE_GROUPS: BlendModeGroup[] = [
  {
    label: 'Darken',
    modes: [
      { value: 'multiply', label: 'Multiply', abbr: 'M' },
      { value: 'darken', label: 'Darken', abbr: 'Dk' },
      { value: 'shade', label: 'Shade', abbr: 'Sh' },
      { value: 'color-burn', label: 'Color Burn', abbr: 'CB' },
      { value: 'linear-burn', label: 'Linear Burn', abbr: 'LB' },
      { value: 'darker-color', label: 'Darker Color', abbr: 'DC' },
    ],
  },
  {
    label: 'Normal',
    modes: [{ value: 'normal', label: 'Normal', abbr: 'N' }],
  },
  {
    label: 'Lighten',
    modes: [
      { value: 'lighten', label: 'Lighten', abbr: 'Li' },
      { value: 'screen', label: 'Screen', abbr: 'S' },
      { value: 'color-dodge', label: 'Color Dodge', abbr: 'CD' },
      { value: 'add', label: 'Add', abbr: 'Ad' },
      { value: 'lighter-color', label: 'Lighter Color', abbr: 'LC' },
    ],
  },
  {
    label: 'Contrast',
    modes: [
      { value: 'overlay', label: 'Overlay', abbr: 'O' },
      { value: 'soft-light', label: 'Soft Light', abbr: 'SL' },
      { value: 'hard-light', label: 'Hard Light', abbr: 'HL' },
      { value: 'vivid-light', label: 'Vivid Light', abbr: 'VL' },
      { value: 'linear-light', label: 'Linear Light', abbr: 'LL' },
      { value: 'pin-light', label: 'Pin Light', abbr: 'PL' },
      { value: 'hard-mix', label: 'Hard Mix', abbr: 'HM' },
    ],
  },
  {
    label: 'Difference',
    modes: [
      { value: 'difference', label: 'Difference', abbr: 'Di' },
      { value: 'exclusion', label: 'Exclusion', abbr: 'E' },
      { value: 'subtract', label: 'Subtract', abbr: 'Sb' },
      { value: 'divide', label: 'Divide', abbr: 'Dv' },
    ],
  },
  {
    label: 'Color',
    modes: [
      { value: 'hue', label: 'Hue', abbr: 'H' },
      { value: 'saturation', label: 'Saturation', abbr: 'Sa' },
      { value: 'color', label: 'Color', abbr: 'C' },
      { value: 'luminosity', label: 'Luminosity', abbr: 'Lu' },
    ],
  },
];

export const ALL_BLEND_MODES: BlendModeOption[] = PROCRAFT_BLEND_MODE_GROUPS.flatMap((g) => g.modes);

const NATIVE_MODES: Partial<Record<LayerBlendMode, GlobalCompositeOperation>> = {
  normal: 'source-over',
  multiply: 'multiply',
  darken: 'darken',
  'color-burn': 'color-burn',
  lighten: 'lighten',
  screen: 'screen',
  'color-dodge': 'color-dodge',
  add: 'lighter',
  overlay: 'overlay',
  'soft-light': 'soft-light',
  'hard-light': 'hard-light',
  difference: 'difference',
  exclusion: 'exclusion',
  hue: 'hue',
  saturation: 'saturation',
  color: 'color',
  luminosity: 'luminosity',
};

function clamp01(v: number): number {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function lum(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

function blendChannel(mode: LayerBlendMode, cb: number, cs: number): number {
  switch (mode) {
    case 'linear-burn':
      return clamp01(cb + cs - 1);
    case 'vivid-light':
      if (cs <= 0.5) {
        return cs === 0 ? 0 : clamp01(1 - (1 - cb) / (2 * cs));
      }
      return cs === 1 ? 1 : clamp01(cb / (2 * (1 - cs)));
    case 'linear-light':
      return clamp01(cb + 2 * cs - 1);
    case 'pin-light':
      return cs < 0.5 ? Math.min(cb, 2 * cs) : Math.max(cb, 2 * cs - 1);
    case 'hard-mix':
      return cb + cs < 1 ? 0 : 1;
    case 'subtract':
      return clamp01(cb - cs);
    case 'divide':
      return cs <= 0.0001 ? 1 : clamp01(cb / cs);
    default:
      return cs;
  }
}

let tempCanvas: HTMLCanvasElement | null = null;

const FAST_FALLBACK_MODES: Record<LayerBlendMode, GlobalCompositeOperation> = {
  normal: 'source-over',
  multiply: 'multiply',
  darken: 'darken',
  shade: 'darken',
  'color-burn': 'color-burn',
  'linear-burn': 'multiply',
  'darker-color': 'darken',
  lighten: 'lighten',
  screen: 'screen',
  'color-dodge': 'color-dodge',
  add: 'lighter',
  'lighter-color': 'lighten',
  overlay: 'overlay',
  'soft-light': 'soft-light',
  'hard-light': 'hard-light',
  'vivid-light': 'hard-light',
  'linear-light': 'hard-light',
  'pin-light': 'overlay',
  'hard-mix': 'hard-light',
  difference: 'difference',
  exclusion: 'exclusion',
  subtract: 'difference',
  divide: 'color-dodge',
  hue: 'hue',
  saturation: 'saturation',
  color: 'color',
  luminosity: 'luminosity',
};

/**
 * Composites `srcCanvas` onto `destCtx` using any of the 27 Procraft blend modes.
 * Uses native Canvas 2D compositing when available (or when `fastMode` is true during active strokes),
 * and accurate pixel math for the 10 extended Procraft modes on final composite/export.
 */
export function drawLayerWithBlendMode(
  destCtx: CanvasRenderingContext2D,
  srcCanvas: HTMLCanvasElement,
  opacity01: number,
  blendMode: LayerBlendMode,
  fastMode = false
): void {
  const alpha = clamp01(opacity01);
  if (alpha <= 0.0001) return;

  const nativeOp = NATIVE_MODES[blendMode] ?? (fastMode ? FAST_FALLBACK_MODES[blendMode] : undefined);
  if (nativeOp) {
    destCtx.save();
    destCtx.globalAlpha = alpha;
    destCtx.globalCompositeOperation = nativeOp;
    destCtx.drawImage(srcCanvas, 0, 0);
    destCtx.restore();
    return;
  }

  // Extended pixel-math blend modes
  const w = destCtx.canvas.width;
  const h = destCtx.canvas.height;
  if (!tempCanvas) tempCanvas = document.createElement('canvas');
  if (tempCanvas.width !== w || tempCanvas.height !== h) {
    tempCanvas.width = w;
    tempCanvas.height = h;
  }
  const sctx = tempCanvas.getContext('2d', { willReadFrequently: true });
  if (!sctx) return;
  sctx.clearRect(0, 0, w, h);
  sctx.drawImage(srcCanvas, 0, 0);

  const dstImg = destCtx.getImageData(0, 0, w, h);
  const srcImg = sctx.getImageData(0, 0, w, h);
  const d = dstImg.data;
  const s = srcImg.data;

  for (let i = 0; i < d.length; i += 4) {
    const saRaw = s[i + 3];
    if (saRaw === 0) continue;
    const sa = (saRaw / 255) * alpha;

    const da = d[i + 3] / 255;
    const br = d[i] / 255;
    const bg = d[i + 1] / 255;
    const bb = d[i + 2] / 255;
    const sr = s[i] / 255;
    const sg = s[i + 1] / 255;
    const sb = s[i + 2] / 255;

    let rr = sr;
    let rg = sg;
    let rb = sb;

    if (blendMode === 'shade') {
      if (da <= 0) continue;
      rr = br < sr ? br : sr;
      rg = bg < sg ? bg : sg;
      rb = bb < sb ? bb : sb;
    } else if (blendMode === 'darker-color') {
      const pickDst = da > 0 && lum(br, bg, bb) < lum(sr, sg, sb);
      rr = pickDst ? br : sr;
      rg = pickDst ? bg : sg;
      rb = pickDst ? bb : sb;
    } else if (blendMode === 'lighter-color') {
      const pickDst = da > 0 && lum(br, bg, bb) > lum(sr, sg, sb);
      rr = pickDst ? br : sr;
      rg = pickDst ? bg : sg;
      rb = pickDst ? bb : sb;
    } else {
      rr = blendChannel(blendMode, br, sr);
      rg = blendChannel(blendMode, bg, sg);
      rb = blendChannel(blendMode, bb, sb);
    }

    const outA = sa + da * (1 - sa);
    if (outA <= 0) continue;
    const invA = 1 / outA;
    const wSrc = sa * (1 - da);
    const wMix = sa * da;
    const wDst = da * (1 - sa);

    d[i] = clamp01((sr * wSrc + rr * wMix + br * wDst) * invA) * 255;
    d[i + 1] = clamp01((sg * wSrc + rg * wMix + bg * wDst) * invA) * 255;
    d[i + 2] = clamp01((sb * wSrc + rb * wMix + bb * wDst) * invA) * 255;
    d[i + 3] = clamp01(outA) * 255;
  }

  destCtx.putImageData(dstImg, 0, 0);
}
