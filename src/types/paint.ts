export type ToolType =
  | 'brush'
  | 'eraser'
  | 'smudge'
  | 'eyedropper'
  | 'fill'
  | 'lasso'
  | 'lasso-fill'
  | 'lasso-erase'
  | 'pan';

export type LayerBlendMode =
  | 'normal'
  | 'multiply'
  | 'darken'
  | 'shade'
  | 'color-burn'
  | 'linear-burn'
  | 'darker-color'
  | 'lighten'
  | 'screen'
  | 'color-dodge'
  | 'add'
  | 'lighter-color'
  | 'overlay'
  | 'soft-light'
  | 'hard-light'
  | 'vivid-light'
  | 'linear-light'
  | 'pin-light'
  | 'hard-mix'
  | 'difference'
  | 'exclusion'
  | 'subtract'
  | 'divide'
  | 'hue'
  | 'saturation'
  | 'color'
  | 'luminosity';

export type BrushRenderingMode =
  | 'light-glaze'
  | 'uniform-glaze'
  | 'intense-glaze'
  | 'heavy-glaze'
  | 'uniform-blending'
  | 'intense-blending';

export type BrushBlendMode =
  | 'normal'
  | 'multiply'
  | 'screen'
  | 'overlay'
  | 'darken'
  | 'lighten'
  | 'lighter'
  | 'color-dodge';

export type NibType =
  | 'round'
  | 'square'
  | 'ellipse'
  | 'chisel'
  | 'bristle'
  | 'charcoal'
  | 'chalk'
  | 'crayon'
  | 'watercolor'
  | 'ink'
  | 'spray'
  | 'splatter'
  | 'star'
  | 'polka'
  | 'pixel'
  | 'flower'
  | 'ribbon'
  | 'neon'
  | 'cream3d'
  | 'tape'
  | 'blocks3d'
  | 'balloon'
  | 'twocolor'
  | 'crack'
  | 'leaf'
  | 'hatching'
  | 'grid';

export type TexturePatternId =
  | 'none'
  | 'paper-fine'
  | 'watercolor-paper'
  | 'xuan-paper'
  | 'canvas'
  | 'burlap'
  | 'corrugated'
  | 'linen'
  | 'stone'
  | 'charcoal-grain'
  | 'chalk-dust'
  | 'sponge'
  | 'polka-dots'
  | 'star-dots'
  | 'wave-grid'
  | 'wire-mesh'
  | 'cracks'
  | 'wood-grain'
  | 'leather'
  | 'noise';

export type RotationMode = 'none' | 'stroke-direction' | 'random';

export type SpecSource = 'exact' | 'estimated' | 'preset';

export type BrushTab =
  | 'nib'
  | 'line'
  | 'texture'
  | 'render'
  | 'color'
  | 'pressure'
  | 'properties'
  | 'about';

export interface PressurePoint {
  x: number; // 0..1
  y: number; // 0..1
}

