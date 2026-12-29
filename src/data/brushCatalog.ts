import procraftData from './procraftData.json';
import {
  BrushBlendMode,
  BrushCategory,
  BrushPreset,
  BrushRenderingMode,
  BrushSettings,
  NibType,
  PressurePoint,
  RotationMode,
  TexturePatternId,
} from '../types/paint';

export const LINEAR_CURVE: PressurePoint[] = [
  { x: 0, y: 0 },
  { x: 0.33, y: 0.33 },
  { x: 0.67, y: 0.67 },
  { x: 1, y: 1 },
];

export const SOFT_CURVE: PressurePoint[] = [
  { x: 0, y: 0 },
  { x: 0.33, y: 0.55 },
  { x: 0.67, y: 0.85 },
  { x: 1, y: 1 },
];

export const FIRM_CURVE: PressurePoint[] = [
  { x: 0, y: 0 },
  { x: 0.33, y: 0.14 },
  { x: 0.67, y: 0.45 },
  { x: 1, y: 1 },
];

export const BRUSH_CATEGORIES: BrushCategory[] = procraftData.categories.map((c) => ({
  id: c.id,
  name: c.name,
  zhName: '',
}));

export function createBaseSettings(): BrushSettings {
  return {
    nib: {
      shapeEnabled: false,
      shapeInvert: false,
      shapeColor: false,
      shapeRgbAffectsOpacity: false,
      antiAliasing: 'high',
      randomFlipH: false,
      randomFlipV: false,
      nibType: 'round',
      hardness: 90,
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
      spacing: 4,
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
      taperSizeStrength: 60,
      taperOpacityStrength: 40,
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
      depth: 80,
      depthJitter: 0,
      blendMode: 'multiply',
    },
    render: {
      blendMode: 'normal',
      renderingMode: 'intense-blending',
      strongBlend: false,
      blendAmount: 1,
      edgeBlendEnabled: false,
      edgeBlendMode: 'darken',
      edgeBlendBrightness: 100,
      edgeBlendStrength: 60,
      wetEdgeEnabled: false,
      wetEdgeStrength: 60,
      wetEdgeDepth: 60,
      burntEdgesEnabled: false,
      burntEdges: 0,
      luminanceBlending: false,
      wetAttack: 0,
      wetGrade: 0,
      hasDualBrush: false,
      colorMixingEnabled: false,
      colorMixingMix: 50,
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
      applyPerNib: true,
      pressureEnabled: false,
      pressureHue: 0,
      pressureSaturation: 0,
      pressureBrightness: 0,
      pressureMin: 0,
    },
    pressure: {
      curve: LINEAR_CURVE.map((p) => ({ ...p })),
      sizePressure: true,
      sizeSpecifyMethod: 'percentage',
      sizeMinDiameter: 0,
      sizeInfluence: 100,
      flowMin: 100,
      flowInfluence: 100,
      flowSmoothing: false,
      transfer: false,
      transferMinOpacity: 15,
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
      engine: 'standard',
      cursorDrawing: 'ring',
      cursorHover: 'ring',
      maxSize: 100,
      isEraser: false,
      specialStyle: 'none',
    },
  };
}

export function cloneBrushSettings(settings: BrushSettings): BrushSettings {
  const base = createBaseSettings();
  return {
    nib: { ...base.nib, ...(settings.nib ?? {}) },
    line: { ...base.line, ...(settings.line ?? {}) },
    texture: { ...base.texture, ...(settings.texture ?? {}) },
    render: { ...base.render, ...(settings.render ?? {}) },
    color: { ...base.color, ...(settings.color ?? {}) },
    pressure: {
      ...base.pressure,
      ...(settings.pressure ?? {}),
      curve: settings.pressure?.curve
        ? settings.pressure.curve.map((p) => ({ ...p }))
        : base.pressure.curve.map((p) => ({ ...p })),
    },
    properties: { ...base.properties, ...(settings.properties ?? {}) },
  };
}

