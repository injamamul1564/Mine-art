import React, { useRef, useState } from 'react';
import { Blend, Brush, LayoutGrid, Pipette } from 'lucide-react';
import { ToolType } from '../types/paint';
import { StudioEraserIcon } from './ToolIcons';

interface ToolRailProps {
  activeTool: ToolType;
  brushesOpen: boolean;
  colorsOpen: boolean;
  toolsOpen: boolean;
  smudgeOpen: boolean;
  brushSize: number;
  brushOpacity: number;
  primaryColor: string;
  secondaryColor: string;
  activeColorSlot: 'primary' | 'secondary';
  onTapBrush: () => void;
  onTapSmudge: () => void;
  onSelectTool: (tool: ToolType) => void;
  onTapColors: () => void;
  onSwapColors: () => void;
  onTapToolsGrid: () => void;
  onSizeChange: (size: number) => void;
  onOpacityChange: (opacity: number) => void;
}

function VerticalPillSlider({
  label,
  value,
  min,
  max,
  color,
  previewOpacity,
  previewSize,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  color: string;
  previewOpacity: number;
  previewSize: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
}) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const draggingRef = useRef(false);
  const [dragging, setDragging] = useState(false);

  const ratio = Math.max(0, Math.min(1, (value - min) / (max - min)));

  const updateFromPointer = (clientY: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const pad = 14;
    const usable = Math.max(1, rect.height - pad * 2);
    const t = 1 - (clientY - rect.top - pad) / usable;
    const clamped = Math.max(0, Math.min(1, t));
    onChange(Math.round(min + clamped * (max - min)));
  };

  const dotPx = Math.max(4, Math.min(34, previewSize * 0.34));

  return (
    <div className="relative flex flex-col items-center">
      {dragging && (
        <div className="pointer-events-none absolute left-12 top-1/2 z-50 flex -translate-y-1/2 items-center gap-2.5 rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)]/95 px-3 py-2 shadow-2xl backdrop-blur-md">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-black/30 ring-1 ring-white/10">
            <span
              className="rounded-full shadow"
              style={{
                width: dotPx,
                height: dotPx,
                backgroundColor: color,
                opacity: Math.max(0.08, previewOpacity / 100),
              }}
            />
          </div>
          <div className="flex w-24 flex-col gap-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-medium text-[var(--color-studio-muted)]">
                {label === 'S' ? 'Size' : 'Opacity'}
              </span>
              <span className="font-mono font-semibold tabular-nums text-[var(--color-studio-text)]">
                {format(value)}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
              <div
                className="h-full rounded-full bg-[var(--color-studio-accent)]"
                style={{ width: `${ratio * 100}%` }}
              />
            </div>
          </div>
        </div>
      )}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label={label === 'S' ? 'Brush size' : 'Brush opacity'}
        aria-valuemin={min}
        aria-valuemax={max}
        aria-valuenow={Math.round(value)}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          draggingRef.current = true;
          setDragging(true);
          updateFromPointer(e.clientY);
        }}
        onPointerMove={(e) => {
          if (draggingRef.current) updateFromPointer(e.clientY);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
          setDragging(false);
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
          setDragging(false);
        }}
        className="relative flex h-28 w-8 cursor-ns-resize items-center justify-center rounded-full bg-[var(--color-studio-surface)]/95 ring-1 ring-[var(--color-studio-border)] touch-none transition-colors hover:bg-[var(--color-studio-elevated)]"
      >
        {/* Subtle active fill rising from bottom */}
        <div
          className="pointer-events-none absolute bottom-1 left-1 right-1 rounded-full bg-[var(--color-studio-accent)]/25"
          style={{ height: `calc(${ratio * 100}% - 4px)`, minHeight: 0 }}
        />

        {/* Circular draggable thumb with S / O badge */}
        <div
          className={`pointer-events-none absolute left-1/2 flex h-6 w-6 -translate-x-1/2 items-center justify-center rounded-full border bg-[var(--color-studio-panel)] text-[11px] font-semibold shadow-md transition-transform ${
            dragging
              ? 'scale-110 border-[var(--color-studio-accent)] text-[var(--color-studio-accent)]'
              : 'border-white/30 text-[var(--color-studio-text)]'
          }`}
          style={{
            bottom: `calc(${ratio * 100}% * (1 - 28 / 112) + 2px)`,
          }}
        >
          {label}
        </div>
      </div>
    </div>
  );
}

