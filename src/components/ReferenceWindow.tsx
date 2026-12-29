import React, { useEffect, useId, useRef, useState } from 'react';
import { FlipHorizontal2, ImagePlus, Loader2, Move, Pipette, Trash2, X, ZoomIn, ZoomOut } from 'lucide-react';
import { rgbToHex } from '../data/palettes';
import { loadReferenceBlob, saveReferenceBlob } from '../engine/storage';

interface ReferenceWindowProps {
  onPickColor: (hex: string) => void;
  onClose: () => void;
}

/** Downscale huge camera photos before storing in IndexedDB so persistence never fails */
async function normalizeReferenceDataUrl(dataUrl: string): Promise<{ url: string; blob: Blob | null }> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const maxDim = 1600;
      const w = img.naturalWidth || img.width;
      const h = img.naturalHeight || img.height;
      if (w <= maxDim && h <= maxDim) {
        resolve({ url: dataUrl, blob: null });
        return;
      }
      const scale = maxDim / Math.max(w, h);
      const nw = Math.max(1, Math.round(w * scale));
      const nh = Math.max(1, Math.round(h * scale));
      const c = document.createElement('canvas');
      c.width = nw;
      c.height = nh;
      const ctx = c.getContext('2d');
      if (!ctx) {
        resolve({ url: dataUrl, blob: null });
        return;
      }
      ctx.drawImage(img, 0, 0, nw, nh);
      const resizedUrl = c.toDataURL('image/jpeg', 0.9);
      c.toBlob((b) => resolve({ url: resizedUrl, blob: b }), 'image/jpeg', 0.9);
    };
    img.onerror = () => resolve({ url: dataUrl, blob: null });
    img.src = dataUrl;
  });
}

