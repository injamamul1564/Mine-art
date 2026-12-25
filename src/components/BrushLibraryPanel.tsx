import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { Check, Copy, Plus, Search, SlidersHorizontal, Star, X } from 'lucide-react';
import { BRUSH_CATEGORIES } from '../data/brushCatalog';
import { renderBrushPreview } from '../engine/brushEngine';
import { BrushPreset } from '../types/paint';

interface BrushLibraryPanelProps {
  brushes: BrushPreset[];
  activeBrushId: string;
  favorites: string[];
  primaryColor: string;
  secondaryColor: string;
  onSelectBrush: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onOpenStudio: (id: string) => void;
  onDuplicateBrush: (id: string) => void;
  onCreateNewBrush: (categoryId: string) => void;
  onClose?: () => void;
}

const previewImageCache = new Map<string, string>();

const BrushStrokePreview = memo(function BrushStrokePreview({
  brush,
  active,
  primaryColor,
  secondaryColor,
}: {
  brush: BrushPreset;
  active: boolean;
  primaryColor: string;
  secondaryColor: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const isLight = primaryColor.toLowerCase() === '#ffffff';
    const previewColor = active && !isLight ? '#eceef2' : '#d5dae3';
    const cacheKey = `${brush.id}:${brush.settings.line.size}:${brush.settings.nib.hardness}:${previewColor}:${secondaryColor}`;
    const cachedUrl = previewImageCache.get(cacheKey);

    if (cachedUrl) {
      const img = new Image();
      img.onload = () => {
        const ctx = canvas.getContext('2d');
        if (!ctx) return;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0);
      };
      img.src = cachedUrl;
      return;
    }

    let cancelled = false;
    const run = () => {
      if (cancelled || !ref.current) return;
      renderBrushPreview(ref.current, brush, previewColor, secondaryColor);
      try {
        if (previewImageCache.size > 400) previewImageCache.clear();
        previewImageCache.set(cacheKey, ref.current.toDataURL());
      } catch {
        // Ignore toDataURL errors if any
      }
    };

    const rafId = window.requestAnimationFrame(run);
    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
    };
  }, [brush, active, primaryColor, secondaryColor]);

  return (
    <canvas
      ref={ref}
      width={180}
      height={32}
      className="pointer-events-none h-7 w-full rounded-sm opacity-95"
    />
  );
});

