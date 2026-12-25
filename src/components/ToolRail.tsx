import React, { useRef, useState } from 'react';
import { Blend, Brush, Eraser, LayoutGrid, Pipette } from 'lucide-react';
import { ToolType } from '../types/paint';

interface ToolRailProps {
  activeTool: ToolType;
  brushesOpen: boolean;
  colorsOpen: boolean;
  toolsOpen: boolean;
  brushSize: number;
  brushOpacity: number;
  primaryColor: string;
  secondaryColor: string;
  onTapBrush: () => void;
  onSelectTool: (tool: ToolType) => void;
  onTapColors: () => void;
  onTapToolsGrid: () => void;
  onSizeChange: (size: number) => void;
  onOpacityChange: (opacity: number) => void;
}

function VerticalPillSlider({
  label,
  value,
  min,
  max,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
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

  return (
    <div className="relative flex flex-col items-center">
      {dragging && (
        <div className="pointer-events-none absolute left-11 top-1/2 -translate-y-1/2 whitespace-nowrap rounded-md bg-[var(--color-studio-elevated)] px-2 py-1 font-mono text-[11px] tabular-nums text-[var(--color-studio-text)] shadow-lg ring-1 ring-[var(--color-studio-border-strong)]">
          {format(value)}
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
  brushSize,
  brushOpacity,
  primaryColor,
  secondaryColor,
  onTapBrush,
  onSelectTool,
  onTapColors,
  onTapToolsGrid,
  onSizeChange,
  onOpacityChange,
}: ToolRailProps) {
  const brushActive = activeTool === 'brush' || brushesOpen;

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

        {/* 2. Blend / Smudge */}
        <button
          type="button"
          onClick={() => onSelectTool('smudge')}
          title="Blend / Smudge (S)"
          aria-label="Blend"
          aria-pressed={activeTool === 'smudge'}
          className={`flex h-10 w-10 items-center justify-center rounded-lg transition-colors active:scale-95 ${
            activeTool === 'smudge'
              ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
              : 'text-[var(--color-studio-text)]/85 hover:bg-[var(--color-studio-surface)]'
          }`}
        >
          <Blend className="h-5 w-5" />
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
          <Eraser className="h-5 w-5" />
        </button>

        {/* 4. Color Circle (toggles Colors dropdown; shows subtle secondary dot) */}
        <button
          type="button"
          onClick={onTapColors}
          title={colorsOpen ? 'Close Colors' : `Colors (${primaryColor.toUpperCase()})`}
          aria-label="Colors"
          aria-expanded={colorsOpen}
          className={`relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors active:scale-95 ${
            colorsOpen
              ? 'bg-[var(--color-studio-accent)]/20'
              : 'hover:bg-[var(--color-studio-surface)]'
          }`}
        >
          <span
            className={`h-6 w-6 rounded-full shadow-md transition-transform ${
              colorsOpen
                ? 'scale-105 ring-2 ring-[var(--color-studio-accent)]'
                : 'ring-1 ring-white/30'
            }`}
            style={{ backgroundColor: primaryColor }}
          />
          <span
            className="absolute bottom-1.5 right-1.5 h-2.5 w-2.5 rounded-full ring-1 ring-[var(--color-studio-panel)]"
            style={{ backgroundColor: secondaryColor }}
          />
        </button>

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

        {/* 6. Tools Grid (toggles quick studio actions dropdown) */}
        <button
          type="button"
          onClick={onTapToolsGrid}
          title={toolsOpen ? 'Hide Tools' : 'More Tools'}
          aria-label="More Tools"
          aria-expanded={toolsOpen}
          className={`relative flex h-10 w-10 items-center justify-center rounded-lg transition-colors active:scale-95 ${
            toolsOpen || activeTool === 'fill' || activeTool === 'pan'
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

      {/* Bottom vertical Size (S) & Opacity (O) pill sliders */}
      <div className="flex flex-col items-center gap-3 pb-1">
        <VerticalPillSlider
          label="S"
          value={brushSize}
          min={1}
          max={160}
          format={(v) => `${v}px`}
          onChange={onSizeChange}
        />
        <VerticalPillSlider
          label="O"
          value={brushOpacity}
          min={1}
          max={100}
          format={(v) => `${v}%`}
          onChange={onOpacityChange}
        />
      </div>
    </aside>
  );
}
