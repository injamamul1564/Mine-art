import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FlipHorizontal2,
  Frame,
  Hand,
  Home,
  Image as ImageIcon,
  Lock,
  Maximize2,
  PaintBucket,
  Plus,
  QrCode,
  RotateCcw,
  SlidersHorizontal,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { BUILT_IN_BRUSHES, DEFAULT_BRUSH_ID, cloneBrushSettings, createBaseSettings } from './data/brushCatalog';
import { BUILT_IN_PALETTES } from './data/palettes';
import { TopBar } from './components/TopBar';
import { ToolRail } from './components/ToolRail';
import { BrushLibraryPanel } from './components/BrushLibraryPanel';
import { CanvasWorkspace } from './components/CanvasWorkspace';
import { LayersPanel } from './components/LayersPanel';
import { ColorsPanel } from './components/ColorsPanel';
import { BrushStudioModal } from './components/BrushStudioModal';
import { NewCanvasModal } from './components/NewCanvasModal';
import { FrameModal } from './components/FrameModal';
import { GalleryHome } from './components/GalleryHome';
import { QrImportModal } from './components/QrImportModal';
import { ReferenceWindow } from './components/ReferenceWindow';
import { LassoEraseIcon, LassoFillIcon, LassoSelectIcon } from './components/ToolIcons';
import { ART_FRAMES, renderFramedExport } from './engine/frameRenderer';
import { drawLayerWithBlendMode } from './engine/blendModes';
import {
  deleteArtworkFromMemory,
  loadArtworkFromMemory,
  loadGalleryIndex,
  saveArtworkToMemory,
  saveGalleryIndex,
} from './engine/storage';
import {
  ArtFrameStyle,
  BrushBlendMode,
  BrushPreset,
  BrushRenderingMode,
  CanvasConfig,
  ColorPalette,
  EyedropperSettings,
  GalleryArtwork,
  LayerMeta,
  ShapeStabilizerSettings,
  SmudgeSettings,
  SymmetryMode,
  SymmetryState,
  ToolType,
} from './types/paint';

const STORAGE_KEYS = {
  brushes: 'procraft_brush_custom_v2',
  favorites: 'procraft_brush_favs_v2',
  palettes: 'atelier_brush_palettes_v1',
  recentColors: 'atelier_brush_recent_v1',
  gallery: 'atelier_gallery_v1',
};

interface HistoryEntry {
  layerId: string;
  before: HTMLCanvasElement;
  after: HTMLCanvasElement;
}

function createLayerCanvas(width: number, height: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  return c;
}

function cloneCanvas(src: HTMLCanvasElement): HTMLCanvasElement {
  const copy = createLayerCanvas(src.width, src.height);
  const ctx = copy.getContext('2d');
  if (ctx) {
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(src, 0, 0);
    ctx.restore();
  }
  return copy;
}

