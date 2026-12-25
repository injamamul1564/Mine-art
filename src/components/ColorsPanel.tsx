import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlignLeft,
  ArrowLeftRight,
  CircleDot,
  Copy,
  Droplet,
  LayoutGrid,
  MoreHorizontal,
  Plus,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import {
  clamp,
  getColorHarmonies,
  hexToHsv,
  hexToRgb,
  hsvToHex,
  lerpColor,
  rgbToHex,
  rgbToHsl,
} from '../data/palettes';
import { ColorPalette, HSV } from '../types/paint';

interface ColorsPanelProps {
  primaryColor: string;
  secondaryColor: string;
  activeSlot: 'primary' | 'secondary';
  recentColors: string[];
  palettes: ColorPalette[];
  onChangeActiveSlot: (slot: 'primary' | 'secondary') => void;
  onChangePrimary: (hex: string, recordRecent?: boolean) => void;
  onChangeSecondary: (hex: string, recordRecent?: boolean) => void;
  onSwapColors: () => void;
  onClearRecentColors: () => void;
  onCreatePalette: (name: string) => void;
  onDeletePalette: (id: string) => void;
  onAddSwatch: (paletteId: string, hex: string) => void;
  onRemoveSwatch: (paletteId: string, index: number) => void;
  onClose?: () => void;
}

type ColorTab = 'wheel' | 'classic' | 'palettes' | 'sliders';

const BASIC_COLORS = [
  '#000000', '#ffffff', '#f5ebe4', '#f7cf9c', '#ffe227', '#f7b32b', '#ff9900', '#f76321', '#d92626', '#9e2a3b',
  '#c9de1d', '#94cf0a', '#16a34a', '#0f764c', '#38bdf8', '#1d82a8', '#1570ab', '#355078', '#443282', '#524969',
];

const MIX_STEPS = [0, 1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6, 1];