interface RawProcraftBrush {
  id: string;
  name: string;
  categoryId: string;
  nib: {
    nibType: string;
    hardness: number;
    roundness: number;
    angleRotation: number;
    angleRotationRandom: number;
    rotationMode: string;
    randomFlipH: boolean;
    randomFlipV: boolean;
  };
  line: {
    size: number;
    opacity: number;
    flow: number;
    spacing: number;
    spacingRandom: number;
    sizeRandom: number;
    flowRandom: number;
    stabilizer: number;
    scatterEnabled: boolean;
    scatterAmount: number;
    scatterCount: number;
    scatterCountRandom: number;
    scatterTwoAxis: boolean;
    taperEnabled: boolean;
    taperSizeStrength: number;
    taperOpacityStrength: number;
  };
  texture: {
    enabled: boolean;
    pattern: string;
    scale: number;
    depth: number;
    depthJitter: number;
    brightness: number;
    contrast: number;
    invertPattern: boolean;
    randomOffset: boolean;
    texturePerNib: boolean;
  };
  render: {
    blendMode: string;
    renderingMode?: string;
    wetEdgeEnabled: boolean;
    wetEdgeStrength: number;
    burntEdgesEnabled?: boolean;
    burntEdges?: number;
    luminanceBlending?: boolean;
    wetAttack?: number;
    wetGrade?: number;
    hasDualBrush?: boolean;
    colorMixingEnabled: boolean;
    colorMixingMix: number;
    colorMixingStretch: number;
    colorMixingWater: number;
    colorMixingBlur: number;
    edgeBlendEnabled: boolean;
    edgeBlendStrength: number;
  };
  color: {
    dynamicsEnabled: boolean;
    hueJitter: number;
    saturationJitter: number;
    brightnessJitter: number;
    pressureEnabled: boolean;
    pressureHue: number;
    pressureSaturation: number;
    pressureBrightness: number;
  };
  pressure: {
    sizePressure: boolean;
    sizeMinDiameter: number;
    sizeInfluence: number;
    flowMin: number;
    transfer: boolean;
    transferMinOpacity: number;
    tiltEnabled: boolean;
    tiltSize: number;
    tiltOpacity: number;
    curve: PressurePoint[] | null;
  };
  specialStyle: string;
}

