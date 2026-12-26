import React, { useEffect, useRef, useState } from 'react';
import { FlipHorizontal2, ImagePlus, Move, Pipette, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { rgbToHex } from '../data/palettes';
import { loadReferenceBlob, saveReferenceBlob } from '../engine/storage';

interface ReferenceWindowProps {
  onPickColor: (hex: string) => void;
  onClose: () => void;
}

export function ReferenceWindow({ onPickColor, onClose }: ReferenceWindowProps) {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [pos, setPos] = useState({ x: 64, y: 64 });
  const [refZoom, setRefZoom] = useState(1);
  const [flipped, setFlipped] = useState(false);
  const [opacity, setOpacity] = useState(100);
  const [pickMode, setPickMode] = useState(false);
  const [dragOver, setDragOver] = useState(false);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const currentUrlRef = useRef<string | null>(null);

  const setObjectUrl = (blob: Blob | null) => {
    if (currentUrlRef.current) {
      URL.revokeObjectURL(currentUrlRef.current);
      currentUrlRef.current = null;
    }
    if (blob) {
      const url = URL.createObjectURL(blob);
      currentUrlRef.current = url;
      setImgSrc(url);
    } else {
      setImgSrc(null);
    }
  };

  // Restore last reference image from IndexedDB
  useEffect(() => {
    let active = true;
    loadReferenceBlob().then((blob) => {
      if (active && blob) {
        setObjectUrl(blob);
      }
    });
    return () => {
      active = false;
      if (currentUrlRef.current) {
        URL.revokeObjectURL(currentUrlRef.current);
        currentUrlRef.current = null;
      }
    };
  }, []);

  // Support pasting images directly while reference window is open
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (const item of Array.from(items)) {
        if (item.type.startsWith('image/')) {
          const f = item.getAsFile();
          if (f) {
            handleFile(f);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  });

  const handleFile = (file: File) => {
    if (!file.type.startsWith('image/') && !file.name.match(/\.(png|jpe?g|webp|gif|bmp)$/i)) return;
    setObjectUrl(file);
    void saveReferenceBlob(file);
    setRefZoom(1);
    setFlipped(false);
  };

  const handleClear = () => {
    setObjectUrl(null);
    void saveReferenceBlob(null);
  };

  const handleSampleImage = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!pickMode || !imgRef.current) return;
    const img = imgRef.current;
    const rect = img.getBoundingClientRect();
    const rx = (e.clientX - rect.left) / rect.width;
    const ry = (e.clientY - rect.top) / rect.height;
    const ix = Math.max(0, Math.min(img.naturalWidth - 1, Math.floor((flipped ? 1 - rx : rx) * img.naturalWidth)));
    const iy = Math.max(0, Math.min(img.naturalHeight - 1, Math.floor(ry * img.naturalHeight)));
    const c = document.createElement('canvas');
    c.width = 1;
    c.height = 1;
    const ctx = c.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(img, ix, iy, 1, 1, 0, 0, 1, 1);
    const d = ctx.getImageData(0, 0, 1, 1).data;
    if (d[3] > 0) onPickColor(rgbToHex(d[0], d[1], d[2]));
  };

  return (
    <div
      style={{ left: pos.x, top: pos.y, opacity: opacity / 100 }}
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const f = e.dataTransfer.files?.[0];
        if (f) handleFile(f);
      }}
      className={`fixed z-40 flex w-[238px] sm:w-[260px] flex-col overflow-hidden rounded-xl border bg-[var(--color-studio-panel)]/95 shadow-2xl backdrop-blur-md transition-colors ${
        dragOver ? 'border-[var(--color-studio-accent)] ring-2 ring-[var(--color-studio-accent)]/40' : 'border-[var(--color-studio-border-strong)]'
      }`}
    >
      {/* Draggable header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, label, input')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPos({
            x: Math.max(8, Math.min(window.innerWidth - 120, dragRef.current.origX + (e.clientX - dragRef.current.startX))),
            y: Math.max(48, Math.min(window.innerHeight - 100, dragRef.current.origY + (e.clientY - dragRef.current.startY))),
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        className="flex cursor-grab items-center justify-between border-b border-[var(--color-studio-border)] px-2.5 py-1.5 active:cursor-grabbing touch-none select-none"
      >
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[var(--color-studio-text)]">
          <Move className="h-3 w-3 text-[var(--color-studio-muted)]" />
          Reference
        </div>
        <div className="flex items-center gap-0.5">
          {imgSrc && (
            <>
              <button
                type="button"
                onClick={() => setPickMode((v) => !v)}
                title="Pick color from reference"
                className={`flex h-6 w-6 items-center justify-center rounded ${
                  pickMode
                    ? 'bg-[var(--color-studio-accent)]/25 text-[var(--color-studio-accent)]'
                    : 'text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]'
                }`}
              >
                <Pipette className="h-3 w-3" />
              </button>
              <button
                type="button"
                onClick={handleClear}
                title="Remove reference image"
                className="flex h-6 w-6 items-center justify-center rounded text-[var(--color-studio-muted)] hover:text-red-400"
              >
                <Trash2 className="h-3 w-3" />
              </button>
            </>
          )}
          <label
            htmlFor="ref-image-input"
            title="Add or change reference image"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]"
          >
            <ImagePlus className="h-3 w-3" />
          </label>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close reference window"
            className="flex h-6 w-6 items-center justify-center rounded text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      <input
        id="ref-image-input"
        ref={fileRef}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) handleFile(f);
          e.target.value = '';
        }}
      />

      {/* Image viewport */}
      <div className="relative flex h-48 items-center justify-center overflow-hidden bg-black/40">
        {imgSrc ? (
          <img
            ref={imgRef}
            src={imgSrc}
            alt="Reference"
            onClick={handleSampleImage}
            className={`max-h-full max-w-full object-contain transition-transform ${
              pickMode ? 'cursor-crosshair' : ''
            }`}
            style={{
              transform: `scale(${refZoom}) ${flipped ? 'scaleX(-1)' : ''}`,
            }}
          />
        ) : (
          <label
            htmlFor="ref-image-input"
            className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1.5 px-4 py-6 text-center text-[11px] text-[var(--color-studio-muted)] hover:bg-white/5 hover:text-[var(--color-studio-text)]"
          >
            <ImagePlus className="h-7 w-7 text-[var(--color-studio-accent)]" />
            <span className="font-medium">Tap to add reference image</span>
            <span className="text-[10px] opacity-70">or drop / paste image</span>
          </label>
        )}
      </div>

      {/* Controls */}
      <div className="flex items-center justify-between gap-1 border-t border-[var(--color-studio-border)] px-2 py-1.5">
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => setRefZoom((z) => Math.max(0.5, z - 0.25))}
            className="flex h-6 w-6 items-center justify-center rounded text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
          >
            <ZoomOut className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setRefZoom((z) => Math.min(3, z + 0.25))}
            className="flex h-6 w-6 items-center justify-center rounded text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
          >
            <ZoomIn className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => setFlipped((v) => !v)}
            title="Flip horizontal"
            className={`flex h-6 w-6 items-center justify-center rounded ${
              flipped
                ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
                : 'text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]'
            }`}
          >
            <FlipHorizontal2 className="h-3 w-3" />
          </button>
        </div>
        <div className="flex items-center gap-1.5">
          <input
            type="range"
            min={25}
            max={100}
            value={opacity}
            onChange={(e) => setOpacity(Number(e.target.value))}
            aria-label="Reference opacity"
            className="studio-slider w-16"
          />
          <span className="w-7 text-right font-mono text-[9px] text-[var(--color-studio-muted)]">
            {opacity}%
          </span>
        </div>
      </div>
    </div>
  );
}
