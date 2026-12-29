import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Maximize2, Minus, Move, Plus, X } from 'lucide-react';
import { BrushStrokeSession, snapStrokeToShape } from '../engine/brushEngine';
import { drawLayerWithBlendMode } from '../engine/blendModes';
import { LassoEraseIcon, LassoFillIcon, LassoSelectIcon } from './ToolIcons';
import { hexToRgb, rgbToHex } from '../data/palettes';
import {
  ArtFrameStyle,
  BrushPreset,
  CanvasConfig,
  EyedropperSettings,
  LayerMeta,
  ShapeStabilizerSettings,
  SmudgeSettings,
  SymmetryState,
  ToolType,
} from '../types/paint';
import { ART_FRAMES } from '../engine/frameRenderer';

interface CanvasWorkspaceProps {
  config: CanvasConfig;
  layers: LayerMeta[];
  layerCanvasesRef: React.MutableRefObject<Map<string, HTMLCanvasElement>>;
  compositeTrigger: number;
  activeLayerId: string;
  activeTool: ToolType;
  activeBrush: BrushPreset;
  primaryColor: string;
  secondaryColor: string;
  brushSize: number;
  brushOpacity: number;
  symmetryState: SymmetryState;
  smudgeSettings: SmudgeSettings;
  eyedropperSettings: EyedropperSettings;
  shapeStabilizer: ShapeStabilizerSettings;
  frameStyle: ArtFrameStyle;
  zoom: number;
  pan: { x: number; y: number };
  onPanChange: (next: { x: number; y: number }) => void;
  onZoomChange: (next: number) => void;
  onSymmetryCenterChange: (x: number, y: number) => void;
  onFitView: () => void;
  onPickColor: (hex: string, fromLongTap?: boolean) => void;
  onUndo: () => void;
  onCommitStroke: (layerId: string) => void;
  onBeforeStroke: (layerId: string) => void;
  onCancelStroke: (layerId: string) => void;
  onSelectTool?: (tool: ToolType) => void;
  onShowToast?: (msg: string) => void;
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 28,
  sampleCtx?: CanvasRenderingContext2D
) {
  const x0 = Math.floor(startX);
  const y0 = Math.floor(startY);
  if (x0 < 0 || y0 < 0 || x0 >= width || y0 >= height) return;

  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;
  const sampleData = sampleCtx ? sampleCtx.getImageData(0, 0, width, height).data : data;
  const targetIdx = (y0 * width + x0) * 4;
  const tr = sampleData[targetIdx];
  const tg = sampleData[targetIdx + 1];
  const tb = sampleData[targetIdx + 2];
  const ta = sampleData[targetIdx + 3];

  const fill = hexToRgb(fillHex);
  if (
    !sampleCtx &&
    Math.abs(tr - fill.r) <= 2 &&
    Math.abs(tg - fill.g) <= 2 &&
    Math.abs(tb - fill.b) <= 2 &&
    ta > 250
  ) {
    return;
  }

  const visited = new Uint8Array(width * height);
  const stack: number[] = [x0, y0];

  const matches = (idx: number) => {
    const dr = Math.abs(sampleData[idx] - tr);
    const dg = Math.abs(sampleData[idx + 1] - tg);
    const db = Math.abs(sampleData[idx + 2] - tb);
    const da = Math.abs(sampleData[idx + 3] - ta);
    return dr <= tolerance && dg <= tolerance && db <= tolerance && da <= tolerance;
  };

  while (stack.length > 0) {
    const y = stack.pop()!;
    const x = stack.pop()!;
    if (x < 0 || y < 0 || x >= width || y >= height) continue;
    const pos = y * width + x;
    if (visited[pos]) continue;
    const idx = pos * 4;
    if (!matches(idx)) continue;

    visited[pos] = 1;
    data[idx] = fill.r;
    data[idx + 1] = fill.g;
    data[idx + 2] = fill.b;
    data[idx + 3] = 255;

    stack.push(x + 1, y, x - 1, y, x, y + 1, x, y - 1);
  }

  ctx.putImageData(img, 0, 0);
}