export function ReferenceWindow({ onPickColor, onClose }: ReferenceWindowProps) {
  const [imgSrc, setImgSrc] = useState<string | null>(null);
  const [pos, setPos] = useState(() => ({
    x: Math.max(12, Math.min(window.innerWidth - 268, 56)),
    y: Math.max(52, Math.min(window.innerHeight - 320, 64)),
  }));
  const [size, setSize] = useState({ w: 250, h: 240 });
  const [refZoom, setRefZoom] = useState(1);
  const [flipped, setFlipped] = useState(false);
  const [opacity, setOpacity] = useState(100);
  const [pickMode, setPickMode] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [loading, setLoading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const headerInputId = useId();
  const emptyInputId = useId();

  const imgRef = useRef<HTMLImageElement | null>(null);
  const dragRef = useRef<{ startX: number; startY: number; origX: number; origY: number } | null>(null);
  const resizeRef = useRef<{ startX: number; startY: number; origW: number; origH: number } | null>(null);
  const currentUrlRef = useRef<string | null>(null);

  const clearCurrentBlobUrl = () => {
    if (currentUrlRef.current && currentUrlRef.current.startsWith('blob:')) {
      URL.revokeObjectURL(currentUrlRef.current);
    }
    currentUrlRef.current = null;
  };

  // Restore last reference image from IndexedDB using Data URL (safe across Android WebViews)
  useEffect(() => {
    let active = true;
    loadReferenceBlob()
      .then((blob) => {
        if (!active || !blob) return;
        const reader = new FileReader();
        reader.onload = () => {
          if (active && typeof reader.result === 'string') {
            setImgSrc(reader.result);
          }
        };
        reader.readAsDataURL(blob);
      })
      .catch(() => {
        // ignore load errors
      });
    return () => {
      active = false;
      clearCurrentBlobUrl();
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
    setUploadError(null);
    if (!file) return;
    setLoading(true);
    const reader = new FileReader();
    reader.onload = async () => {
      if (typeof reader.result === 'string') {
        clearCurrentBlobUrl();
        const { url, blob } = await normalizeReferenceDataUrl(reader.result);
        setImgSrc(url);
        setRefZoom(1);
        setFlipped(false);
        setLoading(false);
        void saveReferenceBlob(blob ?? file);
      } else {
        setLoading(false);
        setUploadError('Could not read that image. Please try another file.');
      }
    };
    reader.onerror = () => {
      setLoading(false);
      setUploadError('Could not read that image. Please try another file.');
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (f) handleFile(f);
    e.target.value = '';
  };

  const handleClear = () => {
    clearCurrentBlobUrl();
    setImgSrc(null);
    setUploadError(null);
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
      onPointerDown={(e) => e.stopPropagation()}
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
      style={{
        left: pos.x,
        top: pos.y,
        width: size.w,
        opacity: opacity / 100,
      }}
      className={`fixed z-50 flex flex-col overflow-hidden rounded-xl border bg-[var(--color-studio-panel)]/95 shadow-2xl backdrop-blur-md transition-colors ${
        dragOver
          ? 'border-[var(--color-studio-accent)] ring-2 ring-[var(--color-studio-accent)]/40'
          : 'border-[var(--color-studio-border-strong)]'
      }`}
    >
      {/* Draggable header */}
      <div
        onPointerDown={(e) => {
          if ((e.target as HTMLElement).closest('button, input, label')) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          dragRef.current = { startX: e.clientX, startY: e.clientY, origX: pos.x, origY: pos.y };
        }}
        onPointerMove={(e) => {
          if (!dragRef.current) return;
          setPos({
            x: Math.max(4, Math.min(window.innerWidth - 100, dragRef.current.origX + (e.clientX - dragRef.current.startX))),
            y: Math.max(48, Math.min(window.innerHeight - 80, dragRef.current.origY + (e.clientY - dragRef.current.startY))),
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
          {/* Reliable label+sr-only file picker for mobile WebView & desktop */}
          <input
            id={headerInputId}
            type="file"
            accept="image/*"
            aria-label="Choose reference image"
            onChange={handleFileChange}
            className="sr-only"
          />
          <label
            htmlFor={headerInputId}
            title="Add or change reference image"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded text-[var(--color-studio-muted)] hover:bg-white/10 hover:text-[var(--color-studio-text)]"
          >
            <ImagePlus className="h-3.5 w-3.5" />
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

      {/* Image viewport (resizable height!) */}
      <div
        style={{ height: size.h }}
        className="relative flex items-center justify-center overflow-hidden bg-black/45"
      >
        {loading ? (
          <div className="flex flex-col items-center gap-2 text-[11px] text-[var(--color-studio-muted)]">
            <Loader2 className="h-6 w-6 animate-spin text-[var(--color-studio-accent)]" />
            <span>Loading image...</span>
          </div>
        ) : imgSrc ? (
          <img
            ref={imgRef}
            src={imgSrc}
            alt="Reference"
            onClick={handleSampleImage}
            onError={() => {
              setImgSrc(null);
              setUploadError('Image could not be displayed. Try a PNG or JPG.');
            }}
            className={`max-h-full max-w-full object-contain transition-transform ${
              pickMode ? 'cursor-crosshair' : ''
            }`}
            style={{
              transform: `scale(${refZoom}) ${flipped ? 'scaleX(-1)' : ''}`,
            }}
          />
        ) : (
          <>
            <input
              id={emptyInputId}
              type="file"
              accept="image/*"
              aria-label="Add reference image"
              onChange={handleFileChange}
              className="sr-only"
            />
            <label
              htmlFor={emptyInputId}
              className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-1.5 px-4 py-6 text-center text-[11px] text-[var(--color-studio-muted)] hover:bg-white/5 hover:text-[var(--color-studio-text)]"
            >
              <ImagePlus className="h-8 w-8 text-[var(--color-studio-accent)]" />
              <span className="font-medium">Tap to add reference image</span>
              <span className="text-[10px] opacity-70">or drag &amp; drop / paste</span>
              {uploadError && (
                <span className="mt-1 text-[10px] text-red-400">
                  {uploadError}
                </span>
              )}
            </label>
          </>
        )}
      </div>

      {/* Controls + Touch/Mouse Corner Resize Handle */}
      <div className="relative flex items-center justify-between gap-1 border-t border-[var(--color-studio-border)] px-2 py-1.5 pr-7">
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
            className="studio-slider w-14"
          />
          <span className="w-7 text-right font-mono text-[9px] text-[var(--color-studio-muted)]">
            {opacity}%
          </span>
        </div>

        {/* Bottom-right draggable resize handle (works with finger/touch & mouse!) */}
        <div
          role="separator"
          aria-label="Resize reference window"
          title="Drag to resize"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.currentTarget.setPointerCapture(e.pointerId);
            resizeRef.current = {
              startX: e.clientX,
              startY: e.clientY,
              origW: size.w,
              origH: size.h,
            };
          }}
          onPointerMove={(e) => {
            if (!resizeRef.current) return;
            e.stopPropagation();
            const nextW = Math.max(
              168,
              Math.min(Math.min(640, window.innerWidth - 20), resizeRef.current.origW + (e.clientX - resizeRef.current.startX))
            );
            const nextH = Math.max(
              120,
              Math.min(Math.min(640, window.innerHeight - 130), resizeRef.current.origH + (e.clientY - resizeRef.current.startY))
            );
            setSize({ w: nextW, h: nextH });
          }}
          onPointerUp={(e) => {
            e.stopPropagation();
            resizeRef.current = null;
          }}
          className="absolute bottom-0 right-0 flex h-6 w-6 cursor-nwse-resize items-end justify-end p-1 text-white/60 hover:text-[var(--color-studio-accent)] touch-none"
        >
          <svg viewBox="0 0 12 12" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round">
            <path d="M11 3L3 11" />
            <path d="M11 7L7 11" />
          </svg>
        </div>
      </div>
    </div>
  );
}