function renderThumbnail(canvas: HTMLCanvasElement): string {
  const thumb = document.createElement('canvas');
  thumb.width = 88;
  thumb.height = 66;
  const ctx = thumb.getContext('2d');
  if (!ctx) return '';
  const scale = Math.min(thumb.width / canvas.width, thumb.height / canvas.height);
  const dw = canvas.width * scale;
  const dh = canvas.height * scale;
  ctx.drawImage(canvas, (thumb.width - dw) / 2, (thumb.height - dh) / 2, dw, dh);
  return thumb.toDataURL('image/png');
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  // Brushes state (built-in overrides + custom brushes persisted)
  const [brushes, setBrushes] = useState<BrushPreset[]>(() => {
    const saved = loadJson<Record<string, BrushPreset>>(STORAGE_KEYS.brushes, {});
    const mergedBuiltIns = BUILT_IN_BRUSHES.map((b) =>
      saved[b.id] ? { ...b, ...saved[b.id], settings: cloneBrushSettings(saved[b.id].settings) } : b
    );
    const customList = Object.values(saved).filter((b) => b.source === 'custom');
    return [...mergedBuiltIns, ...customList];
  });

  const [favorites, setFavorites] = useState<string[]>(() =>
    loadJson<string[]>(
      STORAGE_KEYS.favorites,
      BUILT_IN_BRUSHES.filter((b) =>
        ['basics', 'pencils', 'inks', 'watercolors', 'oils'].includes(b.categoryId)
      )
        .slice(0, 6)
        .map((b) => b.id)
    )
  );

  const [customPalettes, setCustomPalettes] = useState<ColorPalette[]>(() =>
    loadJson<ColorPalette[]>(STORAGE_KEYS.palettes, [])
  );

  const [recentColors, setRecentColors] = useState<string[]>(() =>
    loadJson<string[]>(STORAGE_KEYS.recentColors, [
      '#1f4e5f',
      '#b84737',
      '#d9a959',
      '#5f9387',
      '#35496e',
      '#141619',
    ])
  );

  const [canvasConfig, setCanvasConfig] = useState<CanvasConfig>({
    width: 1200,
    height: 900,
    backgroundColor: '#ffffff',
    transparentBackground: false,
  });

  // Layers metadata + offscreen canvas pool
  const initialLayerId = 'layer-1';
  const layerCanvasesRef = useRef<Map<string, HTMLCanvasElement>>(new Map());
  if (!layerCanvasesRef.current.has(initialLayerId)) {
    layerCanvasesRef.current.set(initialLayerId, createLayerCanvas(1200, 900));
  }

  const [layers, setLayers] = useState<LayerMeta[]>([
    {
      id: initialLayerId,
      name: 'Layer 1',
      visible: true,
      opacity: 100,
      blendMode: 'normal',
      alphaLock: false,
      locked: false,
    },
  ]);
  const [activeLayerId, setActiveLayerId] = useState<string>(initialLayerId);
  const [compositeTrigger, setCompositeTrigger] = useState(0);

  // History stack (GPU-backed offscreen canvas snapshots, zero CPU getImageData stall)
  const pendingBeforeRef = useRef<{ layerId: string; snapshot: HTMLCanvasElement } | null>(null);
  const undoStackRef = useRef<HistoryEntry[]>([]);
  const redoStackRef = useRef<HistoryEntry[]>([]);
  const [historyCounts, setHistoryCounts] = useState({ undo: 0, redo: 0 });

  // Active tool & brush state
  const [activeTool, setActiveTool] = useState<ToolType>('brush');
  const [activeBrushId, setActiveBrushId] = useState<string>(DEFAULT_BRUSH_ID);
  const [brushSize, setBrushSize] = useState<number>(11);
  const [brushOpacity, setBrushOpacity] = useState<number>(100);
  const [primaryColor, setPrimaryColor] = useState<string>('#1f4e5f');
  const [secondaryColor, setSecondaryColor] = useState<string>('#d9a959');
  const [activeColorSlot, setActiveColorSlot] = useState<'primary' | 'secondary'>('primary');
  const [symmetryState, setSymmetryState] = useState<SymmetryState>({
    mode: 'none',
    x: 0.5,
    y: 0.5,
    locked: false,
    showGuides: true,
  });

  const [smudgeSettings, setSmudgeSettings] = useState<SmudgeSettings>({
    strength: 70,
    pull: 72,
    dilution: 18,
    blur: 45,
    charge: 8,
    brushMix: 65,
  });

  const [eyedropperSettings, setEyedropperSettings] = useState<EyedropperSettings>({
    longTapEnabled: true,
    delayMs: 420,
    sampleSource: 'composite',
    autoReturnToBrush: true,
  });

  const [shapeStabilizer, setShapeStabilizer] = useState<ShapeStabilizerSettings>({
    enabled: false,
    globalStabilizer: 45,
    snapEnabled: true,
    holdDelayMs: 450,
  });

  // View mode: 'gallery' (1st pic with blue +) -> NewCanvasModal (2nd pic) -> 'editor'
  const [appView, setAppView] = useState<'gallery' | 'editor'>('gallery');
  const [gallery, setGallery] = useState<GalleryArtwork[]>(() =>
    loadJson<GalleryArtwork[]>(STORAGE_KEYS.gallery, [
      {
        id: 'art-welcome',
        title: 'Untitled Canvas',
        date: new Date().toISOString().slice(0, 10),
        width: 1080,
        height: 1440,
        thumbnail: '',
        backgroundColor: '#ffffff',
        transparentBackground: false,
      },
    ])
  );
  const [activeArtworkId, setActiveArtworkId] = useState<string>('art-welcome');

  // Viewport transform
  const [zoom, setZoom] = useState<number>(0.72);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Floating popovers (tap icon to open, tap again or tap outside to close)
  type PopoverType = 'none' | 'brushes' | 'colors' | 'layers' | 'tools' | 'smudge' | 'settings';
  const [activePopover, setActivePopover] = useState<PopoverType>('none');
  const [frameStyle, setFrameStyle] = useState<ArtFrameStyle>('studio');
  const [showFrameModal, setShowFrameModal] = useState(false);
  const [studioBrushId, setStudioBrushId] = useState<string | null>(null);
  const [showNewCanvas, setShowNewCanvas] = useState(false);
  const [showQrImport, setShowQrImport] = useState(false);
  const [showReference, setShowReference] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const autoSaveTimerRef = useRef<number | null>(null);
  const hasHydratedArtworkRef = useRef(false);
  const [toast, setToast] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 1500);
  }, []);

  // Restore higher-capacity gallery index from IndexedDB if available
  useEffect(() => {
    loadGalleryIndex().then((stored) => {
      if (stored && stored.length > 0) {
        setGallery(stored);
      }
    });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.gallery, JSON.stringify(gallery));
    } catch {
      // ignore quota
    }
    void saveGalleryIndex(gallery);
  }, [gallery]);

  const activeBrush = useMemo(
    () => brushes.find((b) => b.id === activeBrushId) ?? brushes[0],
    [brushes, activeBrushId]
  );

  const allPalettes = useMemo(
    () => [...BUILT_IN_PALETTES, ...customPalettes],
    [customPalettes]
  );

  // Persist customized brushes, favorites, palettes, recent colors
  const persistBrushes = useCallback((next: BrushPreset[]) => {
    const saved: Record<string, BrushPreset> = {};
    for (const b of next) {
      if (b.source === 'custom') {
        saved[b.id] = b;
      } else {
        const orig = BUILT_IN_BRUSHES.find((o) => o.id === b.id);
        if (orig && (orig.name !== b.name || JSON.stringify(orig.settings) !== JSON.stringify(b.settings))) {
          saved[b.id] = b;
        }
      }
    }
    try {
      localStorage.setItem(STORAGE_KEYS.brushes, JSON.stringify(saved));
    } catch {
      // ignore quota errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.favorites, JSON.stringify(favorites));
    } catch {
      // ignore
    }
  }, [favorites]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.palettes, JSON.stringify(customPalettes));
    } catch {
      // ignore
    }
  }, [customPalettes]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.recentColors, JSON.stringify(recentColors));
    } catch {
      // ignore
    }
  }, [recentColors]);

  const computeFitZoom = useCallback(
    (w: number, h: number, frame: ArtFrameStyle = frameStyle) => {
      const pad = ART_FRAMES.find((f) => f.id === frame)?.padding ?? 0;
      const availW = Math.max(220, window.innerWidth - 48 - 40);
      const availH = Math.max(220, window.innerHeight - 48 - 40);
      return Math.max(
        0.18,
        Math.min(1.5, Math.min(availW / (w + pad * 2), availH / (h + pad * 2)))
      );
    },
    [frameStyle]
  );

  const fitView = useCallback(() => {
    setZoom(computeFitZoom(canvasConfig.width, canvasConfig.height));
    setPan({ x: 0, y: 0 });
  }, [computeFitZoom, canvasConfig.width, canvasConfig.height]);

  // Initial fit on mount
  useEffect(() => {
    setZoom(computeFitZoom(canvasConfig.width, canvasConfig.height));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const thumbTimerRef = useRef<number | null>(null);
  const refreshLayerThumbnail = useCallback((layerId: string) => {
    if (thumbTimerRef.current !== null) window.clearTimeout(thumbTimerRef.current);
    thumbTimerRef.current = window.setTimeout(() => {
      thumbTimerRef.current = null;
      const c = layerCanvasesRef.current.get(layerId);
      if (!c) return;
      const url = renderThumbnail(c);
      setLayers((prev) => prev.map((l) => (l.id === layerId ? { ...l, thumbnail: url } : l)));
    }, 120);
  }, []);

  const handleBeforeStroke = useCallback((layerId: string) => {
    const c = layerCanvasesRef.current.get(layerId);
    if (!c) return;
    pendingBeforeRef.current = {
      layerId,
      snapshot: cloneCanvas(c),
    };
  }, []);

  const handleCommitStroke = useCallback(
    (layerId: string) => {
      const c = layerCanvasesRef.current.get(layerId);
      const pending = pendingBeforeRef.current;
      if (c && pending && pending.layerId === layerId) {
        const after = cloneCanvas(c);
        undoStackRef.current.push({ layerId, before: pending.snapshot, after });
        if (undoStackRef.current.length > 20) undoStackRef.current.shift();
        redoStackRef.current = [];
        setHistoryCounts({ undo: undoStackRef.current.length, redo: 0 });
      }
      pendingBeforeRef.current = null;
      refreshLayerThumbnail(layerId);
      setCompositeTrigger((v) => v + 1);
    },
    [refreshLayerThumbnail]
  );

  const handleCancelStroke = useCallback(
    (layerId: string) => {
      const c = layerCanvasesRef.current.get(layerId);
      const pending = pendingBeforeRef.current;
      if (c && pending && pending.layerId === layerId) {
        const ctx = c.getContext('2d');
        if (ctx) {
          ctx.save();
          ctx.globalAlpha = 1;
          ctx.globalCompositeOperation = 'source-over';
          ctx.clearRect(0, 0, c.width, c.height);
          ctx.drawImage(pending.snapshot, 0, 0);
          ctx.restore();
        }
      }
      pendingBeforeRef.current = null;
      setCompositeTrigger((v) => v + 1);
    },
    []
  );

  const handleUndo = useCallback(() => {
    const entry = undoStackRef.current.pop();
    if (!entry) return;
    const c = layerCanvasesRef.current.get(entry.layerId);
    if (c) {
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(entry.before, 0, 0);
        ctx.restore();
      }
      refreshLayerThumbnail(entry.layerId);
    }
    redoStackRef.current.push(entry);
    setHistoryCounts({ undo: undoStackRef.current.length, redo: redoStackRef.current.length });
    setCompositeTrigger((v) => v + 1);
  }, [refreshLayerThumbnail]);

  const handleRedo = useCallback(() => {
    const entry = redoStackRef.current.pop();
    if (!entry) return;
    const c = layerCanvasesRef.current.get(entry.layerId);
    if (c) {
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.save();
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(entry.after, 0, 0);
        ctx.restore();
      }
      refreshLayerThumbnail(entry.layerId);
    }
    undoStackRef.current.push(entry);
    setHistoryCounts({ undo: undoStackRef.current.length, redo: redoStackRef.current.length });
    setCompositeTrigger((v) => v + 1);
  }, [refreshLayerThumbnail]);

  const handleSelectBrush = useCallback(
    (id: string) => {
      const found = brushes.find((b) => b.id === id);
      if (!found) return;
      setActiveBrushId(id);
      setBrushSize(found.settings.line.size);
      setBrushOpacity(found.settings.line.opacity);
      setActiveTool(found.settings.properties.isEraser ? 'eraser' : 'brush');
    },
    [brushes]
  );

  const handleChangePrimary = useCallback((hex: string, recordRecent = true) => {
    setPrimaryColor(hex);
    if (recordRecent) {
      setRecentColors((prev) => {
        const lower = hex.toLowerCase();
        return [lower, ...prev.filter((c) => c.toLowerCase() !== lower)].slice(0, 16);
      });
    }
  }, []);

  const handleChangeSecondary = useCallback((hex: string, recordRecent = true) => {
    setSecondaryColor(hex);
    if (recordRecent) {
      setRecentColors((prev) => {
        const lower = hex.toLowerCase();
        return [lower, ...prev.filter((c) => c.toLowerCase() !== lower)].slice(0, 16);
      });
    }
  }, []);

  const handleSwapColors = useCallback(() => {
    const prevPrimary = primaryColor;
    const prevSecondary = secondaryColor;
    setPrimaryColor(prevSecondary);
    setSecondaryColor(prevPrimary);
  }, [primaryColor, secondaryColor]);

  // Layer actions
  const handleAddLayer = () => {
    const id = `layer-${Date.now()}`;
    layerCanvasesRef.current.set(id, createLayerCanvas(canvasConfig.width, canvasConfig.height));
    setLayers((prev) => [
      ...prev,
      {
        id,
        name: `Layer ${prev.length + 1}`,
        visible: true,
        opacity: 100,
        blendMode: 'normal',
        alphaLock: false,
        locked: false,
      },
    ]);
    setActiveLayerId(id);
    setCompositeTrigger((v) => v + 1);
  };

  const handleDuplicateLayer = (id: string) => {
    const meta = layers.find((l) => l.id === id);
    const src = layerCanvasesRef.current.get(id);
    if (!meta || !src) return;
    const newId = `layer-${Date.now()}`;
    const copy = createLayerCanvas(canvasConfig.width, canvasConfig.height);
    copy.getContext('2d')?.drawImage(src, 0, 0);
    layerCanvasesRef.current.set(newId, copy);
    const idx = layers.findIndex((l) => l.id === id);
    const newMeta: LayerMeta = {
      ...meta,
      id: newId,
      name: `${meta.name} copy`,
      thumbnail: renderThumbnail(copy),
    };
    setLayers((prev) => [...prev.slice(0, idx + 1), newMeta, ...prev.slice(idx + 1)]);
    setActiveLayerId(newId);
    setCompositeTrigger((v) => v + 1);
  };

  const handleDeleteLayer = (id: string) => {
    if (layers.length <= 1) return;
    layerCanvasesRef.current.delete(id);
    setLayers((prev) => {
      const next = prev.filter((l) => l.id !== id);
      if (activeLayerId === id) {
        setActiveLayerId(next[next.length - 1].id);
      }
      return next;
    });
    setCompositeTrigger((v) => v + 1);
  };

  const handleMergeDown = (id: string) => {
    const idx = layers.findIndex((l) => l.id === id);
    if (idx <= 0) return;
    const top = layers[idx];
    const bottom = layers[idx - 1];
    const topC = layerCanvasesRef.current.get(top.id);
    const botC = layerCanvasesRef.current.get(bottom.id);
    if (!topC || !botC) return;

    const ctx = botC.getContext('2d');
    if (ctx) {
      drawLayerWithBlendMode(ctx, topC, top.opacity / 100, top.blendMode);
    }
    layerCanvasesRef.current.delete(top.id);
    const thumb = renderThumbnail(botC);
    setLayers((prev) =>
      prev
        .filter((l) => l.id !== top.id)
        .map((l) => (l.id === bottom.id ? { ...l, thumbnail: thumb } : l))
    );
    setActiveLayerId(bottom.id);
    setCompositeTrigger((v) => v + 1);
  };

  const handleMoveLayer = (id: string, dir: 'up' | 'down') => {
    const idx = layers.findIndex((l) => l.id === id);
    if (idx === -1) return;
    const target = dir === 'up' ? idx + 1 : idx - 1;
    if (target < 0 || target >= layers.length) return;
    setLayers((prev) => {
      const next = [...prev];
      const [item] = next.splice(idx, 1);
      next.splice(target, 0, item);
      return next;
    });
    setCompositeTrigger((v) => v + 1);
  };

  const handleReorderLayers = (fromId: string, toId: string) => {
    setLayers((prev) => {
      const fromIdx = prev.findIndex((l) => l.id === fromId);
      const toIdx = prev.findIndex((l) => l.id === toId);
      if (fromIdx === -1 || toIdx === -1) return prev;
      const next = [...prev];
      const [item] = next.splice(fromIdx, 1);
      next.splice(toIdx, 0, item);
      return next;
    });
    setCompositeTrigger((v) => v + 1);
  };

  const handleUpdateLayer = (id: string, patch: Partial<LayerMeta>) => {
    setLayers((prev) => prev.map((l) => (l.id === id ? { ...l, ...patch } : l)));
    setCompositeTrigger((v) => v + 1);
  };

  const handleClearLayer = (layerId: string) => {
    const c = layerCanvasesRef.current.get(layerId);
    if (!c) return;
    handleBeforeStroke(layerId);
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    handleCommitStroke(layerId);
    showToast('Layer cleared');
  };

  const handleClearActiveLayer = () => handleClearLayer(activeLayerId);

  const handleFillLayer = (layerId: string) => {
    const meta = layers.find((l) => l.id === layerId);
    const c = layerCanvasesRef.current.get(layerId);
    if (!meta || !c || meta.locked) return;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    handleBeforeStroke(layerId);
    ctx.save();
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = meta.alphaLock ? 'source-atop' : 'source-over';
    ctx.fillStyle = primaryColor;
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.restore();
    handleCommitStroke(layerId);
    showToast('Layer filled');
  };

  const handleInvertLayer = (layerId: string) => {
    const meta = layers.find((l) => l.id === layerId);
    const c = layerCanvasesRef.current.get(layerId);
    if (!meta || !c || meta.locked) return;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    handleBeforeStroke(layerId);
    const img = ctx.getImageData(0, 0, c.width, c.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      if (d[i + 3] === 0) continue;
      d[i] = 255 - d[i];
      d[i + 1] = 255 - d[i + 1];
      d[i + 2] = 255 - d[i + 2];
    }
    ctx.putImageData(img, 0, 0);
    handleCommitStroke(layerId);
    showToast('Layer inverted');
  };

  const handleFlattenAll = () => {
    if (layers.length <= 1) return;
    const out = createLayerCanvas(canvasConfig.width, canvasConfig.height);
    const ctx = out.getContext('2d')!;
    let i = 0;
    while (i < layers.length) {
      const base = layers[i];
      if (!base.visible) {
        i++;
        while (i < layers.length && layers[i].clippingMask) i++;
        continue;
      }
      const baseSrc = layerCanvasesRef.current.get(base.id);
      if (!baseSrc) {
        i++;
        continue;
      }
      const clipped: LayerMeta[] = [];
      let j = i + 1;
      while (j < layers.length && layers[j].clippingMask) {
        if (layers[j].visible) clipped.push(layers[j]);
        j++;
      }
      if (clipped.length === 0) {
        drawLayerWithBlendMode(ctx, baseSrc, base.opacity / 100, base.blendMode);
      } else {
        const buf = createLayerCanvas(canvasConfig.width, canvasConfig.height);
        const bctx = buf.getContext('2d')!;
        bctx.drawImage(baseSrc, 0, 0);
        for (const cl of clipped) {
          const clSrc = layerCanvasesRef.current.get(cl.id);
          if (!clSrc) continue;
          bctx.save();
          bctx.globalAlpha = cl.opacity / 100;
          bctx.globalCompositeOperation = 'source-atop';
          bctx.drawImage(clSrc, 0, 0);
          bctx.restore();
        }
        drawLayerWithBlendMode(ctx, buf, base.opacity / 100, base.blendMode);
      }
      i = j;
    }
    const newId = `layer-${Date.now()}`;
    layerCanvasesRef.current.clear();
    layerCanvasesRef.current.set(newId, out);
    setLayers([
      {
        id: newId,
        name: 'Flattened Layer',
        visible: true,
        opacity: 100,
        blendMode: 'normal',
        alphaLock: false,
        locked: false,
        thumbnail: renderThumbnail(out),
      },
    ]);
    setActiveLayerId(newId);
    setCompositeTrigger((v) => v + 1);
    showToast('Flattened all layers');
  };

  const handleImportImage = (file: File) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const id = `layer-${Date.now()}`;
      const c = createLayerCanvas(canvasConfig.width, canvasConfig.height);
      const ctx = c.getContext('2d')!;
      const scale = Math.min(canvasConfig.width / img.width, canvasConfig.height / img.height, 1);
      const dw = img.width * scale;
      const dh = img.height * scale;
      ctx.drawImage(img, (canvasConfig.width - dw) / 2, (canvasConfig.height - dh) / 2, dw, dh);
      layerCanvasesRef.current.set(id, c);
      setLayers((prev) => [
        ...prev,
        {
          id,
          name: file.name.replace(/\.[^.]+$/, '') || 'Image Layer',
          visible: true,
          opacity: 100,
          blendMode: 'normal',
          alphaLock: false,
          locked: false,
          thumbnail: renderThumbnail(c),
        },
      ]);
      setActiveLayerId(id);
      setCompositeTrigger((v) => v + 1);
      URL.revokeObjectURL(url);
    };
    img.src = url;
  };

  const compositeToCanvas = useCallback((): HTMLCanvasElement => {
    const out = createLayerCanvas(canvasConfig.width, canvasConfig.height);
    const ctx = out.getContext('2d')!;
    if (!canvasConfig.transparentBackground) {
      ctx.fillStyle = canvasConfig.backgroundColor;
      ctx.fillRect(0, 0, canvasConfig.width, canvasConfig.height);
    }
    let i = 0;
    while (i < layers.length) {
      const base = layers[i];
      if (!base.visible) {
        i++;
        while (i < layers.length && layers[i].clippingMask) i++;
        continue;
      }
      const baseSrc = layerCanvasesRef.current.get(base.id);
      if (!baseSrc) {
        i++;
        continue;
      }
      const clipped: LayerMeta[] = [];
      let j = i + 1;
      while (j < layers.length && layers[j].clippingMask) {
        if (layers[j].visible) clipped.push(layers[j]);
        j++;
      }
      if (clipped.length === 0) {
        drawLayerWithBlendMode(ctx, baseSrc, base.opacity / 100, base.blendMode);
      } else {
        const buf = createLayerCanvas(canvasConfig.width, canvasConfig.height);
        const bctx = buf.getContext('2d')!;
        bctx.drawImage(baseSrc, 0, 0);
        for (const cl of clipped) {
          const clSrc = layerCanvasesRef.current.get(cl.id);
          if (!clSrc) continue;
          bctx.save();
          bctx.globalAlpha = cl.opacity / 100;
          bctx.globalCompositeOperation = 'source-atop';
          bctx.drawImage(clSrc, 0, 0);
          bctx.restore();
        }
        drawLayerWithBlendMode(ctx, buf, base.opacity / 100, base.blendMode);
      }
      i = j;
    }
    return out;
  }, [canvasConfig, layers]);

  const saveGallerySnapshot = useCallback(async () => {
    try {
      setSaveStatus('saving');
      const out = compositeToCanvas();
      const thumb = document.createElement('canvas');
      thumb.width = 240;
      thumb.height = 320;
      const tctx = thumb.getContext('2d');
      if (tctx) {
        tctx.imageSmoothingEnabled = true;
        tctx.imageSmoothingQuality = 'high';
        const scale = Math.min(thumb.width / out.width, thumb.height / out.height);
        const dw = out.width * scale;
        const dh = out.height * scale;
        tctx.drawImage(out, (thumb.width - dw) / 2, (thumb.height - dh) / 2, dw, dh);
      }
      const dataUrl = thumb.toDataURL('image/png', 0.85);
      setGallery((prev) =>
        prev.map((a) =>
          a.id === activeArtworkId
            ? {
                ...a,
                thumbnail: dataUrl,
                width: canvasConfig.width,
                height: canvasConfig.height,
                backgroundColor: canvasConfig.backgroundColor,
                transparentBackground: canvasConfig.transparentBackground,
                date: new Date().toISOString().slice(0, 10),
              }
            : a
        )
      );
      await saveArtworkToMemory(
        activeArtworkId,
        canvasConfig,
        layers,
        activeLayerId,
        layerCanvasesRef.current
      );
    } catch {
      // ignore snapshot errors
    } finally {
      setSaveStatus('saved');
    }
  }, [activeArtworkId, activeLayerId, canvasConfig, compositeToCanvas, layers]);

  // Automatic memory save: debounced after every stroke / layer / background change
  useEffect(() => {
    if (appView !== 'editor' || !hasHydratedArtworkRef.current || compositeTrigger === 0) return;
    setSaveStatus('saving');
    if (autoSaveTimerRef.current !== null) {
      window.clearTimeout(autoSaveTimerRef.current);
    }
    autoSaveTimerRef.current = window.setTimeout(() => {
      autoSaveTimerRef.current = null;
      void saveGallerySnapshot();
    }, 650);
    return () => {
      if (autoSaveTimerRef.current !== null) {
        window.clearTimeout(autoSaveTimerRef.current);
        autoSaveTimerRef.current = null;
      }
    };
  }, [appView, compositeTrigger, saveGallerySnapshot]);

  // Flush save if user closes tab / switches away
  useEffect(() => {
    const onHide = () => {
      if (appView === 'editor' && hasHydratedArtworkRef.current) {
        void saveArtworkToMemory(
          activeArtworkId,
          canvasConfig,
          layers,
          activeLayerId,
          layerCanvasesRef.current
        );
      }
    };
    window.addEventListener('pagehide', onHide);
    window.addEventListener('beforeunload', onHide);
    return () => {
      window.removeEventListener('pagehide', onHide);
      window.removeEventListener('beforeunload', onHide);
    };
  }, [activeArtworkId, activeLayerId, appView, canvasConfig, layers]);

  const handleOpenArtwork = useCallback(
    async (art: GalleryArtwork) => {
      hasHydratedArtworkRef.current = false;
      setActiveArtworkId(art.id);
      const saved = await loadArtworkFromMemory(art.id);
      if (saved) {
        layerCanvasesRef.current = saved.canvases;
        setCanvasConfig(saved.config);
        setLayers(saved.layers);
        setActiveLayerId(saved.activeLayerId);
        setZoom(computeFitZoom(saved.config.width, saved.config.height));
      } else {
        layerCanvasesRef.current.clear();
        const id = `layer-${Date.now()}`;
        layerCanvasesRef.current.set(id, createLayerCanvas(art.width, art.height));
        setCanvasConfig({
          width: art.width,
          height: art.height,
          backgroundColor: art.backgroundColor,
          transparentBackground: art.transparentBackground,
        });
        setLayers([
          {
            id,
            name: 'Layer 1',
            visible: true,
            opacity: 100,
            blendMode: 'normal',
            alphaLock: false,
            locked: false,
          },
        ]);
        setActiveLayerId(id);
        setZoom(computeFitZoom(art.width, art.height));
      }
      undoStackRef.current = [];
      redoStackRef.current = [];
      setHistoryCounts({ undo: 0, redo: 0 });
      setPan({ x: 0, y: 0 });
      setAppView('editor');
      hasHydratedArtworkRef.current = true;
      setCompositeTrigger((v) => v + 1);
    },
    [computeFitZoom]
  );

  const handleImportImageAsCanvas = useCallback(
    (file: File) => {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => {
        hasHydratedArtworkRef.current = false;
        const maxDim = 2048;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(256, Math.round(img.width * scale));
        const h = Math.max(256, Math.round(img.height * scale));
        const nextConfig: CanvasConfig = {
          width: w,
          height: h,
          backgroundColor: '#ffffff',
          transparentBackground: false,
        };
        const layerId = `layer-${Date.now()}`;
        const c = createLayerCanvas(w, h);
        const ctx = c.getContext('2d')!;
        ctx.imageSmoothingEnabled = true;
        ctx.imageSmoothingQuality = 'high';
        ctx.drawImage(img, 0, 0, w, h);

        layerCanvasesRef.current.clear();
        layerCanvasesRef.current.set(layerId, c);
        setCanvasConfig(nextConfig);
        setLayers([
          {
            id: layerId,
            name: file.name.replace(/\.[^.]+$/, '') || 'Image',
            visible: true,
            opacity: 100,
            blendMode: 'normal',
            alphaLock: false,
            locked: false,
            thumbnail: renderThumbnail(c),
          },
        ]);
        setActiveLayerId(layerId);
        undoStackRef.current = [];
        redoStackRef.current = [];
        setHistoryCounts({ undo: 0, redo: 0 });
        setZoom(computeFitZoom(w, h));
        setPan({ x: 0, y: 0 });

        const artId = `art-${Date.now()}`;
        setActiveArtworkId(artId);
        setGallery((prev) => [
          {
            id: artId,
            title: file.name.replace(/\.[^.]+$/, '') || 'Imported Image',
            date: new Date().toISOString().slice(0, 10),
            width: w,
            height: h,
            thumbnail: '',
            backgroundColor: '#ffffff',
            transparentBackground: false,
          },
          ...prev,
        ]);
        setAppView('editor');
        hasHydratedArtworkRef.current = true;
        setCompositeTrigger((v) => v + 1);
        URL.revokeObjectURL(url);
      };
      img.src = url;
    },
    [computeFitZoom]
  );

  const handleCreateNewCanvas = (nextConfig: CanvasConfig, title = 'Untitled Canvas') => {
    hasHydratedArtworkRef.current = true;
    layerCanvasesRef.current.clear();
    const id = `layer-${Date.now()}`;
    layerCanvasesRef.current.set(id, createLayerCanvas(nextConfig.width, nextConfig.height));
    setCanvasConfig(nextConfig);
    setLayers([
      {
        id,
        name: 'Layer 1',
        visible: true,
        opacity: 100,
        blendMode: 'normal',
        alphaLock: false,
        locked: false,
      },
    ]);
    setActiveLayerId(id);
    undoStackRef.current = [];
    redoStackRef.current = [];
    setHistoryCounts({ undo: 0, redo: 0 });
    setZoom(computeFitZoom(nextConfig.width, nextConfig.height));
    setPan({ x: 0, y: 0 });
    const artId = `art-${Date.now()}`;
    setActiveArtworkId(artId);
    setGallery((prev) => [
      {
        id: artId,
        title,
        date: new Date().toISOString().slice(0, 10),
        width: nextConfig.width,
        height: nextConfig.height,
        thumbnail: '',
        backgroundColor: nextConfig.backgroundColor,
        transparentBackground: nextConfig.transparentBackground,
      },
      ...prev,
    ]);
    setAppView('editor');
    setCompositeTrigger((v) => v + 1);
  };

  const handleExportPng = () => {
    const out = compositeToCanvas();
    const framed = renderFramedExport(out, frameStyle);
    const link = document.createElement('a');
    link.download = `atelier-painting-${Date.now()}.png`;
    link.href = framed.toDataURL('image/png');
    link.click();
  };

  const handleImportBrushes = useCallback(
    (imported: BrushPreset[]) => {
      if (imported.length === 0) return;
      setBrushes((prev) => {
        const next = [...prev, ...imported];
        persistBrushes(next);
        return next;
      });
      const first = imported[0];
      setActiveBrushId(first.id);
      setBrushSize(first.settings.line.size);
      setBrushOpacity(first.settings.line.opacity);
      setActiveTool('brush');
      showToast(`Imported ${imported.length} brush${imported.length === 1 ? '' : 'es'}`);
    },
    [persistBrushes, showToast]
  );

  // Brush CRUD
  const handleSaveBrush = (updated: BrushPreset) => {
    setBrushes((prev) => {
      const next = prev.map((b) => (b.id === updated.id ? updated : b));
      persistBrushes(next);
      return next;
    });
    if (updated.id === activeBrushId) {
      setBrushSize(updated.settings.line.size);
      setBrushOpacity(updated.settings.line.opacity);
    }
  };

  const handleDuplicateBrush = (idOrBrush: string | BrushPreset) => {
    const base =
      typeof idOrBrush === 'string'
        ? brushes.find((b) => b.id === idOrBrush)
        : idOrBrush;
    if (!base) return;
    const copy: BrushPreset = {
      ...base,
      id: `custom-${Date.now()}`,
      name: `${base.name} Copy`,
      source: 'custom',
      settings: cloneBrushSettings(base.settings),
    };
    setBrushes((prev) => {
      const next = [...prev, copy];
      persistBrushes(next);
      return next;
    });
    setActiveBrushId(copy.id);
    setBrushSize(copy.settings.line.size);
    setBrushOpacity(copy.settings.line.opacity);
    if (studioBrushId) setStudioBrushId(copy.id);
  };

  const handleCreateNewBrush = (categoryId: string) => {
    const created: BrushPreset = {
      id: `custom-${Date.now()}`,
      name: 'New Brush',
      zhName: '自定义',
      categoryId,
      source: 'custom',
      specSource: 'preset',
      settings: createBaseSettings(),
    };
    setBrushes((prev) => {
      const next = [...prev, created];
      persistBrushes(next);
      return next;
    });
    setActiveBrushId(created.id);
    setBrushSize(created.settings.line.size);
    setBrushOpacity(created.settings.line.opacity);
    setStudioBrushId(created.id);
  };

  const handleDeleteBrush = (id: string) => {
    setBrushes((prev) => {
      const next = prev.filter((b) => b.id !== id);
      persistBrushes(next);
      return next;
    });
    setFavorites((prev) => prev.filter((f) => f !== id));
    if (activeBrushId === id) {
      setActiveBrushId(DEFAULT_BRUSH_ID);
    }
    setStudioBrushId(null);
  };

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (studioBrushId || showNewCanvas || showFrameModal) {
        if (e.key === 'Escape') {
          setStudioBrushId(null);
          setShowNewCanvas(false);
          setShowFrameModal(false);
        }
        return;
      }

      if (e.key === 'Escape' && activePopover !== 'none') {
        setActivePopover('none');
        return;
      }

      const mod = e.metaKey || e.ctrlKey;
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) handleRedo();
        else handleUndo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      switch (e.key.toLowerCase()) {
        case 'b':
          setActiveTool('brush');
          break;
        case 'e':
          setActiveTool('eraser');
          break;
        case 's':
          setActiveTool('smudge');
          break;
        case 'g':
          setActiveTool('fill');
          break;
        case 'i':
          setActiveTool('eyedropper');
          break;
        case 'h':
          setActiveTool('pan');
          break;
        case 'x':
          handleSwapColors();
          break;
        case '[':
          setBrushSize((s) => Math.max(1, s - (s > 20 ? 5 : 2)));
          break;
        case ']':
          setBrushSize((s) => Math.min(160, s + (s >= 20 ? 5 : 2)));
          break;
        case '0':
          fitView();
          break;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleUndo,
    handleRedo,
    handleSwapColors,
    fitView,
    studioBrushId,
    showNewCanvas,
    showFrameModal,
    activePopover,
  ]);

  const studioBrush = studioBrushId ? brushes.find((b) => b.id === studioBrushId) : null;

  const symmetryModes: Array<{ mode: SymmetryMode; label: string }> = [
    { mode: 'none', label: 'Off' },
    { mode: 'horizontal', label: 'Mirror H' },
    { mode: 'vertical', label: 'Mirror V' },
    { mode: 'quad', label: 'Quad' },
    { mode: 'diagonal-a', label: 'Diag ↘' },
    { mode: 'diagonal-b', label: 'Diag ↙' },
    { mode: 'radial-6', label: 'Radial 6' },
    { mode: 'radial-8', label: 'Radial 8' },
  ];

  const cycleSymmetry = () => {
    const idx = symmetryModes.findIndex((m) => m.mode === symmetryState.mode);
    const next = symmetryModes[(idx + 1) % symmetryModes.length];
    setSymmetryState((s) => ({ ...s, mode: next.mode }));
  };

  const symmetryLabel =
    symmetryModes.find((m) => m.mode === symmetryState.mode)?.label ?? 'Off';

  if (appView === 'gallery') {
    return (
      <>
        <GalleryHome
          artworks={gallery}
          onTapPlus={() => setShowNewCanvas(true)}
          onOpenArtwork={(art) => {
            void handleOpenArtwork(art);
          }}
          onDeleteArtwork={(id) => {
            setGallery((prev) => prev.filter((a) => a.id !== id));
            void deleteArtworkFromMemory(id);
          }}
          onOpenQrImport={() => setShowQrImport(true)}
        />

        {showNewCanvas && (
          <NewCanvasModal
            current={canvasConfig}
            onCreate={(cfg, title) => handleCreateNewCanvas(cfg, title)}
            onImportImageAsCanvas={(file) => {
              handleImportImageAsCanvas(file);
            }}
            onOpenQrImport={() => setShowQrImport(true)}
            onClose={() => setShowNewCanvas(false)}
          />
        )}

        {showQrImport && (
          <QrImportModal
            activeBrush={activeBrush}
            onImportBrushes={handleImportBrushes}
            onClose={() => setShowQrImport(false)}
          />
        )}
      </>
    );
  }

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--color-studio-bg)]">
      <TopBar
        canUndo={historyCounts.undo > 0}
        canRedo={historyCounts.redo > 0}
        layersOpen={activePopover === 'layers'}
        settingsOpen={activePopover === 'settings'}
        referenceOpen={showReference}
        saveStatus={saveStatus}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenNewCanvas={() => {
          setActivePopover('none');
          setShowNewCanvas(true);
        }}
        onToggleReference={() => setShowReference((v) => !v)}
        onToggleLayers={() => setActivePopover((p) => (p === 'layers' ? 'none' : 'layers'))}
        onToggleSettings={() => setActivePopover((p) => (p === 'settings' ? 'none' : 'settings'))}
      />

      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <ToolRail
          activeTool={activeTool}
          brushesOpen={activePopover === 'brushes'}
          colorsOpen={activePopover === 'colors'}
          toolsOpen={activePopover === 'tools'}
          smudgeOpen={activePopover === 'smudge'}
          brushSize={brushSize}
          brushOpacity={brushOpacity}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          activeColorSlot={activeColorSlot}
          onTapBrush={() => {
            if (activePopover === 'brushes') {
              setActivePopover('none');
            } else {
              setActiveTool('brush');
              setActivePopover('brushes');
            }
          }}
          onTapSmudge={() => {
            if (activePopover === 'smudge') {
              setActivePopover('none');
            } else if (activeTool === 'smudge') {
              setActivePopover('smudge');
            } else {
              setActiveTool('smudge');
              setActivePopover('none');
            }
          }}
          onSelectTool={(tool) => {
            setActiveTool(tool);
            setActivePopover('none');
          }}
          onTapColors={() => setActivePopover((p) => (p === 'colors' ? 'none' : 'colors'))}
          onSwapColors={handleSwapColors}
          onTapToolsGrid={() => setActivePopover((p) => (p === 'tools' ? 'none' : 'tools'))}
          onSizeChange={setBrushSize}
          onOpacityChange={setBrushOpacity}
        />

        {/* Click-outside dismiss layer */}
        {activePopover !== 'none' && (
          <div
            onClick={() => setActivePopover('none')}
            aria-hidden="true"
            className="absolute inset-0 z-20 bg-black/15"
          />
        )}

        {/* Smudge & Render Brush Settings Popover */}
        {activePopover === 'smudge' && (
          <div className="absolute left-14 top-14 z-30 flex max-h-[calc(100vh-80px)] w-[272px] max-w-[calc(100vw-64px)] flex-col gap-3 overflow-y-auto rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] p-3.5 shadow-2xl">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[var(--color-studio-text)]">
                Render &amp; Blend Settings
              </span>
              <button
                type="button"
                onClick={() => setActivePopover('none')}
                className="rounded p-0.5 text-[var(--color-studio-muted)] hover:text-white"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Active Brush Render Controls */}
            <div className="flex flex-col gap-2 rounded-lg bg-[var(--color-studio-bg)]/60 p-2.5">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-[var(--color-studio-text)] truncate max-w-[130px]">
                  {activeBrush.name}
                </span>
                <select
                  value={activeBrush.settings.render.blendMode}
                  onChange={(e) =>
                    handleSaveBrush({
                      ...activeBrush,
                      settings: {
                        ...activeBrush.settings,
                        render: {
                          ...activeBrush.settings.render,
                          blendMode: e.target.value as BrushBlendMode,
                        },
                      },
                    })
                  }
                  aria-label="Brush blend mode"
                  className="rounded bg-[var(--color-studio-surface)] px-1.5 py-0.5 text-[10px] text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)]"
                >
                  {(['normal', 'multiply', 'screen', 'overlay', 'darken', 'lighten', 'lighter', 'color-dodge'] as BrushBlendMode[]).map(
                    (mode) => (
                      <option key={mode} value={mode} className="bg-[#181b20]">
                        {mode}
                      </option>
                    )
                  )}
                </select>
              </div>

              <div className="flex items-center justify-between gap-2 text-[10px]">
                <span className="text-[var(--color-studio-muted)]">Render Mode</span>
                <select
                  value={activeBrush.settings.render.renderingMode}
                  onChange={(e) =>
                    handleSaveBrush({
                      ...activeBrush,
                      settings: {
                        ...activeBrush.settings,
                        render: {
                          ...activeBrush.settings.render,
                          renderingMode: e.target.value as BrushRenderingMode,
                        },
                      },
                    })
                  }
                  aria-label="Brush rendering mode"
                  className="rounded bg-[var(--color-studio-surface)] px-1.5 py-0.5 text-[10px] text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)]"
                >
                  <option value="light-glaze" className="bg-[#181b20]">Light Glaze</option>
                  <option value="uniform-glaze" className="bg-[#181b20]">Uniform Glaze</option>
                  <option value="intense-glaze" className="bg-[#181b20]">Intense Glaze</option>
                  <option value="heavy-glaze" className="bg-[#181b20]">Heavy Glaze</option>
                  <option value="uniform-blending" className="bg-[#181b20]">Uniform Blending</option>
                  <option value="intense-blending" className="bg-[#181b20]">Intense Blending</option>
                </select>
              </div>

              {activeBrush.settings.render.hasDualBrush && (
                <div className="rounded bg-[var(--color-studio-accent)]/15 px-2 py-0.5 text-[9px] font-medium text-[var(--color-studio-accent)]">
                  Dual-Brush Preset (Procraft)
                </div>
              )}

              {(
                [
                  [
                    'Hardness',
                    activeBrush.settings.nib.hardness,
                    (v: number) =>
                      handleSaveBrush({
                        ...activeBrush,
                        settings: {
                          ...activeBrush.settings,
                          nib: { ...activeBrush.settings.nib, hardness: v },
                        },
                      }),
                  ],
                  [
                    'Flow',
                    activeBrush.settings.line.flow,
                    (v: number) =>
                      handleSaveBrush({
                        ...activeBrush,
                        settings: {
                          ...activeBrush.settings,
                          line: { ...activeBrush.settings.line, flow: v },
                        },
                      }),
                  ],
                  [
                    'Color Mix',
                    activeBrush.settings.render.colorMixingMix,
                    (v: number) =>
                      handleSaveBrush({
                        ...activeBrush,
                        settings: {
                          ...activeBrush.settings,
                          render: {
                            ...activeBrush.settings.render,
                            colorMixingEnabled: v > 0,
                            colorMixingMix: v,
                          },
                        },
                      }),
                  ],
                  [
                    'Wet Edge',
                    activeBrush.settings.render.wetEdgeEnabled
                      ? activeBrush.settings.render.wetEdgeStrength
                      : 0,
                    (v: number) =>
                      handleSaveBrush({
                        ...activeBrush,
                        settings: {
                          ...activeBrush.settings,
                          render: {
                            ...activeBrush.settings.render,
                            wetEdgeEnabled: v > 0,
                            wetEdgeStrength: v,
                          },
                        },
                      }),
                  ],
                  [
                    'Edge Blend',
                    activeBrush.settings.render.edgeBlendEnabled
                      ? activeBrush.settings.render.edgeBlendStrength
                      : 0,
                    (v: number) =>
                      handleSaveBrush({
                        ...activeBrush,
                        settings: {
                          ...activeBrush.settings,
                          render: {
                            ...activeBrush.settings.render,
                            edgeBlendEnabled: v > 0,
                            edgeBlendStrength: v,
                          },
                        },
                      }),
                  ],
                ] as const
              ).map(([label, val, onChange]) => (
                <div key={label} className="flex flex-col gap-0.5">
                  <div className="flex justify-between text-[10px]">
                    <span className="text-[var(--color-studio-muted)]">{label}</span>
                    <span className="font-mono tabular-nums text-[var(--color-studio-text)]">
                      {val}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={label === 'Flow' ? 5 : 0}
                    max={100}
                    value={val}
                    onChange={(e) => onChange(Number(e.target.value))}
                    className="studio-slider"
                  />
                </div>
              ))}
            </div>

            <div className="text-[10px] font-semibold uppercase tracking-wide text-[var(--color-studio-dim)]">
              Smudge Tool
            </div>
            {(
              [
                ['strength', 'Strength', smudgeSettings.strength],
                ['pull', 'Pull / Stretch', smudgeSettings.pull],
                ['dilution', 'Dilution (Wet)', smudgeSettings.dilution],
                ['blur', 'Edge Softness', smudgeSettings.blur],
                ['charge', 'Color Charge', smudgeSettings.charge],
                ['brushMix', 'Render Mix', smudgeSettings.brushMix],
              ] as const
            ).map(([key, label, val]) => (
              <div key={key} className="flex flex-col gap-1">
                <div className="flex justify-between text-[11px]">
                  <span className="text-[var(--color-studio-muted)]">{label}</span>
                  <span className="font-mono tabular-nums text-[var(--color-studio-text)]">{val}%</span>
                </div>
                <input
                  type="range"
                  min={key === 'strength' ? 5 : 0}
                  max={100}
                  value={val}
                  onChange={(e) =>
                    setSmudgeSettings((s) => ({ ...s, [key]: Number(e.target.value) }))
                  }
                  className="studio-slider"
                />
              </div>
            ))}
          </div>
        )}

        {/* Brushes Dropdown Popover */}
        {activePopover === 'brushes' && (
          <div className="absolute bottom-2 left-14 top-2 z-30 flex w-[300px] max-w-[calc(100vw-64px)] flex-col overflow-hidden rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] shadow-2xl">
            <BrushLibraryPanel
              brushes={brushes}
              activeBrushId={activeBrush.id}
              favorites={favorites}
              primaryColor={primaryColor}
              secondaryColor={secondaryColor}
              onSelectBrush={(id) => {
                handleSelectBrush(id);
                setActivePopover('none');
              }}
              onToggleFavorite={(id) =>
                setFavorites((prev) =>
                  prev.includes(id) ? prev.filter((f) => f !== id) : [...prev, id]
                )
              }
              onOpenStudio={(id) => {
                setActivePopover('none');
                setStudioBrushId(id);
              }}
              onDuplicateBrush={(id) => handleDuplicateBrush(id)}
              onCreateNewBrush={(categoryId) => {
                setActivePopover('none');
                handleCreateNewBrush(categoryId);
              }}
              onClose={() => setActivePopover('none')}
            />
          </div>
        )}

        {/* Colors Dropdown Popover */}
        {activePopover === 'colors' && (
          <div className="absolute left-14 top-2 z-30 flex max-h-[calc(100%-16px)] w-[290px] max-w-[calc(100vw-64px)] flex-col rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] shadow-2xl">
            {/* Pointer caret aligned with Color Circle icon on ToolRail */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute -left-[7px] top-[148px] h-0 w-0 border-y-[7px] border-r-[7px] border-y-transparent border-r-[var(--color-studio-panel)]"
            />
            <div className="flex flex-1 min-h-0 flex-col overflow-hidden rounded-xl">
              <ColorsPanel
                primaryColor={primaryColor}
                secondaryColor={secondaryColor}
                activeSlot={activeColorSlot}
                recentColors={recentColors}
                palettes={allPalettes}
                onChangeActiveSlot={setActiveColorSlot}
                onChangePrimary={handleChangePrimary}
                onChangeSecondary={handleChangeSecondary}
                onSwapColors={handleSwapColors}
                onClearRecentColors={() => setRecentColors([])}
                onCreatePalette={(name) => {
                  const p: ColorPalette = {
                    id: `palette-${Date.now()}`,
                    name,
                    colors: [primaryColor],
                  };
                  setCustomPalettes((prev) => [...prev, p]);
                }}
                onDeletePalette={(id) =>
                  setCustomPalettes((prev) => prev.filter((p) => p.id !== id))
                }
                onAddSwatch={(paletteId, hex) =>
                  setCustomPalettes((prev) =>
                    prev.map((p) =>
                      p.id === paletteId ? { ...p, colors: [...p.colors, hex] } : p
                    )
                  )
                }
                onRemoveSwatch={(paletteId, index) =>
                  setCustomPalettes((prev) =>
                    prev.map((p) =>
                      p.id === paletteId
                        ? { ...p, colors: p.colors.filter((_, i) => i !== index) }
                        : p
                    )
                  )
                }
                onClose={() => setActivePopover('none')}
              />
            </div>
          </div>
        )}

        {/* Quick Tools Grid Dropdown Popover */}
        {activePopover === 'tools' && (
          <div className="absolute left-14 top-[180px] z-30 flex w-[264px] max-w-[calc(100vw-64px)] flex-col gap-2 overflow-hidden rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] p-2.5 shadow-2xl">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTool('fill');
                  setActivePopover('none');
                }}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                  activeTool === 'fill'
                    ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
                    : 'bg-[var(--color-studio-surface)]/80 text-[var(--color-studio-text)] hover:bg-[var(--color-studio-elevated)]'
                }`}
              >
                <PaintBucket className="h-4 w-4 shrink-0" />
                Fill
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTool('pan');
                  setActivePopover('none');
                }}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                  activeTool === 'pan'
                    ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
                    : 'bg-[var(--color-studio-surface)]/80 text-[var(--color-studio-text)] hover:bg-[var(--color-studio-elevated)]'
                }`}
              >
                <Hand className="h-4 w-4 shrink-0" />
                Pan
              </button>

              {/* Lasso Tools (tap active tool again to deselect back to Brush) */}
              <button
                type="button"
                onClick={() => {
                  setActiveTool(activeTool === 'lasso' ? 'brush' : 'lasso');
                  setActivePopover('none');
                }}
                className={`col-span-2 flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-medium transition-colors ${
                  activeTool === 'lasso'
                    ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
                    : 'bg-[var(--color-studio-surface)]/80 text-[var(--color-studio-text)] hover:bg-[var(--color-studio-elevated)]'
                }`}
              >
                <LassoSelectIcon className="h-4 w-4 shrink-0" />
                Lasso Select
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTool(activeTool === 'lasso-fill' ? 'brush' : 'lasso-fill');
                  setActivePopover('none');
                }}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-medium transition-colors ${
                  activeTool === 'lasso-fill'
                    ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
                    : 'bg-[var(--color-studio-surface)]/80 text-[var(--color-studio-text)] hover:bg-[var(--color-studio-elevated)]'
                }`}
              >
                <LassoFillIcon className="h-4 w-4 shrink-0" />
                Lasso Fill
              </button>
              <button
                type="button"
                onClick={() => {
                  setActiveTool(activeTool === 'lasso-erase' ? 'brush' : 'lasso-erase');
                  setActivePopover('none');
                }}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-medium transition-colors ${
                  activeTool === 'lasso-erase'
                    ? 'bg-red-500/20 text-red-300'
                    : 'bg-[var(--color-studio-surface)]/80 text-[var(--color-studio-text)] hover:bg-[var(--color-studio-elevated)]'
                }`}
              >
                <LassoEraseIcon className="h-4 w-4 shrink-0" />
                Lasso Erase
              </button>
            </div>

            {/* Movable Mirror Selector */}
            <div className="flex flex-col gap-1.5 rounded-lg bg-[var(--color-studio-bg)]/60 p-2">
              <div className="flex items-center justify-between">
                <span className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-studio-text)]">
                  <FlipHorizontal2 className="h-3.5 w-3.5 text-[var(--color-studio-accent)]" />
                  Mirror
                </span>
                {symmetryState.mode !== 'none' && (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => setSymmetryState((s) => ({ ...s, locked: !s.locked }))}
                      title={symmetryState.locked ? 'Unlock mirror center' : 'Lock mirror center'}
                      className="rounded p-1 text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-white"
                    >
                      {symmetryState.locked ? <Lock className="h-3 w-3 text-amber-400" /> : <Unlock className="h-3 w-3" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSymmetryState((s) => ({ ...s, x: 0.5, y: 0.5 }))}
                      title="Center mirror"
                      className="rounded p-1 text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-white"
                    >
                      <RotateCcw className="h-3 w-3" />
                    </button>
                  </div>
                )}
              </div>
              <div className="grid grid-cols-4 gap-1">
                {symmetryModes.map((m) => (
                  <button
                    key={m.mode}
                    type="button"
                    onClick={() => setSymmetryState((s) => ({ ...s, mode: m.mode }))}
                    className={`rounded px-1 py-1 text-[10px] font-medium transition-colors ${
                      symmetryState.mode === m.mode
                        ? 'bg-[var(--color-studio-accent)] text-white'
                        : 'bg-[var(--color-studio-surface)] text-[var(--color-studio-muted)] hover:text-white'
                    }`}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setShowReference((v) => !v);
                  setActivePopover('none');
                }}
                className={`flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-[11px] font-medium transition-colors ${
                  showReference
                    ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
                    : 'bg-[var(--color-studio-surface)]/80 text-[var(--color-studio-text)] hover:bg-[var(--color-studio-elevated)]'
                }`}
              >
                <ImageIcon className="h-3.5 w-3.5 shrink-0" />
                Reference
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePopover('none');
                  setShowQrImport(true);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--color-studio-surface)]/80 px-2.5 py-2 text-[11px] font-medium text-[var(--color-studio-text)] transition-colors hover:bg-[var(--color-studio-elevated)]"
              >
                <QrCode className="h-3.5 w-3.5 shrink-0 text-[var(--color-studio-accent)]" />
                QR Brush
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePopover('none');
                  setShowFrameModal(true);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--color-studio-surface)]/80 px-2.5 py-2 text-[11px] font-medium text-[var(--color-studio-text)] transition-colors hover:bg-[var(--color-studio-elevated)]"
              >
                <Frame className="h-3.5 w-3.5 shrink-0" />
                Frame
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePopover('none');
                  setStudioBrushId(activeBrush.id);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--color-studio-surface)]/80 px-2.5 py-2 text-[11px] font-medium text-[var(--color-studio-text)] transition-colors hover:bg-[var(--color-studio-elevated)]"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 shrink-0" />
                Brush Lab
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClearActiveLayer();
                  setActivePopover('none');
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-studio-surface)]/80 px-2.5 py-2 text-[11px] font-medium text-red-400 transition-colors hover:bg-red-500/15"
              >
                <Trash2 className="h-3.5 w-3.5 shrink-0" />
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePopover('none');
                  handleExportPng();
                }}
                className="flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-studio-accent)] px-2.5 py-2 text-[11px] font-semibold text-white transition-colors hover:bg-[var(--color-studio-accent-hover)]"
              >
                <Download className="h-3.5 w-3.5 shrink-0" />
                Export
              </button>
            </div>
          </div>
        )}

        {/* Layers Dropdown Popover */}
        {activePopover === 'layers' && (
          <div className="absolute right-2 top-2 z-30 flex max-h-[calc(100%-16px)] w-[280px] max-w-[calc(100vw-60px)] flex-col overflow-hidden rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] shadow-2xl">
            <div className="flex shrink-0 items-center justify-between border-b border-[var(--color-studio-border)] px-3 py-2.5">
              <span className="text-[13px] font-semibold text-[var(--color-studio-text)]">
                Layers
              </span>
              <button
                type="button"
                onClick={() => setActivePopover('none')}
                aria-label="Close Layers"
                className="flex h-7 w-7 items-center justify-center rounded-md text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <LayersPanel
              layers={layers}
              activeLayerId={activeLayerId}
              canvasConfig={canvasConfig}
              onSelectLayer={setActiveLayerId}
              onAddLayer={handleAddLayer}
              onDuplicateLayer={handleDuplicateLayer}
              onDeleteLayer={handleDeleteLayer}
              onMergeDown={handleMergeDown}
              onFlattenAll={handleFlattenAll}
              onFillLayer={handleFillLayer}
              onClearLayer={handleClearLayer}
              onInvertLayer={handleInvertLayer}
              onMoveLayer={handleMoveLayer}
              onReorderLayers={handleReorderLayers}
              onUpdateLayer={handleUpdateLayer}
              onUpdateBackground={(patch) => {
                setCanvasConfig((prev) => ({ ...prev, ...patch }));
                setCompositeTrigger((v) => v + 1);
              }}
              onImportImage={handleImportImage}
            />
          </div>
        )}

        {/* Settings / Studio Menu Popover (Shape Stabilizer + Eyedropper Settings + QR + Gallery) */}
        {activePopover === 'settings' && (
          <div className="absolute right-2 top-2 z-30 flex max-h-[calc(100%-16px)] w-[264px] flex-col gap-1 overflow-y-auto rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] p-2 shadow-2xl">
            <button
              type="button"
              onClick={async () => {
                await saveGallerySnapshot();
                setActivePopover('none');
                setAppView('gallery');
              }}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]"
            >
              <Home className="h-4 w-4 text-[var(--color-studio-accent)]" />
              Back to Gallery
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePopover('none');
                setShowNewCanvas(true);
              }}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]"
            >
              <Plus className="h-4 w-4 text-[var(--color-studio-muted)]" />
              New Canvas
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePopover('none');
                setShowQrImport(true);
              }}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]"
            >
              <QrCode className="h-4 w-4 text-[var(--color-studio-accent)]" />
              Brush QR &amp; Import
            </button>
            <button
              type="button"
              onClick={() => {
                setShowReference((v) => !v);
                setActivePopover('none');
              }}
              className="flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]"
            >
              <span className="flex items-center gap-2.5">
                <ImageIcon className="h-4 w-4 text-[var(--color-studio-muted)]" />
                Reference Window
              </span>
              <span className="text-[10px] text-[var(--color-studio-accent)]">
                {showReference ? 'On' : 'Off'}
              </span>
            </button>
            <button
              type="button"
              onClick={cycleSymmetry}
              className="flex items-center justify-between gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]"
            >
              <span className="flex items-center gap-2.5">
                <FlipHorizontal2 className="h-4 w-4 text-[var(--color-studio-muted)]" />
                Symmetry
              </span>
              <span className="font-mono text-[10px] text-[var(--color-studio-accent)]">
                {symmetryLabel}
              </span>
            </button>

            <div className="my-1 h-px bg-[var(--color-studio-border)]" />

            {/* Shape Stabilizer Settings */}
            <div className="flex flex-col gap-2 rounded-lg bg-[var(--color-studio-bg)]/60 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--color-studio-text)]">
                  Shape Stabilizer
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setShapeStabilizer((s) => ({ ...s, enabled: !s.enabled }))
                  }
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                    shapeStabilizer.enabled
                      ? 'bg-[var(--color-studio-accent)] text-white'
                      : 'bg-[var(--color-studio-surface)] text-[var(--color-studio-muted)]'
                  }`}
                >
                  {shapeStabilizer.enabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-[10px] text-[var(--color-studio-muted)]">
                  <span>Stroke Smoothing</span>
                  <span className="font-mono">{shapeStabilizer.globalStabilizer}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={95}
                  value={shapeStabilizer.globalStabilizer}
                  onChange={(e) =>
                    setShapeStabilizer((s) => ({
                      ...s,
                      globalStabilizer: Number(e.target.value),
                      enabled: true,
                    }))
                  }
                  className="studio-slider"
                />
              </div>
              <label className="flex cursor-pointer items-center justify-between text-[11px] text-[var(--color-studio-muted)]">
                <span>Auto-Snap Shapes</span>
                <input
                  type="checkbox"
                  checked={shapeStabilizer.snapEnabled}
                  onChange={(e) =>
                    setShapeStabilizer((s) => ({
                      ...s,
                      snapEnabled: e.target.checked,
                    }))
                  }
                  className="accent-[var(--color-studio-accent)]"
                />
              </label>
            </div>

            {/* Eyedropper Settings */}
            <div className="flex flex-col gap-2 rounded-lg bg-[var(--color-studio-bg)]/60 p-2.5">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--color-studio-text)]">
                  Eyedropper (Long Tap)
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setEyedropperSettings((s) => ({
                      ...s,
                      longTapEnabled: !s.longTapEnabled,
                    }))
                  }
                  className={`rounded px-2 py-0.5 text-[10px] font-semibold ${
                    eyedropperSettings.longTapEnabled
                      ? 'bg-[var(--color-studio-accent)] text-white'
                      : 'bg-[var(--color-studio-surface)] text-[var(--color-studio-muted)]'
                  }`}
                >
                  {eyedropperSettings.longTapEnabled ? 'ON' : 'OFF'}
                </button>
              </div>
              <div className="flex flex-col gap-1">
                <div className="flex justify-between text-[10px] text-[var(--color-studio-muted)]">
                  <span>Hold Delay</span>
                  <span className="font-mono">{eyedropperSettings.delayMs}ms</span>
                </div>
                <input
                  type="range"
                  min={220}
                  max={800}
                  step={20}
                  value={eyedropperSettings.delayMs}
                  onChange={(e) =>
                    setEyedropperSettings((s) => ({
                      ...s,
                      delayMs: Number(e.target.value),
                    }))
                  }
                  className="studio-slider"
                />
              </div>
              <div className="flex items-center justify-between gap-1 text-[10px]">
                <span className="text-[var(--color-studio-muted)]">Sample</span>
                <div className="flex overflow-hidden rounded bg-[var(--color-studio-surface)]">
                  {(['composite', 'layer'] as const).map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() =>
                        setEyedropperSettings((s) => ({ ...s, sampleSource: src }))
                      }
                      className={`px-2 py-0.5 capitalize ${
                        eyedropperSettings.sampleSource === src
                          ? 'bg-[var(--color-studio-accent)] text-white'
                          : 'text-[var(--color-studio-muted)]'
                      }`}
                    >
                      {src}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="my-1 h-px bg-[var(--color-studio-border)]" />
            <button
              type="button"
              onClick={() => {
                setActivePopover('none');
                setShowFrameModal(true);
              }}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]"
            >
              <Frame className="h-4 w-4 text-[var(--color-studio-muted)]" />
              Art Frame
            </button>
            <button
              type="button"
              onClick={() => {
                fitView();
                setActivePopover('none');
              }}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]"
            >
              <Maximize2 className="h-4 w-4 text-[var(--color-studio-muted)]" />
              Fit Canvas to Screen
            </button>
            <button
              type="button"
              onClick={() => {
                handleClearActiveLayer();
                setActivePopover('none');
              }}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-red-400 hover:bg-red-500/15"
            >
              <Trash2 className="h-4 w-4" />
              Clear Active Layer
            </button>
            <button
              type="button"
              onClick={() => {
                setActivePopover('none');
                handleExportPng();
              }}
              className="mt-1 flex items-center justify-center gap-2 rounded-lg bg-[var(--color-studio-accent)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)]"
            >
              <Download className="h-4 w-4" />
              Export PNG
            </button>
          </div>
        )}

        <CanvasWorkspace
          config={canvasConfig}
          layers={layers}
          layerCanvasesRef={layerCanvasesRef}
          compositeTrigger={compositeTrigger}
          activeLayerId={activeLayerId}
          activeTool={activeTool}
          activeBrush={activeBrush}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          brushSize={brushSize}
          brushOpacity={brushOpacity}
          symmetryState={symmetryState}
          smudgeSettings={smudgeSettings}
          eyedropperSettings={eyedropperSettings}
          shapeStabilizer={shapeStabilizer}
          frameStyle={frameStyle}
          zoom={zoom}
          pan={pan}
          onPanChange={setPan}
          onZoomChange={setZoom}
          onSymmetryCenterChange={(x, y) =>
            setSymmetryState((s) => ({ ...s, x, y }))
          }
          onFitView={fitView}
          onPickColor={(hex, fromLongTap) => {
            if (activeColorSlot === 'primary') handleChangePrimary(hex, true);
            else handleChangeSecondary(hex, true);
            if (!fromLongTap && eyedropperSettings.autoReturnToBrush) {
              setActiveTool('brush');
            }
          }}
          onUndo={handleUndo}
          onBeforeStroke={handleBeforeStroke}
          onCancelStroke={handleCancelStroke}
          onCommitStroke={handleCommitStroke}
          onSelectTool={setActiveTool}
          onShowToast={showToast}
        />
      </div>

      {/* Reference Floating Window */}
      {showReference && (
        <ReferenceWindow
          onPickColor={(hex) => {
            if (activeColorSlot === 'primary') handleChangePrimary(hex, true);
            else handleChangeSecondary(hex, true);
            showToast(`Picked ${hex.toUpperCase()}`);
          }}
          onClose={() => setShowReference(false)}
        />
      )}

      {/* Ephemeral Toast (Undo, Picked #HEX, Snapped to circle, Imported brushes) */}
      {toast && (
        <div className="pointer-events-none fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full bg-black/80 px-4 py-1.5 text-xs font-semibold text-white shadow-xl ring-1 ring-white/15 backdrop-blur-sm">
          {toast}
        </div>
      )}

      {studioBrush && (
        <BrushStudioModal
          brush={studioBrush}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          onSave={handleSaveBrush}
          onDuplicate={(draft) => handleDuplicateBrush(draft)}
          onDelete={handleDeleteBrush}
          onClose={() => setStudioBrushId(null)}
        />
      )}

      {showNewCanvas && (
        <NewCanvasModal
          current={canvasConfig}
          onCreate={(cfg, title) => handleCreateNewCanvas(cfg, title)}
          onImportImageAsCanvas={(file) => handleImportImage(file)}
          onOpenQrImport={() => setShowQrImport(true)}
          onClose={() => setShowNewCanvas(false)}
        />
      )}

      {showQrImport && (
        <QrImportModal
          activeBrush={activeBrush}
          onImportBrushes={handleImportBrushes}
          onClose={() => setShowQrImport(false)}
        />
      )}

      {showFrameModal && (
        <FrameModal
          activeFrame={frameStyle}
          onSelectFrame={(nextFrame) => {
            setFrameStyle(nextFrame);
            setZoom(computeFitZoom(canvasConfig.width, canvasConfig.height, nextFrame));
          }}
          onClose={() => setShowFrameModal(false)}
        />
      )}
    </div>
  );
}
