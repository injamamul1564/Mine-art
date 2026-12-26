import { Cloud, CloudCheck, ImagePlus, Layers, Plus, Redo2, Settings, Undo2 } from 'lucide-react';

interface TopBarProps {
  canUndo: boolean;
  canRedo: boolean;
  layersOpen: boolean;
  settingsOpen: boolean;
  referenceOpen: boolean;
  saveStatus: 'saved' | 'saving';
  onUndo: () => void;
  onRedo: () => void;
  onOpenNewCanvas: () => void;
  onToggleReference: () => void;
  onToggleLayers: () => void;
  onToggleSettings: () => void;
}

export function TopBar({
  canUndo,
  canRedo,
  layersOpen,
  settingsOpen,
  referenceOpen,
  saveStatus,
  onUndo,
  onRedo,
  onOpenNewCanvas,
  onToggleReference,
  onToggleLayers,
  onToggleSettings,
}: TopBarProps) {
  return (
    <header className="relative z-40 flex h-12 w-full shrink-0 items-center justify-between border-b border-[var(--color-studio-border)] bg-[var(--color-studio-panel)] px-2">
      {/* Left: New Canvas + wordmark + auto-save memory badge */}
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onOpenNewCanvas}
          title="New Canvas"
          aria-label="New Canvas"
          className="flex h-9 w-9 items-center justify-center rounded-md text-[var(--color-studio-muted)] transition-colors hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)] active:scale-95"
        >
          <Plus className="h-5 w-5" />
        </button>
        <span className="hidden md:inline text-[14px] font-semibold tracking-tight text-[var(--color-studio-text)] whitespace-nowrap">
          Mine Art
        </span>
        <span
          title={saveStatus === 'saving' ? 'Auto-saving artwork...' : 'Artwork auto-saved to device memory'}
          className="flex items-center gap-1 rounded-full bg-[var(--color-studio-surface)] px-2 py-0.5 text-[10px] font-medium text-[var(--color-studio-muted)]"
        >
          {saveStatus === 'saving' ? (
            <>
              <Cloud className="h-3 w-3 animate-pulse text-amber-400" />
              <span className="hidden sm:inline">Saving</span>
            </>
          ) : (
            <>
              <CloudCheck className="h-3 w-3 text-emerald-400" />
              <span className="hidden sm:inline">Saved</span>
            </>
          )}
        </span>
      </div>

      {/* Right: Undo, Redo | Reference | Layers, Settings */}
      <div className="flex items-center gap-1 shrink-0">
        <button
          type="button"
          onClick={onUndo}
          disabled={!canUndo}
          title="Undo (Ctrl+Z)"
          aria-label="Undo"
          className="flex h-9 w-9 items-center justify-center rounded-md text-[var(--color-studio-muted)] transition-colors hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)] disabled:opacity-30 disabled:hover:bg-transparent active:scale-95"
        >
          <Undo2 className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={onRedo}
          disabled={!canRedo}
          title="Redo (Ctrl+Shift+Z)"
          aria-label="Redo"
          className="flex h-9 w-9 items-center justify-center rounded-md text-[var(--color-studio-muted)] transition-colors hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)] disabled:opacity-30 disabled:hover:bg-transparent active:scale-95"
        >
          <Redo2 className="h-5 w-5" />
        </button>

        <span className="mx-1 h-5 w-px bg-[var(--color-studio-border-strong)]" />

        <button
          type="button"
          onClick={onToggleReference}
          title="Reference Image"
          aria-label="Toggle Reference Image"
          aria-pressed={referenceOpen}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors active:scale-95 ${
            referenceOpen
              ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
              : 'text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]'
          }`}
        >
          <ImagePlus className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleLayers}
          title="Layers"
          aria-label="Toggle Layers"
          aria-expanded={layersOpen}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors active:scale-95 ${
            layersOpen
              ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
              : 'text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]'
          }`}
        >
          <Layers className="h-5 w-5" />
        </button>

        <button
          type="button"
          onClick={onToggleSettings}
          title="Studio Menu"
          aria-label="Toggle Studio Menu"
          aria-expanded={settingsOpen}
          className={`flex h-9 w-9 items-center justify-center rounded-md transition-colors active:scale-95 ${
            settingsOpen
              ? 'bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]'
              : 'text-[var(--color-studio-text)] hover:bg-[var(--color-studio-surface)]'
          }`}
        >
          <Settings className="h-5 w-5" />
        </button>
      </div>
    </header>
  );
}