export interface BrushSettings {
  // [TAB: Nib]
  nib: {
    shapeEnabled: boolean;
    shapeInvert: boolean;
    shapeColor: boolean;
    shapeRgbAffectsOpacity: boolean;
    antiAliasing: 'none' | 'low' | 'high';
    randomFlipH: boolean;
    randomFlipV: boolean;
    nibType: NibType;
    hardness: number; // 0..100
    roundnessDirection: 'vertical' | 'horizontal';
    roundness: number; // 5..100
    angleRotation: number; // 0..360
    angleRotationRandom: number; // 0..180
    rotationMode: RotationMode;
    hollowness: number; // 0..100
    hollowOpacity: number; // 0..100
    hollowOpacityIndependent: boolean;
  };
  // [TAB: Line]
  line: {
    size: number; // 1..200
    opacity: number; // 1..100
    flow: number; // 1..100
    spacing: number; // 1..200 (%)
    ribbon: boolean;
    sizeRandom: number; // 0..100
    flowRandom: number; // 0..100
    spacingRandom: number; // 0..100
    stabilizer: number; // 0..100
    scatterEnabled: boolean;
    scatterAmount: number; // 0..400 (%)
    scatterTwoAxis: boolean;
    scatterCount: number; // 1..16
    scatterCountRandom: number; // 0..100
    taperEnabled: boolean;
    taperSizeStrength: number; // 0..100
    taperOpacityStrength: number; // 0..100
  };
  // [TAB: Texture]
  texture: {
    enabled: boolean;
    pattern: TexturePatternId;
    colorTexture: boolean;
    randomOffset: boolean;
    invertPattern: boolean;
    texturePerNib: boolean;
    nibCenterSampling: boolean;
    randomOffsetMode: 'random-per-nib' | 'fixed';
    scale: number; // 20..400 (%)
    brightness: number; // -100..100
    contrast: number; // 0..200
    depth: number; // 0..100
    depthJitter: number; // 0..100
    blendMode: BrushBlendMode;
  };
  // [TAB: Render]
  render: {
    blendMode: BrushBlendMode;
    renderingMode: BrushRenderingMode;
    strongBlend: boolean;
    blendAmount: number; // 0..1
    edgeBlendEnabled: boolean;
    edgeBlendMode: 'darken' | 'multiply' | 'normal';
    edgeBlendBrightness: number; // 0..100
    edgeBlendStrength: number; // 0..100
    wetEdgeEnabled: boolean;
    wetEdgeStrength: number; // 0..100
    wetEdgeDepth: number; // 0..100
    burntEdgesEnabled: boolean;
    burntEdges: number; // 0..100
    luminanceBlending: boolean;
    wetAttack: number; // 0..100
    wetGrade: number; // 0..100
    hasDualBrush: boolean;
    colorMixingEnabled: boolean;
    colorMixingMix: number; // 0..100
    colorMixingStretch: number; // 0..100
    colorMixingWater: number; // 0..100
    colorMixingBlur: number; // 0..100
    colorMixingBrightnessCorrection: 'none' | 'soft' | 'preserve';
  };
  // [TAB: Color]
  color: {
    dynamicsEnabled: boolean;
    hueJitter: number; // 0..100
    saturationJitter: number; // 0..100
    brightnessJitter: number; // 0..100
    applyPerNib: boolean;
    pressureEnabled: boolean;
    pressureHue: number; // 0..100
    pressureSaturation: number; // 0..100
    pressureBrightness: number; // 0..100
    pressureMin: number; // 0..100
  };
  // [TAB: Pressure]
  pressure: {
    curve: PressurePoint[]; // 4 control points (x0=0..x3=1)
    sizePressure: boolean;
    sizeSpecifyMethod: 'percentage' | 'absolute';
    sizeMinDiameter: number; // 0..100
    sizeInfluence: number; // 0..100
    flowMin: number; // 0..100
    flowInfluence: number; // 0..100
    flowSmoothing: boolean;
    transfer: boolean;
    transferMinOpacity: number; // 0..100
    tiltEnabled: boolean;
    tiltAngle: number; // 0..90
    tiltOpacity: number; // 0..100
    tiltGradient: number; // 0..100
    tiltSpread: number; // 0..100
    tiltSize: number; // 0..100
    fingerStrength: number; // 0..100
    fingerFadeInOut: boolean;
    speedSimulatesPressure: boolean;
  };
  // [TAB: Properties]
  properties: {
    engine: 'standard' | 'legacy' | 'pixel' | 'vector-glow';
    cursorDrawing: 'ring' | 'crosshair' | 'hidden';
    cursorHover: 'ring' | 'crosshair' | 'hidden';
    maxSize: number; // 10..200 (%)
    isEraser?: boolean;
    specialStyle?:
      | 'none'
      | 'cream'
      | 'cream-shadow'
      | 'cartoon'
      | 'banana'
      | 'tape'
      | 'graffiti-3d'
      | 'blocks'
      | 'balloon'
      | 'neon-single'
      | 'neon-double'
      | 'light-strip'
      | 'halo'
      | 'colored-lights'
      | 'two-color-outline'
      | 'double-line'
      | 'pixel';
  };
}

export interface BrushPreset {
  id: string;
  name: string;
  zhName: string;
  categoryId: string;
  source: 'built-in' | 'custom';
  specSource: SpecSource;
  settings: BrushSettings;
}

export interface BrushCategory {
  id: string;
  name: string;
  zhName: string;
  setLabel?: string;
}

export interface LayerMeta {
  id: string;
  name: string;
  visible: boolean;
  opacity: number; // 0..100
  blendMode: LayerBlendMode;
  alphaLock: boolean;
  clippingMask?: boolean;
  referenceLayer?: boolean;
  locked: boolean;
  thumbnail?: string;
}

export interface ColorPalette {
  id: string;
  name: string;
  colors: string[];
  builtIn?: boolean;
}

export type SymmetryMode =
  | 'none'
  | 'horizontal'
  | 'vertical'
  | 'quad'
  | 'diagonal-a'
  | 'diagonal-b'
  | 'radial-6'
  | 'radial-8';

export interface SymmetryState {
  mode: SymmetryMode;
  x: number; // normalized 0..1
  y: number; // normalized 0..1
  locked: boolean;
  showGuides: boolean;
}

export interface SmudgeSettings {
  strength: number; // 1..100 (how strongly pixels are smeared)
  pull: number; // 0..100 (stretch length of smeared color)
  dilution: number; // 0..100 (wetness / transparency)
  blur: number; // 0..100 (softness of smudge edge)
  charge: number; // 0..100 (how much active brush color mixes in)
  brushMix: number; // 0..100 (render color mixing multiplier)
}

export interface EyedropperSettings {
  longTapEnabled: boolean;
  delayMs: number; // 200..900
  sampleSource: 'composite' | 'layer';
  autoReturnToBrush: boolean;
}

export interface ShapeStabilizerSettings {
  enabled: boolean;
  globalStabilizer: number; // 0..100
  snapEnabled: boolean;
  holdDelayMs: number; // 250..1000
}

export interface GalleryArtwork {
  id: string;
  title: string;
  date: string;
  width: number;
  height: number;
  thumbnail: string;
  backgroundColor: string;
  transparentBackground: boolean;
  isTemplate?: boolean;
}

export interface CanvasConfig {
  width: number;
  height: number;
  backgroundColor: string;
  transparentBackground: boolean;
}

export interface HSV {
  h: number; // 0..360
  s: number; // 0..100
  v: number; // 0..100
}

export type ArtFrameStyle =
  | 'studio'
  | 'none'
  | 'gallery-mat'
  | 'minimal-black'
  | 'walnut'
  | 'brushed-gold'
  | 'editorial-hairline';

