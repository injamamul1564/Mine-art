import { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Copy,
  Eye,
  EyeOff,
  ImagePlus,
  Layers,
  Lock,
  Merge,
  Plus,
  Trash2,
  Unlock,
} from 'lucide-react';
import { CanvasConfig, LayerBlendMode, LayerMeta } from '../types/paint';

interface LayersPanelProps {
  layers: LayerMeta[];
  activeLayerId: string;
  canvasConfig: CanvasConfig;
  onSelectLayer: (id: string) => void;
  onAddLayer: () => void;
  onDuplicateLayer: (id: string) => void;
  onDeleteLayer: (id: string) => void;
  onMergeDown: (id: string) => void;
  onMoveLayer: (id: string, dir: 'up' | 'down') => void;
  onReorderLayers: (fromId: string, toId: string) => void;
  onUpdateLayer: (id: string, patch: Partial<LayerMeta>) => void;
  onUpdateBackground: (patch: Partial<CanvasConfig>) => void;
  onImportImage: (file: File) => void;
}

const BLEND_MODES: Array<{ value: LayerBlendMode; label: string }> = [
  { value: 'normal', label: 'Normal' },
  { value: 'multiply', label: 'Multiply' },
  { value: 'screen', label: 'Screen' },
  { value: 'overlay', label: 'Overlay' },
  { value: 'darken', label: 'Darken' },
  { value: 'lighten', label: 'Lighten' },
  { value: 'color-dodge', label: 'Color Dodge' },
  { value: 'color-burn', label: 'Color Burn' },
  { value: 'hard-light', label: 'Hard Light' },
  { value: 'soft-light', label: 'Soft Light' },
  { value: 'difference', label: 'Difference' },
  { value: 'exclusion', label: 'Exclusion' },
  { value: 'hue', label: 'Hue' },
  { value: 'saturation', label: 'Saturation' },
  { value: 'color', label: 'Color' },
  { value: 'luminosity', label: 'Luminosity' },
];