export function BrushLibraryPanel({
  brushes,
  activeBrushId,
  favorites,
  primaryColor,
  secondaryColor,
  onSelectBrush,
  onToggleFavorite,
  onOpenStudio,
  onDuplicateBrush,
  onCreateNewBrush,
  onClose,
}: BrushLibraryPanelProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>(() => {
    const active = brushes.find((b) => b.id === activeBrushId);
    return active?.categoryId ?? 'round-tip';
  });

  const activeBrush = useMemo(
    () => brushes.find((b) => b.id === activeBrushId),
    [brushes, activeBrushId]
  );

  const counts = useMemo(() => {
    const map: Record<string, number> = {};
    for (const b of brushes) {
      map[b.categoryId] = (map[b.categoryId] ?? 0) + 1;
    }
    return map;
  }, [brushes]);

  const filteredBrushes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (q) {
      return brushes.filter(
        (b) =>
          b.name.toLowerCase().includes(q) ||
          b.zhName.toLowerCase().includes(q) ||
          b.categoryId.toLowerCase().includes(q)
      );
    }
    if (selectedCategory === '__favorites__') {
      return brushes.filter((b) => favorites.includes(b.id));
    }
    if (selectedCategory === '__custom__') {
      return brushes.filter((b) => b.source === 'custom');
    }
    return brushes.filter((b) => b.categoryId === selectedCategory);
  }, [brushes, search, selectedCategory, favorites]);

  const activeCategoryMeta = BRUSH_CATEGORIES.find((c) => c.id === selectedCategory);
  const customCount = useMemo(() => brushes.filter((b) => b.source === 'custom').length, [brushes]);

  return (
    <aside className="flex h-full w-full shrink-0 flex-col bg-[var(--color-studio-panel)] overflow-hidden">
      {/* Header & Search */}
      <div className="flex flex-col gap-2.5 border-b border-[var(--color-studio-border)] px-3 py-3">
        <div className="flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <h2 className="text-[13px] font-semibold text-[var(--color-studio-text)]">Brushes</h2>
            <span className="font-mono text-[11px] tabular-nums text-[var(--color-studio-dim)]">
              {brushes.length}
            </span>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() =>
                onCreateNewBrush(
                  selectedCategory.startsWith('__') ? 'round-tip' : selectedCategory
                )
              }
              title="Create Custom Brush"
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-[var(--color-studio-muted)] transition-colors hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
            >
              <Plus className="h-3 w-3" />
              New
            </button>
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                title="Close Brushes"
                aria-label="Close Brushes panel"
                className="flex lg:hidden h-7 w-7 items-center justify-center rounded-md text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Currently active brush summary */}
        {activeBrush && (
          <div className="flex items-center justify-between gap-2 rounded-md bg-[var(--color-studio-accent)]/12 px-2.5 py-1.5 ring-1 ring-[var(--color-studio-accent)]/35">
            <div className="min-w-0 flex-1">
              <div className="truncate text-[11px] font-semibold text-[var(--color-studio-text)]">
                {activeBrush.name}
              </div>
              <div className="truncate text-[10px] text-[var(--color-studio-muted)]">
                {activeBrush.zhName} · {Math.round(activeBrush.settings.line.size)}px
              </div>
            </div>
            <button
              type="button"
              onClick={() => onOpenStudio(activeBrush.id)}
              title="Customize Active Brush"
              className="shrink-0 rounded px-2 py-1 text-[10px] font-medium text-[var(--color-studio-accent)] hover:bg-[var(--color-studio-accent)]/15"
            >
              Edit
            </button>
          </div>
        )}

        <div className="relative flex items-center">
          <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[var(--color-studio-dim)]" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search brushes or Chinese name..."
            className="w-full rounded-md bg-[var(--color-studio-surface)] py-1.5 pl-8 pr-7 text-xs text-[var(--color-studio-text)] placeholder:text-[var(--color-studio-dim)] outline-none ring-1 ring-transparent transition-colors focus:ring-[var(--color-studio-accent)]"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              aria-label="Clear search"
              className="absolute right-2 text-[var(--color-studio-dim)] hover:text-[var(--color-studio-text)]"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
      </div>

      {/* Split Category Rail + Brush Preview List */}
      <div className="flex flex-1 min-h-0">
        {/* Category column */}
        {!search && (
          <nav
            aria-label="Brush categories"
            className="flex w-[110px] shrink-0 flex-col gap-0.5 overflow-y-auto border-r border-[var(--color-studio-border)] px-1.5 py-2"
          >
            <button
              type="button"
              onClick={() => setSelectedCategory('__favorites__')}
              className={`flex items-center justify-between rounded-md px-2 py-1.5 text-left text-[11px] transition-colors ${
                selectedCategory === '__favorites__'
                  ? 'bg-[var(--color-studio-elevated)] text-[var(--color-studio-text)] font-medium'
                  : 'text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]'
              }`}
            >
              <span className="truncate">Favorites</span>
              <span className="font-mono text-[10px] tabular-nums text-[var(--color-studio-dim)]">
                {favorites.length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedCategory('__custom__')}
              className={`flex items-center justify-between rounded-md px-2 py-1.5 text-left text-[11px] transition-colors ${
                selectedCategory === '__custom__'
                  ? 'bg-[var(--color-studio-elevated)] text-[var(--color-studio-text)] font-medium'
                  : 'text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]'
              }`}
            >
              <span className="truncate">Custom</span>
              <span className="font-mono text-[10px] tabular-nums text-[var(--color-studio-dim)]">
                {customCount}
              </span>
            </button>

            <span className="my-1.5 h-px w-full bg-[var(--color-studio-border)]" />

            {BRUSH_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategory(cat.id)}
                  title={`${cat.name} (${cat.zhName})`}
                  className={`flex flex-col rounded-md px-2 py-1.5 text-left transition-colors ${
                    active
                      ? 'bg-[var(--color-studio-accent)]/15 text-[var(--color-studio-accent)]'
                      : 'text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]'
                  }`}
                >
                  <span className="w-full truncate text-[11px] font-medium leading-tight">
                    {cat.name}
                  </span>
                  <span className="mt-0.5 flex items-center justify-between text-[10px] opacity-65">
                    <span className="truncate">{cat.zhName}</span>
                    <span className="font-mono tabular-nums">{counts[cat.id] ?? 0}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        )}

        {/* Brush list column */}
        <div className="flex flex-1 flex-col min-w-0 overflow-y-auto px-2 py-2">
          {!search && activeCategoryMeta && (
            <div className="mb-1.5 flex items-baseline justify-between px-1">
              <span className="text-[11px] font-medium text-[var(--color-studio-muted)] truncate">
                {activeCategoryMeta.name}
                <span className="ml-1.5 opacity-65">{activeCategoryMeta.zhName}</span>
              </span>
            </div>
          )}

          {filteredBrushes.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center px-3 py-8 text-center">
              <p className="text-xs text-[var(--color-studio-muted)]">
                {selectedCategory === '__favorites__'
                  ? 'Star any brush to save it here for quick access.'
                  : selectedCategory === '__custom__'
                    ? 'Create or duplicate a brush to build your own library.'
                    : 'No matching brushes found.'}
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-1">
              {filteredBrushes.map((brush) => {
                const isActive = brush.id === activeBrushId;
                const isFav = favorites.includes(brush.id);
                return (
                  <div
                    key={brush.id}
                    className={`group flex flex-col rounded-md transition-colors ${
                      isActive
                        ? 'bg-[var(--color-studio-accent)]/18 ring-1 ring-[var(--color-studio-accent)]'
                        : 'bg-[var(--color-studio-surface)]/65 hover:bg-[var(--color-studio-surface)]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1 px-2 pt-1.5">
                      <button
                        type="button"
                        onClick={() => onSelectBrush(brush.id)}
                        className="min-w-0 flex-1 text-left focus:outline-none"
                      >
                        <div className="flex items-center gap-1">
                          {isActive && (
                            <Check className="h-3 w-3 shrink-0 text-[var(--color-studio-accent)]" />
                          )}
                          <span
                            className={`truncate text-[11px] font-medium ${
                              isActive
                                ? 'text-[var(--color-studio-text)]'
                                : 'text-[var(--color-studio-text)]/90'
                            }`}
                          >
                            {brush.name}
                          </span>
                        </div>
                        <span className="block truncate text-[10px] text-[var(--color-studio-dim)]">
                          {brush.zhName}
                          {brush.source === 'custom' ? ' · Custom' : ''}
                          {brush.specSource === 'exact' ? ' · Spec' : ''}
                        </span>
                      </button>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onToggleFavorite(brush.id)}
                          title={isFav ? 'Remove favorite' : 'Favorite brush'}
                          aria-label={isFav ? 'Remove favorite' : 'Favorite brush'}
                          className={`rounded p-1 transition-colors ${
                            isFav
                              ? 'text-amber-400'
                              : 'text-[var(--color-studio-dim)] hover:text-[var(--color-studio-text)]'
                          }`}
                        >
                          <Star className={`h-3 w-3 ${isFav ? 'fill-amber-400' : ''}`} />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateBrush(brush.id)}
                          title="Duplicate brush"
                          aria-label="Duplicate brush"
                          className="hidden group-hover:flex rounded p-1 text-[var(--color-studio-dim)] hover:text-[var(--color-studio-text)]"
                        >
                          <Copy className="h-3 w-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onSelectBrush(brush.id);
                            onOpenStudio(brush.id);
                          }}
                          title="Customize Brush Settings"
                          aria-label="Customize brush"
                          className="rounded p-1 text-[var(--color-studio-dim)] hover:bg-[var(--color-studio-elevated)] hover:text-[var(--color-studio-text)]"
                        >
                          <SlidersHorizontal className="h-3 w-3" />
                        </button>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => onSelectBrush(brush.id)}
                      aria-label={`Select ${brush.name}`}
                      className="w-full px-2 pb-1.5 pt-0.5 text-left focus:outline-none"
                    >
                      <BrushStrokePreview
                        brush={brush}
                        active={isActive}
                        primaryColor={primaryColor}
                        secondaryColor={secondaryColor}
                      />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