export function CanvasWorkspace({
  config,
  layers,
  layerCanvasesRef,
  compositeTrigger,
  activeLayerId,
  activeTool,
  activeBrush,
  primaryColor,
  secondaryColor,
  brushSize,
  brushOpacity,
  symmetryState,
  smudgeSettings,
  eyedropperSettings,
  shapeStabilizer,
  frameStyle,
  zoom,
  pan,
  onPanChange,
  onZoomChange,
  onSymmetryCenterChange,
  onFitView,
  onPickColor,
  onUndo,
  onCommitStroke,
  onBeforeStroke,
  onCancelStroke,
  onSelectTool,
  onShowToast,
}: CanvasWorkspaceProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const clipBufferRef = useRef<HTMLCanvasElement | null>(null);
  const sessionRef = useRef<BrushStrokeSession | null>(null);
  const isDrawingRef = useRef(false);
  const isPanningRef = useRef(false);
  const isDraggingSymmetryRef = useRef(false);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const spaceHeldRef = useRef(false);
  const pinchActiveUntilLiftRef = useRef(false);

  // Two-finger tap Undo tracking
  const twoFingerTapRef = useRef<{ startTime: number; maxMove: number; startMidX: number; startMidY: number } | null>(null);

  // Long-tap Eyedropper loupe state
  const longTapTimerRef = useRef<number | null>(null);
  const longTapStartRef = useRef<{ x: number; y: number } | null>(null);
  const [loupe, setLoupe] = useState<{ visible: boolean; x: number; y: number; color: string }>({
    visible: false,
    x: 0,
    y: 0,
    color: '#000000',
  });
  const loupeActiveRef = useRef(false);

  // Lasso selection polygon (in canvas coordinates) — ref avoids stale closures on fast pointerUp
  const [lassoPath, setLassoPath] = useState<Array<{ x: number; y: number }>>([]);
  const lassoPathRef = useRef<Array<{ x: number; y: number }>>([]);
  const [lassoClosed, setLassoClosed] = useState(false);
  const [lassoInverted, setLassoInverted] = useState(false);
  const isLassoDrawingRef = useRef(false);
  const lassoRafRef = useRef<number | null>(null);
  const updateLassoPath = useCallback((next: Array<{ x: number; y: number }>) => {
    lassoPathRef.current = next;
    setLassoPath(next);
  }, []);

  const clearLassoSelection = useCallback(
    (notify = false) => {
      const hadSelection = lassoPathRef.current.length > 0 || lassoClosed;
      isLassoDrawingRef.current = false;
      updateLassoPath([]);
      setLassoClosed(false);
      setLassoInverted(false);
      if (notify && hadSelection) {
        onShowToast?.('Selection cleared');
      }
    },
    [lassoClosed, onShowToast, updateLassoPath]
  );

  // Escape or Ctrl/Cmd+D clears active lasso selection
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'Escape' && (lassoClosed || lassoPathRef.current.length > 0)) {
        clearLassoSelection(true);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'd') {
        if (lassoClosed || lassoPathRef.current.length > 0) {
          e.preventDefault();
          clearLassoSelection(true);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [clearLassoSelection, lassoClosed]);

  // Auto-hide zoom percentage bar after zooming stops
  const [zoomBarVisible, setZoomBarVisible] = useState(false);
  const zoomHideTimerRef = useRef<number | null>(null);
  const showZoomBarBriefly = useCallback(() => {
    setZoomBarVisible(true);
    if (zoomHideTimerRef.current !== null) window.clearTimeout(zoomHideTimerRef.current);
    zoomHideTimerRef.current = window.setTimeout(() => {
      setZoomBarVisible(false);
    }, 1800);
  }, []);

  // Latest zoom/pan refs for non-passive wheel listener & pinch gesture
  const zoomRef = useRef(zoom);
  const panRef = useRef(pan);
  zoomRef.current = zoom;
  panRef.current = pan;

  // Multi-touch pinch zoom state
  const activeTouchesRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    zoom: number;
    midX: number;
    midY: number;
    panX: number;
    panY: number;
  } | null>(null);

  const cursorElRef = useRef<HTMLDivElement | null>(null);
  const compositeRafRef = useRef<number | null>(null);
  const containerRectRef = useRef<DOMRect | null>(null);

  // Helper to sample pixel color from composite display canvas or active layer
  const sampleColorAt = useCallback(
    (pt: { x: number; y: number }, source: 'composite' | 'layer' = 'composite'): string | null => {
      const target =
        source === 'layer'
          ? layerCanvasesRef.current.get(activeLayerId)
          : displayCanvasRef.current;
      if (!target) return null;
      const ix = Math.max(0, Math.min(config.width - 1, Math.floor(pt.x)));
      const iy = Math.max(0, Math.min(config.height - 1, Math.floor(pt.y)));
      const s = document.createElement('canvas');
      s.width = 1;
      s.height = 1;
      const sctx = s.getContext('2d', { willReadFrequently: true });
      if (!sctx) return null;
      sctx.drawImage(target, ix, iy, 1, 1, 0, 0, 1, 1);
      const data = sctx.getImageData(0, 0, 1, 1).data;
      if (data[3] === 0) return null;
      return rgbToHex(data[0], data[1], data[2]);
    },
    [activeLayerId, config.height, config.width, layerCanvasesRef]
  );

  // Composite all visible layers (including Clipping Mask groups) onto the display canvas
  const composite = useCallback(() => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = isDrawingRef.current ? 'low' : 'high';
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, config.width, config.height);
    if (!config.transparentBackground) {
      ctx.fillStyle = config.backgroundColor;
      ctx.fillRect(0, 0, config.width, config.height);
    }

    const fastBlend = isDrawingRef.current;
    let i = 0;
    while (i < layers.length) {
      const base = layers[i];
      if (!base.visible) {
        // Skip clipped children attached to hidden base layer
        i++;
        while (i < layers.length && layers[i].clippingMask) i++;
        continue;
      }
      const baseSrc = layerCanvasesRef.current.get(base.id);
      if (!baseSrc) {
        i++;
        continue;
      }

      // Check if following layers are clipped to this base layer
      const clipped: LayerMeta[] = [];
      let j = i + 1;
      while (j < layers.length && layers[j].clippingMask) {
        if (layers[j].visible) clipped.push(layers[j]);
        j++;
      }

      if (clipped.length === 0) {
        drawLayerWithBlendMode(ctx, baseSrc, base.opacity / 100, base.blendMode, fastBlend);
      } else {
        if (!clipBufferRef.current) {
          clipBufferRef.current = document.createElement('canvas');
        }
        const buf = clipBufferRef.current;
        if (buf.width !== config.width || buf.height !== config.height) {
          buf.width = config.width;
          buf.height = config.height;
        }
        const bctx = buf.getContext('2d')!;
        bctx.save();
        bctx.globalAlpha = 1;
        bctx.globalCompositeOperation = 'source-over';
        bctx.clearRect(0, 0, buf.width, buf.height);
        bctx.drawImage(baseSrc, 0, 0);
        for (const cl of clipped) {
          const clSrc = layerCanvasesRef.current.get(cl.id);
          if (!clSrc) continue;
          bctx.save();
          bctx.globalAlpha = Math.max(0, Math.min(1, cl.opacity / 100));
          bctx.globalCompositeOperation = 'source-atop';
          bctx.drawImage(clSrc, 0, 0);
          bctx.restore();
        }
        bctx.restore();

        drawLayerWithBlendMode(ctx, buf, base.opacity / 100, base.blendMode, fastBlend);
      }

      i = j;
    }
    ctx.restore();
  }, [config, layers, layerCanvasesRef]);

  const scheduleComposite = useCallback(() => {
    if (compositeRafRef.current !== null) return;
    compositeRafRef.current = window.requestAnimationFrame(() => {
      compositeRafRef.current = null;
      composite();
    });
  }, [composite]);

  useEffect(() => {
    composite();
  }, [composite, compositeTrigger]);

  useEffect(() => {
    return () => {
      if (compositeRafRef.current !== null) {
        window.cancelAnimationFrame(compositeRafRef.current);
      }
    };
  }, []);

  // Auto-fit when container mounts, changes frame, or changes canvas size
  const fitToContainer = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (w < 80 || h < 80) return;
    const meta = ART_FRAMES.find((f) => f.id === frameStyle);
    const pad = meta?.padding ?? 0;
    const totalW = config.width + pad * 2;
    const totalH = config.height + pad * 2;
    const fit = Math.max(
      0.15,
      Math.min(1.5, Math.min((w - 56) / totalW, (h - 76) / totalH))
    );
    onZoomChange(fit);
    onPanChange({ x: 0, y: 0 });
  }, [config.width, config.height, frameStyle, onZoomChange, onPanChange]);

  const initialFitDoneRef = useRef(false);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      if (!initialFitDoneRef.current && el.clientWidth > 80 && el.clientHeight > 80) {
        fitToContainer();
        initialFitDoneRef.current = true;
      }
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [fitToContainer]);

  // Re-fit smoothly whenever the user switches frame style or creates a new canvas
  const lastFrameRef = useRef(frameStyle);
  const lastSizeRef = useRef(`${config.width}x${config.height}`);
  useEffect(() => {
    const sizeKey = `${config.width}x${config.height}`;
    if (lastFrameRef.current !== frameStyle || lastSizeRef.current !== sizeKey) {
      lastFrameRef.current = frameStyle;
      lastSizeRef.current = sizeKey;
      fitToContainer();
    }
  }, [frameStyle, config.width, config.height, fitToContainer]);

  // Non-passive wheel zoom (mouse wheel & trackpad pinch) anchored to cursor position
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const cx = e.clientX - rect.left - rect.width / 2;
      const cy = e.clientY - rect.top - rect.height / 2;

      const curZoom = zoomRef.current;
      const curPan = panRef.current;

      // Trackpad pinch (ctrlKey) gives smaller deltas than discrete mouse wheels
      const intensity = e.ctrlKey ? 0.01 : 0.0018;
      const factor = Math.exp(-e.deltaY * intensity);
      const nextZoom = Math.max(0.15, Math.min(6, curZoom * factor));
      const ratio = nextZoom / curZoom;

      onZoomChange(nextZoom);
      onPanChange({
        x: cx - (cx - curPan.x) * ratio,
        y: cy - (cy - curPan.y) * ratio,
      });
      showZoomBarBriefly();
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onZoomChange, onPanChange, showZoomBarBriefly]);

  // Spacebar temporary hand pan
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (e.code === 'Space' && tag !== 'INPUT' && tag !== 'TEXTAREA') {
        spaceHeldRef.current = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        spaceHeldRef.current = false;
      }
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  const toCanvasCoords = (clientX: number, clientY: number, rect?: DOMRect | null) => {
    const r = rect ?? displayCanvasRef.current?.getBoundingClientRect();
    if (!r || r.width === 0 || r.height === 0) return { x: 0, y: 0 };
    return {
      x: ((clientX - r.left) / r.width) * config.width,
      y: ((clientY - r.top) / r.height) * config.height,
    };
  };

  const clearLongTapTimer = () => {
    if (longTapTimerRef.current !== null) {
      window.clearTimeout(longTapTimerRef.current);
      longTapTimerRef.current = null;
    }
  };

  const applyLassoOperation = useCallback(
    (pts: Array<{ x: number; y: number }>, op: 'fill' | 'erase', inverted = lassoInverted) => {
      if (pts.length < 3) return;
      const activeMeta = layers.find((l) => l.id === activeLayerId);
      const layerCanvas = layerCanvasesRef.current.get(activeLayerId);
      if (!activeMeta || !layerCanvas || activeMeta.locked || !activeMeta.visible) return;
      const ctx = layerCanvas.getContext('2d');
      if (!ctx) return;

      onBeforeStroke(activeLayerId);
      ctx.save();
      ctx.beginPath();
      if (inverted) {
        ctx.rect(0, 0, config.width, config.height);
      }
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      const rule: CanvasFillRule = inverted ? 'evenodd' : 'nonzero';
      if (op === 'fill') {
        ctx.globalAlpha = Math.max(0.05, brushOpacity / 100);
        ctx.globalCompositeOperation = activeMeta.alphaLock ? 'source-atop' : 'source-over';
        ctx.fillStyle = primaryColor;
        ctx.fill(rule);
      } else {
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'destination-out';
        ctx.fillStyle = '#000000';
        ctx.fill(rule);
      }
      ctx.restore();
      composite();
      onCommitStroke(activeLayerId);
    },
    [
      activeLayerId,
      brushOpacity,
      composite,
      config.height,
      config.width,
      lassoInverted,
      layerCanvasesRef,
      layers,
      onBeforeStroke,
      onCommitStroke,
      primaryColor,
    ]
  );

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger pinch zoom / pan OR two-finger tap Undo
    if (e.pointerType === 'touch' && activeTouchesRef.current.size === 2) {
      clearLongTapTimer();
      loupeActiveRef.current = false;
      setLoupe((l) => ({ ...l, visible: false }));
      pinchActiveUntilLiftRef.current = true;

      // BUG #1 FIX: Roll back the stray stroke started by finger #1!
      if (isDrawingRef.current) {
        sessionRef.current = null;
        isDrawingRef.current = false;
        onCancelStroke(activeLayerId);
      }
      if (isLassoDrawingRef.current) {
        isLassoDrawingRef.current = false;
        updateLassoPath([]);
      }

      const pts = Array.from(activeTouchesRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      pinchStartRef.current = {
        dist: Math.max(10, dist),
        zoom: zoomRef.current,
        midX,
        midY,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
      twoFingerTapRef.current = {
        startTime: performance.now(),
        maxMove: 0,
        startMidX: midX,
        startMidY: midY,
      };
      return;
    }

    // Don't start a new stroke if a pinch gesture is finishing
    if (pinchActiveUntilLiftRef.current) return;

    // Pan with middle mouse, Space+drag, or Pan tool
    if (e.button === 1 || spaceHeldRef.current || activeTool === 'pan') {
      isPanningRef.current = true;
      panStartRef.current = { x: e.clientX, y: e.clientY, origX: pan.x, origY: pan.y };
      e.currentTarget.setPointerCapture(e.pointerId);
      return;
    }

    if (e.button !== 0) return;

    if (containerRef.current) {
      containerRectRef.current = containerRef.current.getBoundingClientRect();
    }

    const canvasRect = displayCanvasRef.current?.getBoundingClientRect();
    const pt = toCanvasCoords(e.clientX, e.clientY, canvasRect);

    // Explicit eyedropper tool
    if (activeTool === 'eyedropper') {
      const picked = sampleColorAt(pt, eyedropperSettings.sampleSource);
      if (picked) onPickColor(picked, false);
      return;
    }

    // Lasso / Lasso Fill / Lasso Erase
    if (activeTool === 'lasso' || activeTool === 'lasso-fill' || activeTool === 'lasso-erase') {
      e.currentTarget.setPointerCapture(e.pointerId);
      isLassoDrawingRef.current = true;
      setLassoClosed(false);
      setLassoInverted(false);
      updateLassoPath([pt]);
      return;
    }

    const activeMeta = layers.find((l) => l.id === activeLayerId);
    const layerCanvas = layerCanvasesRef.current.get(activeLayerId);
    if (!activeMeta || !layerCanvas || activeMeta.locked || !activeMeta.visible) return;
    const ctx = layerCanvas.getContext('2d');
    if (!ctx) return;

    if (activeTool === 'fill') {
      onBeforeStroke(activeLayerId);
      const refMeta = layers.find((l) => l.referenceLayer && l.visible && l.id !== activeLayerId);
      const refCtx = refMeta ? layerCanvasesRef.current.get(refMeta.id)?.getContext('2d') ?? undefined : undefined;
      floodFillCanvas(ctx, config.width, config.height, pt.x, pt.y, primaryColor, 28, refCtx);
      composite();
      onCommitStroke(activeLayerId);
      return;
    }

    // Schedule Long-Tap Eyedropper
    if (eyedropperSettings.longTapEnabled && (activeTool === 'brush' || activeTool === 'smudge')) {
      clearLongTapTimer();
      longTapStartRef.current = { x: e.clientX, y: e.clientY };
      const clientX = e.clientX;
      const clientY = e.clientY;
      longTapTimerRef.current = window.setTimeout(() => {
        const picked = sampleColorAt(pt, eyedropperSettings.sampleSource);
        if (picked) {
          // Cancel the tiny dot stroke from waiting
          if (isDrawingRef.current) {
            sessionRef.current = null;
            isDrawingRef.current = false;
            onCancelStroke(activeLayerId);
          }
          loupeActiveRef.current = true;
          setLoupe({ visible: true, x: clientX, y: clientY, color: picked });
        }
      }, eyedropperSettings.delayMs);
    }

    // Brush / Eraser / Smudge stroke (clipped to active lasso selection if closed!)
    e.currentTarget.setPointerCapture(e.pointerId);
    onBeforeStroke(activeLayerId);
    isDrawingRef.current = true;

    const activeSelection =
      lassoClosed && lassoPathRef.current.length >= 3 ? lassoPathRef.current : null;

    const session = new BrushStrokeSession({
      ctx,
      width: config.width,
      height: config.height,
      brush: activeBrush,
      color: primaryColor,
      secondaryColor,
      alphaLock: activeMeta.alphaLock,
      forceEraser: activeTool === 'eraser',
      forceSmudge: activeTool === 'smudge',
      symmetryState,
      smudgeSettings,
      stabilizerOverride: shapeStabilizer.enabled ? shapeStabilizer.globalStabilizer : null,
      sizeOverride: brushSize,
      opacityOverride: brushOpacity,
      selectionPath: activeSelection,
      selectionInverted: lassoInverted,
    });
    sessionRef.current = session;
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.78;
    session.begin({
      x: pt.x,
      y: pt.y,
      pressure,
      tiltX: e.tiltX,
      tiltY: e.tiltY,
      time: e.timeStamp,
    });
    scheduleComposite();
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activeTouchesRef.current.has(e.pointerId)) {
      activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    // Dragging movable mirror center handle
    if (isDraggingSymmetryRef.current) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const nx = Math.max(0.05, Math.min(0.95, pt.x / config.width));
      const ny = Math.max(0.05, Math.min(0.95, pt.y / config.height));
      onSymmetryCenterChange(nx, ny);
      return;
    }

    // Active two-finger pinch zoom & pan
    if (pinchStartRef.current && activeTouchesRef.current.size >= 2) {
      const pts = Array.from(activeTouchesRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const start = pinchStartRef.current;

      if (twoFingerTapRef.current) {
        const moveDist = Math.hypot(midX - twoFingerTapRef.current.startMidX, midY - twoFingerTapRef.current.startMidY);
        const distDelta = Math.abs(dist - start.dist);
        twoFingerTapRef.current.maxMove = Math.max(twoFingerTapRef.current.maxMove, moveDist, distDelta);
      }

      if (Math.abs(dist - start.dist) > 8 || Math.hypot(midX - start.midX, midY - start.midY) > 6) {
        const nextZoom = Math.max(0.15, Math.min(6, start.zoom * (dist / start.dist)));
        onZoomChange(nextZoom);
        onPanChange({
          x: start.panX + (midX - start.midX),
          y: start.panY + (midY - start.midY),
        });
        showZoomBarBriefly();
      }
      return;
    }

    // Long-tap move threshold cancels pending timer
    if (longTapStartRef.current && longTapTimerRef.current !== null) {
      if (Math.hypot(e.clientX - longTapStartRef.current.x, e.clientY - longTapStartRef.current.y) > 8) {
        clearLongTapTimer();
      }
    }

    // Active long-tap eyedropper loupe dragging
    if (loupeActiveRef.current) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const picked = sampleColorAt(pt, eyedropperSettings.sampleSource);
      setLoupe((prev) => ({
        visible: true,
        x: e.clientX,
        y: e.clientY,
        color: picked ?? prev.color,
      }));
      return;
    }

    // Update brush ring cursor directly via DOM ref (zero React re-renders, hidden on touch)
    const curEl = cursorElRef.current;
    if (curEl) {
      if (e.pointerType !== 'touch' && !spaceHeldRef.current && activeBrush.settings.properties.cursorHover !== 'hidden' && (activeTool === 'brush' || activeTool === 'eraser' || activeTool === 'smudge')) {
        const cRect = containerRectRef.current ?? containerRef.current?.getBoundingClientRect();
        if (cRect) {
          containerRectRef.current = cRect;
          curEl.style.left = `${e.clientX - cRect.left}px`;
          curEl.style.top = `${e.clientY - cRect.top}px`;
          curEl.style.opacity = '1';
        }
      } else {
        curEl.style.opacity = '0';
      }
    }

    if (isPanningRef.current && panStartRef.current) {
      onPanChange({
        x: panStartRef.current.origX + (e.clientX - panStartRef.current.x),
        y: panStartRef.current.origY + (e.clientY - panStartRef.current.y),
      });
      return;
    }

    if (isLassoDrawingRef.current) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const prev = lassoPathRef.current;
      const last = prev[prev.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) > 5) {
        prev.push(pt);
        if (lassoRafRef.current === null) {
          lassoRafRef.current = window.requestAnimationFrame(() => {
            lassoRafRef.current = null;
            setLassoPath([...lassoPathRef.current]);
          });
        }
      }
      return;
    }

    if (!isDrawingRef.current || !sessionRef.current) return;

    const canvasRect = displayCanvasRef.current?.getBoundingClientRect();
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [e.nativeEvent];
    let lastX = -Infinity;
    let lastY = -Infinity;
    const len = events.length;
    for (let i = 0; i < len; i++) {
      const ev = events[i];
      const pt = toCanvasCoords(ev.clientX, ev.clientY, canvasRect);
      if (i < len - 1) {
        const dx = pt.x - lastX;
        const dy = pt.y - lastY;
        if (dx * dx + dy * dy < 0.25) continue;
      }
      lastX = pt.x;
      lastY = pt.y;
      const pressure = ev.pointerType === 'pen' && ev.pressure > 0 ? ev.pressure : 0.78;
      sessionRef.current.move({
        x: pt.x,
        y: pt.y,
        pressure,
        tiltX: ev.tiltX,
        tiltY: ev.tiltY,
        time: ev.timeStamp,
      });
    }
    scheduleComposite();
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    clearLongTapTimer();
    longTapStartRef.current = null;
    activeTouchesRef.current.delete(e.pointerId);

    if (isDraggingSymmetryRef.current) {
      isDraggingSymmetryRef.current = false;
      return;
    }

    // Two-finger tap Undo detection
    if (twoFingerTapRef.current && activeTouchesRef.current.size < 2) {
      const elapsed = performance.now() - twoFingerTapRef.current.startTime;
      const moved = twoFingerTapRef.current.maxMove;
      twoFingerTapRef.current = null;
      if (elapsed < 290 && moved < 16) {
        onUndo();
        onShowToast?.('Undo');
      }
    }

    if (activeTouchesRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activeTouchesRef.current.size === 0) {
      pinchActiveUntilLiftRef.current = false;
    }

    if (loupeActiveRef.current) {
      loupeActiveRef.current = false;
      const picked = loupe.color;
      setLoupe((l) => ({ ...l, visible: false }));
      onPickColor(picked, true);
      onShowToast?.(`Picked ${picked.toUpperCase()}`);
      return;
    }

    if (isPanningRef.current) {
      isPanningRef.current = false;
      panStartRef.current = null;
      return;
    }

    if (isLassoDrawingRef.current) {
      isLassoDrawingRef.current = false;
      const finishedPts = lassoPathRef.current;
      if (finishedPts.length >= 3) {
        if (activeTool === 'lasso-fill') {
          applyLassoOperation(finishedPts, 'fill', false);
          updateLassoPath([]);
          setLassoClosed(false);
          setLassoInverted(false);
        } else if (activeTool === 'lasso-erase') {
          applyLassoOperation(finishedPts, 'erase', false);
          updateLassoPath([]);
          setLassoClosed(false);
          setLassoInverted(false);
        } else {
          setLassoClosed(true);
          onShowToast?.('Selection active · Paint, Fill, Invert, or Erase');
        }
      } else {
        updateLassoPath([]);
      }
      return;
    }

    if (isDrawingRef.current && sessionRef.current) {
      const finishedSession = sessionRef.current;
      const rawPts = finishedSession.rawPoints;
      finishedSession.end();
      sessionRef.current = null;
      isDrawingRef.current = false;

      // Shape Stabilizer auto-snap when enabled
      if (
        shapeStabilizer.enabled &&
        shapeStabilizer.snapEnabled &&
        activeTool === 'brush' &&
        rawPts.length >= 6
      ) {
        const snapped = snapStrokeToShape(rawPts);
        if (snapped) {
          const activeMeta = layers.find((l) => l.id === activeLayerId);
          const layerCanvas = layerCanvasesRef.current.get(activeLayerId);
          if (activeMeta && layerCanvas) {
            const ctx = layerCanvas.getContext('2d');
            if (ctx) {
              // Restore pre-stroke snapshot and re-render the crisp snapped shape
              onCancelStroke(activeLayerId);
              onBeforeStroke(activeLayerId);
              const snapSession = new BrushStrokeSession({
                ctx,
                width: config.width,
                height: config.height,
                brush: activeBrush,
                color: primaryColor,
                secondaryColor,
                alphaLock: activeMeta.alphaLock,
                symmetryState,
                smudgeSettings,
                stabilizerOverride: 0,
                sizeOverride: brushSize,
                opacityOverride: brushOpacity,
              });
              snapped.points.forEach((p, idx) => {
                if (idx === 0) snapSession.begin(p);
                else snapSession.move(p);
              });
              snapSession.end();
              onShowToast?.(`Snapped to ${snapped.kind}`);
            }
          }
        }
      }

      if (compositeRafRef.current !== null) {
        window.cancelAnimationFrame(compositeRafRef.current);
        compositeRafRef.current = null;
      }
      composite();
      onCommitStroke(activeLayerId);
    }
  };

  const ringPx = Math.max(4, brushSize * (activeBrush.settings.properties.maxSize / 100) * zoom);
  const crispBorderPx = Math.max(1.5, 1.5 / Math.max(0.15, zoom));

  return (
    <main
      ref={containerRef}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={() => {
        containerRectRef.current = null;
        if (cursorElRef.current) cursorElRef.current.style.opacity = '0';
      }}
      className={`relative flex flex-1 min-w-0 items-center justify-center overflow-hidden bg-[var(--color-studio-bg)] touch-none ${
        activeTool === 'pan' || spaceHeldRef.current
          ? 'cursor-grab active:cursor-grabbing'
          : activeTool === 'eyedropper'
            ? 'cursor-crosshair'
            : activeTool === 'fill'
              ? 'cursor-cell'
              : 'cursor-none'
      }`}
    >
      {/* Subtle studio square grid backdrop */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.045) 1px, transparent 1px)',
          backgroundSize: '24px 24px',
        }}
      />

      {/* Transformed Art Frame + Canvas Artboard */}
      <div
        className={`relative shrink-0 ${
          frameStyle === 'studio'
            ? 'shadow-[0_24px_80px_rgba(0,0,0,0.72)]'
            : frameStyle === 'none'
              ? 'shadow-[0_18px_60px_rgba(0,0,0,0.55)]'
              : frameStyle === 'gallery-mat'
                ? 'bg-[#f3f1ec] p-[64px] ring-[12px] ring-[#1b1d22] shadow-[0_32px_90px_rgba(0,0,0,0.8)]'
                : frameStyle === 'minimal-black'
                  ? 'bg-[#14161a] p-[28px] shadow-[0_32px_90px_rgba(0,0,0,0.85)]'
                  : frameStyle === 'walnut'
                    ? 'bg-gradient-to-br from-[#5a3a26] via-[#3e2618] to-[#543522] p-[42px] ring-2 ring-[#24150c] shadow-[0_32px_90px_rgba(0,0,0,0.85)]'
                    : frameStyle === 'brushed-gold'
                      ? 'bg-gradient-to-br from-[#e3c885] via-[#a8843e] to-[#ebd498] p-[40px] ring-2 ring-[#634918] shadow-[0_32px_90px_rgba(0,0,0,0.85)]'
                      : 'bg-[#f8f7f4] p-[48px] shadow-[0_32px_90px_rgba(0,0,0,0.75)]'
        }`}
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
          outline:
            frameStyle === 'studio'
              ? `${crispBorderPx}px solid rgba(255,255,255,0.42)`
              : frameStyle === 'minimal-black'
                ? `${crispBorderPx}px solid rgba(255,255,255,0.22)`
                : frameStyle === 'editorial-hairline'
                  ? `${crispBorderPx}px solid #2a2d34`
                  : undefined,
        }}
      >
        {/* Inner bevel / border for exhibition frames */}
        {frameStyle === 'editorial-hairline' && (
          <div className="pointer-events-none absolute inset-[16px] border-[1.5px] border-[#2a2d34]" />
        )}
        {frameStyle === 'brushed-gold' && (
          <div className="pointer-events-none absolute inset-[8px] border-2 border-[#fff8dc]/60" />
        )}

        {/* Crisp corner registration marks for default Studio Border */}
        {frameStyle === 'studio' && (
          <>
            <span
              className="pointer-events-none absolute border-l border-t border-white/55"
              style={{
                left: -Math.max(8, 8 / zoom),
                top: -Math.max(8, 8 / zoom),
                width: Math.max(10, 10 / zoom),
                height: Math.max(10, 10 / zoom),
                borderLeftWidth: crispBorderPx,
                borderTopWidth: crispBorderPx,
              }}
            />
            <span
              className="pointer-events-none absolute border-r border-t border-white/55"
              style={{
                right: -Math.max(8, 8 / zoom),
                top: -Math.max(8, 8 / zoom),
                width: Math.max(10, 10 / zoom),
                height: Math.max(10, 10 / zoom),
                borderRightWidth: crispBorderPx,
                borderTopWidth: crispBorderPx,
              }}
            />
            <span
              className="pointer-events-none absolute border-l border-b border-white/55"
              style={{
                left: -Math.max(8, 8 / zoom),
                bottom: -Math.max(8, 8 / zoom),
                width: Math.max(10, 10 / zoom),
                height: Math.max(10, 10 / zoom),
                borderLeftWidth: crispBorderPx,
                borderBottomWidth: crispBorderPx,
              }}
            />
            <span
              className="pointer-events-none absolute border-r border-b border-white/55"
              style={{
                right: -Math.max(8, 8 / zoom),
                bottom: -Math.max(8, 8 / zoom),
                width: Math.max(10, 10 / zoom),
                height: Math.max(10, 10 / zoom),
                borderRightWidth: crispBorderPx,
                borderBottomWidth: crispBorderPx,
              }}
            />
          </>
        )}

        <div
          className={`relative checkerboard ${
            frameStyle === 'gallery-mat'
              ? 'ring-2 ring-[#c9c4b8]'
              : frameStyle === 'walnut'
                ? 'ring-2 ring-[#b59255]'
                : frameStyle === 'brushed-gold'
                  ? 'ring-2 ring-[#634918]'
                  : frameStyle === 'editorial-hairline'
                    ? 'ring-1 ring-[#b8b4ab]'
                    : frameStyle === 'minimal-black'
                      ? 'ring-1 ring-white/15'
                      : ''
          }`}
          style={{ width: config.width, height: config.height }}
        >
          <canvas
            ref={displayCanvasRef}
            width={config.width}
            height={config.height}
            className="block h-full w-full"
            style={{
              imageRendering: zoom >= 2.5 ? 'pixelated' : 'auto',
              backfaceVisibility: 'hidden',
            }}
          />

          {/* Movable Symmetry Guide Axes & Center Handle */}
          {symmetryState.mode !== 'none' && symmetryState.showGuides && (
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full overflow-visible"
              viewBox={`0 0 ${config.width} ${config.height}`}
            >
              {(() => {
                const cx = config.width * symmetryState.x;
                const cy = config.height * symmetryState.y;
                const len = Math.hypot(config.width, config.height);
                const lines: Array<{ x1: number; y1: number; x2: number; y2: number }> = [];
                if (symmetryState.mode === 'horizontal' || symmetryState.mode === 'quad') {
                  lines.push({ x1: cx, y1: 0, x2: cx, y2: config.height });
                }
                if (symmetryState.mode === 'vertical' || symmetryState.mode === 'quad') {
                  lines.push({ x1: 0, y1: cy, x2: config.width, y2: cy });
                }
                if (symmetryState.mode === 'diagonal-a') {
                  lines.push({ x1: cx - len, y1: cy - len, x2: cx + len, y2: cy + len });
                }
                if (symmetryState.mode === 'diagonal-b') {
                  lines.push({ x1: cx - len, y1: cy + len, x2: cx + len, y2: cy - len });
                }
                if (symmetryState.mode === 'radial-6' || symmetryState.mode === 'radial-8') {
                  const n = symmetryState.mode === 'radial-6' ? 6 : 8;
                  for (let i = 0; i < n / 2; i++) {
                    const a = (i * Math.PI * 2) / n;
                    lines.push({
                      x1: cx - Math.cos(a) * len,
                      y1: cy - Math.sin(a) * len,
                      x2: cx + Math.cos(a) * len,
                      y2: cy + Math.sin(a) * len,
                    });
                  }
                }
                return lines.map((ln, idx) => (
                  <line
                    key={idx}
                    x1={ln.x1}
                    y1={ln.y1}
                    x2={ln.x2}
                    y2={ln.y2}
                    stroke="#3ea6ff"
                    strokeOpacity={0.75}
                    strokeWidth={Math.max(1.5, 2 / zoom)}
                    strokeDasharray={`${Math.max(4, 8 / zoom)} ${Math.max(3, 5 / zoom)}`}
                  />
                ));
              })()}
            </svg>
          )}

          {symmetryState.mode !== 'none' && !symmetryState.locked && (
            <button
              type="button"
              aria-label="Drag mirror center"
              title="Drag to move mirror center"
              onPointerDown={(e) => {
                e.stopPropagation();
                e.currentTarget.setPointerCapture(e.pointerId);
                isDraggingSymmetryRef.current = true;
              }}
              onPointerUp={(e) => {
                e.stopPropagation();
                isDraggingSymmetryRef.current = false;
              }}
              style={{
                left: `${symmetryState.x * 100}%`,
                top: `${symmetryState.y * 100}%`,
                width: Math.max(18, 28 / zoom),
                height: Math.max(18, 28 / zoom),
              }}
              className="absolute z-20 flex -translate-x-1/2 -translate-y-1/2 cursor-move items-center justify-center rounded-full bg-[#3ea6ff]/90 text-white shadow-lg ring-2 ring-white/80 touch-none"
            >
              <Move className="h-3/5 w-3/5" />
            </button>
          )}

          {/* Lasso SVG animated marching ants polygon */}
          {lassoPath.length >= 2 && (
            <svg
              className="pointer-events-none absolute inset-0 h-full w-full"
              viewBox={`0 0 ${config.width} ${config.height}`}
            >
              {lassoInverted && lassoClosed && (
                <path
                  d={`M0,0 H${config.width} V${config.height} H0 Z M${lassoPath[0].x},${lassoPath[0].y} ${lassoPath
                    .slice(1)
                    .map((p) => `L${p.x},${p.y}`)
                    .join(' ')} Z`}
                  fillRule="evenodd"
                  fill="rgba(62,166,255,0.16)"
                />
              )}
              <polygon
                points={lassoPath.map((p) => `${p.x},${p.y}`).join(' ')}
                fill={
                  lassoInverted
                    ? 'none'
                    : activeTool === 'lasso-fill'
                      ? `${primaryColor}38`
                      : activeTool === 'lasso-erase'
                        ? 'rgba(239,68,68,0.2)'
                        : 'rgba(62,166,255,0.12)'
                }
                stroke="rgba(0,0,0,0.65)"
                strokeWidth={Math.max(1.5, 2.6 / zoom)}
              />
              <polygon
                points={lassoPath.map((p) => `${p.x},${p.y}`).join(' ')}
                fill="none"
                stroke={activeTool === 'lasso-erase' ? '#f87171' : '#ffffff'}
                strokeWidth={Math.max(1.2, 2.0 / zoom)}
                strokeDasharray={`${Math.max(4, 7 / zoom)} ${Math.max(4, 7 / zoom)}`}
                className="lasso-marching-ants"
              />
            </svg>
          )}
        </div>
      </div>

      {/* Long-tap Eyedropper Loupe Ring */}
      {loupe.visible && (
        <div
          className="pointer-events-none fixed z-50 flex flex-col items-center gap-1 -translate-x-1/2 -translate-y-[125%]"
          style={{ left: loupe.x, top: loupe.y }}
        >
          <div
            className="h-14 w-14 rounded-full border-4 border-white shadow-2xl ring-2 ring-black/50"
            style={{ backgroundColor: loupe.color }}
          />
          <span className="rounded-md bg-black/80 px-2 py-0.5 font-mono text-[10px] font-semibold text-white">
            {loupe.color.toUpperCase()}
          </span>
        </div>
      )}

      {/* Unified Lasso Mode Bar (Select / Fill / Erase) + Selection Actions & Unselect */}
      {(activeTool === 'lasso' ||
        activeTool === 'lasso-fill' ||
        activeTool === 'lasso-erase' ||
        (lassoClosed && lassoPath.length >= 3)) && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-14 left-1/2 z-30 flex max-w-[calc(100vw-24px)] -translate-x-1/2 flex-wrap items-center justify-center gap-1 rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)]/95 p-1.5 shadow-2xl backdrop-blur-md"
        >
          {/* Mode Switcher: Select / Fill / Erase */}
          {onSelectTool && (
            <div className="flex items-center gap-0.5 rounded-lg bg-[var(--color-studio-bg)]/80 p-0.5">
              <button
                type="button"
                onClick={() => onSelectTool('lasso')}
                title="Lasso Select"
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  activeTool === 'lasso'
                    ? 'bg-[var(--color-studio-accent)] text-white shadow'
                    : 'text-[var(--color-studio-muted)] hover:text-white'
                }`}
              >
                <LassoSelectIcon className="h-3.5 w-3.5" />
                Select
              </button>
              <button
                type="button"
                onClick={() => onSelectTool('lasso-fill')}
                title="Lasso Fill"
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  activeTool === 'lasso-fill'
                    ? 'bg-[var(--color-studio-accent)] text-white shadow'
                    : 'text-[var(--color-studio-muted)] hover:text-white'
                }`}
              >
                <LassoFillIcon className="h-3.5 w-3.5" />
                Fill
              </button>
              <button
                type="button"
                onClick={() => onSelectTool('lasso-erase')}
                title="Lasso Erase"
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors ${
                  activeTool === 'lasso-erase'
                    ? 'bg-red-500/80 text-white shadow'
                    : 'text-[var(--color-studio-muted)] hover:text-white'
                }`}
              >
                <LassoEraseIcon className="h-3.5 w-3.5" />
                Erase
              </button>
            </div>
          )}

          {/* Selection Actions when a loop is closed */}
          {lassoClosed && lassoPath.length >= 3 && (
            <>
              <div className="mx-0.5 h-5 w-px bg-[var(--color-studio-border)]" />
              <button
                type="button"
                onClick={() => {
                  applyLassoOperation(lassoPathRef.current, 'fill', lassoInverted);
                  clearLassoSelection(false);
                  onShowToast?.('Filled selection');
                }}
                className="rounded-lg bg-[var(--color-studio-accent)] px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-[var(--color-studio-accent-hover)]"
              >
                Fill
              </button>
              <button
                type="button"
                onClick={() => {
                  applyLassoOperation(lassoPathRef.current, 'erase', lassoInverted);
                  clearLassoSelection(false);
                  onShowToast?.('Erased selection');
                }}
                className="rounded-lg bg-red-500/20 px-2.5 py-1 text-[11px] font-semibold text-red-300 hover:bg-red-500/30"
              >
                Erase
              </button>
              <button
                type="button"
                onClick={() => setLassoInverted((v) => !v)}
                className={`rounded-lg px-2 py-1 text-[11px] font-medium transition-colors ${
                  lassoInverted
                    ? 'bg-sky-500/25 text-sky-300 ring-1 ring-sky-400/50'
                    : 'text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]'
                }`}
              >
                {lassoInverted ? 'Inverted' : 'Invert'}
              </button>
              <button
                type="button"
                onClick={() => clearLassoSelection(true)}
                className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-white/20"
              >
                Unselect
              </button>
            </>
          )}

          {/* Always allow exiting Lasso tool cleanly back to Brush */}
          <button
            type="button"
            title={lassoClosed ? 'Deselect & Exit Lasso' : 'Exit Lasso Tool'}
            aria-label="Exit Lasso Tool"
            onClick={() => {
              clearLassoSelection(false);
              onSelectTool?.('brush');
              onShowToast?.('Brush tool');
            }}
            className="flex h-7 w-7 items-center justify-center rounded-lg text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {/* Live Brush Ring Cursor (updated directly via ref for zero React overhead) */}
      <div
        ref={cursorElRef}
        className="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/85 mix-blend-difference"
        style={{
          opacity: 0,
          width: ringPx,
          height: ringPx,
        }}
      >
        <div className="absolute left-1/2 top-1/2 h-0.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white" />
      </div>

      {/* Active Brush Readout (bottom-left) */}
      <div className="pointer-events-none absolute bottom-3 left-3 flex items-center gap-2 rounded-md bg-[var(--color-studio-panel)]/90 px-2.5 py-1 text-[11px] text-[var(--color-studio-muted)] ring-1 ring-[var(--color-studio-border)] backdrop-blur-sm max-w-[55%]">
        <span className="truncate font-medium text-[var(--color-studio-text)]">
          {activeTool === 'eraser'
            ? 'Eraser'
            : activeTool === 'smudge'
              ? 'Blend'
              : activeTool === 'fill'
                ? 'Fill Bucket'
                : activeTool === 'lasso'
                  ? 'Lasso Select'
                  : activeTool === 'lasso-fill'
                    ? 'Lasso Fill'
                    : activeTool === 'lasso-erase'
                      ? 'Lasso Erase'
                      : activeTool === 'eyedropper'
                        ? 'Eyedropper'
                        : activeTool === 'pan'
                          ? 'Pan'
                          : activeBrush.name}
        </span>
        <span className="hidden sm:inline font-mono text-[10px] tabular-nums text-[var(--color-studio-dim)]">
          {Math.round(brushSize)}px · {config.width}×{config.height}
        </span>
      </div>

      {/* Auto-hiding Zoom Controls (bottom-right) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
        onMouseEnter={() => setZoomBarVisible(true)}
        onMouseLeave={() => showZoomBarBriefly()}
        className={`absolute bottom-3 right-3 z-30 flex items-center gap-0.5 rounded-md bg-[var(--color-studio-panel)]/95 p-1 ring-1 ring-[var(--color-studio-border-strong)] shadow-lg cursor-default transition-opacity duration-300 ${
          zoomBarVisible ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            onZoomChange(Math.max(0.15, zoom / 1.2));
            showZoomBarBriefly();
          }}
          title="Zoom Out"
          aria-label="Zoom out"
          className="flex h-7 w-7 items-center justify-center rounded text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            onFitView();
            showZoomBarBriefly();
          }}
          title="Fit Frame to Viewport (0)"
          className="min-w-[46px] rounded px-1.5 py-1 font-mono text-[11px] tabular-nums text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)] whitespace-nowrap"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => {
            onZoomChange(Math.min(6, zoom * 1.2));
            showZoomBarBriefly();
          }}
          title="Zoom In"
          aria-label="Zoom in"
          className="flex h-7 w-7 items-center justify-center rounded text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => {
            onFitView();
            showZoomBarBriefly();
          }}
          title="Fit to Screen"
          aria-label="Fit to screen"
          className="flex h-7 w-7 items-center justify-center rounded text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
        >
          <Maximize2 className="h-3.5 w-3.5" />
        </button>
      </div>
    </main>
  );
}
