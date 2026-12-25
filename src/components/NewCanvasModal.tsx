import { useRef, useState } from 'react';
import {
  ChevronLeft,
  Clapperboard,
  FileImage,
  FlaskConical,
  PlusSquare,
  Star,
} from 'lucide-react';
import { CanvasConfig } from '../types/paint';

interface NewCanvasModalProps {
  current: CanvasConfig;
  onCreate: (config: CanvasConfig, title?: string) => void;
  onImportImageAsCanvas?: (file: File) => void;
  onOpenQrImport?: () => void;
  onClose: () => void;
}

interface PresetRow {
  id: string;
  label: string;
  width: number;
  height: number;
  subtitle: string;
  layers: number;
  colorSpace: string;
  bg?: string;
  aspect: 'portrait' | 'square' | 'landscape' | 'doc' | 'watercolor';
}

const PRESETS: PresetRow[] = [
  { id: '9:16', label: '9:16', width: 1080, height: 1920, subtitle: '1080×1920px', layers: 112, colorSpace: 'sRGB', aspect: 'portrait' },
  { id: '3:4', label: '3:4', width: 1080, height: 1440, subtitle: '1080×1440px', layers: 152, colorSpace: 'sRGB', aspect: 'portrait' },
  { id: '1:1', label: '1:1', width: 1080, height: 1080, subtitle: '1080×1080px', layers: 205, colorSpace: 'sRGB', aspect: 'square' },
  { id: '16:9', label: '16:9', width: 1080, height: 607, subtitle: '1080×607px', layers: 370, colorSpace: 'sRGB', aspect: 'landscape' },
  { id: '4:3', label: '4:3', width: 1080, height: 810, subtitle: '1080×810px', layers: 275, colorSpace: 'sRGB', aspect: 'landscape' },
  { id: 'screen', label: 'Screen', width: 720, height: 1600, subtitle: '720×1600px', layers: 207, colorSpace: 'sRGB', aspect: 'portrait' },
  { id: 'a4', label: 'A4', width: 2480, height: 3508, subtitle: '210×297mm', layers: 22, colorSpace: 'sRGB', aspect: 'doc' },
  { id: 'a5', label: 'A5', width: 1748, height: 2480, subtitle: '148×210mm', layers: 50, colorSpace: 'sRGB', aspect: 'doc' },
  { id: 'postcard', label: 'Postcard', width: 1181, height: 1748, subtitle: '100×148mm', layers: 113, colorSpace: 'sRGB', aspect: 'doc' },
  { id: 'watercolor', label: 'Watercolor', width: 720, height: 1600, subtitle: '720×1600px', layers: 207, colorSpace: 'sRGB', bg: '#f6f2ea', aspect: 'watercolor' },
];

const BG_SWATCHES = ['#ffffff', '#f5f0e6', '#d8dbe0', '#23262d', '#0f1115'];