function buildPreset(raw: RawProcraftBrush): BrushPreset {
  const base = createBaseSettings();
  const curve =
    raw.pressure.curve && raw.pressure.curve.length >= 2
      ? raw.pressure.curve.map((p) => ({ x: p.x, y: p.y }))
      : LINEAR_CURVE.map((p) => ({ ...p }));

  return {
    id: raw.id,
    name: raw.name,
    zhName: '',
    categoryId: raw.categoryId,
    source: 'built-in',
    specSource: 'preset',
    settings: {
      nib: {
        ...base.nib,
        nibType: raw.nib.nibType as NibType,
        hardness: raw.nib.hardness,
        roundness: raw.nib.roundness,
        angleRotation: raw.nib.angleRotation,
        angleRotationRandom: raw.nib.angleRotationRandom,
        rotationMode: raw.nib.rotationMode as RotationMode,
        randomFlipH: raw.nib.randomFlipH,
        randomFlipV: raw.nib.randomFlipV,
      },
      line: {
        ...base.line,
        size: raw.line.size,
        opacity: raw.line.opacity,
        flow: raw.line.flow,
        spacing: raw.line.spacing,
        spacingRandom: raw.line.spacingRandom,
        sizeRandom: raw.line.sizeRandom,
        flowRandom: raw.line.flowRandom,
        stabilizer: raw.line.stabilizer,
        scatterEnabled: raw.line.scatterEnabled,
        scatterAmount: raw.line.scatterAmount,
        scatterCount: raw.line.scatterCount,
        scatterCountRandom: raw.line.scatterCountRandom,
        scatterTwoAxis: raw.line.scatterTwoAxis,
        taperEnabled: raw.line.taperEnabled,
        taperSizeStrength: raw.line.taperSizeStrength,
        taperOpacityStrength: raw.line.taperOpacityStrength,
      },
      texture: {
        ...base.texture,
        enabled: raw.texture.enabled && raw.texture.pattern !== 'none',
        pattern: raw.texture.pattern as TexturePatternId,
        scale: raw.texture.scale,
        depth: raw.texture.depth,
        depthJitter: raw.texture.depthJitter,
        brightness: raw.texture.brightness,
        contrast: raw.texture.contrast,
        invertPattern: raw.texture.invertPattern,
        randomOffset: raw.texture.randomOffset,
        texturePerNib: raw.texture.texturePerNib,
      },
      render: {
        ...base.render,
        blendMode: raw.render.blendMode as BrushBlendMode,
        renderingMode: (raw.render.renderingMode ?? 'intense-blending') as BrushRenderingMode,
        wetEdgeEnabled: raw.render.wetEdgeEnabled,
        wetEdgeStrength: raw.render.wetEdgeStrength,
        burntEdgesEnabled: raw.render.burntEdgesEnabled ?? false,
        burntEdges: raw.render.burntEdges ?? 0,
        luminanceBlending: raw.render.luminanceBlending ?? false,
        wetAttack: raw.render.wetAttack ?? 0,
        wetGrade: raw.render.wetGrade ?? 0,
        hasDualBrush: raw.render.hasDualBrush ?? false,
        colorMixingEnabled: raw.render.colorMixingEnabled,
        colorMixingMix: raw.render.colorMixingMix,
        colorMixingStretch: raw.render.colorMixingStretch,
        colorMixingWater: raw.render.colorMixingWater,
        colorMixingBlur: raw.render.colorMixingBlur,
        edgeBlendEnabled: raw.render.edgeBlendEnabled,
        edgeBlendStrength: raw.render.edgeBlendStrength,
      },
      color: {
        ...base.color,
        dynamicsEnabled: raw.color.dynamicsEnabled,
        hueJitter: raw.color.hueJitter,
        saturationJitter: raw.color.saturationJitter,
        brightnessJitter: raw.color.brightnessJitter,
        pressureEnabled: raw.color.pressureEnabled,
        pressureHue: raw.color.pressureHue,
        pressureSaturation: raw.color.pressureSaturation,
        pressureBrightness: raw.color.pressureBrightness,
      },
      pressure: {
        ...base.pressure,
        sizePressure: raw.pressure.sizePressure,
        sizeMinDiameter: raw.pressure.sizeMinDiameter,
        sizeInfluence: raw.pressure.sizeInfluence,
        flowMin: raw.pressure.flowMin,
        transfer: raw.pressure.transfer,
        transferMinOpacity: raw.pressure.transferMinOpacity,
        tiltEnabled: raw.pressure.tiltEnabled,
        tiltSize: raw.pressure.tiltSize,
        tiltOpacity: raw.pressure.tiltOpacity,
        curve,
      },
      properties: {
        ...base.properties,
        engine: raw.specialStyle === 'neon-single' ? 'vector-glow' : raw.specialStyle === 'pixel' ? 'pixel' : 'standard',
        specialStyle: raw.specialStyle as BrushSettings['properties']['specialStyle'],
      },
    },
  };
}

export const BUILT_IN_BRUSHES: BrushPreset[] = (procraftData.brushes as RawProcraftBrush[]).map(
  buildPreset
);

export const DEFAULT_BRUSH_ID: string =
  BUILT_IN_BRUSHES.find((b) => b.categoryId === 'basics')?.id ??
  BUILT_IN_BRUSHES[0]?.id ??
  '';

export function getDefaultBrushById(id: string): BrushPreset | undefined {
  return BUILT_IN_BRUSHES.find((b) => b.id === id);
}
