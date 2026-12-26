import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ClipboardCopy,
  Download,
  FileUp,
  Loader2,
  QrCode,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  encodeBrushToIpbzPayload,
  generateBrushQrDataUrl,
  QrImportResult,
  runBrushFileImportPipeline,
  runQrBrushImportPipeline,
  runQrTextImportPipeline,
} from '../engine/qrBrushEngine';
import { renderBrushPreview } from '../engine/brushEngine';
import { BrushPreset } from '../types/paint';

interface QrImportModalProps {
  activeBrush: BrushPreset;
  onImportBrushes: (brushes: BrushPreset[]) => void;
  onClose: () => void;
}

function MiniStrokePreview({ brush }: { brush: BrushPreset }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    if (ref.current) {
      renderBrushPreview(ref.current, brush, '#f0f3f7', '#4c8dff');
    }
  }, [brush]);
  return <canvas ref={ref} width={160} height={32} className="h-7 w-full rounded bg-black/25" />;
}

export function QrImportModal({ activeBrush, onImportBrushes, onClose }: QrImportModalProps) {
  const [tab, setTab] = useState<'qr' | 'file' | 'paste' | 'export'>('qr');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<QrImportResult | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [copied, setCopied] = useState(false);
  const [qrDragOver, setQrDragOver] = useState(false);
  const [qrPreviewUrl, setQrPreviewUrl] = useState<string | null>(null);
  const [exportQrUrl, setExportQrUrl] = useState<string | null>(null);

  const qrInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const exportPayload = encodeBrushToIpbzPayload(activeBrush);

  // Generate a real scannable QR code image for the Export tab
  useEffect(() => {
    if (tab !== 'export') return;
    let cancelled = false;
    setExportQrUrl(null);
    generateBrushQrDataUrl(exportPayload)
      .then((url) => {
        if (!cancelled) setExportQrUrl(url);
      })
      .catch(() => {
        if (!cancelled) setExportQrUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [tab, exportPayload]);

  // Clean up object URL for uploaded QR preview
  useEffect(() => {
    return () => {
      if (qrPreviewUrl) URL.revokeObjectURL(qrPreviewUrl);
    };
  }, [qrPreviewUrl]);

  const handleQrFile = async (file: File) => {
    setBusy(true);
    setResult(null);
    if (qrPreviewUrl) URL.revokeObjectURL(qrPreviewUrl);
    setQrPreviewUrl(URL.createObjectURL(file));
    const res = await runQrBrushImportPipeline(file);
    setResult(res);
    setBusy(false);
  };

  const handleBrushFile = async (file: File) => {
    setBusy(true);
    setResult(null);
    const res = await runBrushFileImportPipeline(file);
    setResult(res);
    setBusy(false);
  };

  const handlePasteRun = async () => {
    if (!pasteText.trim()) return;
    setBusy(true);
    setResult(null);
    const res = await runQrTextImportPipeline(pasteText.trim());
    setResult(res);
    setBusy(false);
  };

  const handleDownloadQr = () => {
    if (!exportQrUrl) return;
    const a = document.createElement('a');
    a.href = exportQrUrl;
    a.download = `${activeBrush.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-qr.png`;
    a.click();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="QR & Brush Import"
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--color-studio-border)] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]">
              <QrCode className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-[14px] font-semibold text-[var(--color-studio-text)]">
                Brush QR &amp; Import
              </h2>
              <p className="text-[11px] text-[var(--color-studio-muted)]">
                Import or share brushes via QR code
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR Import"
            className="flex h-8 w-8 items-center justify-center rounded-md text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Mode tabs */}
        <div className="grid grid-cols-4 gap-1 border-b border-[var(--color-studio-border)] bg-[var(--color-studio-bg)]/50 p-1.5">
          {[
            { id: 'qr', label: 'Scan QR' },
            { id: 'file', label: 'Brush File' },
            { id: 'paste', label: 'Paste' },
            { id: 'export', label: 'Share QR' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => {
                setTab(t.id as typeof tab);
                setResult(null);
              }}
              className={`rounded-lg py-1.5 text-[11px] font-medium transition-colors ${
                tab === t.id
                  ? 'bg-[var(--color-studio-accent)] text-white shadow'
                  : 'text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex flex-1 min-h-0 flex-col gap-3 overflow-y-auto p-4">
          {tab === 'qr' && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setQrDragOver(true);
              }}
              onDragLeave={() => setQrDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setQrDragOver(false);
                const f = e.dataTransfer.files?.[0];
                if (f) void handleQrFile(f);
              }}
              className={`flex flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                qrDragOver
                  ? 'border-[var(--color-studio-accent)] bg-[var(--color-studio-accent)]/10'
                  : 'border-[var(--color-studio-border-strong)] bg-[var(--color-studio-surface)]/50'
              }`}
            >
              <input
                ref={qrInputRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleQrFile(f);
                  e.target.value = '';
                }}
              />
              {qrPreviewUrl ? (
                <img
                  src={qrPreviewUrl}
                  alt="Selected QR"
                  className="h-28 w-28 rounded-lg bg-white object-contain p-1 shadow"
                />
              ) : (
                <QrCode className="h-9 w-9 text-[var(--color-studio-accent)]" />
              )}
              <div className="text-xs font-medium text-[var(--color-studio-text)]">
                Upload or drop a QR code image
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => qrInputRef.current?.click()}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-studio-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)] disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                {busy ? 'Reading QR...' : 'Choose QR Image'}
              </button>
            </div>
          )}

          {tab === 'file' && (
            <div className="flex flex-col items-center justify-center gap-2.5 rounded-xl border-2 border-dashed border-[var(--color-studio-border-strong)] bg-[var(--color-studio-surface)]/50 p-5 text-center">
              <input
                ref={fileInputRef}
                type="file"
                accept=".abr,.brushset,.brush,.ipbz,.json"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) void handleBrushFile(f);
                  e.target.value = '';
                }}
              />
              <FileUp className="h-9 w-9 text-[var(--color-studio-accent)]" />
              <div className="text-xs font-medium text-[var(--color-studio-text)]">
                Select a brush file
              </div>
              <div className="text-[11px] text-[var(--color-studio-muted)]">
                Supports <code className="text-[var(--color-studio-text)]">.abr</code>,{' '}
                <code className="text-[var(--color-studio-text)]">.brushset</code>,{' '}
                <code className="text-[var(--color-studio-text)]">.brush</code>,{' '}
                <code className="text-[var(--color-studio-text)]">.ipbz</code> &amp;{' '}
                <code className="text-[var(--color-studio-text)]">.json</code>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-studio-accent)] px-4 py-2 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)] disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                {busy ? 'Importing...' : 'Choose Brush File'}
              </button>
            </div>
          )}

          {tab === 'paste' && (
            <div className="flex flex-col gap-2">
              <label className="text-[11px] font-medium text-[var(--color-studio-muted)]">
                Paste brush code or JSON
              </label>
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={4}
                placeholder="IPBZ:... or { &quot;name&quot;: &quot;My Brush&quot;, ... }"
                className="w-full rounded-lg bg-[var(--color-studio-surface)] p-2.5 font-mono text-[11px] text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)] focus:ring-[var(--color-studio-accent)]"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setPasteText(exportPayload)}
                  className="rounded-lg bg-[var(--color-studio-surface)] px-2.5 py-1.5 text-[11px] text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]"
                >
                  Use active brush
                </button>
                <button
                  type="button"
                  disabled={busy || !pasteText.trim()}
                  onClick={() => void handlePasteRun()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-studio-accent)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)] disabled:opacity-40"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Decode Brush
                </button>
              </div>
            </div>
          )}

          {tab === 'export' && (
            <div className="flex flex-col items-center gap-3">
              <div className="w-full rounded-lg bg-[var(--color-studio-surface)] p-3">
                <div className="text-xs font-semibold text-[var(--color-studio-text)]">
                  {activeBrush.name}
                </div>
                <div className="mt-2">
                  <MiniStrokePreview brush={activeBrush} />
                </div>
              </div>

              <div className="flex h-52 w-52 items-center justify-center rounded-xl bg-white p-2 shadow-lg">
                {exportQrUrl ? (
                  <img
                    src={exportQrUrl}
                    alt={`${activeBrush.name} QR Code`}
                    className="h-full w-full object-contain"
                  />
                ) : (
                  <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
                )}
              </div>

              <div className="grid w-full grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  disabled={!exportQrUrl}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-studio-accent)] px-3 py-2 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)] disabled:opacity-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Save QR PNG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard?.writeText(exportPayload);
                    setCopied(true);
                    window.setTimeout(() => setCopied(false), 1500);
                  }}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-studio-surface)] px-3 py-2 text-xs font-medium text-[var(--color-studio-text)] hover:bg-[var(--color-studio-elevated)]"
                >
                  <ClipboardCopy className="h-3.5 w-3.5" />
                  {copied ? 'Copied!' : 'Copy Code'}
                </button>
              </div>
            </div>
          )}

          {/* Clean result status */}
          {tab !== 'export' && result?.success && result.brushes.length > 0 && (
            <div className="flex items-center gap-2 rounded-lg bg-emerald-500/15 px-3 py-2 text-xs font-medium text-emerald-300 ring-1 ring-emerald-500/30">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              <span>
                Found {result.brushes.length} brush{result.brushes.length === 1 ? '' : 'es'} ready to import
              </span>
            </div>
          )}

          {tab !== 'export' && result?.error && (
            <div className="flex items-start gap-2 rounded-lg bg-red-500/15 px-3 py-2 text-[11px] text-red-300 ring-1 ring-red-500/30">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{result.error}</span>
            </div>
          )}

          {/* Parsed Brushes Preview */}
          {tab !== 'export' && result && result.brushes.length > 0 && (
            <div className="grid max-h-44 grid-cols-1 gap-1.5 overflow-y-auto sm:grid-cols-2">
              {result.brushes.map((b) => (
                <div
                  key={b.id}
                  className="flex flex-col gap-1 rounded-lg bg-[var(--color-studio-surface)] p-2 ring-1 ring-[var(--color-studio-border)]"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate text-[11px] font-semibold text-[var(--color-studio-text)]">
                      {b.name}
                    </span>
                    <span className="shrink-0 font-mono text-[9px] uppercase text-[var(--color-studio-accent)]">
                      {result.format}
                    </span>
                  </div>
                  <MiniStrokePreview brush={b} />
                  <div className="text-[9px] text-[var(--color-studio-dim)]">
                    {b.settings.line.size}px · flow {b.settings.line.flow}%
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 border-t border-[var(--color-studio-border)] px-4 py-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg px-3 py-1.5 text-xs font-medium text-[var(--color-studio-muted)] hover:bg-[var(--color-studio-surface)] hover:text-[var(--color-studio-text)]"
          >
            Close
          </button>
          {result && result.brushes.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onImportBrushes(result.brushes);
                onClose();
              }}
              className="rounded-lg bg-[var(--color-studio-accent)] px-4 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)]"
            >
              Import {result.brushes.length} Brush{result.brushes.length === 1 ? '' : 'es'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