export function NewCanvasModal({
  current,
  onCreate,
  onImportImageAsCanvas,
  onOpenQrImport,
  onClose,
}: NewCanvasModalProps) {
  const [tab, setTab] = useState<'presets' | 'custom'>('presets');
  const [width, setWidth] = useState(current.width);
  const [height, setHeight] = useState(current.height);
  const [bg, setBg] = useState(current.backgroundColor);
  const [transparent, setTransparent] = useState(current.transparentBackground);
  const [customTitle, setCustomTitle] = useState('Untitled Canvas');
  const fileRef = useRef<HTMLInputElement | null>(null);

  return (
    <div
      className="fixed inset-0 z-50 flex flex-col bg-[#1b1b1d] text-white"
      role="dialog"
      aria-modal="true"
      aria-label="New Canvas"
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f && onImportImageAsCanvas) {
            onImportImageAsCanvas(f);
            onClose();
          }
          e.target.value = '';
        }}
      />

      {/* Top header matching 2nd attached image */}
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-white/5 bg-[#222224] px-3">
        <button
          type="button"
          onClick={onClose}
          aria-label="Back"
          className="flex h-10 w-10 items-center justify-center rounded-full text-white/85 hover:bg-white/10"
        >
          <ChevronLeft className="h-6 w-6" />
        </button>
        <h2 className="text-[16px] font-semibold tracking-tight text-white">
          New Canvas
        </h2>
        <button
          type="button"
          onClick={() => {
            if (onOpenQrImport) onOpenQrImport();
          }}
          className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10"
        >
          <FlaskConical className="h-4 w-4" />
          <span>Labs</span>
        </button>
      </header>

      <div className="mx-auto flex w-full max-w-xl flex-1 flex-col overflow-hidden">
        {/* 4 Quick Action Tiles */}
        <div className="grid shrink-0 grid-cols-4 gap-2 px-4 py-4">
          <button
            type="button"
            onClick={() => setTab('custom')}
            className="flex flex-col items-center gap-2 rounded-xl py-2 text-white/90 hover:bg-white/5"
          >
            <PlusSquare className="h-7 w-7 stroke-[1.6]" />
            <span className="text-[12px]">Custom</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onCreate({ width: 1280, height: 720, backgroundColor: '#ffffff', transparentBackground: false }, 'Animation Canvas');
              onClose();
            }}
            className="flex flex-col items-center gap-2 rounded-xl py-2 text-white/90 hover:bg-white/5"
          >
            <Clapperboard className="h-7 w-7 stroke-[1.6]" />
            <span className="text-[12px]">Animation</span>
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="flex flex-col items-center gap-2 rounded-xl py-2 text-white/90 hover:bg-white/5"
          >
            <FileImage className="h-7 w-7 stroke-[1.6]" />
            <span className="text-[12px]">Open Image</span>
          </button>
          <button
            type="button"
            onClick={() => {
              onCreate({ width: 1080, height: 1440, backgroundColor: '#f8f4ec', transparentBackground: false }, 'Template Canvas');
              onClose();
            }}
            className="flex flex-col items-center gap-2 rounded-xl py-2 text-white/90 hover:bg-white/5"
          >
            <Star className="h-7 w-7 stroke-[1.6]" />
            <span className="text-[12px]">Templates</span>
          </button>
        </div>

        {/* Tabs: Presets | Custom */}
        <div className="flex shrink-0 items-center gap-6 px-5 pb-2">
          <button
            type="button"
            onClick={() => setTab('presets')}
            className={`relative pb-2 text-[13px] font-semibold transition-colors ${
              tab === 'presets' ? 'text-[#3ea6ff]' : 'text-white/55 hover:text-white/80'
            }`}
          >
            Preset Canvases
            {tab === 'presets' && (
              <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#3ea6ff]" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setTab('custom')}
            className={`relative pb-2 text-[13px] font-semibold transition-colors ${
              tab === 'custom' ? 'text-[#3ea6ff]' : 'text-white/55 hover:text-white/80'
            }`}
          >
            My Canvas
            {tab === 'custom' && (
              <span className="absolute inset-x-0 bottom-0 h-[2.5px] rounded-full bg-[#3ea6ff]" />
            )}
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto px-4 pb-6 pt-2">
          {tab === 'presets' ? (
            <div className="flex flex-col gap-2">
              {PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => {
                    onCreate(
                      {
                        width: p.width,
                        height: p.height,
                        backgroundColor: p.bg ?? '#ffffff',
                        transparentBackground: false,
                      },
                      `Canvas ${p.label}`
                    );
                    onClose();
                  }}
                  className={`flex items-center justify-between rounded-xl px-4 py-3.5 text-left transition-colors active:scale-[0.99] ${
                    p.aspect === 'watercolor'
                      ? 'bg-gradient-to-r from-[#2c2c30] via-[#343238] to-[#2b2a2f] ring-1 ring-white/10 hover:brightness-110'
                      : 'bg-[#262628] hover:bg-[#303033]'
                  }`}
                >
                  <div className="flex items-center gap-3.5">
                    <div className="flex h-7 w-7 items-center justify-center">
                      {p.aspect === 'portrait' && (
                        <span className="h-6 w-4 rounded-[2px] border-[1.6px] border-white/55" />
                      )}
                      {p.aspect === 'square' && (
                        <span className="h-5 w-5 rounded-[2px] border-[1.6px] border-white/55" />
                      )}
                      {p.aspect === 'landscape' && (
                        <span className="h-3.5 w-6 rounded-[2px] border-[1.6px] border-white/55" />
                      )}
                      {(p.aspect === 'doc' || p.aspect === 'watercolor') && (
                        <span className="relative h-6 w-4.5 rounded-[2px] border-[1.6px] border-white/55" />
                      )}
                    </div>
                    <span className="text-[15px] font-medium text-white">{p.label}</span>
                  </div>

                  <div className="flex items-center gap-3 font-mono text-[11px] tabular-nums text-white/55">
                    <span>{p.colorSpace}</span>
                    <span className="text-white/75">{p.subtitle}</span>
                    <span>{p.layers} layers</span>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="flex flex-col gap-4 rounded-xl bg-[#262628] p-4">
              <label className="flex flex-col gap-1">
                <span className="text-xs text-white/60">Title</span>
                <input
                  type="text"
                  value={customTitle}
                  onChange={(e) => setCustomTitle(e.target.value)}
                  className="rounded-lg bg-[#1b1b1d] px-3 py-2 text-sm text-white outline-none ring-1 ring-white/10 focus:ring-[#3ea6ff]"
                />
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-white/60">Width (px)</span>
                  <input
                    type="number"
                    min={256}
                    max={4096}
                    value={width}
                    onChange={(e) => setWidth(Math.max(256, Math.min(4096, Number(e.target.value) || 1200)))}
                    className="rounded-lg bg-[#1b1b1d] px-3 py-2 font-mono text-sm tabular-nums text-white outline-none ring-1 ring-white/10 focus:ring-[#3ea6ff]"
                  />
                </label>
                <label className="flex flex-col gap-1">
                  <span className="text-xs text-white/60">Height (px)</span>
                  <input
                    type="number"
                    min={256}
                    max={4096}
                    value={height}
                    onChange={(e) => setHeight(Math.max(256, Math.min(4096, Number(e.target.value) || 900)))}
                    className="rounded-lg bg-[#1b1b1d] px-3 py-2 font-mono text-sm tabular-nums text-white outline-none ring-1 ring-white/10 focus:ring-[#3ea6ff]"
                  />
                </label>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/60">Background Paper</span>
                  <button
                    type="button"
                    onClick={() => setTransparent((v) => !v)}
                    className={`text-xs ${transparent ? 'text-[#3ea6ff] font-medium' : 'text-white/55'}`}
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
                      className={`h-8 w-8 rounded-lg border transition-transform hover:scale-105 ${
                        !transparent && bg === hex
                          ? 'border-[#3ea6ff] ring-2 ring-[#3ea6ff]/40'
                          : 'border-white/20'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setTransparent(true)}
                    className={`h-8 w-8 rounded-lg checkerboard-sm border ${
                      transparent
                        ? 'border-[#3ea6ff] ring-2 ring-[#3ea6ff]/40'
                        : 'border-white/20'
                    }`}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  onCreate(
                    { width, height, backgroundColor: bg, transparentBackground: transparent },
                    customTitle.trim() || 'Untitled Canvas'
                  );
                  onClose();
                }}
                className="mt-2 rounded-xl bg-[#3ea6ff] py-2.5 text-sm font-semibold text-white hover:bg-[#52b1ff]"
              >
                Create Canvas
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