export function ColorsPanel({
  primaryColor,
  secondaryColor,
  activeSlot,
  recentColors,
  palettes,
  onChangeActiveSlot,
  onChangePrimary,
  onChangeSecondary,
  onSwapColors,
  onClearRecentColors,
  onCreatePalette,
  onDeletePalette,
  onAddSwatch,
  onRemoveSwatch,
  onClose,
}: ColorsPanelProps) {
  const activeColor = activeSlot === 'primary' ? primaryColor : secondaryColor;
  const setSlotColor = (hex: string, recordRecent = true) => {
    if (activeSlot === 'primary') onChangePrimary(hex, recordRecent);
    else onChangeSecondary(hex, recordRecent);
  };

  const [tab, setTab] = useState<ColorTab>('wheel');
  const [hsv, setHsv] = useState<HSV>(() => hexToHsv(activeColor));
  const [previousColor, setPreviousColor] = useState<string>(activeColor);
  const [hexDraft, setHexDraft] = useState(activeColor);
  const [showMore, setShowMore] = useState(false);
  const [selectedPaletteId, setSelectedPaletteId] = useState<string>(
    palettes[0]?.id ?? 'mineral-ink'
  );
  const [newPaletteName, setNewPaletteName] = useState('');
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [editingSwatches, setEditingSwatches] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState(false);

  const prevSlotRef = useRef(activeSlot);
  const prevPaletteCountRef = useRef(palettes.length);
  const dragStartColorRef = useRef<string | null>(null);
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const draggingWheel = useRef(false);
  const squareRef = useRef<HTMLDivElement | null>(null);
  const draggingSquare = useRef(false);

  useEffect(() => {
    setHexDraft(activeColor);
  }, [activeColor]);

  useEffect(() => {
    if (prevSlotRef.current !== activeSlot) {
      setPreviousColor(activeColor);
      prevSlotRef.current = activeSlot;
    }
  }, [activeSlot, activeColor]);

  useEffect(() => {
    if (palettes.length > prevPaletteCountRef.current) {
      setSelectedPaletteId(palettes[palettes.length - 1].id);
    }
    prevPaletteCountRef.current = palettes.length;
  }, [palettes]);

  // Preserve hue smoothly for blacks/whites/grays
  const currentHexFromHsv = hsvToHex(hsv.h, hsv.s, hsv.v);
  const displayHsv =
    currentHexFromHsv.toLowerCase() === activeColor.toLowerCase()
      ? hsv
      : (() => {
          const next = hexToHsv(activeColor);
          if (next.s === 0 || next.v === 0) return { ...next, h: hsv.h };
          return next;
        })();

  const rgb = useMemo(() => hexToRgb(activeColor), [activeColor]);
  const hsl = useMemo(() => rgbToHsl(rgb.r, rgb.g, rgb.b), [rgb]);
  const harmonies = useMemo(() => getColorHarmonies(activeColor), [activeColor]);
  const mixSwatches = useMemo(
    () => MIX_STEPS.map((t) => lerpColor(primaryColor, secondaryColor, t)),
    [primaryColor, secondaryColor]
  );
  const activePalette = palettes.find((p) => p.id === selectedPaletteId) ?? palettes[0];
  const hueColor = hsvToHex(displayHsv.h, 100, 100);

  const applyColor = (hex: string, recordRecent: boolean) => {
    if (recordRecent && hex.toLowerCase() !== activeColor.toLowerCase()) {
      setPreviousColor(activeColor);
    }
    setHexDraft(hex);
    const next = hexToHsv(hex);
    setHsv(next.s === 0 || next.v === 0 ? { ...next, h: displayHsv.h } : next);
    setSlotColor(hex, recordRecent);
  };

  const commitDrag = () => {
    const start = dragStartColorRef.current;
    const committed = hsvToHex(displayHsv.h, displayHsv.s, displayHsv.v);
    if (start && start.toLowerCase() !== committed.toLowerCase()) {
      setPreviousColor(start);
    }
    dragStartColorRef.current = null;
    setSlotColor(committed, true);
  };

  const updateWheelHue = (clientX: number, clientY: number) => {
    const el = wheelRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const deg = (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
    // Matches conic-gradient(from -90deg, red, yellow, green, cyan, blue, magenta, red)
    const h = (((deg + 180) % 360) + 360) % 360;
    const next = { ...displayHsv, h };
    setHsv(next);
    const hex = hsvToHex(next.h, next.s, next.v);
    setHexDraft(hex);
    setSlotColor(hex, false);
  };

  const updateSquareSV = (clientX: number, clientY: number) => {
    const el = squareRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const s = clamp(((clientX - rect.left) / rect.width) * 100, 0, 100);
    const v = clamp((1 - (clientY - rect.top) / rect.height) * 100, 0, 100);
    const next = { h: displayHsv.h, s, v };
    setHsv(next);
    const hex = hsvToHex(next.h, next.s, next.v);
    setHexDraft(hex);
    setSlotColor(hex, false);
  };

  const handleRevertPrevious = () => {
    if (previousColor.toLowerCase() === activeColor.toLowerCase()) return;
    const cur = activeColor;
    applyColor(previousColor, false);
    setPreviousColor(cur);
  };

  const handleSaveToRecent = () => {
    setSlotColor(activeColor, true);
    setSaveFeedback(true);
    window.setTimeout(() => setSaveFeedback(false), 700);
  };

  const handleCopyToOther = () => {
    if (activeSlot === 'primary') onChangeSecondary(primaryColor, false);
    else onChangePrimary(secondaryColor, false);
  };

  // Ring knob geometry for 208px wheel (ring thickness 22px => track radius 93px)
  const WHEEL_SIZE = 208;
  const RING_THICKNESS = 22;
  const TRACK_RADIUS = WHEEL_SIZE / 2 - RING_THICKNESS / 2;
  const knobRad = ((displayHsv.h - 180) * Math.PI) / 180;
  const knobX = WHEEL_SIZE / 2 + Math.cos(knobRad) * TRACK_RADIUS;
  const knobY = WHEEL_SIZE / 2 + Math.sin(knobRad) * TRACK_RADIUS;

  const renderHsvSliders = () => (
    <div className="flex flex-col gap-2.5">
      {/* H */}
      <div className="flex items-center gap-2.5">
        <span className="w-3.5 text-[11px] font-medium text-[var(--color-studio-muted)]">H</span>
        <input
          type="range"
          min={0}
          max={360}
          value={Math.round(displayHsv.h)}
          aria-label="Hue"
          onPointerDown={() => {
            dragStartColorRef.current = activeColor;
          }}
          onChange={(e) => {
            const next = { ...displayHsv, h: Number(e.target.value) };
            setHsv(next);
            const hex = hsvToHex(next.h, next.s, next.v);
            setHexDraft(hex);
            setSlotColor(hex, false);
          }}
          onPointerUp={commitDrag}
          onTouchEnd={commitDrag}
          className="color-slider min-w-0 flex-1 touch-pan-x"
          style={
            {
              background:
                'linear-gradient(to right, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
              '--thumb-color': hueColor,
            } as React.CSSProperties
          }
        />
        <span className="w-9 shrink-0 text-right font-mono text-[11px] tabular-nums text-[var(--color-studio-text)]">
          {Math.round(displayHsv.h)}
        </span>
      </div>

      {/* S */}
      <div className="flex items-center gap-2.5">
        <span className="w-3.5 text-[11px] font-medium text-[var(--color-studio-muted)]">S</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(displayHsv.s)}
          aria-label="Saturation"
          onPointerDown={() => {
            dragStartColorRef.current = activeColor;
          }}
          onChange={(e) => {
            const next = { ...displayHsv, s: Number(e.target.value) };
            setHsv(next);
            const hex = hsvToHex(next.h, next.s, next.v);
            setHexDraft(hex);
            setSlotColor(hex, false);
          }}
          onPointerUp={commitDrag}
          onTouchEnd={commitDrag}
          className="color-slider min-w-0 flex-1 touch-pan-x"
          style={
            {
              background: `linear-gradient(to right, ${hsvToHex(displayHsv.h, 0, displayHsv.v)}, ${hsvToHex(displayHsv.h, 100, displayHsv.v)})`,
              '--thumb-color': activeColor,
            } as React.CSSProperties
          }
        />
        <span className="w-9 shrink-0 text-right font-mono text-[11px] tabular-nums text-[var(--color-studio-text)]">
          {Math.round(displayHsv.s)}
        </span>
      </div>

      {/* V */}
      <div className="flex items-center gap-2.5">
        <span className="w-3.5 text-[11px] font-medium text-[var(--color-studio-muted)]">V</span>
        <input
          type="range"
          min={0}
          max={100}
          value={Math.round(displayHsv.v)}
          aria-label="Brightness"
          onPointerDown={() => {
            dragStartColorRef.current = activeColor;
          }}
          onChange={(e) => {
            const next = { ...displayHsv, v: Number(e.target.value) };
            setHsv(next);
            const hex = hsvToHex(next.h, next.s, next.v);
            setHexDraft(hex);
            setSlotColor(hex, false);
          }}
          onPointerUp={commitDrag}
          onTouchEnd={commitDrag}
          className="color-slider min-w-0 flex-1 touch-pan-x"
          style={
            {
              background: `linear-gradient(to right, #000000, ${hsvToHex(displayHsv.h, displayHsv.s, 100)})`,
              '--thumb-color': activeColor,
            } as React.CSSProperties
          }
        />
        <span className="w-9 shrink-0 text-right font-mono text-[11px] tabular-nums text-[var(--color-studio-text)]">
          {Math.round(displayHsv.v)}
        </span>
      </div>
    </div>
  );

  const renderSwatchGrids = () => (
    <div className="flex flex-col gap-3">
      {/* Recent Colors */}
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between">
          <span className="text-[12px] font-semibold text-[var(--color-studio-text)]">
            Recent Colors
          </span>
          <button
            type="button"
            onClick={onClearRecentColors}
            disabled={recentColors.length === 0}
            className="text-[11px] font-medium text-[var(--color-studio-muted)] transition-colors hover:text-[var(--color-studio-text)] disabled:opacity-35"
          >
            Clear
          </button>
        </div>
        <div className="grid grid-cols-10 gap-[1px] overflow-hidden rounded-[4px] bg-black/30 ring-1 ring-white/10">
          {Array.from({ length: 20 }).map((_, idx) => {
            const hex = recentColors[idx];
            if (!hex) {
              return <div key={`empty-${idx}`} className="aspect-square bg-[var(--color-studio-surface)]/45" />;
            }
            const isSelected = hex.toLowerCase() === activeColor.toLowerCase();
            return (
              <button
                key={`${hex}-${idx}`}
                type="button"
                onClick={() => applyColor(hex, false)}
                title={hex.toUpperCase()}
                aria-label={`Recent color ${hex}`}
                className={`aspect-square transition-transform hover:z-10 hover:scale-110 ${
                  isSelected ? 'z-10 ring-2 ring-inset ring-white' : ''
                }`}
                style={{ backgroundColor: hex }}
              />
            );
          })}
        </div>
      </div>

      {/* Basic Colors */}
      <div className="flex flex-col gap-1.5">
        <span className="text-[12px] font-semibold text-[var(--color-studio-text)]">
          Basic Colors
        </span>
        <div className="grid grid-cols-10 gap-[1px] overflow-hidden rounded-[4px] bg-black/30 ring-1 ring-white/10">
          {BASIC_COLORS.map((hex) => {
            const isSelected = hex.toLowerCase() === activeColor.toLowerCase();
            return (
              <button
                key={hex}
                type="button"
                onClick={() => applyColor(hex, true)}
                title={hex.toUpperCase()}
                aria-label={`Basic color ${hex}`}
                className={`aspect-square transition-transform hover:z-10 hover:scale-110 ${
                  isSelected ? 'z-10 ring-2 ring-inset ring-white' : ''
                }`}
                style={{ backgroundColor: hex }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-[var(--color-studio-panel)]">
      {/* Subtle Top Handle Pill */}
      <div className="flex shrink-0 justify-center pt-1.5 pb-0.5">
        <span className="h-[3px] w-8 rounded-full bg-white/25" />
      </div>

      {/* Header Row: Colors | 1st / Swap / 2nd / + Save | Close */}
      <div className="flex shrink-0 items-center justify-between gap-2 px-3 pb-2 pt-0.5">
        <span className="text-[14px] font-semibold tracking-tight text-[var(--color-studio-text)]">
          Colors
        </span>

        <div className="flex items-center gap-1.5">
          {/* 1st (Primary) Slot */}
          <button
            type="button"
            onClick={() => onChangeActiveSlot('primary')}
            title={`1st Color (Primary): ${primaryColor.toUpperCase()}`}
            aria-label="Select 1st color slot"
            className={`relative flex h-7 items-center gap-1 rounded-md px-1.5 text-[10px] font-semibold transition-all ${
              activeSlot === 'primary'
                ? 'bg-[var(--color-studio-accent)]/20 text-white ring-2 ring-[var(--color-studio-accent)]'
                : 'bg-[var(--color-studio-surface)] text-[var(--color-studio-muted)] ring-1 ring-white/15 hover:text-white'
            }`}
          >
            <span
              className="h-4 w-4 rounded-sm ring-1 ring-white/25"
              style={{ backgroundColor: primaryColor }}
            />
            <span>1st</span>
          </button>

          {/* One-tap Swap */}
          <button
            type="button"
            onClick={onSwapColors}
            title="Swap 1st & 2nd Colors (X)"
            aria-label="Swap 1st and 2nd colors"
            className="flex h-7 w-6 items-center justify-center rounded-md bg-[var(--color-studio-surface)] text-[var(--color-studio-muted)] ring-1 ring-white/10 hover:bg-[var(--color-studio-elevated)] hover:text-white active:scale-95"
          >
            <ArrowLeftRight className="h-3 w-3" />
          </button>

          {/* 2nd (Secondary) Slot */}
          <button
            type="button"
            onClick={() => onChangeActiveSlot('secondary')}
            title={`2nd Color (Secondary): ${secondaryColor.toUpperCase()}`}
            aria-label="Select 2nd color slot"
            className={`relative flex h-7 items-center gap-1 rounded-md px-1.5 text-[10px] font-semibold transition-all ${
              activeSlot === 'secondary'
                ? 'bg-[var(--color-studio-accent)]/20 text-white ring-2 ring-[var(--color-studio-accent)]'
                : 'bg-[var(--color-studio-surface)] text-[var(--color-studio-muted)] ring-1 ring-white/15 hover:text-white'
            }`}
          >
            <span
              className="h-4 w-4 rounded-sm ring-1 ring-white/25"
              style={{ backgroundColor: secondaryColor }}
            />
            <span>2nd</span>
          </button>

          {/* + Save Current Color */}
          <button
            type="button"
            onClick={handleSaveToRecent}
            title="Save current color to Recent (+)"
            aria-label="Save color"
            className={`flex h-7 w-7 items-center justify-center rounded-md transition-colors active:scale-95 ${
              saveFeedback
                ? 'bg-[var(--color-studio-accent)] text-white'
                : 'bg-[var(--color-studio-surface)] text-[var(--color-studio-text)] ring-1 ring-white/15 hover:bg-[var(--color-studio-elevated)]'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
          </button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Colors"
              className="flex h-7 w-6 items-center justify-center rounded-md text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Main Scrollable Body */}
      <div className="flex flex-1 min-h-0 flex-col gap-3 overflow-y-auto px-3 pb-3">
        {tab === 'wheel' && (
          <>
            {/* Classic Hue Ring + Inner Saturation/Value Square */}
            <div className="relative mx-auto flex items-center justify-center pt-1">
              <div
                ref={wheelRef}
                onPointerDown={(e) => {
                  e.currentTarget.setPointerCapture(e.pointerId);
                  draggingWheel.current = true;
                  dragStartColorRef.current = activeColor;
                  updateWheelHue(e.clientX, e.clientY);
                }}
                onPointerMove={(e) => {
                  if (draggingWheel.current) updateWheelHue(e.clientX, e.clientY);
                }}
                onPointerUp={() => {
                  if (draggingWheel.current) {
                    draggingWheel.current = false;
                    commitDrag();
                  }
                }}
                onPointerCancel={() => {
                  draggingWheel.current = false;
                }}
                className="relative flex cursor-crosshair items-center justify-center rounded-full touch-none select-none"
                style={{
                  width: WHEEL_SIZE,
                  height: WHEEL_SIZE,
                  background:
                    'conic-gradient(from -90deg, #ff0000, #ffff00, #00ff00, #00ffff, #0000ff, #ff00ff, #ff0000)',
                  boxShadow: 'inset 0 0 0 1px rgba(255,255,255,0.12)',
                }}
              >
                {/* Inner Ring Cutout */}
                <div
                  className="pointer-events-none rounded-full bg-[var(--color-studio-panel)]"
                  style={{
                    width: WHEEL_SIZE - RING_THICKNESS * 2,
                    height: WHEEL_SIZE - RING_THICKNESS * 2,
                  }}
                />

                {/* Hue Knob */}
                <div
                  className="pointer-events-none absolute h-6 w-6 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_1px_5px_rgba(0,0,0,0.75)]"
                  style={{
                    left: knobX,
                    top: knobY,
                    backgroundColor: hueColor,
                  }}
                />

                {/* Inner SV Square (stopPropagation so wheel doesn't steal drags) */}
                <div
                  ref={squareRef}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    e.currentTarget.setPointerCapture(e.pointerId);
                    draggingSquare.current = true;
                    dragStartColorRef.current = activeColor;
                    updateSquareSV(e.clientX, e.clientY);
                  }}
                  onPointerMove={(e) => {
                    if (draggingSquare.current) {
                      e.stopPropagation();
                      updateSquareSV(e.clientX, e.clientY);
                    }
                  }}
                  onPointerUp={(e) => {
                    if (draggingSquare.current) {
                      e.stopPropagation();
                      draggingSquare.current = false;
                      commitDrag();
                    }
                  }}
                  onPointerCancel={() => {
                    draggingSquare.current = false;
                  }}
                  className="absolute h-[112px] w-[112px] cursor-crosshair overflow-hidden rounded-[6px] shadow-md ring-1 ring-white/15 touch-none"
                  style={{ backgroundColor: hueColor }}
                >
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white to-transparent" />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black to-transparent" />
                  <div
                    className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.65)]"
                    style={{
                      left: `${displayHsv.s}%`,
                      top: `${100 - displayHsv.v}%`,
                      backgroundColor: activeColor,
                    }}
                  />
                </div>
              </div>

              {/* Bottom-Left: More Options (...) */}
              <button
                type="button"
                onClick={() => setShowMore((v) => !v)}
                title="More color options (HEX, Swap, Mix)"
                aria-label="More color options"
                className={`absolute bottom-0 left-0 flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                  showMore
                    ? 'border-[var(--color-studio-accent)] bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
                    : 'border-white/25 text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]'
                }`}
              >
                <MoreHorizontal className="h-4 w-4" />
              </button>

              {/* Bottom-Right: Save Color to Recent */}
              <button
                type="button"
                onClick={handleSaveToRecent}
                title="Save color to Recent"
                aria-label="Save color to Recent"
                className={`absolute bottom-0 right-0 flex h-8 w-8 items-center justify-center rounded-full border transition-colors ${
                  saveFeedback
                    ? 'border-[var(--color-studio-accent)] bg-[var(--color-studio-accent)] text-white'
                    : 'border-white/25 text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]'
                }`}
              >
                <Droplet className="h-4 w-4" />
                <Plus className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full bg-[var(--color-studio-panel)] text-current" />
              </button>
            </div>

            {/* Expandable Quick Actions Row (Swap, Match, HEX, Mix Strip) */}
            {showMore && (
              <div className="flex flex-col gap-2 rounded-lg bg-[var(--color-studio-surface)]/80 p-2 ring-1 ring-[var(--color-studio-border)]">
                <div className="flex items-center gap-1.5">
                  <input
                    type="text"
                    value={hexDraft.toUpperCase()}
                    onChange={(e) => setHexDraft(e.target.value)}
                    onBlur={() => {
                      const clean = hexDraft.trim();
                      if (/^#?[0-9a-fA-F]{3,6}$/.test(clean)) {
                        applyColor(clean.startsWith('#') ? clean : `#${clean}`, true);
                      } else {
                        setHexDraft(activeColor);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                    }}
                    aria-label="Hex color value"
                    className="min-w-0 flex-1 rounded bg-[var(--color-studio-panel)] px-2 py-1 font-mono text-[11px] tabular-nums text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)] focus:ring-[var(--color-studio-accent)]"
                  />
                  <button
                    type="button"
                    onClick={onSwapColors}
                    title="Swap Primary & Secondary (X)"
                    className="inline-flex h-7 items-center gap-1 rounded bg-[var(--color-studio-panel)] px-2 text-[10px] font-medium text-[var(--color-studio-text)] ring-1 ring-[var(--color-studio-border)] hover:bg-[var(--color-studio-elevated)]"
                  >
                    <ArrowLeftRight className="h-3 w-3" />
                    Swap
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyToOther}
                    title="Copy color to other slot"
                    className="flex h-7 w-7 items-center justify-center rounded bg-[var(--color-studio-panel)] text-[var(--color-studio-muted)] ring-1 ring-[var(--color-studio-border)] hover:text-[var(--color-studio-text)]"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                </div>
                <div className="grid grid-cols-7 overflow-hidden rounded ring-1 ring-white/15">
                  {mixSwatches.map((hex, i) => (
                    <button
                      key={`${i}-${hex}`}
                      type="button"
                      onClick={() => applyColor(hex, true)}
                      title={`Mix ${hex.toUpperCase()}`}
                      className="h-5 w-full"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* H / S / V Sliders */}
            {renderHsvSliders()}

            {/* Recent & Basic Grids */}
            {renderSwatchGrids()}
          </>
        )}

        {tab === 'classic' && (
          <>
            <div
              ref={squareRef}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                draggingSquare.current = true;
                dragStartColorRef.current = activeColor;
                updateSquareSV(e.clientX, e.clientY);
              }}
              onPointerMove={(e) => {
                if (draggingSquare.current) updateSquareSV(e.clientX, e.clientY);
              }}
              onPointerUp={() => {
                if (draggingSquare.current) {
                  draggingSquare.current = false;
                  commitDrag();
                }
              }}
              className="relative h-44 w-full shrink-0 cursor-crosshair overflow-hidden rounded-lg ring-1 ring-white/15 touch-none"
              style={{ backgroundColor: hueColor }}
            >
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-white to-transparent" />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black to-transparent" />
              <div
                className="pointer-events-none absolute h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.65)]"
                style={{
                  left: `${displayHsv.s}%`,
                  top: `${100 - displayHsv.v}%`,
                  backgroundColor: activeColor,
                }}
              />
            </div>

            {renderHsvSliders()}

            {/* Primary <-> Secondary Mix Strip */}
            <div className="flex flex-col gap-1">
              <div className="flex items-center justify-between text-[10px] text-[var(--color-studio-dim)]">
                <span>Mix Primary ↔ Secondary</span>
                <button
                  type="button"
                  onClick={onSwapColors}
                  className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
                >
                  <ArrowLeftRight className="h-2.5 w-2.5" />
                  Swap
                </button>
              </div>
              <div className="grid grid-cols-7 overflow-hidden rounded-md ring-1 ring-white/15">
                {mixSwatches.map((hex, i) => (
                  <button
                    key={`${i}-${hex}`}
                    type="button"
                    onClick={() => applyColor(hex, true)}
                    title={hex.toUpperCase()}
                    className="h-6 w-full"
                    style={{ backgroundColor: hex }}
                  />
                ))}
              </div>
            </div>

            {renderSwatchGrids()}
          </>
        )}

        {tab === 'palettes' && (
          <div className="flex flex-col gap-3">
            {/* Color Harmonies */}
            <div className="flex flex-col gap-1.5">
              <span className="text-[12px] font-semibold text-[var(--color-studio-text)]">
                Harmony
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {harmonies.map((h) => (
                  <div
                    key={h.label}
                    className="flex items-center justify-between gap-1 rounded bg-[var(--color-studio-surface)]/80 px-2 py-1.5"
                  >
                    <span className="truncate text-[10px] text-[var(--color-studio-muted)]">
                      {h.label}
                    </span>
                    <div className="flex shrink-0 items-center gap-0.5">
                      {h.colors.map((c, idx) => (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => applyColor(c, true)}
                          title={c.toUpperCase()}
                          className="h-4 w-4 rounded-[2px] ring-1 ring-white/20 hover:scale-110 transition-transform"
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Palettes Manager */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-semibold text-[var(--color-studio-text)]">
                  Palettes
                </span>
                <div className="flex items-center gap-1">
                  {activePalette && !activePalette.builtIn && activePalette.colors.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setEditingSwatches((v) => !v)}
                      className={`rounded px-1.5 py-0.5 text-[11px] ${
                        editingSwatches
                          ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
                          : 'text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]'
                      }`}
                    >
                      {editingSwatches ? 'Done' : 'Edit'}
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowCreateForm((v) => !v)}
                    className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
                  >
                    <Plus className="h-3 w-3" />
                    New
                  </button>
                </div>
              </div>

              {showCreateForm && (
                <form
                  className="flex items-center gap-1.5"
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newPaletteName.trim()) return;
                    onCreatePalette(newPaletteName.trim());
                    setNewPaletteName('');
                    setShowCreateForm(false);
                  }}
                >
                  <input
                    type="text"
                    autoFocus
                    value={newPaletteName}
                    onChange={(e) => setNewPaletteName(e.target.value)}
                    placeholder="Palette name..."
                    className="min-w-0 flex-1 rounded bg-[var(--color-studio-surface)] px-2 py-1 text-xs text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)] focus:ring-[var(--color-studio-accent)]"
                  />
                  <button
                    type="submit"
                    className="rounded bg-[var(--color-studio-accent)] px-2.5 py-1 text-xs font-medium text-white hover:bg-[var(--color-studio-accent-hover)]"
                  >
                    Add
                  </button>
                </form>
              )}

              <div className="flex items-center gap-1.5">
                <select
                  value={activePalette?.id ?? ''}
                  onChange={(e) => {
                    setSelectedPaletteId(e.target.value);
                    setEditingSwatches(false);
                  }}
                  aria-label="Select palette"
                  className="min-w-0 flex-1 rounded-md bg-[var(--color-studio-surface)] px-2 py-1.5 text-xs text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)] focus:ring-[var(--color-studio-accent)]"
                >
                  {palettes.map((p) => (
                    <option key={p.id} value={p.id} className="bg-[#181b20]">
                      {p.name} ({p.colors.length})
                    </option>
                  ))}
                </select>
                {activePalette && !activePalette.builtIn && (
                  <button
                    type="button"
                    onClick={() => {
                      onDeletePalette(activePalette.id);
                      setSelectedPaletteId(palettes[0]?.id ?? '');
                      setEditingSwatches(false);
                    }}
                    title="Delete Custom Palette"
                    aria-label="Delete palette"
                    className="rounded p-1.5 text-[var(--color-studio-muted)] hover:bg-red-500/15 hover:text-red-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {activePalette && (
                <div className="grid grid-cols-6 gap-1.5">
                  {activePalette.colors.map((hex, i) => (
                    <div key={`${hex}-${i}`} className="group relative aspect-square">
                      <button
                        type="button"
                        onClick={() => applyColor(hex, true)}
                        title={hex.toUpperCase()}
                        className={`h-full w-full rounded-[4px] ring-1 transition-transform hover:scale-105 ${
                          hex.toLowerCase() === activeColor.toLowerCase()
                            ? 'ring-2 ring-[var(--color-studio-accent)]'
                            : 'ring-white/15'
                        }`}
                        style={{ backgroundColor: hex }}
                      />
                      {!activePalette.builtIn && (
                        <button
                          type="button"
                          onClick={() => onRemoveSwatch(activePalette.id, i)}
                          aria-label="Remove swatch"
                          className={`absolute -right-1 -top-1 h-4 w-4 items-center justify-center rounded-full bg-black/85 text-white shadow ${
                            editingSwatches ? 'flex' : 'hidden group-hover:flex'
                          }`}
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {!activePalette.builtIn && (
                    <button
                      type="button"
                      onClick={() => onAddSwatch(activePalette.id, activeColor)}
                      title="Add current color"
                      aria-label="Add swatch"
                      className="flex aspect-square items-center justify-center rounded-[4px] border border-dashed border-white/25 text-[var(--color-studio-muted)] hover:border-[var(--color-studio-accent)] hover:text-[var(--color-studio-accent)]"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'sliders' && (
          <div className="flex flex-col gap-3.5">
            {/* HEX + Copy + Swap */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-medium text-[var(--color-studio-muted)]">HEX</span>
              <input
                type="text"
                value={hexDraft.toUpperCase()}
                onChange={(e) => setHexDraft(e.target.value)}
                onBlur={() => {
                  const clean = hexDraft.trim();
                  if (/^#?[0-9a-fA-F]{3,6}$/.test(clean)) {
                    applyColor(clean.startsWith('#') ? clean : `#${clean}`, true);
                  } else {
                    setHexDraft(activeColor);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') (e.target as HTMLInputElement).blur();
                }}
                aria-label="Hex color value"
                className="min-w-0 flex-1 rounded-md bg-[var(--color-studio-surface)] px-2 py-1.5 font-mono text-xs tabular-nums text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)] focus:ring-[var(--color-studio-accent)]"
              />
              <button
                type="button"
                onClick={onSwapColors}
                title="Swap Primary & Secondary (X)"
                className="flex h-8 w-8 items-center justify-center rounded-md bg-[var(--color-studio-surface)] text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-semibold text-[var(--color-studio-muted)]">
                HSV
              </span>
              {renderHsvSliders()}
            </div>

            <div className="flex flex-col gap-2">
              <span className="text-[11px] font-semibold text-[var(--color-studio-muted)]">
                RGB
              </span>
              {(
                [
                  {
                    ch: 'r',
                    label: 'R',
                    val: rgb.r,
                    grad: `linear-gradient(to right, rgb(0,${rgb.g},${rgb.b}), rgb(255,${rgb.g},${rgb.b}))`,
                  },
                  {
                    ch: 'g',
                    label: 'G',
                    val: rgb.g,
                    grad: `linear-gradient(to right, rgb(${rgb.r},0,${rgb.b}), rgb(${rgb.r},255,${rgb.b}))`,
                  },
                  {
                    ch: 'b',
                    label: 'B',
                    val: rgb.b,
                    grad: `linear-gradient(to right, rgb(${rgb.r},${rgb.g},0), rgb(${rgb.r},${rgb.g},255))`,
                  },
                ] as const
              ).map(({ ch, label, val, grad }) => (
                <div key={ch} className="flex items-center gap-2.5">
                  <span className="w-3.5 text-[11px] font-medium text-[var(--color-studio-muted)]">
                    {label}
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={255}
                    value={val}
                    aria-label={`${label} channel`}
                    onPointerDown={() => {
                      dragStartColorRef.current = activeColor;
                    }}
                    onChange={(e) => {
                      const n = clamp(Number(e.target.value) || 0, 0, 255);
                      const nextHex = rgbToHex(
                        ch === 'r' ? n : rgb.r,
                        ch === 'g' ? n : rgb.g,
                        ch === 'b' ? n : rgb.b
                      );
                      setHexDraft(nextHex);
                      const next = hexToHsv(nextHex);
                      setHsv(next.s === 0 || next.v === 0 ? { ...next, h: displayHsv.h } : next);
                      setSlotColor(nextHex, false);
                    }}
                    onPointerUp={commitDrag}
                    onTouchEnd={commitDrag}
                    className="color-slider min-w-0 flex-1 touch-pan-x"
                    style={
                      {
                        background: grad,
                        '--thumb-color': activeColor,
                      } as React.CSSProperties
                    }
                  />
                  <span className="w-9 shrink-0 text-right font-mono text-[11px] tabular-nums text-[var(--color-studio-text)]">
                    {val}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between font-mono text-[10px] tabular-nums text-[var(--color-studio-dim)]">
              <span>HSL {hsl.h}° · {hsl.s}% · {hsl.l}%</span>
              <span>{activeColor.toUpperCase()}</span>
            </div>

            {renderSwatchGrids()}
          </div>
        )}
      </div>

      {/* Bottom 4-Tab Bar (Wheel, Classic Box, Palettes Grid, Sliders) */}
      <div className="grid shrink-0 grid-cols-4 border-t border-[var(--color-studio-border)] bg-[var(--color-studio-panel)]">
        {(
          [
            { id: 'wheel', label: 'Color Wheel', icon: CircleDot },
            { id: 'classic', label: 'Classic Square', icon: Square },
            { id: 'palettes', label: 'Palettes', icon: LayoutGrid },
            { id: 'sliders', label: 'Sliders', icon: AlignLeft },
          ] as const
        ).map(({ id, label, icon: Icon }) => {
          const active = tab === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              title={label}
              aria-label={label}
              aria-pressed={active}
              className={`flex h-11 items-center justify-center transition-colors ${
                active
                  ? 'text-[var(--color-studio-accent)]'
                  : 'text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]'
              }`}
            >
              <Icon className="h-5 w-5" />
            </button>
          );
        })}
      </div>
    </div>
  );
}