export function LayersPanel({
  layers,
  activeLayerId,
  canvasConfig,
  onSelectLayer,
  onAddLayer,
  onDuplicateLayer,
  onDeleteLayer,
  onMergeDown,
  onMoveLayer,
  onReorderLayers,
  onUpdateLayer,
  onUpdateBackground,
  onImportImage,
}: LayersPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');
  const [dragId, setDragId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const activeLayer = layers.find((l) => l.id === activeLayerId);
  // Display top-most layer first in panel
  const displayLayers = [...layers].reverse();

  return (
    <div className="flex flex-1 flex-col min-h-0">
      {/* Top Action Bar */}
      <div className="flex items-center justify-between border-b border-[var(--color-studio-border)] px-3 py-2">
        <span className="text-[11px] font-medium text-[var(--color-studio-muted)]">
          Layers <span className="ml-1 font-mono tabular-nums text-[var(--color-studio-dim)]">{layers.length}</span>
        </span>
        <div className="flex items-center gap-0.5">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImportImage(f);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            title="Import Image as Layer"
            aria-label="Import image"
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
          >
            <ImagePlus className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onAddLayer}
            title="Add New Layer"
            aria-label="Add layer"
            className="flex h-7 w-7 items-center justify-center rounded text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Active Layer Blend Mode & Opacity */}
      {activeLayer && (
        <div className="flex flex-col gap-2.5 border-b border-[var(--color-studio-border)] px-3 py-3">
          <div className="flex items-center gap-2">
            <select
              value={activeLayer.blendMode}
              onChange={(e) =>
                onUpdateLayer(activeLayer.id, { blendMode: e.target.value as LayerBlendMode })
              }
              aria-label="Layer blend mode"
              className="flex-1 rounded-md bg-[var(--color-studio-surface)] px-2 py-1.5 text-xs text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)] focus:ring-[var(--color-studio-accent)]"
            >
              {BLEND_MODES.map((m) => (
                <option key={m.value} value={m.value} className="bg-[#181b20]">
                  {m.label}
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() =>
                onUpdateLayer(activeLayer.id, { alphaLock: !activeLayer.alphaLock })
              }
              title="Alpha Lock (paint only on existing pixels)"
              className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                activeLayer.alphaLock
                  ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)] ring-1 ring-[var(--color-studio-accent)]/50'
                  : 'bg-[var(--color-studio-surface)] text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]'
              }`}
            >
              Alpha
            </button>

            <button
              type="button"
              onClick={() =>
                onUpdateLayer(activeLayer.id, { clippingMask: !activeLayer.clippingMask })
              }
              disabled={layers.findIndex((l) => l.id === activeLayer.id) === 0}
              title="Clipping Mask (clip to layer below)"
              className={`rounded-md px-2 py-1.5 text-[11px] font-medium transition-colors whitespace-nowrap disabled:opacity-35 ${
                activeLayer.clippingMask
                  ? 'bg-sky-500/20 text-sky-400 ring-1 ring-sky-400/50'
                  : 'bg-[var(--color-studio-surface)] text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]'
              }`}
            >
              Clip
            </button>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-[var(--color-studio-muted)]">Opacity</span>
              <span className="font-mono tabular-nums text-[var(--color-studio-text)]">
                {Math.round(activeLayer.opacity)}%
              </span>
            </div>
            <input
              type="range"
              min={0}
              max={100}
              value={activeLayer.opacity}
              onChange={(e) =>
                onUpdateLayer(activeLayer.id, { opacity: Number(e.target.value) })
              }
              aria-label="Layer opacity"
              className="studio-slider"
            />
          </div>

          {/* Quick layer operations */}
          <div className="flex items-center justify-between gap-1 pt-0.5">
            <div className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => onMoveLayer(activeLayer.id, 'up')}
                title="Move Up"
                aria-label="Move layer up"
                className="rounded p-1.5 text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
              >
                <ArrowUp className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onMoveLayer(activeLayer.id, 'down')}
                title="Move Down"
                aria-label="Move layer down"
                className="rounded p-1.5 text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
              >
                <ArrowDown className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onDuplicateLayer(activeLayer.id)}
                title="Duplicate Layer"
                aria-label="Duplicate layer"
                className="rounded p-1.5 text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
              >
                <Copy className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onMergeDown(activeLayer.id)}
                disabled={layers.findIndex((l) => l.id === activeLayer.id) === 0}
                title="Merge Down"
                aria-label="Merge down"
                className="rounded p-1.5 text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)] disabled:opacity-30"
              >
                <Merge className="h-3.5 w-3.5" />
              </button>
            </div>
            <button
              type="button"
              onClick={() => onDeleteLayer(activeLayer.id)}
              disabled={layers.length <= 1}
              title="Delete Layer"
              aria-label="Delete layer"
              className="rounded p-1.5 text-[var(--color-studio-muted)] hover:bg-red-500/15 hover:text-red-400 disabled:opacity-30"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Layer Stack */}
      <div className="flex-1 overflow-y-auto px-2 py-2 flex flex-col gap-1">
        {displayLayers.map((layer) => {
          const active = layer.id === activeLayerId;
          const isEditing = editingId === layer.id;

          return (
            <div
              key={layer.id}
              draggable
              onDragStart={() => setDragId(layer.id)}
              onDragOver={(e) => e.preventDefault()}
              onDrop={() => {
                if (dragId && dragId !== layer.id) {
                  onReorderLayers(dragId, layer.id);
                }
                setDragId(null);
              }}
              onClick={() => onSelectLayer(layer.id)}
              className={`group flex items-center gap-2 rounded-md px-2 py-1.5 transition-colors cursor-pointer ${
                layer.clippingMask ? 'ml-4 border-l-2 border-sky-400/70' : ''
              } ${
                active
                  ? 'bg-[var(--color-studio-accent)]/16 ring-1 ring-[var(--color-studio-accent)]/60'
                  : 'bg-[var(--color-studio-surface)]/55 hover:bg-[var(--color-studio-surface)]'
              }`}
            >
              {/* Thumbnail */}
              <div className="h-9 w-11 shrink-0 overflow-hidden rounded-sm checkerboard-sm ring-1 ring-white/15">
                {layer.thumbnail && (
                  <img
                    src={layer.thumbnail}
                    alt={`${layer.name} preview`}
                    className="h-full w-full object-contain"
                  />
                )}
              </div>

              {/* Layer name & meta */}
              <div
                className="min-w-0 flex-1"
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  setEditingId(layer.id);
                  setDraftName(layer.name);
                }}
              >
                {isEditing ? (
                  <input
                    autoFocus
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onBlur={() => {
                      if (draftName.trim()) onUpdateLayer(layer.id, { name: draftName.trim() });
                      setEditingId(null);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        if (draftName.trim()) onUpdateLayer(layer.id, { name: draftName.trim() });
                        setEditingId(null);
                      } else if (e.key === 'Escape') {
                        setEditingId(null);
                      }
                    }}
                    onClick={(e) => e.stopPropagation()}
                    className="w-full rounded bg-[var(--color-studio-bg)] px-1.5 py-0.5 text-xs text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-accent)]"
                  />
                ) : (
                  <div className="truncate text-xs font-medium text-[var(--color-studio-text)]">
                    {layer.clippingMask && <span className="mr-1 text-sky-400">↳</span>}
                    {layer.name}
                  </div>
                )}
                <div className="flex items-center gap-1 text-[10px] text-[var(--color-studio-dim)]">
                  <span className="capitalize">{layer.blendMode}</span>
                  <span>·</span>
                  <span className="font-mono tabular-nums">{Math.round(layer.opacity)}%</span>
                  {layer.alphaLock && <span className="text-[var(--color-studio-accent)]">· α</span>}
                  {layer.clippingMask && <span className="text-sky-400">· Clip</span>}
                </div>
              </div>

              {/* Lock & Visibility */}
              <div className="flex items-center gap-0.5 shrink-0">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateLayer(layer.id, { locked: !layer.locked });
                  }}
                  title={layer.locked ? 'Unlock Layer' : 'Lock Layer'}
                  aria-label={layer.locked ? 'Unlock layer' : 'Lock layer'}
                  className={`rounded p-1 transition-colors ${
                    layer.locked
                      ? 'text-amber-400'
                      : 'text-[var(--color-studio-dim)] opacity-0 group-hover:opacity-100 hover:text-[var(--color-studio-text)]'
                  }`}
                >
                  {layer.locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onUpdateLayer(layer.id, { visible: !layer.visible });
                  }}
                  title={layer.visible ? 'Hide Layer' : 'Show Layer'}
                  aria-label={layer.visible ? 'Hide layer' : 'Show layer'}
                  className={`rounded p-1 transition-colors ${
                    layer.visible
                      ? 'text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]'
                      : 'text-[var(--color-studio-dim)]'
                  }`}
                >
                  {layer.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Paper Background Layer Footer */}
      <div className="flex items-center justify-between gap-2 border-t border-[var(--color-studio-border)] px-3 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <label
            title="Canvas Background Color"
            className={`relative h-6 w-8 shrink-0 overflow-hidden rounded-sm border border-white/20 cursor-pointer ${
              canvasConfig.transparentBackground ? 'checkerboard-sm' : ''
            }`}
            style={
              canvasConfig.transparentBackground
                ? undefined
                : { backgroundColor: canvasConfig.backgroundColor }
            }
          >
            <input
              type="color"
              value={canvasConfig.backgroundColor}
              onChange={(e) =>
                onUpdateBackground({
                  backgroundColor: e.target.value,
                  transparentBackground: false,
                })
              }
              className="absolute inset-0 opacity-0 cursor-pointer"
            />
          </label>
          <div className="min-w-0">
            <div className="flex items-center gap-1 text-[11px] font-medium text-[var(--color-studio-text)]">
              <Layers className="h-3 w-3 text-[var(--color-studio-dim)]" />
              <span>Background</span>
            </div>
            <div className="font-mono text-[10px] tabular-nums text-[var(--color-studio-dim)]">
              {canvasConfig.transparentBackground
                ? 'Transparent'
                : canvasConfig.backgroundColor.toUpperCase()}
            </div>
          </div>
        </div>

        <button
          type="button"
          onClick={() =>
            onUpdateBackground({ transparentBackground: !canvasConfig.transparentBackground })
          }
          title={
            canvasConfig.transparentBackground
              ? 'Show solid paper background'
              : 'Make background transparent'
          }
          className="rounded px-2 py-1 text-[11px] text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
        >
          {canvasConfig.transparentBackground ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
}
