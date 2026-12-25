import React, { useCallback, useEffect, useRef } from 'react';
import { Maximize2, Minus, Plus } from 'lucide-react';
import { BrushStrokeSession } from '../engine/brushEngine';
import { hexToRgb, rgbToHex } from '../data/palettes';
import {
  ArtFrameStyle,
  BrushPreset,
  CanvasConfig,
  LayerMeta,
  SymmetryMode,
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
  symmetry: SymmetryMode;
  frameStyle: ArtFrameStyle;
  zoom: number;
  pan: { x: number; y: number };
  onPanChange: (next: { x: number; y: number }) => void;
  onZoomChange: (next: number) => void;
  onFitView: () => void;
  onPickColor: (hex: string) => void;
  onCommitStroke: (layerId: string) => void;
  onBeforeStroke: (layerId: string) => void;
}

function floodFillCanvas(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  startX: number,
  startY: number,
  fillHex: string,
  tolerance = 28
) {
  const x0 = Math.floor(startX);
  const y0 = Math.floor(startY);
  if (x0 < 0 || y0 < 0 || x0 >= width || y0 >= height) return;

  const img = ctx.getImageData(0, 0, width, height);
  const data = img.data;
  const targetIdx = (y0 * width + x0) * 4;
  const tr = data[targetIdx];
  const tg = data[targetIdx + 1];
  const tb = data[targetIdx + 2];
  const ta = data[targetIdx + 3];

  const fill = hexToRgb(fillHex);
  if (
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
    const dr = Math.abs(data[idx] - tr);
    const dg = Math.abs(data[idx + 1] - tg);
    const db = Math.abs(data[idx + 2] - tb);
    const da = Math.abs(data[idx + 3] - ta);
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
  symmetry,
  frameStyle,
  zoom,
  pan,
  onPanChange,
  onZoomChange,
  onFitView,
  onPickColor,
  onCommitStroke,
  onBeforeStroke,
}: CanvasWorkspaceProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const displayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sessionRef = useRef<BrushStrokeSession | null>(null);
  const isDrawingRef = useRef(false);
  const isPanningRef = useRef(false);
  const panStartRef = useRef<{ x: number; y: number; origX: number; origY: number } | null>(null);
  const spaceHeldRef = useRef(false);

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

  // Composite all visible layers onto the display canvas
  const composite = useCallback(() => {
    const canvas = displayCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, config.width, config.height);
    if (!config.transparentBackground) {
      ctx.fillStyle = config.backgroundColor;
      ctx.fillRect(0, 0, config.width, config.height);
    }

    for (const layer of layers) {
      if (!layer.visible) continue;
      const src = layerCanvasesRef.current.get(layer.id);
      if (!src) continue;
      const needsState = layer.opacity !== 100 || layer.blendMode !== 'normal';
      if (needsState) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity / 100));
        ctx.globalCompositeOperation =
          layer.blendMode === 'normal' ? 'source-over' : layer.blendMode;
        ctx.drawImage(src, 0, 0);
        ctx.restore();
      } else {
        ctx.drawImage(src, 0, 0);
      }
    }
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
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onZoomChange, onPanChange]);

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

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    activeTouchesRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    // Two-finger pinch zoom / pan start
    if (e.pointerType === 'touch' && activeTouchesRef.current.size === 2) {
      if (isDrawingRef.current) {
        sessionRef.current?.end();
        sessionRef.current = null;
        isDrawingRef.current = false;
      }
      const pts = Array.from(activeTouchesRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        dist: Math.max(10, dist),
        zoom: zoomRef.current,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        panX: panRef.current.x,
        panY: panRef.current.y,
      };
      return;
    }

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

    if (activeTool === 'eyedropper') {
      const display = displayCanvasRef.current;
      if (!display) return;
      const ix = Math.max(0, Math.min(config.width - 1, Math.floor(pt.x)));
      const iy = Math.max(0, Math.min(config.height - 1, Math.floor(pt.y)));
      const s = document.createElement('canvas');
      s.width = 1;
      s.height = 1;
      const sctx = s.getContext('2d', { willReadFrequently: true });
      if (!sctx) return;
      sctx.drawImage(display, ix, iy, 1, 1, 0, 0, 1, 1);
      const data = sctx.getImageData(0, 0, 1, 1).data;
      if (data[3] > 0) {
        onPickColor(rgbToHex(data[0], data[1], data[2]));
      }
      return;
    }

    const activeMeta = layers.find((l) => l.id === activeLayerId);
    const layerCanvas = layerCanvasesRef.current.get(activeLayerId);
    if (!activeMeta || !layerCanvas || activeMeta.locked || !activeMeta.visible) return;
    const ctx = layerCanvas.getContext('2d');
    if (!ctx) return;

    if (activeTool === 'fill') {
      onBeforeStroke(activeLayerId);
      floodFillCanvas(ctx, config.width, config.height, pt.x, pt.y, primaryColor);
      composite();
      onCommitStroke(activeLayerId);
      return;
    }

    // Brush / Eraser / Smudge stroke
    e.currentTarget.setPointerCapture(e.pointerId);
    onBeforeStroke(activeLayerId);
    isDrawingRef.current = true;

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
      symmetry,
      sizeOverride: brushSize,
      opacityOverride: brushOpacity,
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

    // Active two-finger pinch zoom & pan
    if (pinchStartRef.current && activeTouchesRef.current.size >= 2) {
      const pts = Array.from(activeTouchesRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const start = pinchStartRef.current;
      const nextZoom = Math.max(0.15, Math.min(6, start.zoom * (dist / start.dist)));
      onZoomChange(nextZoom);
      onPanChange({
        x: start.panX + (midX - start.midX),
        y: start.panY + (midY - start.midY),
      });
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
    activeTouchesRef.current.delete(e.pointerId);
    if (activeTouchesRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (isPanningRef.current) {
      isPanningRef.current = false;
      panStartRef.current = null;
      return;
    }
    if (isDrawingRef.current) {
      sessionRef.current?.end();
      sessionRef.current = null;
      isDrawingRef.current = false;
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
          />

          {/* Symmetry Guide Axes */}
          {(symmetry === 'horizontal' || symmetry === 'quad') && (
            <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-[var(--color-studio-accent)]/60" />
          )}
          {(symmetry === 'vertical' || symmetry === 'quad') && (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-[var(--color-studio-accent)]/60" />
          )}
        </div>
      </div>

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

      {/* Always-visible Zoom Controls (bottom-right) */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        onPointerMove={(e) => e.stopPropagation()}
        className="absolute bottom-3 right-3 z-30 flex items-center gap-0.5 rounded-md bg-[var(--color-studio-panel)]/95 p-1 ring-1 ring-[var(--color-studio-border-strong)] shadow-lg cursor-default"
      >
        <button
          type="button"
          onClick={() => onZoomChange(Math.max(0.15, zoom / 1.2))}
          title="Zoom Out"
          aria-label="Zoom out"
          className="flex h-7 w-7 items-center justify-center rounded text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
        >
          <Minus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onFitView}
          title="Fit Frame to Viewport (0)"
          className="min-w-[46px] rounded px-1.5 py-1 font-mono text-[11px] tabular-nums text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)] whitespace-nowrap"
        >
          {Math.round(zoom * 100)}%
        </button>
        <button
          type="button"
          onClick={() => onZoomChange(Math.min(6, zoom * 1.2))}
          title="Zoom In"
          aria-label="Zoom in"
          className="flex h-7 w-7 items-center justify-center rounded text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
        >
          <Plus className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onFitView}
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
