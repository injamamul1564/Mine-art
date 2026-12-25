import React, { useEffect, useRef, useState } from 'react';
import { Copy, RotateCcw, Trash2, X } from 'lucide-react';
import {
  BRUSH_CATEGORIES,
  FIRM_CURVE,
  LINEAR_CURVE,
  SOFT_CURVE,
  cloneBrushSettings,
  getDefaultBrushById,
} from '../data/brushCatalog';
import { BrushStrokeSession, renderBrushPreview } from '../engine/brushEngine';
import { TEXTURE_OPTIONS } from '../engine/textureGenerator';
import {
  BrushBlendMode,
  BrushPreset,
  BrushSettings,
  BrushTab,
  NibType,
  PressurePoint,
  RotationMode,
  TexturePatternId,
} from '../types/paint';

interface BrushStudioModalProps {
  brush: BrushPreset;
  primaryColor: string;
  secondaryColor: string;
  onSave: (updated: BrushPreset) => void;
  onDuplicate: (brush: BrushPreset) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

const TABS: Array<{ id: BrushTab; label: string; zh: string }> = [
  { id: 'nib', label: 'Nib', zh: '笔尖' },
  { id: 'line', label: 'Line', zh: '线条' },
  { id: 'texture', label: 'Texture', zh: '纹理' },
  { id: 'render', label: 'Render', zh: '渲染' },
  { id: 'color', label: 'Color', zh: '颜色' },
  { id: 'pressure', label: 'Pressure', zh: '压力' },
  { id: 'properties', label: 'Properties', zh: '属性' },
  { id: 'about', label: 'About', zh: '关于' },
];

const NIB_OPTIONS: Array<{ id: NibType; label: string }> = [
  { id: 'round', label: 'Round stroke' },
  { id: 'square', label: 'Square' },
  { id: 'ellipse', label: 'Ellipse' },
  { id: 'chisel', label: 'Chisel' },
  { id: 'bristle', label: 'Bristle' },
  { id: 'charcoal', label: 'Charcoal' },
  { id: 'chalk', label: 'Chalk' },
  { id: 'crayon', label: 'Wax Crayon' },
  { id: 'watercolor', label: 'Watercolor' },
  { id: 'ink', label: 'Ink Wash' },
  { id: 'spray', label: 'Spray' },
  { id: 'splatter', label: 'Splatter' },
  { id: 'star', label: 'Star' },
  { id: 'polka', label: 'Polka Dot' },
  { id: 'pixel', label: 'Pixel' },
  { id: 'flower', label: 'Flower' },
  { id: 'leaf', label: 'Leaf' },
  { id: 'crack', label: 'Cracks' },
  { id: 'hatching', label: 'Hatching' },
  { id: 'grid', label: 'Grid' },
  { id: 'cream3d', label: '3D Cream' },
  { id: 'tape', label: 'Tape' },
  { id: 'blocks3d', label: '3D Blocks' },
  { id: 'balloon', label: 'Balloon' },
  { id: 'neon', label: 'Neon Glow' },
  { id: 'twocolor', label: 'Two Color' },
];

const BLEND_OPTIONS: BrushBlendMode[] = [
  'normal',
  'multiply',
  'screen',
  'overlay',
  'darken',
  'lighten',
  'lighter',
  'color-dodge',
];

function SliderRow({
  label,
  value,
  min,
  max,
  step = 1,
  unit = '',
  disabled = false,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  unit?: string;
  disabled?: boolean;
  onChange: (v: number) => void;
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${disabled ? 'opacity-40 pointer-events-none' : ''}`}>
      <div className="flex items-center justify-between text-xs">
        <span className="text-[var(--color-studio-muted)]">{label}</span>
        <span className="font-mono text-[11px] tabular-nums text-[var(--color-studio-text)]">
          {Number.isInteger(step) ? Math.round(value) : value.toFixed(2)}
          {unit}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="studio-slider"
      />
    </div>
  );
}

function ToggleRow({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <span className="text-xs text-[var(--color-studio-text)]">{label}</span>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-[var(--color-studio-accent)]' : 'bg-[var(--color-studio-elevated)]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white shadow transition-transform duration-150 ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

function SelectRow<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-4 py-1">
      <span className="text-xs text-[var(--color-studio-muted)]">{label}</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value as T)}
        className="rounded-md bg-[var(--color-studio-surface)] px-2.5 py-1.5 text-xs text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)] focus:ring-[var(--color-studio-accent)]"
      >
        {options.map((o) => (
          <option key={o.value} value={o.value} className="bg-[#181b20]">
            {o.label}
          </option>
        ))}
      </select>
    </div>
  );
}

function PressureCurveEditor({
  curve,
  onChange,
}: {
  curve: PressurePoint[];
  onChange: (next: PressurePoint[]) => void;
}) {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const draggingRef = useRef<number | null>(null);

  const w = 220;
  const h = 132;
  const pad = 12;

  const toSvg = (p: PressurePoint) => ({
    cx: pad + p.x * (w - pad * 2),
    cy: h - pad - p.y * (h - pad * 2),
  });

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const idx = draggingRef.current;
    if (idx === null || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const nx = Math.max(0, Math.min(1, (e.clientX - rect.left - pad) / (w - pad * 2)));
    const ny = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top - pad) / (h - pad * 2)));
    const next = curve.map((p, i) => {
      if (i !== idx) return p;
      if (i === 0) return { x: 0, y: ny };
      if (i === curve.length - 1) return { x: 1, y: ny };
      const minX = curve[i - 1].x + 0.05;
      const maxX = curve[i + 1].x - 0.05;
      return { x: Math.max(minX, Math.min(maxX, nx)), y: ny };
    });
    onChange(next);
  };

  const pts = curve.map(toSvg);
  const polyline = pts.map((p) => `${p.cx},${p.cy}`).join(' ');

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-xs text-[var(--color-studio-muted)]">Pressure Curve</span>
        <div className="flex items-center gap-1">
          {[
            { label: 'Linear', c: LINEAR_CURVE },
            { label: 'Soft', c: SOFT_CURVE },
            { label: 'Firm', c: FIRM_CURVE },
          ].map((preset) => (
            <button
              key={preset.label}
              type="button"
              onClick={() => onChange(preset.c.map((p) => ({ ...p })))}
              className="rounded px-1.5 py-0.5 text-[10px] font-medium text-[var(--color-studio-muted)] bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      <svg
        ref={svgRef}
        width={w}
        height={h}
        viewBox={`0 0 ${w} ${h}`}
        className="w-full max-w-[260px] rounded-md bg-[var(--color-studio-bg)] ring-1 ring-[var(--color-studio-border)] touch-none"
        onPointerMove={handlePointerMove}
        onPointerUp={() => {
          draggingRef.current = null;
        }}
        onPointerLeave={() => {
          draggingRef.current = null;
        }}
      >
        {/* Grid lines */}
        {[0.25, 0.5, 0.75].map((t) => (
          <g key={t} stroke="rgba(255,255,255,0.06)" strokeWidth="1">
            <line x1={pad + t * (w - pad * 2)} y1={pad} x2={pad + t * (w - pad * 2)} y2={h - pad} />
            <line x1={pad} y1={pad + t * (h - pad * 2)} x2={w - pad} y2={pad + t * (h - pad * 2)} />
          </g>
        ))}
        {/* Linear reference */}
        <line
          x1={pad}
          y1={h - pad}
          x2={w - pad}
          y2={pad}
          stroke="rgba(255,255,255,0.14)"
          strokeDasharray="3 3"
        />
        {/* Active curve */}
        <polyline fill="none" stroke="#4c8dff" strokeWidth="2.2" points={polyline} />
        {/* Draggable control handles */}
        {pts.map((p, i) => (
          <circle
            key={i}
            cx={p.cx}
            cy={p.cy}
            r={6}
            fill="#eceef2"
            stroke="#4c8dff"
            strokeWidth={2}
            className="cursor-grab active:cursor-grabbing"
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              draggingRef.current = i;
            }}
          />
        ))}
      </svg>
    </div>
  );
}

export function BrushStudioModal({
  brush,
  primaryColor,
  secondaryColor,
  onSave,
  onDuplicate,
  onDelete,
  onClose,
}: BrushStudioModalProps) {
  const [tab, setTab] = useState<BrushTab>('nib');
  const [name, setName] = useState(brush.name);
  const [settings, setSettings] = useState<BrushSettings>(() => cloneBrushSettings(brush.settings));

  const previewRef = useRef<HTMLCanvasElement | null>(null);
  const padRef = useRef<HTMLCanvasElement | null>(null);
  const padSessionRef = useRef<BrushStrokeSession | null>(null);

  const draftBrush: BrushPreset = {
    ...brush,
    name: name.trim() || brush.name,
    settings,
  };

  useEffect(() => {
    if (previewRef.current) {
      renderBrushPreview(
        previewRef.current,
        draftBrush,
        primaryColor === '#000000' ? '#eceef2' : primaryColor,
        secondaryColor
      );
    }
  });

  const update = <K extends keyof BrushSettings>(section: K, patch: Partial<BrushSettings[K]>) => {
    setSettings((prev) => ({
      ...prev,
      [section]: { ...prev[section], ...patch },
    }));
  };

  const handlePadDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const canvas = padRef.current;
    if (!canvas) return;
    canvas.setPointerCapture(e.pointerId);
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (canvas.width / rect.width);
    const y = (e.clientY - rect.top) * (canvas.height / rect.height);
    const ctx = canvas.getContext('2d')!;
    const session = new BrushStrokeSession({
      ctx,
      width: canvas.width,
      height: canvas.height,
      brush: draftBrush,
      color: primaryColor.toLowerCase() === '#ffffff' ? '#141619' : primaryColor,
      secondaryColor,
      alphaLock: false,
    });
    padSessionRef.current = session;
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.72;
    session.begin({ x, y, pressure, time: e.timeStamp });
  };

  const handlePadMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!padSessionRef.current || !padRef.current) return;
    const rect = padRef.current.getBoundingClientRect();
    const x = (e.clientX - rect.left) * (padRef.current.width / rect.width);
    const y = (e.clientY - rect.top) * (padRef.current.height / rect.height);
    const pressure = e.pointerType === 'pen' && e.pressure > 0 ? e.pressure : 0.72;
    padSessionRef.current.move({ x, y, pressure, time: e.timeStamp });
  };

  const handlePadUp = () => {
    padSessionRef.current?.end();
    padSessionRef.current = null;
  };

  const clearPad = () => {
    const canvas = padRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  };

  const handleReset = () => {
    const def = getDefaultBrushById(brush.id);
    if (def) {
      setSettings(cloneBrushSettings(def.settings));
      setName(def.name);
    }
  };

  const category = BRUSH_CATEGORIES.find((c) => c.id === brush.categoryId);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Brush Studio"
    >
      <div className="flex h-[min(700px,92vh)] w-[min(960px,96vw)] flex-col overflow-hidden rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] shadow-2xl">
        {/* Top Modal Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-[var(--color-studio-border)] px-5 py-3.5">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-[15px] font-semibold text-[var(--color-studio-text)] whitespace-nowrap">
              Brush Studio
            </h2>
            <span className="text-[var(--color-studio-dim)]">/</span>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-label="Brush name"
              className="min-w-[140px] max-w-[260px] rounded bg-[var(--color-studio-surface)] px-2 py-1 text-xs font-medium text-[var(--color-studio-text)] outline-none ring-1 ring-transparent focus:ring-[var(--color-studio-accent)]"
            />
            <span className="hidden sm:inline text-xs text-[var(--color-studio-dim)] truncate">
              {brush.zhName}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {brush.source === 'built-in' && (
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
            )}
            <button
              type="button"
              onClick={() => onDuplicate(draftBrush)}
              className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicate
            </button>
            {brush.source === 'custom' && (
              <button
                type="button"
                onClick={() => onDelete(brush.id)}
                className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs text-red-400 hover:bg-red-500/15"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onSave(draftBrush);
                onClose();
              }}
              className="rounded-md bg-[var(--color-studio-accent)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)]"
            >
              Done
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Brush Studio"
              className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body: 8 Tabs Rail | Settings Form | Live Drawing Pad */}
        <div className="flex flex-1 min-h-0">
          {/* 8 Tabs Column */}
          <nav
            aria-label="Brush setting tabs"
            className="flex w-[144px] shrink-0 flex-col gap-0.5 border-r border-[var(--color-studio-border)] bg-[var(--color-studio-bg)]/60 p-2"
          >
            {TABS.map((t) => {
              const active = tab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setTab(t.id)}
                  className={`flex items-center justify-between rounded-md px-3 py-2 text-left text-xs transition-colors ${
                    active
                      ? 'bg-[var(--color-studio-accent)]/16 text-[var(--color-studio-accent)] font-medium'
                      : 'text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]'
                  }`}
                >
                  <span>{t.label}</span>
                  <span className="text-[10px] opacity-65">{t.zh}</span>
                </button>
              );
            })}
          </nav>

          {/* Active Tab Controls */}
          <div className="flex-1 overflow-y-auto px-6 py-5">
            {tab === 'nib' && (
              <div className="flex flex-col gap-4">
                <SelectRow
                  label="Nib"
                  value={settings.nib.nibType}
                  options={NIB_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
                  onChange={(v) => update('nib', { nibType: v })}
                />
                <SliderRow
                  label="Hardness"
                  value={settings.nib.hardness}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => update('nib', { hardness: v })}
                />
                <SliderRow
                  label="Roundness"
                  value={settings.nib.roundness}
                  min={5}
                  max={100}
                  unit="%"
                  onChange={(v) => update('nib', { roundness: v })}
                />
                <SelectRow
                  label="Roundness direction"
                  value={settings.nib.roundnessDirection}
                  options={[
                    { value: 'vertical', label: 'Vertical' },
                    { value: 'horizontal', label: 'Horizontal' },
                  ]}
                  onChange={(v) => update('nib', { roundnessDirection: v })}
                />
                <SliderRow
                  label="Angle rotation"
                  value={settings.nib.angleRotation}
                  min={0}
                  max={360}
                  unit="°"
                  onChange={(v) => update('nib', { angleRotation: v })}
                />
                <SliderRow
                  label="Angle rotation random"
                  value={settings.nib.angleRotationRandom}
                  min={0}
                  max={180}
                  unit="°"
                  onChange={(v) => update('nib', { angleRotationRandom: v })}
                />
                <SelectRow<RotationMode>
                  label="Rotation mode"
                  value={settings.nib.rotationMode}
                  options={[
                    { value: 'stroke-direction', label: 'Stroke direction' },
                    { value: 'random', label: 'Random' },
                    { value: 'none', label: 'Fixed' },
                  ]}
                  onChange={(v) => update('nib', { rotationMode: v })}
                />
                <span className="h-px bg-[var(--color-studio-border)]" />
                <SliderRow
                  label="Hollowness"
                  value={settings.nib.hollowness}
                  min={0}
                  max={92}
                  unit="%"
                  onChange={(v) => update('nib', { hollowness: v })}
                />
                <SliderRow
                  label="Hollow opacity"
                  value={settings.nib.hollowOpacity}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={settings.nib.hollowness === 0}
                  onChange={(v) => update('nib', { hollowOpacity: v })}
                />
                <ToggleRow
                  label="Hollow opacity independent"
                  checked={settings.nib.hollowOpacityIndependent}
                  onChange={(v) => update('nib', { hollowOpacityIndependent: v })}
                />
                <span className="h-px bg-[var(--color-studio-border)]" />
                <ToggleRow
                  label="Random horizontal flip"
                  checked={settings.nib.randomFlipH}
                  onChange={(v) => update('nib', { randomFlipH: v })}
                />
                <ToggleRow
                  label="Random vertical flip"
                  checked={settings.nib.randomFlipV}
                  onChange={(v) => update('nib', { randomFlipV: v })}
                />
                <SelectRow
                  label="Anti-aliasing"
                  value={settings.nib.antiAliasing}
                  options={[
                    { value: 'none', label: 'None' },
                    { value: 'low', label: 'Low' },
                    { value: 'high', label: 'High' },
                  ]}
                  onChange={(v) => update('nib', { antiAliasing: v })}
                />
              </div>
            )}

            {tab === 'line' && (
              <div className="flex flex-col gap-4">
                <SliderRow
                  label="Brush size"
                  value={settings.line.size}
                  min={1}
                  max={160}
                  unit="px"
                  onChange={(v) => update('line', { size: v })}
                />
                <SliderRow
                  label="Opacity"
                  value={settings.line.opacity}
                  min={1}
                  max={100}
                  unit="%"
                  onChange={(v) => update('line', { opacity: v })}
                />
                <SliderRow
                  label="Flow"
                  value={settings.line.flow}
                  min={1}
                  max={100}
                  unit="%"
                  onChange={(v) => update('line', { flow: v })}
                />
                <SliderRow
                  label="Spacing"
                  value={settings.line.spacing}
                  min={1}
                  max={180}
                  step={0.5}
                  unit="%"
                  onChange={(v) => update('line', { spacing: v })}
                />
                <SliderRow
                  label="Stabilizer (Smoothing)"
                  value={settings.line.stabilizer}
                  min={0}
                  max={96}
                  unit="%"
                  onChange={(v) => update('line', { stabilizer: v })}
                />
                <SliderRow
                  label="Size random"
                  value={settings.line.sizeRandom}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => update('line', { sizeRandom: v })}
                />
                <SliderRow
                  label="Flow random"
                  value={settings.line.flowRandom}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => update('line', { flowRandom: v })}
                />
                <SliderRow
                  label="Spacing random"
                  value={settings.line.spacingRandom}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => update('line', { spacingRandom: v })}
                />
                <ToggleRow
                  label="Ribbon mode"
                  checked={settings.line.ribbon}
                  onChange={(v) => update('line', { ribbon: v })}
                />
                <span className="h-px bg-[var(--color-studio-border)]" />
                <ToggleRow
                  label="Scatter"
                  checked={settings.line.scatterEnabled}
                  onChange={(v) => update('line', { scatterEnabled: v })}
                />
                <SliderRow
                  label="Scatter amount"
                  value={settings.line.scatterAmount}
                  min={0}
                  max={300}
                  unit="%"
                  disabled={!settings.line.scatterEnabled}
                  onChange={(v) => update('line', { scatterAmount: v })}
                />
                <SliderRow
                  label="Scatter count"
                  value={settings.line.scatterCount}
                  min={1}
                  max={12}
                  disabled={!settings.line.scatterEnabled}
                  onChange={(v) => update('line', { scatterCount: v })}
                />
                <ToggleRow
                  label="Scatter two-axis"
                  checked={settings.line.scatterTwoAxis}
                  onChange={(v) => update('line', { scatterTwoAxis: v })}
                />
                <span className="h-px bg-[var(--color-studio-border)]" />
                <ToggleRow
                  label="Taper"
                  checked={settings.line.taperEnabled}
                  onChange={(v) => update('line', { taperEnabled: v })}
                />
                <SliderRow
                  label="Taper size strength"
                  value={settings.line.taperSizeStrength}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.line.taperEnabled}
                  onChange={(v) => update('line', { taperSizeStrength: v })}
                />
                <SliderRow
                  label="Taper opacity strength"
                  value={settings.line.taperOpacityStrength}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.line.taperEnabled}
                  onChange={(v) => update('line', { taperOpacityStrength: v })}
                />
              </div>
            )}

            {tab === 'texture' && (
              <div className="flex flex-col gap-4">
                <ToggleRow
                  label="Enable texture"
                  checked={settings.texture.enabled}
                  onChange={(v) =>
                    update('texture', {
                      enabled: v,
                      pattern: v && settings.texture.pattern === 'none' ? 'paper-fine' : settings.texture.pattern,
                    })
                  }
                />
                <SelectRow<TexturePatternId>
                  label="Pattern"
                  value={settings.texture.pattern}
                  options={TEXTURE_OPTIONS.map((o) => ({ value: o.id, label: o.label }))}
                  onChange={(v) => update('texture', { pattern: v, enabled: v !== 'none' })}
                />
                <SliderRow
                  label="Scale"
                  value={settings.texture.scale}
                  min={25}
                  max={350}
                  unit="%"
                  disabled={!settings.texture.enabled}
                  onChange={(v) => update('texture', { scale: v })}
                />
                <SliderRow
                  label="Depth"
                  value={settings.texture.depth}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.texture.enabled}
                  onChange={(v) => update('texture', { depth: v })}
                />
                <SliderRow
                  label="Depth jitter"
                  value={settings.texture.depthJitter}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.texture.enabled}
                  onChange={(v) => update('texture', { depthJitter: v })}
                />
                <SliderRow
                  label="Brightness"
                  value={settings.texture.brightness}
                  min={-100}
                  max={100}
                  disabled={!settings.texture.enabled}
                  onChange={(v) => update('texture', { brightness: v })}
                />
                <SliderRow
                  label="Contrast"
                  value={settings.texture.contrast}
                  min={0}
                  max={200}
                  disabled={!settings.texture.enabled}
                  onChange={(v) => update('texture', { contrast: v })}
                />
                <ToggleRow
                  label="Texture per nib"
                  checked={settings.texture.texturePerNib}
                  onChange={(v) => update('texture', { texturePerNib: v })}
                />
                <ToggleRow
                  label="Random offset"
                  checked={settings.texture.randomOffset}
                  onChange={(v) => update('texture', { randomOffset: v })}
                />
                <ToggleRow
                  label="Invert pattern"
                  checked={settings.texture.invertPattern}
                  onChange={(v) => update('texture', { invertPattern: v })}
                />
                <SelectRow<BrushBlendMode>
                  label="Blend mode"
                  value={settings.texture.blendMode}
                  options={BLEND_OPTIONS.map((m) => ({ value: m, label: m }))}
                  onChange={(v) => update('texture', { blendMode: v })}
                />
              </div>
            )}

            {tab === 'render' && (
              <div className="flex flex-col gap-4">
                <SelectRow<BrushBlendMode>
                  label="Brush blend mode"
                  value={settings.render.blendMode}
                  options={BLEND_OPTIONS.map((m) => ({ value: m, label: m }))}
                  onChange={(v) => update('render', { blendMode: v })}
                />
                <ToggleRow
                  label="Strong blend"
                  checked={settings.render.strongBlend}
                  onChange={(v) => update('render', { strongBlend: v })}
                />
                <SliderRow
                  label="Blend amount"
                  value={settings.render.blendAmount}
                  min={0}
                  max={1}
                  step={0.05}
                  onChange={(v) => update('render', { blendAmount: v })}
                />
                <span className="h-px bg-[var(--color-studio-border)]" />
                <ToggleRow
                  label="Wet edge"
                  checked={settings.render.wetEdgeEnabled}
                  onChange={(v) => update('render', { wetEdgeEnabled: v })}
                />
                <SliderRow
                  label="Wet edge strength"
                  value={settings.render.wetEdgeStrength}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.render.wetEdgeEnabled}
                  onChange={(v) => update('render', { wetEdgeStrength: v })}
                />
                <SliderRow
                  label="Wet edge depth"
                  value={settings.render.wetEdgeDepth}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.render.wetEdgeEnabled}
                  onChange={(v) => update('render', { wetEdgeDepth: v })}
                />
                <span className="h-px bg-[var(--color-studio-border)]" />
                <ToggleRow
                  label="Color mixing"
                  checked={settings.render.colorMixingEnabled}
                  onChange={(v) => update('render', { colorMixingEnabled: v })}
                />
                <SliderRow
                  label="Mix"
                  value={settings.render.colorMixingMix}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.render.colorMixingEnabled}
                  onChange={(v) => update('render', { colorMixingMix: v })}
                />
                <SliderRow
                  label="Color stretch"
                  value={settings.render.colorMixingStretch}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.render.colorMixingEnabled}
                  onChange={(v) => update('render', { colorMixingStretch: v })}
                />
                <SliderRow
                  label="Water amount"
                  value={settings.render.colorMixingWater}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.render.colorMixingEnabled}
                  onChange={(v) => update('render', { colorMixingWater: v })}
                />
                <SliderRow
                  label="Blur"
                  value={settings.render.colorMixingBlur}
                  min={0}
                  max={100}
                  disabled={!settings.render.colorMixingEnabled}
                  onChange={(v) => update('render', { colorMixingBlur: v })}
                />
              </div>
            )}

            {tab === 'color' && (
              <div className="flex flex-col gap-4">
                <ToggleRow
                  label="Color dynamics"
                  checked={settings.color.dynamicsEnabled}
                  onChange={(v) => update('color', { dynamicsEnabled: v })}
                />
                <SliderRow
                  label="Hue jitter"
                  value={settings.color.hueJitter}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.color.dynamicsEnabled}
                  onChange={(v) => update('color', { hueJitter: v })}
                />
                <SliderRow
                  label="Saturation jitter"
                  value={settings.color.saturationJitter}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.color.dynamicsEnabled}
                  onChange={(v) => update('color', { saturationJitter: v })}
                />
                <SliderRow
                  label="Brightness jitter"
                  value={settings.color.brightnessJitter}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.color.dynamicsEnabled}
                  onChange={(v) => update('color', { brightnessJitter: v })}
                />
                <SliderRow
                  label="Secondary color mix"
                  value={settings.color.secondaryColorMix}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.color.dynamicsEnabled}
                  onChange={(v) => update('color', { secondaryColorMix: v })}
                />
                <ToggleRow
                  label="Apply per nib"
                  checked={settings.color.applyPerNib}
                  onChange={(v) => update('color', { applyPerNib: v })}
                />
                <span className="h-px bg-[var(--color-studio-border)]" />
                <ToggleRow
                  label="Color pressure"
                  checked={settings.color.pressureEnabled}
                  onChange={(v) => update('color', { pressureEnabled: v })}
                />
                <SliderRow
                  label="Pressure hue"
                  value={settings.color.pressureHue}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.color.pressureEnabled}
                  onChange={(v) => update('color', { pressureHue: v })}
                />
                <SliderRow
                  label="Pressure secondary color"
                  value={settings.color.pressureSecondaryColor}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.color.pressureEnabled}
                  onChange={(v) => update('color', { pressureSecondaryColor: v })}
                />
                <SliderRow
                  label="Minimum pressure"
                  value={settings.color.pressureMin}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.color.pressureEnabled}
                  onChange={(v) => update('color', { pressureMin: v })}
                />
              </div>
            )}

            {tab === 'pressure' && (
              <div className="flex flex-col gap-4">
                <PressureCurveEditor
                  curve={settings.pressure.curve}
                  onChange={(curve) => update('pressure', { curve })}
                />
                <span className="h-px bg-[var(--color-studio-border)]" />
                <ToggleRow
                  label="Size pressure"
                  checked={settings.pressure.sizePressure}
                  onChange={(v) => update('pressure', { sizePressure: v })}
                />
                <SliderRow
                  label="Minimum diameter"
                  value={settings.pressure.sizeMinDiameter}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.pressure.sizePressure}
                  onChange={(v) => update('pressure', { sizeMinDiameter: v })}
                />
                <SliderRow
                  label="Size pressure influence"
                  value={settings.pressure.sizeInfluence}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.pressure.sizePressure}
                  onChange={(v) => update('pressure', { sizeInfluence: v })}
                />
                <SliderRow
                  label="Flow pressure minimum"
                  value={settings.pressure.flowMin}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => update('pressure', { flowMin: v })}
                />
                <SliderRow
                  label="Flow pressure influence"
                  value={settings.pressure.flowInfluence}
                  min={0}
                  max={100}
                  unit="%"
                  onChange={(v) => update('pressure', { flowInfluence: v })}
                />
                <ToggleRow
                  label="Transfer (Opacity pressure)"
                  checked={settings.pressure.transfer}
                  onChange={(v) => update('pressure', { transfer: v })}
                />
                <SliderRow
                  label="Minimum opacity"
                  value={settings.pressure.transferMinOpacity}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.pressure.transfer}
                  onChange={(v) => update('pressure', { transferMinOpacity: v })}
                />
                <ToggleRow
                  label="Tilt dynamics"
                  checked={settings.pressure.tiltEnabled}
                  onChange={(v) => update('pressure', { tiltEnabled: v })}
                />
                <SliderRow
                  label="Tilt spread"
                  value={settings.pressure.tiltSpread}
                  min={0}
                  max={100}
                  unit="%"
                  disabled={!settings.pressure.tiltEnabled}
                  onChange={(v) => update('pressure', { tiltSpread: v })}
                />
                <ToggleRow
                  label="Speed simulates brush pressure"
                  checked={settings.pressure.speedSimulatesPressure}
                  onChange={(v) => update('pressure', { speedSimulatesPressure: v })}
                />
              </div>
            )}

            {tab === 'properties' && (
              <div className="flex flex-col gap-4">
                <SelectRow
                  label="Brush engine"
                  value={settings.properties.engine}
                  options={[
                    { value: 'legacy', label: 'Legacy' },
                    { value: 'standard', label: 'Standard' },
                    { value: 'pixel', label: 'Pixel Grid' },
                    { value: 'vector-glow', label: 'Vector Glow' },
                  ]}
                  onChange={(v) => update('properties', { engine: v })}
                />
                <SelectRow
                  label="Cursor while drawing"
                  value={settings.properties.cursorDrawing}
                  options={[
                    { value: 'ring', label: 'Outline ring' },
                    { value: 'crosshair', label: 'Crosshair' },
                    { value: 'hidden', label: 'Hidden' },
                  ]}
                  onChange={(v) => update('properties', { cursorDrawing: v })}
                />
                <SelectRow
                  label="Cursor while hovering"
                  value={settings.properties.cursorHover}
                  options={[
                    { value: 'ring', label: 'Outline ring' },
                    { value: 'crosshair', label: 'Crosshair' },
                    { value: 'hidden', label: 'Hidden' },
                  ]}
                  onChange={(v) => update('properties', { cursorHover: v })}
                />
                <SliderRow
                  label="Brush max size scale"
                  value={settings.properties.maxSize}
                  min={20}
                  max={200}
                  unit="%"
                  onChange={(v) => update('properties', { maxSize: v })}
                />
                <ToggleRow
                  label="Use as eraser"
                  checked={Boolean(settings.properties.isEraser)}
                  onChange={(v) => update('properties', { isEraser: v })}
                />
              </div>
            )}

            {tab === 'about' && (
              <div className="flex flex-col gap-3 text-xs">
                <div className="flex items-center justify-between border-b border-[var(--color-studio-border)] py-2">
                  <span className="text-[var(--color-studio-muted)]">Brush name</span>
                  <span className="text-[var(--color-studio-text)] font-medium">{name}</span>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--color-studio-border)] py-2">
                  <span className="text-[var(--color-studio-muted)]">Chinese name</span>
                  <span className="text-[var(--color-studio-text)]">{brush.zhName}</span>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--color-studio-border)] py-2">
                  <span className="text-[var(--color-studio-muted)]">Category</span>
                  <span className="text-[var(--color-studio-text)]">
                    {category ? `${category.name} (${category.zhName})` : brush.categoryId}
                  </span>
                </div>
                <div className="flex items-center justify-between border-b border-[var(--color-studio-border)] py-2">
                  <span className="text-[var(--color-studio-muted)]">Material source</span>
                  <span className="text-[var(--color-studio-text)]">
                    {brush.source === 'custom' ? 'Custom user brush' : 'Built-in preset'}
                  </span>
                </div>
                <div className="flex items-center justify-between py-2">
                  <span className="text-[var(--color-studio-muted)]">Parameter profile</span>
                  <span className="text-[var(--color-studio-text)] capitalize">
                    {brush.specSource === 'exact'
                      ? 'Exact specification'
                      : brush.specSource === 'estimated'
                        ? 'Estimated from Round Tip'
                        : 'Category tuned preset'}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* Right Live Drawing Pad */}
          <div className="hidden md:flex w-[300px] shrink-0 flex-col gap-4 border-l border-[var(--color-studio-border)] bg-[var(--color-studio-bg)]/40 p-4">
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-medium text-[var(--color-studio-muted)]">
                Stroke Preview
              </span>
              <div className="rounded-md bg-[var(--color-studio-surface)] p-2 ring-1 ring-[var(--color-studio-border)]">
                <canvas ref={previewRef} width={250} height={54} className="h-12 w-full" />
              </div>
            </div>

            <div className="flex flex-1 flex-col gap-1.5 min-h-0">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-medium text-[var(--color-studio-muted)]">
                  Drawing Pad
                </span>
                <button
                  type="button"
                  onClick={clearPad}
                  className="text-[11px] text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]"
                >
                  Clear Pad
                </button>
              </div>
              <canvas
                ref={padRef}
                width={520}
                height={680}
                onPointerDown={handlePadDown}
                onPointerMove={handlePadMove}
                onPointerUp={handlePadUp}
                onPointerCancel={handlePadUp}
                className="flex-1 w-full rounded-md bg-white cursor-crosshair touch-none shadow-inner"
              />
              <p className="text-[11px] text-[var(--color-studio-dim)]">
                Draw here to test nib, texture, flow, and pressure live before saving.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