export function ToolRail({
  activeTool,
  brushesOpen,
  colorsOpen,
  toolsOpen,
  smudgeOpen,
  brushSize,
  brushOpacity,
  primaryColor,
  secondaryColor,
  activeColorSlot,
  onTapBrush,
  onTapSmudge,
  onSelectTool,
  onTapColors,
  onSwapColors,
  onTapToolsGrid,
  onSizeChange,
  onOpacityChange,
}: ToolRailProps) {
  const brushActive = activeTool === 'brush' || brushesOpen;
  const activeHex = activeColorSlot === 'primary' ? primaryColor : secondaryColor;
  const otherHex = activeColorSlot === 'primary' ? secondaryColor : primaryColor;

  return (
    <aside className="relative z-40 flex w-12 shrink-0 flex-col items-center justify-between border-r border-[var(--color-studio-border)] bg-[var(--color-studio-panel)] py-2.5">
      {/* Top 6 primary studio tool icons matching clean mobile layout */}
      <div className="flex flex-col items-center gap-1.5">
        {/* 1. Brush (with corner caret indicating dropdown toggle) */}
        <button
          type="button"
          onClick={onTapBrush}
          title={brushesOpen ? 'Hide Brushes' : 'Show Brushes (B)'}
          aria-label="Brushes"
          aria-expanded={brushesOpen}
          className={`relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors active:scale-95 ${
            brushActive
              ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
              : 'text-[var(--color-studio-text)]/85 hover:bg-[var(--color-studio-surface)]'
          }`}
        >
          <Brush className="h-5 w-5" />
          <span
            aria-hidden="true"
            className={`absolute bottom-1.5 right-1.5 h-0 w-0 border-b-[5px] border-l-[5px] border-l-transparent ${
              brushActive
                ? 'border-b-[var(--color-studio-accent)]'
                : 'border-b-[var(--color-studio-muted)]'
            }`}
          />
        </button>

        {/* 2. Blend / Smudge (tap again to open smudge settings) */}
        <button
          type="button"
          onClick={onTapSmudge}
          title="Blend / Smudge (S) · Tap again for settings"
          aria-label="Blend"
          aria-pressed={activeTool === 'smudge'}
          className={`relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors active:scale-95 ${
            activeTool === 'smudge' || smudgeOpen
              ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
              : 'text-[var(--color-studio-text)]/85 hover:bg-[var(--color-studio-surface)]'
          }`}
        >
          <Blend className="h-5 w-5" />
          <span
            aria-hidden="true"
            className={`absolute bottom-1.5 right-1.5 h-0 w-0 border-b-[5px] border-l-[5px] border-l-transparent ${
              smudgeOpen || activeTool === 'smudge'
                ? 'border-b-[var(--color-studio-accent)]'
                : 'border-b-[var(--color-studio-muted)]'
            }`}
          />
        </button>

        {/* 3. Eraser */}
        <button
          type="button"
          onClick={() => onSelectTool('eraser')}
          title="Eraser (E)"
          aria-label="Eraser"
          aria-pressed={activeTool === 'eraser'}
          className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors active:scale-95 ${
            activeTool === 'eraser'
              ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
              : 'text-[var(--color-studio-text)]/85 hover:bg-[var(--color-studio-surface)]'
          }`}
        >
          <StudioEraserIcon className="h-5 w-5" />
        </button>

        {/* 4. Handy 1st & 2nd Color Slots (tap main circle to open Colors, tap 2nd dot to swap!) */}
        <div className="relative flex h-11 w-10 items-center justify-center">
          <button
            type="button"
            onClick={onTapColors}
            title={colorsOpen ? 'Close Colors' : `Colors (${activeHex.toUpperCase()})`}
            aria-label="Colors"
            aria-expanded={colorsOpen}
            className={`flex h-9 w-9 items-center justify-center rounded-lg transition-colors active:scale-95 ${
              colorsOpen
                ? 'bg-[var(--color-studio-accent)]/20'
                : 'hover:bg-[var(--color-studio-surface)]'
            }`}
          >
            <span
              className={`h-6 w-6 rounded-full shadow-md transition-transform ${
                colorsOpen
                  ? 'scale-105 ring-2 ring-[var(--color-studio-accent)]'
                  : 'ring-2 ring-white/40'
              }`}
              style={{ backgroundColor: activeHex }}
            />
          </button>
          <button
            type="button"
            onClick={onSwapColors}
            title={`Swap 1st & 2nd color (${otherHex.toUpperCase()})`}
            aria-label="Swap primary and secondary color"
            className="absolute bottom-0.5 right-0.5 h-3.5 w-3.5 rounded-full ring-2 ring-[var(--color-studio-panel)] transition-transform hover:scale-125 active:scale-90"
            style={{ backgroundColor: otherHex }}
          />
        </div>

        {/* 5. Eyedropper */}
        <button
          type="button"
          onClick={() => onSelectTool('eyedropper')}
          title="Eyedropper (I)"
          aria-label="Eyedropper"
          aria-pressed={activeTool === 'eyedropper'}
          className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors active:scale-95 ${
            activeTool === 'eyedropper'
              ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
              : 'text-[var(--color-studio-text)]/85 hover:bg-[var(--color-studio-surface)]'
          }`}
        >
          <Pipette className="h-5 w-5" />
        </button>

        {/* 6. Tools Grid (Fill, Pan, Lasso, Symmetry, Reference, QR, Frame) */}
        <button
          type="button"
          onClick={onTapToolsGrid}
          title={toolsOpen ? 'Hide Tools' : 'More Tools (Lasso, Mirror, Reference, QR)'}
          aria-label="More Tools"
          aria-expanded={toolsOpen}
          className={`relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors active:scale-95 ${
            toolsOpen ||
            activeTool === 'fill' ||
            activeTool === 'pan' ||
            activeTool === 'lasso' ||
            activeTool === 'lasso-fill' ||
            activeTool === 'lasso-erase'
              ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
              : 'text-[var(--color-studio-text)]/85 hover:bg-[var(--color-studio-surface)]'
          }`}
        >
          <LayoutGrid className="h-5 w-5" />
          <span
            aria-hidden="true"
            className={`absolute bottom-1.5 right-1.5 h-0 w-0 border-b-[5px] border-l-[5px] border-l-transparent ${
              toolsOpen
                ? 'border-b-[var(--color-studio-accent)]'
                : 'border-b-[var(--color-studio-muted)]'
            }`}
          />
        </button>
      </div>

      {/* Bottom vertical Size (S) & Opacity (O) pill sliders with live preview bar */}
      <div className="flex flex-col items-center gap-3 pb-1">
        <VerticalPillSlider
          label="S"
          value={brushSize}
          min={1}
          max={160}
          color={activeHex}
          previewSize={brushSize}
          previewOpacity={brushOpacity}
          format={(v) => `${v}px`}
          onChange={onSizeChange}
        />
        <VerticalPillSlider
          label="O"
          value={brushOpacity}
          min={1}
          max={100}
          color={activeHex}
          previewSize={brushSize}
          previewOpacity={brushOpacity}
          format={(v) => `${v}%`}
          onChange={onOpacityChange}
        />
      </div>
    </aside>
  );
}
