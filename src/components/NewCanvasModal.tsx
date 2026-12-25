import { useState } from 'react';
import { X } from 'lucide-react';
import { CanvasConfig } from '../types/paint';

interface NewCanvasModalProps {
  current: CanvasConfig;
  onCreate: (config: CanvasConfig) => void;
  onClose: () => void;
}

const PRESETS = [
  { label: '9:16', width: 1080, height: 1920, subtitle: '1080×1920px' },
  { label: '3:4', width: 1080, height: 1440, subtitle: '1080×1440px' },
  { label: '1:1', width: 1080, height: 1080, subtitle: '1080×1080px' },
  { label: '16:9', width: 1080, height: 607, subtitle: '1080×607px' },
  { label: '4:3', width: 1080, height: 810, subtitle: '1080×810px' },
  { label: 'Screen', width: 720, height: 1552, subtitle: '720×1552px' },
  { label: 'A4', width: 2480, height: 3508, subtitle: '210×297mm' },
  { label: 'A5', width: 1748, height: 2480, subtitle: '148×210mm' },
  { label: 'Postcard', width: 1181, height: 1748, subtitle: '100×148mm' },
];

const BG_SWATCHES = ['#ffffff', '#f5f0e6', '#d8dbe0', '#23262d', '#0f1115'];

export function NewCanvasModal({ current, onCreate, onClose }: NewCanvasModalProps) {
  const [width, setWidth] = useState(current.width);
  const [height, setHeight] = useState(current.height);
  const [bg, setBg] = useState(current.backgroundColor);
  const [transparent, setTransparent] = useState(current.transparentBackground);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="New Canvas"
    >
      <div className="flex w-full max-w-md flex-col gap-5 rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <h2 className="text-[15px] font-semibold text-[var(--color-studio-text)]">New Canvas</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-2">
          <span className="text-xs text-[var(--color-studio-muted)]">Presets</span>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {PRESETS.map((p) => {
              const active = width === p.width && height === p.height;
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setWidth(p.width);
                    setHeight(p.height);
                  }}
                  className={`flex flex-col rounded-md px-2.5 py-2 text-left transition-colors ${
                    active
                      ? 'bg-[var(--color-studio-accent)]/18 text-[var(--color-studio-accent)] ring-1 ring-[var(--color-studio-accent)]/60'
                      : 'bg-[var(--color-studio-surface)] text-[var(--color-studio-text)] hover:bg-[var(--color-studio-elevated)]'
                  }`}
                >
                  <span className="text-xs font-medium">{p.label}</span>
                  <span className="font-mono text-[10px] tabular-nums opacity-70">
                    {p.subtitle}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-xs text-[var(--color-studio-muted)]">Width (px)</span>
            <input
              type="number"
              min={256}
              max={4096}
              value={width}
              onChange={(e) => setWidth(Math.max(256, Math.min(4096, Number(e.target.value) || 1200)))}
              className="rounded-md bg-[var(--color-studio-surface)] px-3 py-1.5 font-mono text-xs tabular-nums text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)] focus:ring-[var(--color-studio-accent)]"
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-xs text-[var(--color-studio-muted)]">Height (px)</span>
            <input
              type="number"
              min={256}
              max={4096}
              value={height}
              onChange={(e) => setHeight(Math.max(256, Math.min(4096, Number(e.target.value) || 900)))}
              className="rounded-md bg-[var(--color-studio-surface)] px-3 py-1.5 font-mono text-xs tabular-nums text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)] focus:ring-[var(--color-studio-accent)]"
            />
          </label>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between">
            <span className="text-xs text-[var(--color-studio-muted)]">Background Paper</span>
            <button
              type="button"
              onClick={() => setTransparent((v) => !v)}
              className={`text-xs transition-colors ${
                transparent ? 'text-[var(--color-studio-accent)] font-medium' : 'text-[var(--color-studio-muted)]'
              }`}
            >
              {transparent ? 'Transparent' : 'Solid'}
            </button>
          </div>
          <div className="flex items-center gap-2">
            {BG_SWATCHES.map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => {
                  setBg(hex);
                  setTransparent(false);
                }}
                aria-label={`Background ${hex}`}
                className={`h-7 w-7 rounded-md border transition-transform hover:scale-105 ${
                  !transparent && bg === hex
                    ? 'border-[var(--color-studio-accent)] ring-2 ring-[var(--color-studio-accent)]/40'
                    : 'border-white/20'
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
            <button
              type="button"
              onClick={() => setTransparent(true)}
              aria-label="Transparent background"
              className={`h-7 w-7 rounded-md checkerboard-sm border transition-transform hover:scale-105 ${
                transparent
                  ? 'border-[var(--color-studio-accent)] ring-2 ring-[var(--color-studio-accent)]/40'
                  : 'border-white/20'
              }`}
            />
          </div>
        </div>

        <div className="flex items-center justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md px-3.5 py-2 text-xs font-medium text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onCreate({ width, height, backgroundColor: bg, transparentBackground: transparent });
              onClose();
            }}
            className="rounded-md bg-[var(--color-studio-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)]"
          >
            Create Canvas
          </button>
        </div>
      </div>
    </div>
  );
}
