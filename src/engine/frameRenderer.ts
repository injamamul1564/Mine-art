import { ArtFrameStyle } from '../types/paint';

export interface FramePreset {
  id: ArtFrameStyle;
  label: string;
  description: string;
  padding: number; // px padding added around artboard at native scale (or export)
}

export const ART_FRAMES: FramePreset[] = [
  { id: 'studio', label: 'Studio Border', description: 'Clean outer edge guide', padding: 0 },
  { id: 'none', label: 'Frameless', description: 'Raw edge-to-edge canvas', padding: 0 },
  { id: 'gallery-mat', label: 'Gallery Mat', description: 'Archival mat with bevel', padding: 64 },
  { id: 'minimal-black', label: 'Minimal Black', description: 'Slim matte black frame', padding: 28 },
  { id: 'walnut', label: 'Warm Walnut', description: 'Layered wood picture frame', padding: 42 },
  { id: 'brushed-gold', label: 'Brushed Gold', description: 'Classic metallic exhibition frame', padding: 40 },
  { id: 'editorial-hairline', label: 'Hairline Margin', description: 'Double fine-line border', padding: 48 },
];

export function renderFramedExport(
  artworkCanvas: HTMLCanvasElement,
  frame: ArtFrameStyle
): HTMLCanvasElement {
  const meta = ART_FRAMES.find((f) => f.id === frame) ?? ART_FRAMES[0];
  if (frame === 'none' || frame === 'studio' || meta.padding === 0) {
    return artworkCanvas;
  }

  const pad = meta.padding;
  const w = artworkCanvas.width;
  const h = artworkCanvas.height;
  const out = document.createElement('canvas');
  out.width = w + pad * 2;
  out.height = h + pad * 2;
  const ctx = out.getContext('2d')!;

  if (frame === 'gallery-mat') {
    // Outer thin dark museum molding
    ctx.fillStyle = '#1b1d22';
    ctx.fillRect(0, 0, out.width, out.height);
    // Archival off-white mat
    const molding = 12;
    ctx.fillStyle = '#f3f1ec';
    ctx.fillRect(molding, molding, out.width - molding * 2, out.height - molding * 2);
    // Subtle bevel edge around artwork
    ctx.strokeStyle = '#c9c4b8';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad - 1, pad - 1, w + 2, h + 2);
    ctx.drawImage(artworkCanvas, pad, pad);
  } else if (frame === 'minimal-black') {
    ctx.fillStyle = '#14161a';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad - 1, pad - 1, w + 2, h + 2);
    ctx.drawImage(artworkCanvas, pad, pad);
  } else if (frame === 'walnut') {
    const g = ctx.createLinearGradient(0, 0, out.width, out.height);
    g.addColorStop(0, '#5a3a26');
    g.addColorStop(0.5, '#3e2618');
    g.addColorStop(1, '#543522');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, out.width, out.height);
    // Inner warm shadow lip
    ctx.strokeStyle = '#24150c';
    ctx.lineWidth = 6;
    ctx.strokeRect(pad - 3, pad - 3, w + 6, h + 6);
    // Thin brass inner accent
    ctx.strokeStyle = '#b59255';
    ctx.lineWidth = 2;
    ctx.strokeRect(pad - 1, pad - 1, w + 2, h + 2);
    ctx.drawImage(artworkCanvas, pad, pad);
  } else if (frame === 'brushed-gold') {
    const g = ctx.createLinearGradient(0, 0, out.width, out.height);
    g.addColorStop(0, '#e3c885');
    g.addColorStop(0.28, '#a8843e');
    g.addColorStop(0.58, '#ebd498');
    g.addColorStop(0.85, '#967231');
    g.addColorStop(1, '#d9ba72');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.strokeStyle = '#634918';
    ctx.lineWidth = 3;
    ctx.strokeRect(pad - 1.5, pad - 1.5, w + 3, h + 3);
    ctx.strokeStyle = 'rgba(255,248,220,0.65)';
    ctx.lineWidth = 2;
    ctx.strokeRect(8, 8, out.width - 16, out.height - 16);
    ctx.drawImage(artworkCanvas, pad, pad);
  } else if (frame === 'editorial-hairline') {
    ctx.fillStyle = '#f8f7f4';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.strokeStyle = '#2a2d34';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(16, 16, out.width - 32, out.height - 32);
    ctx.strokeStyle = '#b8b4ab';
    ctx.lineWidth = 1;
    ctx.strokeRect(pad - 6, pad - 6, w + 12, h + 12);
    ctx.drawImage(artworkCanvas, pad, pad);
  }

  return out;
}
