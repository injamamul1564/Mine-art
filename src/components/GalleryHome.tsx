import { useState } from 'react';
import {
  Brush,
  CloudCheck,
  Compass,
  MoreVertical,
  Play,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { GalleryArtwork } from '../types/paint';

interface GalleryHomeProps {
  artworks: GalleryArtwork[];
  onOpenArtwork: (artwork: GalleryArtwork) => void;
  onDeleteArtwork: (id: string) => void;
  onTapPlus: () => void;
  onOpenQrImport: () => void;
}

export function GalleryHome({
  artworks,
  onOpenArtwork,
  onDeleteArtwork,
  onTapPlus,
  onOpenQrImport,
}: GalleryHomeProps) {
  const [activeTab, setActiveTab] = useState<'creations' | 'discover'>('creations');
  const [searchOpen, setSearchOpen] = useState(false);
  const [query, setQuery] = useState('');

  const filtered = artworks.filter((a) =>
    a.title.toLowerCase().includes(query.trim().toLowerCase())
  );

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[#1a1a1c] text-[var(--color-studio-text)]">
      {/* Top Bar matching 1st reference image */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/5 bg-[#202022] px-4">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-full bg-sky-400/20 ring-2 ring-sky-400/60">
            <Brush className="h-4.5 w-4.5 text-sky-300" />
          </div>
          {searchOpen ? (
            <input
              autoFocus
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search canvases..."
              className="w-40 rounded-lg bg-black/30 px-2.5 py-1 text-xs text-white outline-none ring-1 ring-white/15 focus:ring-sky-400"
            />
          ) : (
            <span className="text-[15px] font-semibold tracking-tight text-white">
              Mine Art
            </span>
          )}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label="Search artworks"
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
          >
            <Search className="h-5 w-5" />
          </button>
          <button
            type="button"
            title="Local Sync Ready"
            aria-label="Cloud status"
            className="flex h-9 w-9 items-center justify-center rounded-full text-sky-400 hover:bg-white/10"
          >
            <CloudCheck className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={onOpenQrImport}
            title="Import Brush QR / .abr / .brushset"
            aria-label="More options"
            className="flex h-9 w-9 items-center justify-center rounded-full text-white/80 hover:bg-white/10"
          >
            <MoreVertical className="h-5 w-5" />
          </button>
        </div>
      </header>

      {/* Main Artwork Grid */}
      <main className="flex-1 overflow-y-auto px-3 py-4">
        {activeTab === 'creations' ? (
          filtered.length === 0 ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 text-center">
              <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/5 text-white/40">
                <Plus className="h-8 w-8" />
              </div>
              <p className="text-sm font-medium text-white/80">No canvases yet</p>
              <p className="max-w-xs text-xs text-white/45">
                Tap the blue <strong className="text-sky-400">+</strong> button below to create your first canvas or import an image.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {filtered.map((art) => (
                <div
                  key={art.id}
                  className="group relative flex flex-col gap-1.5"
                >
                  <button
                    type="button"
                    onClick={() => onOpenArtwork(art)}
                    className="relative aspect-[3/4] w-full overflow-hidden rounded-xl bg-white shadow-lg ring-1 ring-white/10 transition-transform active:scale-[0.98]"
                  >
                    {art.thumbnail ? (
                      <img
                        src={art.thumbnail}
                        alt={art.title}
                        className="h-full w-full object-contain"
                        style={{
                          backgroundColor: art.transparentBackground
                            ? 'transparent'
                            : art.backgroundColor,
                        }}
                      />
                    ) : (
                      <div
                        className="flex h-full w-full items-center justify-center text-xs text-black/40"
                        style={{
                          backgroundColor: art.transparentBackground
                            ? '#e5e7eb'
                            : art.backgroundColor,
                        }}
                      >
                        {art.width}×{art.height}
                      </div>
                    )}
                    <span className="absolute bottom-2 left-2 flex h-7 w-7 items-center justify-center rounded-full bg-black/55 text-white backdrop-blur-sm">
                      <Play className="ml-0.5 h-3.5 w-3.5 fill-white" />
                    </span>
                  </button>
                  <div className="flex items-start justify-between gap-1 px-0.5">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] font-medium text-white/90">
                        {art.title}
                      </div>
                      <div className="text-[11px] text-white/45">
                        {art.date} · {art.width}×{art.height}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onDeleteArtwork(art.id)}
                      title="Delete canvas"
                      className="rounded p-1 text-white/30 opacity-0 transition-opacity hover:bg-red-500/20 hover:text-red-400 group-hover:opacity-100"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )
        ) : (
          <div className="mx-auto flex max-w-md flex-col gap-3 py-6 text-center">
            <h2 className="text-base font-semibold text-white">Brush &amp; QR Studio</h2>
            <p className="text-xs text-white/60">
              Import custom brushes using QR codes (.ipbz), Photoshop (.abr), or Procreate (.brushset / .brush).
            </p>
            <button
              type="button"
              onClick={onOpenQrImport}
              className="mx-auto mt-2 inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-2.5 text-sm font-semibold text-white shadow-lg hover:bg-sky-400"
            >
              Open QR Brush Engine
            </button>
          </div>
        )}
      </main>

      {/* Bottom Navigation Bar with prominent blue circular "+" button (matching 1st reference image) */}
      <nav className="relative flex h-16 shrink-0 items-center justify-around border-t border-white/10 bg-[#202022] px-6">
        <button
          type="button"
          onClick={() => setActiveTab('creations')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'creations' ? 'text-sky-400' : 'text-white/55'
          }`}
        >
          <Brush className="h-5 w-5" />
          <span>Creations</span>
        </button>

        {/* Central Blue Plus Button -> Opens 2nd pic New Canvas screen */}
        <button
          type="button"
          onClick={onTapPlus}
          aria-label="New Canvas"
          title="New Canvas"
          className="flex h-12 w-12 items-center justify-center rounded-full bg-[#3ea6ff] text-white shadow-[0_6px_24px_rgba(62,166,255,0.45)] transition-transform hover:bg-[#52b1ff] active:scale-95"
        >
          <Plus className="h-7 w-7 stroke-[2.5]" />
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('discover')}
          className={`flex flex-col items-center gap-0.5 text-[11px] font-medium ${
            activeTab === 'discover' ? 'text-sky-400' : 'text-white/55'
          }`}
        >
          <Compass className="h-5 w-5" />
          <span>Discover</span>
        </button>
      </nav>
    </div>
  );
}
