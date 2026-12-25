import { useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  CheckCircle2,
  ClipboardCopy,
  FileUp,
  Loader2,
  QrCode,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import {
  encodeBrushToIpbzPayload,
  PipelineStep,
  QrImportResult,
  runBrushFileImportPipeline,
  runQrBrushImportPipeline,
  runQrTextImportPipeline,
} from '../engine/qrBrushEngine';
import { renderBrushPreview } from '../engine/brushEngine';
import { BrushPreset } from '../types/paint';
import { useEffect } from 'react';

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

const DEFAULT_PIPELINE: PipelineStep[] = [
  { id: 'qr', label: 'QR Image → QR Decoder', status: 'pending', detail: 'Waiting for QR image or file' },
  { id: 'extract', label: 'Extract Binary Data', status: 'pending', detail: 'Base64, URI, ZIP, or raw bytes' },
  { id: 'sig', label: 'Check IPBZ Signature', status: 'pending', detail: 'Verifies IPBZ / ABR / PK header' },
  { id: 'parse', label: 'IBIS / ABR / Procreate Parser', status: 'pending', detail: 'Supports .ipbz, .abr, .brushset, .brush' },
  { id: 'convert', label: 'Brush Settings Converter', status: 'pending', detail: 'Maps into Atelier Brush Engine' },
  { id: 'engine', label: 'Import Brush', status: 'pending', detail: 'Saves to Custom brush library' },
];

export function QrImportModal({ activeBrush, onImportBrushes, onClose }: QrImportModalProps) {
  const [tab, setTab] = useState<'qr' | 'file' | 'paste' | 'export'>('qr');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<QrImportResult | null>(null);
  const [pasteText, setPasteText] = useState('');
  const [copied, setCopied] = useState(false);
  const [qrDragOver, setQrDragOver] = useState(false);

  const qrInputRef = useRef<HTMLInputElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const exportPayload = encodeBrushToIpbzPayload(activeBrush);

  const handleQrFile = async (file: File) => {
    setBusy(true);
    setResult(null);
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

  const displaySteps = result?.steps ?? DEFAULT_PIPELINE;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="QR & Brush Import Engine"
    >
      <div className="flex max-h-[90vh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[var(--color-studio-border-strong)] bg-[var(--color-studio-panel)] shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[var(--color-studio-border)] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--color-studio-accent)]/20 text-[var(--color-studio-accent)]">
              <QrCode className="h-4.5 w-4.5" />
            </div>
            <div>
              <h2 className="text-[14px] font-semibold text-[var(--color-studio-text)]">
                QR Brush Engine
              </h2>
              <p className="text-[11px] text-[var(--color-studio-muted)]">
                Import IPBZ QR codes, .abr, .brushset &amp; .brush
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
            { id: 'qr', label: 'QR Image' },
            { id: 'file', label: '.abr / .brush' },
            { id: 'paste', label: 'IPBZ / JSON' },
            { id: 'export', label: 'Export Code' },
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
              className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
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
              <QrCode className="h-8 w-8 text-[var(--color-studio-accent)]" />
              <div className="text-xs font-medium text-[var(--color-studio-text)]">
                Drop or upload a Brush QR Code image
              </div>
              <div className="text-[11px] text-[var(--color-studio-muted)]">
                Decodes PNG/JPG QR images via jsQR and parses IPBZ signatures
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => qrInputRef.current?.click()}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-studio-accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)] disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
                Choose QR Image
              </button>
            </div>
          )}

          {tab === 'file' && (
            <div className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[var(--color-studio-border-strong)] bg-[var(--color-studio-surface)]/50 p-5 text-center">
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
              <FileUp className="h-8 w-8 text-[var(--color-studio-accent)]" />
              <div className="text-xs font-medium text-[var(--color-studio-text)]">
                Import Brush Files Directly
              </div>
              <div className="text-[11px] text-[var(--color-studio-muted)]">
                Supports Photoshop <code className="text-[var(--color-studio-text)]">.abr</code>, Procreate{' '}
                <code className="text-[var(--color-studio-text)]">.brushset</code> /{' '}
                <code className="text-[var(--color-studio-text)]">.brush</code>, and{' '}
                <code className="text-[var(--color-studio-text)]">.ipbz</code>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="mt-1 inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-studio-accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)] disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <FileUp className="h-3.5 w-3.5" />}
                Select Brush File
              </button>
            </div>
          )}

          {tab === 'paste' && (
            <div className="flex flex-col gap-2">
              <label className="text-[11px] font-medium text-[var(--color-studio-muted)]">
                Paste IPBZ base64 string, brush URL, or JSON definition
              </label>
              <textarea
                value={pasteText}
                onChange={(e) => setPasteText(e.target.value)}
                rows={4}
                placeholder="IPBZ:TVBCWnsibmFtZSI6... or { &quot;name&quot;: &quot;Ink Brush&quot;, ... }"
                className="w-full rounded-lg bg-[var(--color-studio-surface)] p-2.5 font-mono text-[11px] text-[var(--color-studio-text)] outline-none ring-1 ring-[var(--color-studio-border)] focus:ring-[var(--color-studio-accent)]"
              />
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => setPasteText(exportPayload)}
                  className="rounded-lg bg-[var(--color-studio-surface)] px-2.5 py-1.5 text-[11px] text-[var(--color-studio-muted)] hover:text-[var(--color-studio-text)]"
                >
                  Load sample IPBZ
                </button>
                <button
                  type="button"
                  disabled={busy || !pasteText.trim()}
                  onClick={() => void handlePasteRun()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--color-studio-accent)] px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)] disabled:opacity-40"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  Run QR Engine
                </button>
              </div>
            </div>
          )}

          {tab === 'export' && (
            <div className="flex flex-col gap-2.5">
              <div className="rounded-lg bg-[var(--color-studio-surface)] p-3">
                <div className="text-xs font-semibold text-[var(--color-studio-text)]">
                  Active Brush: {activeBrush.name}
                </div>
                <div className="mt-0.5 text-[11px] text-[var(--color-studio-muted)]">
                  IPBZ-signed payload ready to encode into a shareable QR code
                </div>
                <div className="mt-2">
                  <MiniStrokePreview brush={activeBrush} />
                </div>
              </div>
              <textarea
                readOnly
                value={exportPayload}
                rows={4}
                className="w-full rounded-lg bg-[var(--color-studio-bg)] p-2.5 font-mono text-[10px] text-[var(--color-studio-muted)] ring-1 ring-[var(--color-studio-border)]"
              />
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(exportPayload);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                }}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--color-studio-accent)] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[var(--color-studio-accent-hover)]"
              >
                <ClipboardCopy className="h-3.5 w-3.5" />
                {copied ? 'Copied IPBZ Payload!' : 'Copy IPBZ Payload'}
              </button>
            </div>
          )}

          {/* Pipeline Visualizer */}
          {tab !== 'export' && (
            <div className="flex flex-col gap-1 rounded-xl border border-[var(--color-studio-border)] bg-[var(--color-studio-bg)]/60 p-3">
              <div className="mb-1 flex items-center justify-between">
                <span className="text-[11px] font-semibold text-[var(--color-studio-text)]">
                  QR Engine Pipeline
                </span>
                {result?.rawSummary && (
                  <span className="font-mono text-[10px] text-[var(--color-studio-accent)]">
                    {result.rawSummary}
                  </span>
                )}
              </div>
              {displaySteps.map((step, i) => (
                <div key={`${step.id}-${i}`} className="flex flex-col">
                  <div className="flex items-start gap-2 rounded-md bg-[var(--color-studio-panel)]/80 px-2.5 py-1.5">
                    {step.status === 'ok' ? (
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    ) : step.status === 'error' ? (
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
                    ) : step.status === 'warn' ? (
                      <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                    ) : (
                      <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-white/20" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] font-medium text-[var(--color-studio-text)]">
                        {step.label}
                      </div>
                      <div className="truncate text-[10px] text-[var(--color-studio-muted)]">
                        {step.detail}
                      </div>
                    </div>
                  </div>
                  {i < displaySteps.length - 1 && (
                    <ArrowDown className="mx-auto my-0.5 h-3 w-3 text-[var(--color-studio-dim)]" />
                  )}
                </div>
              ))}
            </div>
          )}

          {/* Parsed Brushes Preview */}
          {result && result.brushes.length > 0 && (
            <div className="flex flex-col gap-2">
              <div className="text-[11px] font-semibold text-[var(--color-studio-text)]">
                Ready to Import ({result.brushes.length})
              </div>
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
                      {b.settings.line.size}px · flow {b.settings.line.flow}% · {b.settings.nib.nibType}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {result?.error && (
            <div className="rounded-lg bg-red-500/15 px-3 py-2 text-[11px] text-red-300 ring-1 ring-red-500/30">
              {result.error}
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
