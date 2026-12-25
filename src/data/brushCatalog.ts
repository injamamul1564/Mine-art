import { BrushCategory, BrushPreset, BrushSettings, SpecSource } from '../types/paint';

export const LINEAR_CURVE = [
  { x: 0, y: 0 },
  { x: 0.33, y: 0.33 },
  { x: 0.67, y: 0.67 },
  { x: 1, y: 1 },
];

export const SOFT_CURVE = [
  { x: 0, y: 0 },
  { x: 0.33, y: 0.55 },
  { x: 0.67, y: 0.85 },
  { x: 1, y: 1 },
];

export const FIRM_CURVE = [
  { x: 0, y: 0 },
  { x: 0.33, y: 0.14 },
  { x: 0.67, y: 0.45 },
  { x: 1, y: 1 },
];

export const BRUSH_CATEGORIES: BrushCategory[] = [
  { id: 'round-tip', name: 'Round Tip', zhName: '圆头' },
  { id: '3d', name: '3D', zhName: '3D' },
  { id: 'general', name: 'General Brushes', zhName: '常规画笔' },
  { id: 'line-art', name: 'Line Art Brushes', zhName: '勾线画笔' },
  { id: 'art', name: 'Art Brushes', zhName: '艺术画笔' },
  { id: 'painting-textures', name: 'Painting Textures', zhName: '绘画肌理' },
  { id: 'airbrush', name: 'Airbrush', zhName: '喷枪' },
  { id: 'material-elements', name: 'Material Elements', zhName: '材质元素' },
  { id: 'light-effects', name: 'Light Effects', zhName: '光效' },
  { id: 'watercolor-1', name: 'Watercolor', zhName: '水彩' },
  { id: 'ink-wash-1', name: 'Ink Wash I', zhName: '水墨', setLabel: 'Set 1' },
  { id: 'oil-painting-1', name: 'Oil Painting', zhName: '油画' },
  { id: 'line-work', name: 'Line Work', zhName: '勾线' },
  { id: 'pencil', name: 'Pencil', zhName: '铅笔' },
  { id: 'manga', name: 'Manga', zhName: '漫画' },
  { id: 'particles', name: 'Particles', zhName: '颗粒' },
  { id: 'ink-wash-2', name: 'Ink Wash II', zhName: '水墨', setLabel: 'Set 2' },
  { id: 'impasto', name: 'Impasto', zhName: '厚涂' },
  { id: 'impression', name: 'Impression', zhName: '印象' },
  { id: 'charcoal', name: 'Charcoal', zhName: '炭笔' },
  { id: 'marker', name: 'Marker', zhName: '马克' },
  { id: 'chalk', name: 'Chalk', zhName: '粉笔' },
  { id: 'outline', name: 'Outline', zhName: '描边' },
];

export function createBaseSettings(): BrushSettings {
  return {
    nib: {
      shapeEnabled: false,
      shapeInvert: false,
      shapeColor: false,
      shapeRgbAffectsOpacity: false,
      antiAliasing: 'none',
      randomFlipH: false,
      randomFlipV: false,
      nibType: 'round',
      hardness: 100,
      roundnessDirection: 'vertical',
      roundness: 100,
      angleRotation: 0,
      angleRotationRandom: 0,
      rotationMode: 'stroke-direction',
      hollowness: 0,
      hollowOpacity: 100,
      hollowOpacityIndependent: true,
    },
    line: {
      size: 20,
      opacity: 100,
      flow: 100,
      spacing: 2,
      ribbon: false,
      sizeRandom: 0,
      flowRandom: 0,
      spacingRandom: 0,
      stabilizer: 20,
      scatterEnabled: false,
      scatterAmount: 0,
      scatterTwoAxis: false,
      scatterCount: 1,
      scatterCountRandom: 0,
      taperEnabled: false,
      taperSizeStrength: 100,
      taperOpacityStrength: 100,
    },
    texture: {
      enabled: false,
      pattern: 'none',
      colorTexture: false,
      randomOffset: false,
      invertPattern: false,
      texturePerNib: true,
      nibCenterSampling: false,
      randomOffsetMode: 'random-per-nib',
      scale: 100,
      brightness: 0,
      contrast: 100,
      depth: 100,
      depthJitter: 0,
      blendMode: 'multiply',
    },
    render: {
      blendMode: 'normal',
      strongBlend: false,
      blendAmount: 1,
      edgeBlendEnabled: false,
      edgeBlendMode: 'darken',
      edgeBlendBrightness: 100,
      edgeBlendStrength: 100,
      wetEdgeEnabled: false,
      wetEdgeStrength: 100,
      wetEdgeDepth: 100,
      colorMixingEnabled: false,
      colorMixingMix: 100,
      colorMixingStretch: 50,
      colorMixingWater: 0,
      colorMixingBlur: 0,
      colorMixingBrightnessCorrection: 'none',
    },
    color: {
      dynamicsEnabled: false,
      hueJitter: 0,
      saturationJitter: 0,
      brightnessJitter: 0,
      secondaryColorMix: 0,
      applyPerNib: true,
      pressureEnabled: false,
      pressureHue: 0,
      pressureSaturation: 0,
      pressureBrightness: 0,
      pressureSecondaryColor: 0,
      pressureMin: 0,
      shapeSecondaryColor: false,
    },
    pressure: {
      curve: LINEAR_CURVE.map((p) => ({ ...p })),
      sizePressure: false,
      sizeSpecifyMethod: 'percentage',
      sizeMinDiameter: 0,
      sizeInfluence: 100,
      flowMin: 100,
      flowInfluence: 100,
      flowSmoothing: false,
      transfer: false,
      transferMinOpacity: 13,
      tiltEnabled: false,
      tiltAngle: 90,
      tiltOpacity: 0,
      tiltGradient: 0,
      tiltSpread: 0,
      tiltSize: 0,
      fingerStrength: 100,
      fingerFadeInOut: true,
      speedSimulatesPressure: false,
    },
    properties: {
      engine: 'legacy',
      cursorDrawing: 'ring',
      cursorHover: 'ring',
      maxSize: 100,
      isEraser: false,
      specialStyle: 'none',
    },
  };
}

type DeepPartial<T> = {
  [K in keyof T]?: T[K] extends Array<infer U>
    ? Array<U>
    : T[K] extends object
      ? DeepPartial<T[K]>
      : T[K];
};

function mergeSettings(base: BrushSettings, patch?: DeepPartial<BrushSettings>): BrushSettings {
  if (!patch) return base;
  return {
    nib: { ...base.nib, ...(patch.nib ?? {}) },
    line: { ...base.line, ...(patch.line ?? {}) },
    texture: { ...base.texture, ...(patch.texture ?? {}) },
    render: { ...base.render, ...(patch.render ?? {}) },
    color: { ...base.color, ...(patch.color ?? {}) },
    pressure: {
      ...base.pressure,
      ...(patch.pressure ?? {}),
      curve: patch.pressure?.curve
        ? patch.pressure.curve.map((p) => ({ ...p }))
        : base.pressure.curve.map((p) => ({ ...p })),
    },
    properties: { ...base.properties, ...(patch.properties ?? {}) },
  };
}

export function cloneBrushSettings(settings: BrushSettings): BrushSettings {
  return mergeSettings(createBaseSettings(), settings);
}

function makePreset(
  categoryId: string,
  name: string,
  zhName: string,
  specSource: SpecSource,
  patch: DeepPartial<BrushSettings>
): BrushPreset {
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return {
    id: `${categoryId}--${slug}`,
    name,
    zhName,
    categoryId,
    source: 'built-in',
    specSource,
    settings: mergeSettings(createBaseSettings(), patch),
  };
}

