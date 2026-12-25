import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FlipHorizontal2,
  Frame,
  Hand,
  Maximize2,
  PaintBucket,
  Plus,
  SlidersHorizontal,
  Trash2,
  X,
} from 'lucide-react';
import { BUILT_IN_BRUSHES, cloneBrushSettings, createBaseSettings } from './data/brushCatalog';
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
import { ART_FRAMES, renderFramedExport } from './engine/frameRenderer';
import {
  ArtFrameStyle,
  BrushPreset,
  CanvasConfig,
  ColorPalette,
  LayerMeta,
  SymmetryMode,
  ToolType,
} from './types/paint';

const STORAGE_KEYS = {
  brushes: 'atelier_brush_custom_v1',
  favorites: 'atelier_brush_favs_v1',
  palettes: 'atelier_brush_palettes_v1',
  recentColors: 'atelier_brush_recent_v1',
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
  if (ctx) ctx.drawImage(src, 0, 0);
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
    loadJson<string[]>(STORAGE_KEYS.favorites, [
      'round-tip--pressure-hard-round',
      'round-tip--hard-pressure-flow',
      'round-tip--hard-round',
      'watercolor-1--wet-dye',
      'ink-wash-1--misty-rain',
      '3d--cream',
    ])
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
  const [activeBrushId, setActiveBrushId] = useState<string>('round-tip--pressure-hard-round');
  const [brushSize, setBrushSize] = useState<number>(11);
  const [brushOpacity, setBrushOpacity] = useState<number>(100);
  const [primaryColor, setPrimaryColor] = useState<string>('#1f4e5f');
  const [secondaryColor, setSecondaryColor] = useState<string>('#d9a959');
  const [activeColorSlot, setActiveColorSlot] = useState<'primary' | 'secondary'>('primary');
  const [symmetry, setSymmetry] = useState<SymmetryMode>('none');

  // Viewport transform
  const [zoom, setZoom] = useState<number>(0.72);
  const [pan, setPan] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  // Floating popovers (tap icon to open, tap again or tap outside to close)
  type PopoverType = 'none' | 'brushes' | 'colors' | 'layers' | 'tools' | 'settings';
  const [activePopover, setActivePopover] = useState<PopoverType>('none');
  const [frameStyle, setFrameStyle] = useState<ArtFrameStyle>('studio');
  const [showFrameModal, setShowFrameModal] = useState(false);
  const [studioBrushId, setStudioBrushId] = useState<string | null>(null);
  const [showNewCanvas, setShowNewCanvas] = useState(false);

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

  const handleUndo = useCallback(() => {
    const entry = undoStackRef.current.pop();
    if (!entry) return;
    const c = layerCanvasesRef.current.get(entry.layerId);
    if (c) {
      const ctx = c.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(entry.before, 0, 0);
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
        ctx.clearRect(0, 0, c.width, c.height);
        ctx.drawImage(entry.after, 0, 0);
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
      ctx.save();
      ctx.globalAlpha = top.opacity / 100;
      ctx.globalCompositeOperation = top.blendMode === 'normal' ? 'source-over' : top.blendMode;
      ctx.drawImage(topC, 0, 0);
      ctx.restore();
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

  const handleClearActiveLayer = () => {
    const c = layerCanvasesRef.current.get(activeLayerId);
    if (!c) return;
    handleBeforeStroke(activeLayerId);
    c.getContext('2d')?.clearRect(0, 0, c.width, c.height);
    handleCommitStroke(activeLayerId);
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

  const handleCreateNewCanvas = (nextConfig: CanvasConfig) => {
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
    setCompositeTrigger((v) => v + 1);
  };

  const handleExportPng = () => {
    const out = createLayerCanvas(canvasConfig.width, canvasConfig.height);
    const ctx = out.getContext('2d')!;
    if (!canvasConfig.transparentBackground) {
      ctx.fillStyle = canvasConfig.backgroundColor;
      ctx.fillRect(0, 0, canvasConfig.width, canvasConfig.height);
    }
    for (const layer of layers) {
      if (!layer.visible) continue;
      const src = layerCanvasesRef.current.get(layer.id);
      if (!src) continue;
      ctx.save();
      ctx.globalAlpha = layer.opacity / 100;
      ctx.globalCompositeOperation = layer.blendMode === 'normal' ? 'source-over' : layer.blendMode;
      ctx.drawImage(src, 0, 0);
      ctx.restore();
    }
    const framed = renderFramedExport(out, frameStyle);
    const link = document.createElement('a');
    link.download = `atelier-painting-${Date.now()}.png`;
    link.href = framed.toDataURL('image/png');
    link.click();
  };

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
      setActiveBrushId('round-tip--pressure-hard-round');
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

  const cycleSymmetry = () => {
    const order: SymmetryMode[] = ['none', 'horizontal', 'vertical', 'quad'];
    const idx = order.indexOf(symmetry);
    setSymmetry(order[(idx + 1) % order.length]);
  };

  const symmetryLabel =
    symmetry === 'horizontal'
      ? 'Mirror H'
      : symmetry === 'vertical'
        ? 'Mirror V'
        : symmetry === 'quad'
          ? 'Quad'
          : 'Off';

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--color-studio-bg)]">
      <TopBar
        canUndo={historyCounts.undo > 0}
        canRedo={historyCounts.redo > 0}
        layersOpen={activePopover === 'layers'}
        settingsOpen={activePopover === 'settings'}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onOpenNewCanvas={() => {
          setActivePopover('none');
          setShowNewCanvas(true);
        }}
        onToggleLayers={() => setActivePopover((p) => (p === 'layers' ? 'none' : 'layers'))}
        onToggleSettings={() => setActivePopover((p) => (p === 'settings' ? 'none' : 'settings'))}
      />

      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        <ToolRail
          activeTool={activeTool}
          brushesOpen={activePopover === 'brushes'}
          colorsOpen={activePopover === 'colors'}
          toolsOpen={activePopover === 'tools'}
          brushSize={brushSize}
          brushOpacity={brushOpacity}
          primaryColor={primaryColor}
          secondaryColor={secondaryColor}
          onTapBrush={() => {
            if (activePopover === 'brushes') {
              setActivePopover('none');
            } else {
              setActiveTool('brush');
              setActivePopover('brushes');
            }
          }}
          onSelectTool={(tool) => {
            setActiveTool(tool);
            setActivePopover('none');
          }}
          onTapColors={() => setActivePopover((p) => (p === 'colors' ? 'none' : 'colors'))}
          onTapToolsGrid={() => setActivePopover((p) => (p === 'tools' ? 'none' : 'tools'))}
          onSizeChange={setBrushSize}
          onOpacityChange={setBrushOpacity}
        />

        {/* Click-outside dismiss layer (below TopBar/ToolRail z-40 so re-tapping icon toggles cleanly) */}
        {activePopover !== 'none' && (
          <div
            onClick={() => setActivePopover('none')}
            aria-hidden="true"
            className="absolute inset-0 z-20 bg-black/15"
          />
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
          <div className="absolute left-14 top-[224px] z-30 w-[236px] max-w-[calc(100vw-64px)] overflow-hidden rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] p-2 shadow-2xl">
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setActiveTool('fill');
                  setActivePopover('none');
                }}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2.5 text-xs font-medium transition-colors ${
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
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2.5 text-xs font-medium transition-colors ${
                  activeTool === 'pan'
                    ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
                    : 'bg-[var(--color-studio-surface)]/80 text-[var(--color-studio-text)] hover:bg-[var(--color-studio-elevated)]'
                }`}
              >
                <Hand className="h-4 w-4 shrink-0" />
                Pan
              </button>
              <button
                type="button"
                onClick={cycleSymmetry}
                className={`flex items-center gap-2 rounded-lg px-2.5 py-2.5 text-xs font-medium transition-colors ${
                  symmetry !== 'none'
                    ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
                    : 'bg-[var(--color-studio-surface)]/80 text-[var(--color-studio-text)] hover:bg-[var(--color-studio-elevated)]'
                }`}
              >
                <FlipHorizontal2 className="h-4 w-4 shrink-0" />
                <span className="truncate">{symmetry === 'none' ? 'Symmetry' : symmetryLabel}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePopover('none');
                  setShowFrameModal(true);
                }}
                className="flex items-center gap-2 rounded-lg bg-[var(--color-studio-surface)]/80 px-2.5 py-2.5 text-xs font-medium text-[var(--color-studio-text)] transition-colors hover:bg-[var(--color-studio-elevated)]"
              >
                <Frame className="h-4 w-4 shrink-0" />
                Frame
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePopover('none');
                  setStudioBrushId(activeBrush.id);
                }}
                className="col-span-2 flex items-center gap-2 rounded-lg bg-[var(--color-studio-surface)]/80 px-2.5 py-2.5 text-xs font-medium text-[var(--color-studio-text)] transition-colors hover:bg-[var(--color-studio-elevated)]"
              >
                <SlidersHorizontal className="h-4 w-4 shrink-0" />
                Customize Active Brush
              </button>
              <button
                type="button"
                onClick={() => {
                  handleClearActiveLayer();
                  setActivePopover('none');
                }}
                className="flex items-center gap-2 rounded-lg bg-[var(--color-studio-surface)]/80 px-2.5 py-2.5 text-xs font-medium text-red-400 transition-colors hover:bg-red-500/15"
              >
                <Trash2 className="h-4 w-4 shrink-0" />
                Clear
              </button>
              <button
                type="button"
                onClick={() => {
                  setActivePopover('none');
                  handleExportPng();
                }}
                className="flex items-center gap-2 rounded-lg bg-[var(--color-studio-accent)] px-2.5 py-2.5 text-xs font-semibold text-white transition-colors hover:bg-[var(--color-studio-accent-hover)]"
              >
                <Download className="h-4 w-4 shrink-0" />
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

        {/* Settings / Studio Menu Popover */}
        {activePopover === 'settings' && (
          <div className="absolute right-2 top-2 z-30 flex w-[224px] flex-col gap-0.5 overflow-hidden rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] p-1.5 shadow-2xl">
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
                cycleSymmetry();
              }}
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
            <button
              type="button"
              onClick={() => {
                setActivePopover('none');
                setStudioBrushId(activeBrush.id);
              }}
              className="flex items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]"
            >
              <SlidersHorizontal className="h-4 w-4 text-[var(--color-studio-muted)]" />
              Brush Studio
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
            <div className="my-1 h-px bg-[var(--color-studio-border)]" />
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
          symmetry={symmetry}
          frameStyle={frameStyle}
          zoom={zoom}
          pan={pan}
          onPanChange={setPan}
          onZoomChange={setZoom}
          onFitView={fitView}
          onPickColor={(hex) => {
            if (activeColorSlot === 'primary') handleChangePrimary(hex, true);
            else handleChangeSecondary(hex, true);
            setActiveTool('brush');
          }}
          onBeforeStroke={handleBeforeStroke}
          onCommitStroke={handleCommitStroke}
        />
      </div>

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
          onCreate={handleCreateNewCanvas}
          onClose={() => setShowNewCanvas(false)}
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
