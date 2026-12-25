import { Check, Frame, X } from 'lucide-react';
import { ART_FRAMES } from '../engine/frameRenderer';
import { ArtFrameStyle } from '../types/paint';

interface FrameModalProps {
  activeFrame: ArtFrameStyle;
  onSelectFrame: (frame: ArtFrameStyle) => void;
  onClose: () => void;
}

function FramePreviewThumb({ id }: { id: ArtFrameStyle }) {
  if (id === 'gallery-mat') {
    return (
      <div className="flex h-12 w-16 items-center justify-center bg-[#f3f1ec] p-2 ring-4 ring-inset ring-[#1b1d22]">
        <div className="h-full w-full bg-[#4c8dff]/30 ring-1 ring-[#c9c4b8]" />
      </div>
    );
  }
  if (id === 'minimal-black') {
    return (
      <div className="flex h-12 w-16 items-center justify-center bg-[#14161a] p-1.5 ring-1 ring-white/20">
        <div className="h-full w-full bg-white/90" />
      </div>
    );
  }
  if (id === 'walnut') {
    return (
      <div className="flex h-12 w-16 items-center justify-center bg-gradient-to-br from-[#5a3a26] via-[#3e2618] to-[#543522] p-1.5">
        <div className="h-full w-full bg-white/90 ring-1 ring-[#b59255]" />
      </div>
    );
  }
  if (id === 'brushed-gold') {
    return (
      <div className="flex h-12 w-16 items-center justify-center bg-gradient-to-br from-[#e3c885] via-[#a8843e] to-[#ebd498] p-1.5">
        <div className="h-full w-full bg-white/95 ring-1 ring-[#634918]" />
      </div>
    );
  }
  if (id === 'editorial-hairline') {
    return (
      <div className="flex h-12 w-16 items-center justify-center bg-[#f8f7f4] p-2 ring-1 ring-inset ring-[#2a2d34]">
        <div className="h-full w-full bg-white ring-1 ring-[#b8b4ab]" />
      </div>
    );
  }
  if (id === 'studio') {
    return (
      <div className="flex h-12 w-16 items-center justify-center bg-[#111316] p-1.5">
        <div className="h-full w-full bg-white/95 ring-2 ring-white/40" />
      </div>
    );
  }
  return (
    <div className="flex h-12 w-16 items-center justify-center bg-[#111316] p-1.5">
      <div className="h-full w-full bg-white/85" />
    </div>
  );
}

export function FrameModal({ activeFrame, onSelectFrame, onClose }: FrameModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-label="Art Frame"
    >
      <div className="flex w-full max-w-md flex-col gap-4 rounded-xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] p-5 shadow-2xl">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Frame className="h-4 w-4 text-[var(--color-studio-accent)]" />
            <h2 className="text-[15px] font-semibold text-[var(--color-studio-text)]">Art Frame</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-[var(--color-studio-muted)]">
          Choose a border style for your canvas. Exhibition frames are also included when you export as PNG.
        </p>

        <div className="flex flex-col gap-1.5">
          {ART_FRAMES.map((frame) => {
            const active = activeFrame === frame.id;
            return (
              <button
                key={frame.id}
                type="button"
                onClick={() => onSelectFrame(frame.id)}
                className={`flex items-center gap-3 rounded-lg px-2.5 py-2 text-left transition-colors ${
                  active
                    ? 'bg-[var(--color-studio-accent)]/15 ring-1 ring-[var(--color-studio-accent)]/60'
                    : 'bg-[var(--color-studio-surface)]/70 hover:bg-[var(--color-studio-surface)]'
                }`}
              >
                <div className="shrink-0 overflow-hidden rounded-sm shadow-sm">
                  <FramePreviewThumb id={frame.id} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-medium text-[var(--color-studio-text)]">
                    {frame.label}
                  </div>
                  <div className="text-[11px] text-[var(--color-studio-dim)]">
                    {frame.description}
                  </div>
                </div>
                {active && <Check className="h-4 w-4 shrink-0 text-[var(--color-studio-accent)]" />}
              </button>
            );
          })}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md bg-[var(--color-studio-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