// Deterministic slight variation per brush index inside a category so every brush feels unique
function hashIndex(categoryId: string, name: string): number {
  let h = 2166136261;
  const s = `${categoryId}:${name}`;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

function buildCategoryDefault(categoryId: string, name: string): DeepPartial<BrushSettings> {
  const h = hashIndex(categoryId, name);
  const jitter = (h % 17) - 8; // -8..+8
  const lower = name.toLowerCase();

  switch (categoryId) {
    case 'round-tip': {
      if (lower === 'pressure hard round') {
        return {
          nib: { hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 11, opacity: 100, flow: 100, spacing: 1, stabilizer: 20 },
          pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 100, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'hard round') {
        return {
          nib: { hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 30, opacity: 100, flow: 100, spacing: 1, stabilizer: 20 },
          pressure: { sizePressure: false, sizeMinDiameter: 0, flowMin: 100, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'hard pressure flow') {
        return {
          nib: { hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 53, opacity: 100, flow: 20, spacing: 2, stabilizer: 20 },
          pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 0, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'opaque soft round') {
        return {
          nib: { hardness: 0, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 31, opacity: 100, flow: 10, spacing: 5, stabilizer: 0 },
          pressure: { sizePressure: true, sizeMinDiameter: 100, flowMin: 0, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'soft edge round') {
        return {
          nib: { hardness: 0, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 150, opacity: 100, flow: 100, spacing: 15, stabilizer: 0 },
          pressure: { sizePressure: false, sizeMinDiameter: 0, flowMin: 100, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'pressure soft round') {
        return {
          nib: { hardness: 0, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 100, opacity: 100, flow: 100, spacing: 15, stabilizer: 0 },
          pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 100, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'soft pressure flow') {
        return {
          nib: { hardness: 0, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 13, opacity: 100, flow: 10, spacing: 5, stabilizer: 0 },
          pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 0, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'round tip outline') {
        return {
          nib: { hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 20, opacity: 55, flow: 96, spacing: 1, stabilizer: 10 },
          render: { edgeBlendEnabled: true, edgeBlendMode: 'darken', edgeBlendBrightness: 80, edgeBlendStrength: 100 },
          pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 100, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'skin shadow') {
        return {
          nib: { hardness: 0, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 159, opacity: 100, flow: 80, spacing: 25, stabilizer: 0 },
          render: { colorMixingEnabled: true, colorMixingMix: 10, colorMixingStretch: 100, colorMixingWater: 0, colorMixingBlur: 100, colorMixingBrightnessCorrection: 'soft' },
          pressure: { sizePressure: true, sizeMinDiameter: 100, flowMin: 0, fingerStrength: 50, curve: LINEAR_CURVE },
        };
      }
      return {};
    }

    case '3d': {
      if (lower === 'cream') {
        return {
          nib: { nibType: 'cream3d', shapeEnabled: true, antiAliasing: 'high', hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'none' },
          line: { size: 100, spacing: 3, stabilizer: 50, opacity: 100, flow: 100 },
          color: { pressureEnabled: true, pressureSecondaryColor: 100, pressureMin: 100 },
          pressure: { sizePressure: true, sizeMinDiameter: 30, flowMin: 100, flowSmoothing: true, curve: LINEAR_CURVE },
          properties: { specialStyle: 'cream', engine: 'standard' },
        };
      }
      if (lower === 'cream shadow') {
        return {
          nib: { nibType: 'cream3d', hardness: 60, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 34, spacing: 6, stabilizer: 0, opacity: 100, flow: 100 },
          pressure: { sizePressure: true, sizeMinDiameter: 25, curve: LINEAR_CURVE },
          properties: { specialStyle: 'cream-shadow', engine: 'standard' },
        };
      }
      if (lower === 'cartoon') {
        return {
          nib: { nibType: 'twocolor', hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 28, spacing: 4, stabilizer: 0, opacity: 100, flow: 100 },
          pressure: { sizePressure: true, sizeMinDiameter: 20, curve: LINEAR_CURVE },
          properties: { specialStyle: 'cartoon', engine: 'standard' },
        };
      }
      if (lower === 'banana') {
        return {
          nib: { nibType: 'cream3d', hardness: 70, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 30, spacing: 5, stabilizer: 0, opacity: 100, flow: 100 },
          pressure: { sizePressure: true, sizeMinDiameter: 20, curve: LINEAR_CURVE },
          properties: { specialStyle: 'banana', engine: 'standard' },
        };
      }
      if (lower === 'colored tape') {
        return {
          nib: { nibType: 'tape', hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 38, spacing: 4, opacity: 100, flow: 100, stabilizer: 0, ribbon: true },
          pressure: { sizePressure: true, sizeMinDiameter: 20, curve: LINEAR_CURVE },
          properties: { specialStyle: 'tape', engine: 'standard' },
        };
      }
      if (lower === '3d graffiti') {
        return {
          nib: { nibType: 'cream3d', hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 36, spacing: 5, opacity: 100, flow: 100, stabilizer: 0 },
          pressure: { sizePressure: true, sizeMinDiameter: 20, curve: LINEAR_CURVE },
          properties: { specialStyle: 'graffiti-3d', engine: 'standard' },
        };
      }
      if (lower === 'building blocks') {
        return {
          nib: { nibType: 'blocks3d', hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 34, spacing: 38, opacity: 100, flow: 100, stabilizer: 0 },
          pressure: { sizePressure: true, sizeMinDiameter: 20, curve: LINEAR_CURVE },
          properties: { specialStyle: 'blocks', engine: 'standard' },
        };
      }
      return {
        nib: { nibType: 'balloon', hardness: 65, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
        line: { size: 38, spacing: 12, opacity: 82, flow: 100, stabilizer: 0 },
        pressure: { sizePressure: true, sizeMinDiameter: 20, curve: SOFT_CURVE },
        properties: { specialStyle: 'balloon', engine: 'standard' },
      };
    }

    case 'general': {
      if (lower === 'hard eraser') {
        return {
          nib: { hardness: 100 },
          line: { size: 28, spacing: 2, opacity: 100, flow: 100 },
          properties: { isEraser: true, engine: 'standard' },
        };
      }
      if (lower === 'soft eraser') {
        return {
          nib: { hardness: 25 },
          line: { size: 38, spacing: 4, opacity: 85, flow: 75 },
          properties: { isEraser: true, engine: 'standard' },
        };
      }
      if (lower === 'pixel eraser') {
        return {
          nib: { nibType: 'pixel', hardness: 100 },
          line: { size: 12, spacing: 10, stabilizer: 0 },
          properties: { isEraser: true, engine: 'pixel', specialStyle: 'pixel' },
        };
      }
      if (lower === 'pixel pen') {
        return {
          nib: { nibType: 'pixel', hardness: 100 },
          line: { size: 6, spacing: 8, stabilizer: 0 },
          properties: { engine: 'pixel', specialStyle: 'pixel' },
        };
      }
      if (lower === 'binary pen') {
        return {
          nib: { nibType: 'round', hardness: 100, antiAliasing: 'none' },
          line: { size: 4, spacing: 2, stabilizer: 10 },
          properties: { engine: 'pixel' },
        };
      }
      if (lower === 'hollow pen') {
        return {
          nib: { hardness: 100, hollowness: 70, hollowOpacity: 100 },
          line: { size: 18, spacing: 3, stabilizer: 25 },
        };
      }
      if (lower === 'airbrush pen') {
        return {
          nib: { hardness: 10 },
          line: { size: 46, flow: 28, spacing: 6, stabilizer: 15 },
          pressure: { sizePressure: true, sizeMinDiameter: 45, flowMin: 15, transfer: true, transferMinOpacity: 15 },
        };
      }
      if (lower === 'watercolor pen') {
        return {
          nib: { nibType: 'watercolor', hardness: 45 },
          line: { size: 30, flow: 38, opacity: 75, spacing: 6 },
          texture: { enabled: true, pattern: 'watercolor-paper', depth: 45, scale: 110 },
          render: { wetEdgeEnabled: true, wetEdgeStrength: 65, wetEdgeDepth: 45, colorMixingEnabled: true, colorMixingMix: 40, colorMixingWater: 55 },
        };
      }
      if (lower === 'marker') {
        return {
          nib: { nibType: 'chisel', hardness: 88, roundness: 55, angleRotation: 35, rotationMode: 'none' },
          line: { size: 28, opacity: 82, flow: 75, spacing: 3 },
          render: { blendMode: 'multiply' },
        };
      }
      if (lower === 'wax crayon') {
        return {
          nib: { nibType: 'crayon', hardness: 82 },
          line: { size: 22, flow: 85, spacing: 8 },
          texture: { enabled: true, pattern: 'paper-fine', depth: 75, contrast: 140, scale: 120 },
        };
      }
      if (lower === 'charcoal pen') {
        return {
          nib: { nibType: 'charcoal', hardness: 72 },
          line: { size: 20, flow: 78, spacing: 9 },
          texture: { enabled: true, pattern: 'charcoal-grain', depth: 82, contrast: 150 },
        };
      }
      if (lower === 'bristle brush') {
        return {
          nib: { nibType: 'bristle', hardness: 92, roundness: 70 },
          line: { size: 30, flow: 90, spacing: 6, stabilizer: 25 },
          render: { colorMixingEnabled: true, colorMixingMix: 45, colorMixingStretch: 60 },
        };
      }
      if (lower === 'chalk') {
        return {
          nib: { nibType: 'chalk', hardness: 65 },
          line: { size: 26, flow: 82, spacing: 10 },
          texture: { enabled: true, pattern: 'chalk-dust', depth: 80, contrast: 145 },
        };
      }
      if (lower.includes('pencil')) {
        return {
          nib: { nibType: 'charcoal', hardness: 85 },
          line: { size: 6, flow: 72, opacity: 90, spacing: 5, stabilizer: 18 },
          texture: { enabled: true, pattern: 'paper-fine', depth: 62, scale: 90 },
          pressure: { sizePressure: true, sizeMinDiameter: 35, transfer: true, transferMinOpacity: 25 },
        };
      }
      if (lower === 'soft edge pen') {
        return {
          nib: { hardness: 45 },
          line: { size: 12, flow: 95, spacing: 2, stabilizer: 25 },
          pressure: { sizePressure: true, sizeMinDiameter: 18 },
        };
      }
      if (lower === 'ballpoint pen') {
        return {
          nib: { hardness: 95 },
          line: { size: 4, flow: 88, opacity: 95, spacing: 2, stabilizer: 22 },
          pressure: { sizePressure: true, sizeMinDiameter: 55, transfer: true, transferMinOpacity: 40 },
        };
      }
      return {
        nib: { hardness: 100 },
        line: { size: 8, flow: 100, spacing: 2, stabilizer: 35, taperEnabled: true, taperSizeStrength: 65 },
        pressure: { sizePressure: true, sizeMinDiameter: 10 },
      };
    }

    case 'line-art': {
      if (lower === 'traditional pencil') {
        return {
          nib: { shapeEnabled: true, antiAliasing: 'none', nibType: 'round', hardness: 100, roundness: 100, angleRotation: 0, angleRotationRandom: 180, rotationMode: 'none' },
          line: { size: 15, opacity: 100, flow: 100, spacing: 11, spacingRandom: 1, stabilizer: 0 },
          texture: { enabled: true, pattern: 'paper-fine', texturePerNib: true, scale: 30, brightness: 50, contrast: 100, depth: 100, blendMode: 'multiply' },
          pressure: { sizePressure: true, sizeMinDiameter: 30, flowMin: 0, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'rough pencil') {
        return {
          nib: { shapeEnabled: true, antiAliasing: 'none', nibType: 'round', hardness: 100, roundness: 100, angleRotation: 72, angleRotationRandom: 180, rotationMode: 'none' },
          line: { size: 14, opacity: 100, flow: 40, spacing: 2, spacingRandom: 1, stabilizer: 0 },
          texture: { enabled: true, pattern: 'charcoal-grain', texturePerNib: true, scale: 119, brightness: 0, contrast: 100, depth: 100, blendMode: 'multiply' },
          pressure: { sizePressure: true, sizeMinDiameter: 50, flowMin: 0, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'charcoal pencil') {
        return {
          nib: { shapeEnabled: true, antiAliasing: 'none', nibType: 'round', hardness: 100, roundness: 100, angleRotation: 255, angleRotationRandom: 0, rotationMode: 'none' },
          line: { size: 20, opacity: 100, flow: 60, spacing: 7, spacingRandom: 1, stabilizer: 0 },
          texture: { enabled: true, pattern: 'paper-fine', texturePerNib: true, scale: 30, brightness: 27, contrast: 100, depth: 100, blendMode: 'multiply' },
          pressure: { sizePressure: true, sizeMinDiameter: 10, flowMin: 0, curve: LINEAR_CURVE },
        };
      }
      if (lower === '2b pencil') {
        return {
          nib: { shapeEnabled: true, antiAliasing: 'none', nibType: 'round', hardness: 73, roundness: 100, angleRotation: 0, angleRotationRandom: 33, rotationMode: 'none', hollowOpacityIndependent: false },
          line: { size: 8, opacity: 100, flow: 100, spacing: 3, stabilizer: 25, taperEnabled: true, taperSizeStrength: 38, taperOpacityStrength: 100 },
          texture: { enabled: true, pattern: 'paper-fine', randomOffset: true, texturePerNib: true, scale: 20, brightness: 3, contrast: 0, depth: 100, blendMode: 'darken' },
          pressure: { sizePressure: true, sizeMinDiameter: 50, flowMin: 50, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'art pen') {
        return {
          nib: { shapeEnabled: true, antiAliasing: 'none', nibType: 'square', hardness: 100, roundness: 100, angleRotation: 237, angleRotationRandom: 180, rotationMode: 'none' },
          line: { size: 20, opacity: 100, flow: 100, spacing: 2, sizeRandom: 50, spacingRandom: 1, stabilizer: 0 },
          texture: { enabled: true, pattern: 'stone', randomOffset: true, texturePerNib: true, scale: 149, brightness: 100, contrast: 0, depth: 100, blendMode: 'multiply' },
          pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 10, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'sign pen') {
        return {
          nib: { shapeEnabled: true, antiAliasing: 'none', nibType: 'round', hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'none' },
          line: { size: 20, opacity: 100, flow: 70, spacing: 7, spacingRandom: 1, stabilizer: 0 },
          texture: { enabled: true, pattern: 'paper-fine', texturePerNib: true, scale: 20, brightness: 53, contrast: 100, depth: 100, blendMode: 'multiply' },
          pressure: { sizePressure: true, sizeMinDiameter: 40, flowMin: 0, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'technical pen') {
        return {
          nib: { shapeEnabled: true, antiAliasing: 'none', nibType: 'round', hardness: 100, roundness: 100, angleRotation: 0, angleRotationRandom: 180, rotationMode: 'none' },
          line: { size: 6, opacity: 100, flow: 100, spacing: 2, sizeRandom: 10, spacingRandom: 1, stabilizer: 0 },
          texture: { enabled: true, pattern: 'paper-fine', texturePerNib: true, scale: 20, brightness: 0, contrast: 100, depth: 100, blendMode: 'multiply' },
          pressure: { sizePressure: true, sizeMinDiameter: 100, flowMin: 0, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'felt brush pen') {
        return {
          nib: { shapeEnabled: true, antiAliasing: 'none', nibType: 'round', hardness: 100, roundness: 100, angleRotation: 354, rotationMode: 'none' },
          line: { size: 90, opacity: 100, flow: 60, spacing: 5, spacingRandom: 1, stabilizer: 0 },
          texture: { enabled: true, pattern: 'stone', texturePerNib: true, scale: 20, brightness: 10, contrast: 100, depth: 100, blendMode: 'multiply' },
          pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 0, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'handwriting pen') {
        return {
          nib: { shapeEnabled: true, antiAliasing: 'high', nibType: 'round', hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'none' },
          line: { size: 30, opacity: 100, flow: 100, spacing: 6, spacingRandom: 1, stabilizer: 0 },
          texture: { enabled: false, pattern: 'stone', texturePerNib: false, scale: 20, brightness: 10, contrast: 100, depth: 100, blendMode: 'multiply' },
          pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 0, curve: LINEAR_CURVE },
        };
      }
      if (lower === 'cork stick') {
        return {
          nib: { shapeEnabled: true, antiAliasing: 'none', nibType: 'round', hardness: 100, roundness: 100, angleRotation: 0, rotationMode: 'stroke-direction' },
          line: { size: 10, opacity: 100, flow: 100, spacing: 10, spacingRandom: 1, stabilizer: 0 },
          texture: { enabled: true, pattern: 'charcoal-grain', texturePerNib: true, scale: 100, brightness: 10, contrast: 100, depth: 100, blendMode: 'multiply' },
          color: { hueJitter: 100, brightnessJitter: 100 },
          pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 100, curve: LINEAR_CURVE },
        };
      }
      const isPencil = lower.includes('pencil') || lower.includes('cork');
      const isDry = lower.includes('rough') || lower.includes('charcoal') || lower.includes('ancient');
      return {
        nib: {
          nibType: isPencil || isDry ? 'charcoal' : lower.includes('brush') || lower.includes('lotus') ? 'ink' : 'round',
          hardness: isPencil ? 82 : lower.includes('felt') ? 70 : 98,
          roundness: lower.includes('art pen') || lower.includes('cork') ? 68 : 98,
        },
        line: {
          size: Math.max(3, (isPencil ? 6 : 7) + Math.floor((h % 6) * 0.8)),
          flow: isPencil ? 76 : 98,
          opacity: isPencil ? 92 : 100,
          spacing: isPencil ? 5 : 2,
          stabilizer: 32 + (h % 18),
          taperEnabled: !lower.includes('technical') && !lower.includes('sign'),
          taperSizeStrength: lower.includes('lotus') || lower.includes('ink') ? 95 : 65,
        },
        texture: isPencil || isDry
          ? { enabled: true, pattern: isDry ? 'charcoal-grain' : 'paper-fine', depth: isDry ? 72 : 55, scale: 90 }
          : { enabled: false },
        pressure: {
          sizePressure: !lower.includes('technical'),
          sizeMinDiameter: lower.includes('sign') ? 65 : 10,
          transfer: isPencil,
          transferMinOpacity: 30,
        },
      };
    }

    case 'art': {
      const artPatterns: BrushSettings['texture']['pattern'][] = [
        'charcoal-grain', 'canvas', 'stone', 'burlap', 'linen', 'wood-grain', 'paper-fine', 'cracks', 'sponge', 'noise',
      ];
      const isSoft = lower.includes('silk') || lower.includes('soft') || lower.includes('render');
      const isStone = lower.includes('stone') || lower.includes('lime') || lower.includes('gravel') || lower.includes('wasteland');
      const isChar = lower.includes('charcoal') || lower.includes('carbon') || lower.includes('plaster');
      const isRoller = lower.includes('roller');
      const isScatter = lower.includes('scatter') || lower.includes('gravel') || lower.includes('shavings');
      return {
        nib: {
          nibType: isScatter
            ? 'splatter'
            : isRoller
              ? 'square'
              : isChar || isStone
                ? 'charcoal'
                : isSoft
                  ? 'watercolor'
                  : lower.includes('gel')
                    ? 'round'
                    : 'bristle',
          hardness: isSoft ? 36 : lower.includes('gel') ? 98 : 74 + (h % 24),
          roundness: isRoller ? 32 : lower.includes('plaster') ? 52 : 68 + (h % 28),
          angleRotation: isRoller ? 90 : (h % 6) * 25,
          angleRotationRandom: isStone || isScatter ? 160 : lower.includes('render') ? 35 : 18,
          rotationMode: isStone || isScatter ? 'random' : 'stroke-direction',
        },
        line: {
          size: lower.includes('gel') ? 8 : lower.includes('render') ? 38 : 24 + (h % 22),
          opacity: isSoft ? 82 : 96,
          flow: isSoft ? 38 : lower.includes('render') ? 68 : 76 + (h % 22),
          spacing: isScatter ? 22 : isRoller ? 4 : 6 + (h % 7),
          taperEnabled: isSoft || lower.includes('render'),
          taperSizeStrength: 88,
          taperOpacityStrength: 70,
          scatterEnabled: isScatter,
          scatterAmount: isScatter ? 115 : 40,
          scatterCount: lower.includes('gravel') ? 4 : 2,
          scatterTwoAxis: true,
        },
        texture: {
          enabled: !lower.includes('gel'),
          pattern: isStone ? 'stone' : isChar ? 'charcoal-grain' : lower.includes('paper') ? 'paper-fine' : artPatterns[h % artPatterns.length],
          depth: 70 + (h % 28),
          scale: 80 + (h % 70),
          contrast: 135 + (h % 45),
          texturePerNib: true,
          randomOffset: true,
        },
        render: {
          wetEdgeEnabled: lower.includes('silk') || lower.includes('plaster'),
          wetEdgeStrength: 55,
          colorMixingEnabled: lower.includes('render') || lower.includes('plaster') || isSoft,
          colorMixingMix: lower.includes('render') ? 75 : 48,
          colorMixingStretch: 62,
          colorMixingWater: lower.includes('silk') ? 45 : 15,
        },
        pressure: {
          sizePressure: true,
          sizeMinDiameter: isRoller ? 65 : 18,
          transfer: isSoft || lower.includes('render'),
          transferMinOpacity: 20,
          curve: SOFT_CURVE,
        },
      };
    }

    case 'painting-textures': {
      const patternMap: Record<string, BrushSettings['texture']['pattern']> = {
        burlap: 'burlap',
        corrugated: 'corrugated',
        canvas: 'canvas',
        fabric: 'linen',
        sponge: 'sponge',
        graphite: 'charcoal-grain',
        crayon: 'paper-fine',
        gouache: 'canvas',
        ink: 'xuan-paper',
        soap: 'watercolor-paper',
        bread: 'stone',
      };
      let pattern: BrushSettings['texture']['pattern'] = 'canvas';
      for (const key of Object.keys(patternMap)) {
        if (lower.includes(key)) {
          pattern = patternMap[key];
          break;
        }
      }
      const isDry = lower.includes('dry');
      const isSponge = lower.includes('sponge') || lower.includes('crumb');
      return {
        nib: {
          nibType: lower.includes('crayon')
            ? 'crayon'
            : isDry || lower.includes('gouache')
              ? 'bristle'
              : isSponge
                ? 'splatter'
                : lower.includes('ink')
                  ? 'square'
                  : 'chalk',
          hardness: lower.includes('ink') ? 94 : lower.includes('hard') ? 86 : 64 + (h % 24),
          roundness: isDry ? 48 : lower.includes('gouache') ? 55 : 82,
          angleRotationRandom: isSponge ? 180 : 28,
          rotationMode: isSponge ? 'random' : 'stroke-direction',
        },
        line: {
          size: 28 + (h % 20),
          flow: isDry ? 66 : lower.includes('gouache') ? 88 : 78,
          spacing: isSponge ? 20 : isDry ? 7 : 6 + (h % 5),
          taperEnabled: isDry || lower.includes('gouache'),
          taperSizeStrength: 75,
          scatterEnabled: lower.includes('crumb') || lower.includes('sponge'),
          scatterAmount: 80,
          scatterCount: 3,
          scatterTwoAxis: true,
        },
        texture: {
          enabled: true,
          pattern,
          depth: 82 + (h % 18),
          scale: 90 + (h % 75),
          contrast: 145 + (h % 35),
          texturePerNib: true,
          randomOffset: true,
        },
        render: {
          colorMixingEnabled: lower.includes('gouache') || lower.includes('soap'),
          colorMixingMix: 55,
          colorMixingStretch: 58,
          wetEdgeEnabled: lower.includes('ink') || lower.includes('gouache'),
          wetEdgeStrength: 42,
        },
      };
    }

    case 'airbrush': {
      // Realistic multi-stop Gaussian soft airbrushes + fine mist & splatter nozzles
      const isSoftSmooth = lower.includes('smooth') || lower.includes('trapezoid') || lower.includes('gradient') || lower.includes('soft');
      const isSnow = lower.includes('snow');
      const isSplatter = lower.includes('splatter');
      const isLarge = lower.includes('large');
      const isFine = lower.includes('fine');
      if (isSoftSmooth) {
        return {
          nib: {
            nibType: 'round',
            hardness: lower.includes('trapezoid') ? 18 : 0,
            roundness: 100,
          },
          line: {
            size: lower.includes('gradient') ? 92 : 64,
            opacity: 100,
            flow: lower.includes('soft') ? 12 : 22,
            spacing: 4,
            stabilizer: 18,
          },
          pressure: {
            sizePressure: true,
            sizeMinDiameter: 55,
            flowMin: 8,
            transfer: true,
            transferMinOpacity: 8,
            curve: SOFT_CURVE,
          },
        };
      }
      return {
        nib: {
          nibType: lower.includes('spray') || isFine || isSnow ? 'spray' : 'splatter',
          hardness: isFine ? 8 : 52,
          angleRotationRandom: 180,
          rotationMode: 'random',
        },
        line: {
          size: isLarge ? 68 : isFine ? 32 : isSplatter ? 48 : 52 + (h % 14),
          flow: lower.includes('graffiti') ? 38 : isSnow ? 74 : 26,
          spacing: isSplatter ? 22 : isSnow ? 26 : 8,
          scatterEnabled: true,
          scatterAmount: isLarge ? 135 : isSplatter ? 165 : isSnow ? 200 : 75,
          scatterTwoAxis: true,
          scatterCount: isFine ? 8 : isLarge ? 3 : 5,
          scatterCountRandom: 45,
          sizeRandom: isLarge ? 58 : isSnow ? 68 : 38,
        },
        pressure: {
          sizePressure: true,
          sizeMinDiameter: 45,
          flowMin: 12,
          transfer: true,
          transferMinOpacity: 15,
          curve: SOFT_CURVE,
        },
      };
    }

    case 'material-elements': {
      if (lower.includes('flower')) {
        return {
          nib: { nibType: 'flower', hardness: 96, angleRotationRandom: 180, rotationMode: 'random' },
          line: { size: 34, spacing: 62, scatterEnabled: true, scatterAmount: 78, scatterTwoAxis: true, sizeRandom: 42 },
          color: { dynamicsEnabled: true, hueJitter: 16, saturationJitter: 20, brightnessJitter: 16, applyPerNib: true },
        };
      }
      if (lower.includes('leaf') || lower.includes('plum')) {
        return {
          nib: { nibType: 'leaf', hardness: 92, angleRotationRandom: 180, rotationMode: 'random' },
          line: { size: 30, spacing: 50, scatterEnabled: true, scatterAmount: 90, scatterTwoAxis: true, sizeRandom: 38 },
          color: { dynamicsEnabled: true, hueJitter: 12, saturationJitter: 14, brightnessJitter: 20, applyPerNib: true },
        };
      }
      if (lower.includes('cracks')) {
        return {
          nib: { nibType: 'crack', hardness: 96, angleRotationRandom: 180, rotationMode: 'random' },
          line: { size: 46, spacing: 42, flow: 88 },
          texture: { enabled: true, pattern: 'cracks', depth: 92, scale: 125, contrast: 155 },
        };
      }
      if (lower.includes('wire mesh')) {
        return {
          nib: { nibType: 'grid', hardness: 100 },
          line: { size: 40, spacing: 16, flow: 86 },
          texture: { enabled: true, pattern: 'wire-mesh', depth: 92, scale: 110, contrast: 160 },
        };
      }
      const tex: BrushSettings['texture']['pattern'] = lower.includes('wood')
        ? 'wood-grain'
        : lower.includes('leather')
          ? 'leather'
          : lower.includes('stone') || lower.includes('rock')
            ? 'stone'
            : lower.includes('tire')
              ? 'corrugated'
              : lower.includes('bronze')
                ? 'noise'
                : 'paper-fine';
      return {
        nib: {
          nibType: lower.includes('chips') ? 'splatter' : lower.includes('skin') ? 'round' : 'chisel',
          hardness: lower.includes('skin') ? 16 : 86,
          roundness: lower.includes('wood plank') ? 38 : lower.includes('tire') ? 50 : 84,
        },
        line: {
          size: lower.includes('skin') ? 44 : 36 + (h % 14),
          spacing: lower.includes('chips') ? 30 : 8,
          flow: lower.includes('skin') ? 26 : 84,
          scatterEnabled: lower.includes('chips'),
          scatterAmount: 85,
          scatterTwoAxis: true,
        },
        texture: {
          enabled: true,
          pattern: tex,
          depth: lower.includes('skin') ? 28 : 90,
          scale: lower.includes('bronze') ? 95 : 120,
          contrast: 145,
          texturePerNib: true,
        },
        render: {
          colorMixingEnabled: lower.includes('skin') || lower.includes('bronze'),
          colorMixingMix: lower.includes('skin') ? 42 : 28,
          colorMixingWater: lower.includes('skin') ? 30 : 0,
        },
      };
    }

    case 'light-effects': {
      const styleMap: Record<string, BrushSettings['properties']['specialStyle']> = {
        'single line neon': 'neon-single',
        'double line neon': 'neon-double',
        'light strip': 'light-strip',
        halo: 'halo',
        'colored lights': 'colored-lights',
      };
      return {
        nib: { nibType: 'neon', hardness: 20 },
        line: {
          size: lower.includes('halo') ? 42 : lower.includes('strip') ? 26 : 16,
          spacing: lower.includes('colored') ? 52 : 4,
          stabilizer: 35,
        },
        render: { blendMode: 'lighter' },
        properties: {
          engine: 'vector-glow',
          specialStyle: styleMap[lower] ?? 'neon-single',
        },
      };
    }

    case 'watercolor-1':
    case 'watercolor-2': {
      const isSplash = lower.includes('splash');
      const isLine = lower.includes('line') || lower.includes('veins') || lower.includes('scrape');
      const isWhite = lower.includes('masking white');
      return {
        nib: {
          nibType: isSplash ? 'splatter' : isLine ? 'ink' : 'watercolor',
          hardness: isLine ? 65 : 28 + (h % 25),
          roundness: 82 + (h % 18),
          angleRotationRandom: isSplash ? 180 : 25,
          rotationMode: isSplash ? 'random' : 'stroke-direction',
        },
        line: {
          size: isLine ? 12 + (h % 10) : 34 + (h % 24),
          opacity: isWhite ? 95 : 62 + (h % 26),
          flow: isWhite ? 95 : 26 + (h % 28),
          spacing: isSplash ? 32 : 6 + (h % 6),
          stabilizer: 25,
          scatterEnabled: isSplash,
          scatterAmount: isSplash ? 130 : 0,
          scatterTwoAxis: true,
          scatterCount: lower.includes('sparse') ? 2 : 5,
        },
        texture: {
          enabled: true,
          pattern: lower.includes('xuan') ? 'xuan-paper' : 'watercolor-paper',
          depth: 42 + (h % 35),
          scale: 100 + (h % 45),
          contrast: 120,
        },
        render: {
          blendMode: isWhite ? 'normal' : 'multiply',
          wetEdgeEnabled: !isWhite,
          wetEdgeStrength: 58 + (h % 35),
          wetEdgeDepth: 45 + (h % 35),
          colorMixingEnabled: lower.includes('bloom') || lower.includes('wet') || lower.includes('wash'),
          colorMixingMix: 55,
          colorMixingWater: 65,
        },
        color: lower.includes('two color')
          ? { dynamicsEnabled: true, secondaryColorMix: 55, applyPerNib: true }
          : { dynamicsEnabled: false },
        pressure: {
          sizePressure: true,
          sizeMinDiameter: 25,
          transfer: true,
          transferMinOpacity: 18,
          curve: SOFT_CURVE,
        },
      };
    }

    case 'ink-wash-1':
    case 'ink-wash-2': {
      const inkPatterns: BrushSettings['texture']['pattern'][] = [
        'xuan-paper', 'watercolor-paper', 'charcoal-grain', 'paper-fine', 'stone', 'canvas', 'linen', 'wood-grain', 'chalk-dust', 'noise',
      ];
      const inkNibs: BrushSettings['nib']['nibType'][] = [
        'ink', 'bristle', 'watercolor', 'charcoal', 'square', 'chisel',
      ];
      const isDots = lower.includes('dots') || lower.includes('grain') || lower.includes('drop');
      const isDry = lower.includes('dry') || lower.includes('withered') || lower.includes('charred') || lower.includes('astringent');
      const isMist = lower.includes('mist') || lower.includes('cloud') || lower.includes('vast') || lower.includes('clear');
      return {
        nib: {
          nibType: isDots ? 'splatter' : isDry ? 'bristle' : inkNibs[h % inkNibs.length],
          hardness: isMist ? 12 : isDry ? 84 : 36 + (h % 52),
          roundness: isDry ? 46 + (h % 28) : 64 + (h % 34),
          angleRotation: (h % 12) * 15,
          angleRotationRandom: isDots ? 180 : 12 + (h % 36),
          rotationMode: isDots ? 'random' : 'stroke-direction',
        },
        line: {
          size: isMist ? 54 : isDots ? 24 : 20 + (h % 28),
          opacity: isMist ? 36 : 68 + (h % 28),
          flow: isMist ? 18 : isDry ? 74 : 38 + (h % 36),
          spacing: isDots ? 24 : 3 + (h % 8),
          stabilizer: 24 + (h % 20),
          taperEnabled: !isMist && !isDots,
          taperSizeStrength: 78 + (h % 20),
          taperOpacityStrength: 58 + (h % 32),
          scatterEnabled: isDots || lower.includes('snow'),
          scatterAmount: 95 + (h % 45),
          scatterTwoAxis: true,
          scatterCount: 3,
        },
        texture: {
          enabled: true,
          pattern: isDry ? 'charcoal-grain' : inkPatterns[h % inkPatterns.length],
          depth: isDry ? 86 : 42 + (h % 45),
          scale: 75 + (h % 85),
          contrast: isDry ? 160 : 115 + (h % 55),
          texturePerNib: true,
          randomOffset: true,
        },
        render: {
          wetEdgeEnabled: !isDry,
          wetEdgeStrength: 42 + (h % 42),
          wetEdgeDepth: 35 + (h % 35),
          colorMixingEnabled: lower.includes('water') || lower.includes('soak') || lower.includes('moist') || isMist,
          colorMixingMix: 45 + (h % 30),
          colorMixingWater: 55 + (h % 30),
        },
        pressure: {
          sizePressure: true,
          sizeMinDiameter: 10 + (h % 16),
          transfer: true,
          transferMinOpacity: 12 + (h % 18),
          curve: SOFT_CURVE,
        },
      };
    }

    case 'oil-painting-1':
    case 'oil-painting-2': {
      const oilPatterns: BrushSettings['texture']['pattern'][] = [
        'canvas', 'linen', 'burlap', 'wood-grain', 'stone', 'charcoal-grain',
      ];
      const isKnife = lower.includes('knife');
      const isRoller = lower.includes('roller');
      const isSketch = lower.includes('sketch');
      const isThin = lower.includes('turpentine') || lower.includes('thin') || lower.includes('transparent');
      return {
        nib: {
          nibType: isKnife || isRoller ? 'square' : isSketch ? 'charcoal' : 'bristle',
          hardness: isKnife ? 98 : isThin ? 38 : 74 + (h % 20),
          roundness: isKnife ? 22 : isRoller ? 30 : 52 + (h % 36),
          angleRotation: isKnife ? 32 : isRoller ? 90 : (h % 4) * 18,
          angleRotationRandom: isKnife ? 12 : 24,
        },
        line: {
          size: isSketch ? 9 : isKnife ? 42 : 30 + (h % 20),
          opacity: lower.includes('transparent') ? 52 : 96,
          flow: isThin ? 38 : 88,
          spacing: 4 + (h % 5),
          stabilizer: 20,
          taperEnabled: isKnife || lower.includes('stack'),
          taperSizeStrength: 68,
        },
        texture: {
          enabled: true,
          pattern: lower.includes('linen') ? 'linen' : oilPatterns[h % oilPatterns.length],
          depth: isKnife ? 74 : 62 + (h % 30),
          scale: 95 + (h % 55),
          contrast: 138 + (h % 30),
          texturePerNib: true,
          randomOffset: true,
        },
        render: {
          colorMixingEnabled: true,
          colorMixingMix: isKnife ? 72 : 56,
          colorMixingStretch: isKnife ? 82 : 68,
          colorMixingWater: isThin ? 52 : 12,
          wetEdgeEnabled: lower.includes('heavy') || lower.includes('stack'),
          wetEdgeStrength: 35,
        },
        pressure: {
          sizePressure: true,
          sizeMinDiameter: isKnife ? 55 : 32,
          transfer: isThin,
          transferMinOpacity: 20,
          curve: SOFT_CURVE,
        },
      };
    }

    case 'line-work': {
      if (lower === 'pixel pen') {
        return {
          nib: { nibType: 'pixel', hardness: 100 },
          line: { size: 5, spacing: 8, stabilizer: 0 },
          properties: { engine: 'pixel', specialStyle: 'pixel' },
        };
      }
      if (lower === 'hollow ball') {
        return {
          nib: { hardness: 100, hollowness: 68 },
          line: { size: 18, spacing: 4, stabilizer: 25 },
        };
      }
      const linePatterns: BrushSettings['texture']['pattern'][] = [
        'none', 'paper-fine', 'xuan-paper', 'charcoal-grain', 'chalk-dust', 'linen', 'watercolor-paper', 'noise',
      ];
      const lineNibs: BrushSettings['nib']['nibType'][] = [
        'round', 'ink', 'ellipse', 'chisel', 'charcoal',
      ];
      const isSoft = lower.includes('mist') || lower.includes('ember') || lower.includes('shadow');
      const isWithered = lower.includes('withered') || lower.includes('rattan') || lower.includes('fei');
      const isBinary = lower.includes('binary');
      const texPat = isBinary ? 'none' : isWithered ? 'charcoal-grain' : linePatterns[h % linePatterns.length];
      return {
        nib: {
          nibType: isBinary ? 'round' : isWithered ? 'ink' : lineNibs[h % lineNibs.length],
          hardness: isSoft ? 42 : isBinary ? 100 : 82 + (h % 18),
          roundness: isBinary ? 100 : 72 + (h % 28),
          angleRotation: (h % 6) * 20,
          antiAliasing: isBinary ? 'none' : 'high',
        },
        line: {
          size: lower.includes('wide') ? 16 : 5 + (h % 10),
          flow: isSoft ? 58 : isWithered ? 82 : 96,
          spacing: isWithered ? 3.5 : 1.5 + (h % 3) * 0.5,
          stabilizer: 30 + (h % 26),
          taperEnabled: !lower.includes('hard') && !isBinary,
          taperSizeStrength: 74 + (h % 24),
          taperOpacityStrength: isSoft ? 65 : 22,
        },
        texture: {
          enabled: texPat !== 'none',
          pattern: texPat,
          depth: isWithered ? 76 : 36 + (h % 34),
          scale: 85 + (h % 55),
          contrast: 128 + (h % 32),
          texturePerNib: true,
        },
        pressure: {
          sizePressure: !isBinary,
          sizeMinDiameter: lower.includes('hard') ? 38 : 6 + (h % 12),
          transfer: isSoft || isWithered,
          transferMinOpacity: 16,
          curve: FIRM_CURVE,
        },
      };
    }

    case 'pencil': {
      const pencilPatterns: BrushSettings['texture']['pattern'][] = [
        'paper-fine', 'charcoal-grain', 'chalk-dust', 'watercolor-paper', 'linen', 'canvas', 'wood-grain', 'noise',
      ];
      const pencilNibs: BrushSettings['nib']['nibType'][] = [
        'charcoal', 'chalk', 'crayon', 'hatching', 'ellipse',
      ];
      const isSide = lower.includes('side edge');
      const isHatch = lower.includes('hatching');
      const isClean = lower.includes('clean') || lower.includes('straight') || lower.includes('hb');
      return {
        nib: {
          nibType: isHatch ? 'hatching' : isClean ? 'charcoal' : pencilNibs[h % pencilNibs.length],
          hardness: isClean ? 88 : 54 + (h % 34),
          roundness: isSide ? 36 : isClean ? 92 : 66 + (h % 30),
          angleRotation: isSide ? 38 : (h % 6) * 18,
          angleRotationRandom: isSide ? 12 : 20 + (h % 35),
        },
        line: {
          size: isSide ? 26 : isHatch ? 24 : 4 + (h % 9),
          flow: 48 + (h % 38),
          opacity: 76 + (h % 22),
          spacing: lower.includes('broken') ? 16 : isHatch ? 12 : 3 + (h % 4),
          stabilizer: isClean ? 28 : 16,
          taperEnabled: !isHatch,
          taperSizeStrength: 72,
          taperOpacityStrength: 45,
        },
        texture: {
          enabled: true,
          pattern: pencilPatterns[h % pencilPatterns.length],
          depth: 52 + (h % 40),
          scale: 72 + (h % 64),
          contrast: 128 + (h % 45),
          texturePerNib: true,
          randomOffset: true,
        },
        pressure: {
          sizePressure: true,
          sizeMinDiameter: isSide ? 45 : 22 + (h % 18),
          transfer: true,
          transferMinOpacity: 18 + (h % 16),
          tiltEnabled: isSide,
          tiltSpread: 65,
          curve: isClean ? FIRM_CURVE : LINEAR_CURVE,
        },
      };
    }

    case 'manga': {
      if (lower === 'double line') {
        return {
          nib: { nibType: 'round', hardness: 100 },
          line: { size: 14, spacing: 2, stabilizer: 38 },
          properties: { specialStyle: 'double-line' },
        };
      }
      if (lower === 'polka dots') {
        return {
          nib: { nibType: 'polka', hardness: 100 },
          line: { size: 42, spacing: 18, flow: 100 },
          texture: { enabled: true, pattern: 'polka-dots', depth: 100, scale: 100 },
        };
      }
      if (lower === 'star dots' || lower === 'pencil star') {
        return {
          nib: { nibType: 'star', hardness: 100, angleRotationRandom: 180, rotationMode: 'random' },
          line: { size: 28, spacing: 48, scatterEnabled: true, scatterAmount: 105, scatterTwoAxis: true, sizeRandom: 45 },
        };
      }
      if (lower === 'gray screen') {
        return {
          nib: { nibType: 'round', hardness: 100 },
          line: { size: 46, spacing: 8, opacity: 90 },
          texture: { enabled: true, pattern: 'polka-dots', depth: 95, scale: 65, contrast: 180 },
        };
      }
      if (lower === 'wave grid') {
        return {
          nib: { nibType: 'grid', hardness: 100 },
          line: { size: 46, spacing: 12, opacity: 90 },
          texture: { enabled: true, pattern: 'wave-grid', depth: 95, scale: 100 },
        };
      }
      if (lower === 'triangle') {
        return {
          nib: { nibType: 'chisel', hardness: 100, roundness: 38, angleRotation: 45 },
          line: { size: 12, spacing: 2, stabilizer: 35 },
        };
      }
      return {
        nib: { nibType: 'round', hardness: 100 },
        line: {
          size: lower.includes('no. 5') ? 9 : lower.includes('no. 3') ? 6 : 7 + (h % 5),
          spacing: 1.5,
          stabilizer: 40,
          taperEnabled: true,
          taperSizeStrength: 85,
        },
        pressure: {
          sizePressure: true,
          sizeMinDiameter: 5,
          curve: FIRM_CURVE,
        },
      };
    }

    case 'particles': {
      const isMixed = lower.includes('mixed') || lower.includes('mottled');
      const isFine = lower.includes('ultra fine') || lower.includes('small');
      const isCoarse = lower.includes('coarse') || lower.includes('rough') || lower.includes('broken');
      return {
        nib: {
          nibType: isCoarse ? 'splatter' : 'spray',
          hardness: isFine ? 55 : 85,
          angleRotationRandom: 180,
          rotationMode: 'random',
        },
        line: {
          size: isFine ? 32 : 44 + (h % 18),
          flow: lower.includes('sparse') ? 45 : 70,
          spacing: isCoarse ? 26 : 16,
          scatterEnabled: true,
          scatterAmount: 130 + (h % 80),
          scatterTwoAxis: true,
          scatterCount: isFine ? 8 : isCoarse ? 3 : 5,
          scatterCountRandom: 45,
          sizeRandom: 55,
        },
        color: isMixed
          ? { dynamicsEnabled: true, hueJitter: 28, saturationJitter: 22, brightnessJitter: 24, applyPerNib: true }
          : { dynamicsEnabled: true, brightnessJitter: 14, applyPerNib: true },
      };
    }

    case 'impasto': {
      const isBlend = lower.includes('blend');
      const isRibbon = lower.includes('ribbon') || lower.includes('hair') || lower.includes('short lines');
      return {
        nib: {
          nibType: lower.includes('ellipse')
            ? 'ellipse'
            : lower.includes('debris') || lower.includes('crystal')
              ? 'splatter'
              : isRibbon
                ? 'bristle'
                : 'chisel',
          hardness: lower.includes('soft') || lower.includes('translucent') ? 45 : 88,
          roundness: lower.includes('vertical') ? 28 : lower.includes('ellipse') ? 55 : 72,
          angleRotation: lower.includes('vertical') ? 90 : h % 45,
        },
        line: {
          size: 28 + (h % 18),
          opacity: lower.includes('translucent') ? 68 : 96,
          flow: isBlend ? 65 : 92,
          spacing: lower.includes('debris') ? 20 : 5,
          stabilizer: 20,
        },
        texture: {
          enabled: !isBlend,
          pattern: lower.includes('weave') ? 'burlap' : lower.includes('stone') ? 'stone' : 'canvas',
          depth: 52 + (h % 30),
          scale: 105,
        },
        render: {
          colorMixingEnabled: true,
          colorMixingMix: isBlend ? 75 : 42,
          colorMixingStretch: 65,
        },
        color: lower.includes('mixed')
          ? { dynamicsEnabled: true, hueJitter: 18, saturationJitter: 16, brightnessJitter: 18, applyPerNib: true }
          : { dynamicsEnabled: false },
      };
    }

    case 'impression': {
      const isGlow = lower.includes('glow') || lower.includes('star');
      return {
        nib: {
          nibType: isGlow ? 'star' : lower.includes('vine') ? 'leaf' : 'crayon',
          hardness: isGlow ? 40 : 62 + (h % 25),
          roundness: 75 + (h % 22),
          angleRotationRandom: 35,
        },
        line: {
          size: 26 + (h % 18),
          flow: lower.includes('light') ? 48 : 76,
          opacity: lower.includes('cloud') ? 68 : 90,
          spacing: isGlow ? 32 : 9,
          scatterEnabled: lower.includes('cloud') || isGlow,
          scatterAmount: 95,
          scatterTwoAxis: true,
        },
        texture: {
          enabled: !isGlow,
          pattern: lower.includes('rock') || lower.includes('crust') ? 'stone' : lower.includes('cotton') ? 'linen' : 'canvas',
          depth: 62 + (h % 25),
          scale: 108,
        },
        render: {
          blendMode: isGlow ? 'lighter' : 'normal',
          colorMixingEnabled: lower.includes('oil') || lower.includes('glaze'),
          colorMixingMix: 40,
        },
      };
    }

    case 'charcoal': {
      return {
        nib: {
          nibType: lower.includes('smoke') ? 'watercolor' : 'charcoal',
          hardness: lower.includes('soft') || lower.includes('faint') || lower.includes('smoke') ? 38 : 74,
          roundness: lower.includes('block') ? 45 : 80,
        },
        line: {
          size: lower.includes('block') ? 40 : lower.includes('willow') ? 16 : 26 + (h % 12),
          flow: lower.includes('half gray') ? 45 : 78,
          opacity: lower.includes('faint') ? 62 : 92,
          spacing: 7,
        },
        texture: {
          enabled: true,
          pattern: 'charcoal-grain',
          depth: 80 + (h % 18),
          contrast: 150,
          scale: 100 + (h % 30),
        },
        pressure: {
          sizePressure: true,
          sizeMinDiameter: 35,
          transfer: true,
          transferMinOpacity: 20,
        },
      };
    }

    case 'marker': {
      return {
        nib: {
          nibType: lower.includes('wide') || lower.includes('flat') || lower.includes('standard') ? 'chisel' : 'round',
          hardness: lower.includes('acrylic') ? 96 : 86,
          roundness: lower.includes('wide') ? 35 : lower.includes('round') ? 100 : 58,
          angleRotation: lower.includes('wide') || lower.includes('standard') ? 32 : 0,
          rotationMode: 'none',
        },
        line: {
          size: lower.includes('wide') ? 42 : 24 + (h % 10),
          opacity: lower.includes('acrylic') || lower.includes('flat') ? 98 : 78,
          flow: lower.includes('soaked') ? 90 : 72,
          spacing: 3,
          stabilizer: 25,
        },
        texture: lower.includes('pulp')
          ? { enabled: true, pattern: 'paper-fine', depth: 55 }
          : { enabled: false },
        render: {
          blendMode: lower.includes('acrylic') ? 'normal' : 'multiply',
        },
      };
    }

    case 'chalk': {
      return {
        nib: {
          nibType: lower.includes('hatching') ? 'hatching' : lower.includes('dust') ? 'spray' : 'chalk',
          hardness: lower.includes('tip') ? 78 : 58,
          roundness: 85,
        },
        line: {
          size: lower.includes('tip') ? 14 : 28 + (h % 14),
          flow: lower.includes('smear') ? 48 : 80,
          spacing: lower.includes('dust') || lower.includes('snow') ? 22 : 8,
          scatterEnabled: lower.includes('dust') || lower.includes('snow'),
          scatterAmount: 110,
          scatterTwoAxis: true,
        },
        texture: {
          enabled: true,
          pattern: 'chalk-dust',
          depth: 82,
          contrast: 148,
          scale: 100 + (h % 35),
        },
        pressure: {
          sizePressure: true,
          sizeMinDiameter: 35,
          transfer: true,
          transferMinOpacity: 20,
        },
      };
    }

    case 'outline': {
      if (lower.includes('pixel')) {
        return {
          nib: { nibType: 'pixel', hardness: 100, hollowness: 65 },
          line: { size: 16, spacing: 8, stabilizer: 0 },
          properties: { engine: 'pixel', specialStyle: 'pixel' },
        };
      }
      if (lower.includes('two color')) {
        return {
          nib: {
            nibType: lower.includes('square') ? 'square' : lower.includes('speckle') ? 'splatter' : 'twocolor',
            hardness: 100,
            hollowness: 0,
          },
          line: {
            size: lower.includes('thick') ? 32 : 22,
            spacing: lower.includes('speckle') ? 24 : 3,
            stabilizer: 28,
          },
          properties: { specialStyle: 'two-color-outline' },
        };
      }
      return {
        nib: {
          nibType: lower.includes('sand') ? 'chalk' : 'round',
          hardness: 96,
          hollowness: lower.includes('cartoon') ? 76 : 68,
          hollowOpacity: 100,
        },
        line: {
          size: lower.includes('cartoon') ? 26 : 20,
          spacing: 3,
          stabilizer: lower.includes('shaky') ? 4 : 28,
          sizeRandom: lower.includes('shaky') ? 16 : 0,
        },
        pressure: {
          sizePressure: lower.includes('pressure'),
          sizeMinDiameter: 25,
        },
      };
    }

    default:
      return {};
  }
}

// Raw exact list of all 320 brushes across all 25 categories from brushes_58a1e380.txt
const CATEGORY_BRUSH_LISTS: Record<string, Array<[string, string]>> = {
  '3d': [
    ['Cream', '奶油'],
    ['Cream Shadow', '奶油投影'],
    ['Cartoon', '卡通'],
    ['Banana', '香蕉'],
    ['Colored Tape', '彩色胶条'],
    ['3D Graffiti', '立体涂鸦'],
    ['Building Blocks', '积木'],
    ['Transparent Balloon', '透明气球'],
  ],
  general: [
    ['Hard Eraser', '硬橡皮'],
    ['Soft Eraser', '软橡皮'],
    ['Pixel Eraser', '像素橡皮'],
    ['Pencil', '铅笔'],
    ['Soft Edge Pen', '柔边笔'],
    ['Ballpoint Pen', '圆珠笔'],
    ['Airbrush Pen', '喷笔'],
    ['Marker', '马克笔'],
    ['Watercolor Pen', '水彩笔'],
    ['Wax Crayon', '蜡笔'],
    ['Charcoal Pen', '碳笔'],
    ['Bristle Brush', '毛刷'],
    ['Pixel Pen', '像素笔'],
    ['Pen', '钢笔'],
    ['Chalk', '粉笔'],
    ['Hollow Pen', '中空笔'],
    ['Binary Pen', '二值笔'],
  ],
  'line-art': [
    ['Traditional Pencil', '传统铅笔'],
    ['Rough Pencil', '粗糙铅笔'],
    ['Charcoal Pencil', '碳铅笔'],
    ['2B Pencil', '2B铅笔'],
    ['Art Pen', '美术笔'],
    ['Sign Pen', '记号笔'],
    ['Technical Pen', '针管笔'],
    ['Felt Brush Pen', '毡毛笔'],
    ['Handwriting Pen', '手写笔'],
    ['Cork Stick', '软木条'],
    ['Ink Outline', '勾墨'],
    ['Ancient Trace', '古迹'],
    ['Lotus Branch', '荷枝'],
  ],
  art: [
    ['Silk Gauze', '丝纱'],
    ['Roller', '滚轴'],
    ['Gel Pen', '中性笔'],
    ['Plaster', '泥灰'],
    ['Charcoal', '木炭'],
    ['Crushed Stone', '碎石'],
    ['Burnt Carbon', '焦碳'],
    ['Ruined Lime', '破败石灰'],
    ['Charcoal Block', '木炭块'],
    ['Rendering', '渲染'],
    ['Wasteland', '废土'],
    ['Scatter Cloth', '散布'],
    ['Burnt Charcoal', '烧焦木炭'],
    ['Gravel', '沙砾'],
    ['Wood Shavings', '木屑'],
    ['Soft Paper', '软纸'],
  ],
  'painting-textures': [
    ['Hard Wax Crayon', '硬蜡笔'],
    ['Ink', '油墨'],
    ['Soft Wax Crayon', '软蜡笔'],
    ['Burlap', '粗麻'],
    ['Dry Brush', '干刷'],
    ['Graphite', '石墨'],
    ['Scribble Canvas', '潦草帆布'],
    ['Corrugated Paper', '瓦楞纸'],
    ['Woven Fabric Print', '织布印染'],
    ['Dry Gouache', '干水粉'],
    ['Soap', '肥皂'],
    ['Breadcrumbs', '面包屑'],
    ['Sponge', '海绵'],
  ],
  airbrush: [
    ['Soft Airbrush', '柔和喷枪'],
    ['Smooth Gradient', '渐变喷枪'],
    ['Trapezoid Airbrush', '梯形喷枪'],
    ['Graffiti Spray', '涂鸦喷枪'],
    ['Fine Particles', '细小颗粒'],
    ['Medium Particles', '中等颗粒'],
    ['Large Particles', '大颗粒'],
    ['Splatter', '飞溅'],
    ['White Snow', '白雪'],
    ['Sand Salt', '沙盐'],
  ],
  'material-elements': [
    ['Skin', '皮肤'],
    ['Wood Plank', '木板'],
    ['Leather', '皮革'],
    ['Bronze', '青铜'],
    ['Cracks', '龟裂'],
    ['Stone Wall', '石头墙'],
    ['Rock Wall', '岩石壁'],
    ['Tire Tracks', '车辙印'],
    ['Wire Mesh', '铁丝网'],
    ['Purple Leaf Plum', '紫叶李'],
    ['Wood Chips', '碎木片'],
    ['Flowers', '花朵'],
  ],
  'light-effects': [
    ['Single Line Neon', '单线霓虹'],
    ['Double Line Neon', '双线霓虹'],
    ['Light Strip', '灯带'],
    ['Halo', '光晕'],
    ['Colored Lights', '彩灯'],
  ],
  'watercolor-1': [
    ['Masking White', '留白'],
    ['Wet Dye', '湿染'],
    ['Light Dye', '轻染'],
    ['Cherry', '樱桃'],
    ['Water Sand', '水砂'],
    ['Floating Color', '浮色'],
    ['Watercolor Paper', '水彩纸'],
    ['Xuan Paper', '宣纸'],
    ['Leaf Veins', '叶脉'],
    ['Wash Color', '洗色'],
    ['Sinking Color', '沉色'],
    ['Two Color Bloom', '双色晕染'],
    ['Soaking', '浸渍'],
    ['Splash', '喷溅'],
  ],
  'ink-wash-1': [
    ['Withered', '枯槁'],
    ['Pond Charm', '池韵'],
    ['Wood Face', '木颜'],
    ['Lotus Beginning', '莲初'],
    ['Velvet Ink', '绒墨'],
    ['Jinse', '锦瑟'],
    ['Cluster Snow', '丛雪'],
    ['Dry Luster', '干泽'],
    ['Zhi White', '芷白'],
    ['Deep Shadow', '影深'],
    ['Misty Rain', '烟雨'],
    ['Water Shade', '水荫'],
    ['Xuan Moist', '宣润'],
    ['Cloud Fall', '云坠'],
    ['Ink Dots', '墨点'],
    ['Mist Void', '雾虚'],
  ],
  'oil-painting-1': [
    ['Row Brush', '排刷'],
    ['Hard Nylon', '硬尼龙'],
    ['Palette Knife', '铲刀'],
    ['Turpentine', '松油'],
    ['Bristle', '鬃毛'],
    ['Dry Oil Cloth', '干燥油布'],
    ['Sketch Line', '起稿线'],
    ['Ink Roller', '油墨滚轮'],
    ['Linen', '亚麻'],
    ['Thin Oil', '稀油'],
    ['Stacking', '堆叠'],
    ['Heavy Color', '重彩'],
  ],
  'line-work': [
    ['Hard Pen', '硬笔'],
    ['Perch Round', '栖圆'],
    ['Sticky Shadow', '粘影'],
    ['Hidden River', '隐川'],
    ['Dancing Line', '舞线'],
    ['Ink Out', '出墨'],
    ['Finger Pen', '指笔'],
    ['Hollow Ball', '空心球'],
    ['Fei White', '非白'],
    ['Withered Line', '枯线'],
    ['Ink Island', '墨屿'],
    ['Far Mist', '远弥'],
    ['Faint Ember', '微烬'],
    ['Wide Phrase', '宽辞'],
    ['Rattan', '藤条'],
  ],
  pencil: [
    ['HB Pencil', 'HB铅笔'],
    ['Art Pencil', '艺术铅笔'],
    ['Pencil Lead', '铅芯'],
    ['Maple Trace', '枫迹'],
    ['Clumsy Wood', '拙木'],
    ['Oil Can', '油罐'],
    ['Simple Light', '简淡'],
    ['Straight Lead', '直铅'],
    ['Ink Core', '墨核'],
    ['Clean Draw', '清绘'],
    ['Grayscale', '灰度'],
    ['Side Edge', '侧锋'],
    ['Broken Lines', '碎线'],
    ['Hatching', '排线'],
  ],
  manga: [
    ['Round Line', '圆线'],
    ['No. 3', '3号'],
    ['No. 5', '5号'],
    ['Copper Nib', '铜尖'],
    ['Glaze Blue', '釉青'],
    ['Double Line', '双线'],
    ['Triangle', '三角'],
    ['Feather Fine', '羽纤'],
    ['Pencil Star', '铅星'],
    ['Polka Dots', '波点'],
    ['Star Dots', '星点'],
    ['Gray Screen', '灰网'],
    ['Wave Grid', '波浪网格'],
  ],
  particles: [
    ['Spray Paint', '喷漆'],
    ['Ultra Fine', '极细'],
    ['Small Particles', '小颗粒'],
    ['Coarse Grain', '粗粒'],
    ['Mixed Color Particles', '杂色颗粒'],
    ['Sparse Particles', '稀疏颗粒'],
    ['Rough Particles', '粗糙颗粒'],
    ['Mottled Color Grains', '斑驳彩粒'],
    ['Dry Particles', '干燥颗粒'],
    ['Sediment Particles', '沉积颗粒'],
    ['Broken Particles', '破碎颗粒'],
  ],
  'ink-wash-2': [
    ['Xuan Ink', '宣墨'],
    ['Green Xuan', '青宣'],
    ['Dipped Water', '沾水'],
    ['Sinking Inkstone', '沉砚'],
    ['Pale Astringent', '苍涩'],
    ['Pores', '孔隙'],
    ['Vast', '苍茫'],
    ['Charred Tip', '焦锋'],
    ['Charred Grain', '焦粒'],
    ['Autumn Flight', '秋飞'],
    ['Brush Shadow', '笔影'],
    ['Dry Ink', '干墨'],
    ['Grain Dye', '颗粒染色'],
    ['Clear Water', '清水'],
    ['Soak White', '浸白'],
    ['Water Mixed Ink Drop', '掺水滴墨'],
    ['Frost Brush', '霜豪'],
  ],
  impasto: [
    ['Vertical Solid Edge', '竖实边'],
    ['Translucent Round Tip', '半透明圆头'],
    ['Soft Hard Edge', '软硬边'],
    ['Ellipse', '椭圆'],
    ['Soft Blend', '软混色'],
    ['Geometric Blend', '几何混色'],
    ['Withered Stone', '枯石'],
    ['Ribbon Texture', '丝带肌理'],
    ['Debris', '碎屑'],
    ['Loose', '疏松'],
    ['Weave', '编织'],
    ['Iron Ink', '铁墨'],
    ['Crystal', '结晶'],
    ['Dark Brown', '深褐'],
    ['Short Lines', '短线'],
    ['Mixed Color', '杂色'],
    ['Messy Fluff', '乱絮'],
    ['Charred Brush', '焦刷'],
    ['Hair Strands', '发丝'],
  ],
  impression: [
    ['Sand Tea', '砂茶'],
    ['Light Texture', '轻理'],
    ['Cotton Tough', '棉韧'],
    ['Star Luster', '星泽'],
    ['Fine Grain', '纤纹'],
    ['Rock Vein', '岩脉'],
    ['Rustic', '古朴'],
    ['Crystal Marks', '晶痕'],
    ['Night Glow', '夜光'],
    ['Vines', '藤蔓'],
    ['Light Rub', '轻擦'],
    ['Crust', '结皮'],
    ['Sinking Glaze', '沉釉'],
    ['Clumsy Charm', '拙趣'],
    ['Oil Moist', '油润'],
    ['Cloud Fluff', '云絮'],
    ['Stagnant', '凝滞'],
    ['Soft Core', '软芯'],
  ],
  charcoal: [
    ['Soft Charcoal', '软碳'],
    ['Faint Outline', '虚廓'],
    ['Dark Gravel', '暗砾'],
    ['Willow Charcoal', '柳条'],
    ['Charcoal Block', '碳块'],
    ['Thick Ember', '浓烬'],
    ['Smoke Marks', '烟痕'],
    ['Half Gray Tone', '半灰调'],
  ],
  marker: [
    ['Round Marker', '圆形马克'],
    ['Standard Marker', '普通马克笔'],
    ['Dissolving Tide', '溶汐'],
    ['Saturated', '饱和'],
    ['Soaked', '浸透'],
    ['Color Reveal', '显色'],
    ['Flat Fill', '平涂'],
    ['Wide Tip Marker', '宽头马克'],
    ['Acrylic', '丙烯'],
    ['Wood Pulp', '木浆'],
  ],
  chalk: [
    ['Chalk Tip', '粉尖'],
    ['Falling Dust', '落屑'],
    ['Moon Drop', '月滴'],
    ['Chalk Sand', '粉沙'],
    ['Snow Spirit', '雪魄'],
    ['Chalk Hatching', '粉排线'],
    ['Ghosting', '重影'],
    ['Scrape', '刮蹭'],
    ['Light Smear', '轻涂'],
  ],
  outline: [
    ['Pressure Hollow', '压力空心'],
    ['Shaky Hollow', '空心抖动'],
    ['Round Hollow', '圆空心'],
    ['Two Color Round Tip', '双色圆头'],
    ['Two Color Thick Outline', '双色粗轮廓'],
    ['Two Color Square Tip', '双色方头'],
    ['Two Color Speckle', '双色斑点'],
    ['Hollow Cartoon', '空心卡通'],
    ['Pixel Outline', '像素轮廓'],
    ['Hollow Sand', '空心沙粒'],
  ],
};

// Exact + Estimated Round Tip brushes directly from the uploaded specification file
const ROUND_TIP_PRESETS: BrushPreset[] = [
  // Exact #1
  makePreset('round-tip', 'Pressure Hard Round', '压感硬圆', 'exact', {
    nib: { hardness: 100, roundness: 100, hollowness: 0, antiAliasing: 'none' },
    line: { size: 11, opacity: 100, flow: 100, spacing: 1, stabilizer: 20 },
    pressure: {
      sizePressure: true,
      sizeMinDiameter: 0,
      sizeInfluence: 100,
      flowMin: 100,
      flowInfluence: 100,
      transfer: false,
      transferMinOpacity: 13,
      fingerFadeInOut: true,
    },
  }),
  // Exact #2
  makePreset('round-tip', 'Hard Round', '硬圆', 'exact', {
    nib: { hardness: 100, roundness: 100, hollowness: 0, antiAliasing: 'none' },
    line: { size: 30, opacity: 100, flow: 100, spacing: 1, stabilizer: 20 },
    pressure: {
      sizePressure: false,
      sizeMinDiameter: 0,
      sizeInfluence: 100,
      flowMin: 100,
      flowInfluence: 100,
      transfer: false,
      transferMinOpacity: 13,
      fingerFadeInOut: true,
    },
  }),
  // Estimated #3
  makePreset('round-tip', 'Opaque Hard Round_1', '不透明硬圆_1', 'estimated', {
    nib: { hardness: 96, roundness: 100 },
    line: { size: 22, opacity: 100, flow: 100, spacing: 1.5, stabilizer: 20 },
  }),
  // Exact #4
  makePreset('round-tip', 'Hard Pressure Flow', '硬压感流量', 'exact', {
    nib: { hardness: 100, roundness: 100, hollowness: 0, antiAliasing: 'none' },
    line: { size: 9, opacity: 100, flow: 20, spacing: 2, stabilizer: 20 },
    pressure: {
      sizePressure: true,
      sizeMinDiameter: 0,
      sizeInfluence: 100,
      flowMin: 0,
      flowInfluence: 100,
      transfer: true,
      transferMinOpacity: 0,
      fingerFadeInOut: true,
    },
  }),
  // Estimated #5
  makePreset('round-tip', 'Opaque Soft Round', '不透明软圆', 'estimated', {
    nib: { hardness: 30, roundness: 100 },
    line: { size: 24, opacity: 100, flow: 100, spacing: 2, stabilizer: 20 },
    pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 100, transfer: false, transferMinOpacity: 13 },
  }),
  // Estimated #6
  makePreset('round-tip', 'Soft Edge Round', '软边圆', 'estimated', {
    nib: { hardness: 50, roundness: 100 },
    line: { size: 26, opacity: 100, flow: 100, spacing: 2, stabilizer: 20 },
    pressure: { sizePressure: false, flowMin: 100, transfer: false, transferMinOpacity: 13 },
  }),
  // Estimated #7
  makePreset('round-tip', 'Pressure Soft Round', '压感软圆', 'estimated', {
    nib: { hardness: 30, roundness: 100 },
    line: { size: 22, opacity: 100, flow: 100, spacing: 2, stabilizer: 20 },
    pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 100, transfer: false, transferMinOpacity: 13 },
  }),
  // Estimated #8
  makePreset('round-tip', 'Soft Pressure Flow', '软压感流量', 'estimated', {
    nib: { hardness: 30, roundness: 100 },
    line: { size: 20, opacity: 100, flow: 20, spacing: 2, stabilizer: 20 },
    pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 0, transfer: true, transferMinOpacity: 0 },
  }),
  // Estimated #9
  makePreset('round-tip', 'Round Tip Outline', '圆头描边', 'estimated', {
    nib: { hardness: 100, roundness: 100, hollowness: 68, hollowOpacity: 100, hollowOpacityIndependent: true },
    line: { size: 20, opacity: 100, flow: 100, spacing: 2, stabilizer: 20 },
    pressure: { sizePressure: true, sizeMinDiameter: 0, flowMin: 100, transfer: false, transferMinOpacity: 13 },
  }),
  // Estimated #10
  makePreset('round-tip', 'Skin Shadow', 'skin shadow', 'estimated', {
    nib: { hardness: 20, roundness: 100 },
    line: { size: 32, opacity: 100, flow: 30, spacing: 4, stabilizer: 20 },
    render: { colorMixingEnabled: true, colorMixingMix: 45, colorMixingStretch: 55, colorMixingWater: 20 },
  }),
  // Estimated #11
  makePreset('round-tip', 'Medium Blend', '中等混色', 'estimated', {
    nib: { hardness: 40, roundness: 100 },
    line: { size: 28, opacity: 100, flow: 55, spacing: 4, stabilizer: 20 },
    render: { colorMixingEnabled: true, colorMixingMix: 60, colorMixingStretch: 60, colorMixingWater: 25 },
  }),
];

export const BUILT_IN_BRUSHES: BrushPreset[] = [
  ...ROUND_TIP_PRESETS,
  ...Object.entries(CATEGORY_BRUSH_LISTS).flatMap(([categoryId, list]) =>
    list.map(([name, zhName]) =>
      makePreset(categoryId, name, zhName, 'preset', buildCategoryDefault(categoryId, name))
    )
  ),
];

export function getDefaultBrushById(id: string): BrushPreset | undefined {
  return BUILT_IN_BRUSHES.find((b) => b.id === id);
}
