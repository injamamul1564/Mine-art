import { TexturePatternId } from '../types/paint';

const patternCache = new Map<string, HTMLCanvasElement>();

function mulberry32(seed: number) {
  return function () {
    let t = (seed += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const TEXTURE_OPTIONS: { id: TexturePatternId; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'paper-fine', label: 'Fine Paper' },
  { id: 'watercolor-paper', label: 'Watercolor Paper' },
  { id: 'xuan-paper', label: 'Xuan Paper' },
  { id: 'canvas', label: 'Canvas Weave' },
  { id: 'burlap', label: 'Burlap' },
  { id: 'linen', label: 'Linen' },
  { id: 'corrugated', label: 'Corrugated Paper' },
  { id: 'charcoal-grain', label: 'Charcoal Grain' },
  { id: 'chalk-dust', label: 'Chalk Dust' },
  { id: 'sponge', label: 'Sponge' },
  { id: 'stone', label: 'Stone' },
  { id: 'wood-grain', label: 'Wood Grain' },
  { id: 'leather', label: 'Leather' },
  { id: 'cracks', label: 'Cracks' },
  { id: 'polka-dots', label: 'Halftone Dots' },
  { id: 'star-dots', label: 'Star Dots' },
  { id: 'wave-grid', label: 'Wave Grid' },
  { id: 'wire-mesh', label: 'Wire Mesh' },
  { id: 'noise', label: 'Noise' },
];

export function getTextureCanvas(pattern: TexturePatternId): HTMLCanvasElement | null {
  if (pattern === 'none') return null;
  if (patternCache.has(pattern)) return patternCache.get(pattern)!;

  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const rand = mulberry32(pattern.split('').reduce((a, c) => a + c.charCodeAt(0) * 31, 7));

  ctx.clearRect(0, 0, size, size);

  switch (pattern) {
    case 'paper-fine':
    case 'noise': {
      const img = ctx.createImageData(size, size);
      for (let i = 0; i < img.data.length; i += 4) {
        const v = Math.floor(105 + rand() * 150);
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 255;
      }
      ctx.putImageData(img, 0, 0);
      break;
    }

    case 'watercolor-paper': {
      ctx.fillStyle = '#e5e5e5';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 650; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 1.5 + rand() * 4.5;
        const shade = Math.floor(125 + rand() * 125);
        ctx.fillStyle = `rgba(${shade},${shade},${shade},0.38)`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'xuan-paper': {
      ctx.fillStyle = '#dcdcdc';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 240; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const len = 8 + rand() * 24;
        const ang = rand() * Math.PI * 2;
        const v = Math.floor(130 + rand() * 125);
        ctx.strokeStyle = `rgba(${v},${v},${v},0.32)`;
        ctx.lineWidth = 0.8 + rand() * 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len);
        ctx.stroke();
      }
      break;
    }

    case 'canvas': {
      ctx.fillStyle = '#606060';
      ctx.fillRect(0, 0, size, size);
      const step = 8;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const checker = ((x / step) + (y / step)) % 2 === 0;
          ctx.fillStyle = checker ? '#f0f0f0' : '#a8a8a8';
          ctx.fillRect(x + 1, y + 1, step - 2, step - 2);
          ctx.fillStyle = checker ? '#7d7d7d' : '#d8d8d8';
          ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
        }
      }
      break;
    }

    case 'burlap': {
      ctx.fillStyle = '#2a2a2a';
      ctx.fillRect(0, 0, size, size);
      const step = 12;
      for (let i = 0; i < size; i += step) {
        ctx.fillStyle = `rgba(235,235,235,${0.65 + rand() * 0.3})`;
        ctx.fillRect(i, 0, 5, size);
        ctx.fillStyle = `rgba(215,215,215,${0.55 + rand() * 0.3})`;
        ctx.fillRect(0, i, size, 5);
      }
      break;
    }

    case 'linen': {
      ctx.fillStyle = '#b0b0b0';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < size; i += 4) {
        ctx.fillStyle = i % 8 === 0 ? 'rgba(255,255,255,0.45)' : 'rgba(60,60,60,0.35)';
        ctx.fillRect(i, 0, 2, size);
        ctx.fillRect(0, i, size, 2);
      }
      break;
    }

    case 'corrugated': {
      ctx.fillStyle = '#181818';
      ctx.fillRect(0, 0, size, size);
      for (let x = 0; x < size; x++) {
        const wave = (Math.sin((x / 10) * Math.PI * 2) + 1) * 0.5;
        const v = Math.floor(40 + wave * 215);
        ctx.fillStyle = `rgb(${v},${v},${v})`;
        ctx.fillRect(x, 0, 1, size);
      }
      break;
    }

    case 'charcoal-grain': {
      ctx.fillStyle = '#1f1f1f';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 1400; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const w = 1 + rand() * 3.5;
        const h = 1 + rand() * 2.5;
        const v = Math.floor(rand() > 0.45 ? 200 + rand() * 55 : 20 + rand() * 90);
        ctx.fillStyle = `rgba(${v},${v},${v},${0.55 + rand() * 0.45})`;
        ctx.fillRect(x, y, w, h);
      }
      break;
    }

    case 'chalk-dust': {
      ctx.fillStyle = '#242424';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 1600; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 0.6 + rand() * 2.1;
        const v = rand() > 0.35 ? 235 : 55;
        ctx.fillStyle = `rgba(${v},${v},${v},${0.3 + rand() * 0.65})`;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'sponge': {
      ctx.fillStyle = '#e0e0e0';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 110; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const rx = 2 + rand() * 8;
        const ry = 2 + rand() * 7;
        ctx.fillStyle = `rgba(25,25,25,${0.35 + rand() * 0.55})`;
        ctx.beginPath();
        ctx.ellipse(x, y, rx, ry, rand() * Math.PI, 0, Math.PI * 2);
        ctx.fill();
      }
      break;
    }

    case 'stone': {
      ctx.fillStyle = '#999999';
      ctx.fillRect(0, 0, size, size);
      for (let i = 0; i < 420; i++) {
        const x = rand() * size;
        const y = rand() * size;
        const r = 2 + rand() * 7;
        const v = Math.floor(35 + rand() * 210);
        ctx.fillStyle = `rgba(${v},${v},${v},0.48)`;
        ctx.fillRect(x, y, r, r * (0.6 + rand() * 0.8));
      }
      break;
    }

    case 'wood-grain': {
      ctx.fillStyle = '#d4d4d4';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 2) {
        const offset = Math.sin(y * 0.14) * 14 + Math.cos(y * 0.05) * 6;
        const shade = Math.floor(85 + ((Math.sin((y + offset) * 0.35) + 1) * 0.5) * 160);
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`;
        ctx.fillRect(0, y, size, 2);
      }
      break;
    }

    case 'leather': {
      ctx.fillStyle = '#b0b0b0';
      ctx.fillRect(0, 0, size, size);
      for (let y = 0; y < size; y += 10) {
        for (let x = 0; x < size; x += 10) {
          ctx.fillStyle = '#efefef';
          ctx.beginPath();
          ctx.arc(x + rand() * 3, y + rand() * 3, 3.6 + rand() * 1.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#383838';
          ctx.lineWidth = 1.1;
          ctx.stroke();
        }
      }
      break;
    }

    case 'cracks': {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, size, size);
      ctx.strokeStyle = '#0f0f0f';
      ctx.lineWidth = 2;
      for (let i = 0; i < 20; i++) {
        let x = rand() * size;
        let y = rand() * size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        for (let s = 0; s < 7; s++) {
          x += (rand() - 0.5) * 34;
          y += (rand() - 0.5) * 34;
          ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      break;
    }

    case 'polka-dots': {
      ctx.fillStyle = 'rgba(0,0,0,0)';
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = '#ffffff';
      const step = 16;
      for (let y = 0; y < size; y += step) {
        for (let x = 0; x < size; x += step) {
          const offsetX = ((y / step) % 2) * (step / 2);
          ctx.beginPath();
          ctx.arc((x + offsetX) % size, y + step / 2, 4.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      break;
    }

    case 'star-dots': {
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = '#ffffff';
      const step = 32;
      for (let y = step / 2; y < size; y += step) {
        for (let x = step / 2; x < size; x += step) {
          drawStarPath(ctx, x, y, 5, 7, 3);
          ctx.fill();
        }
      }
      break;
    }

    case 'wave-grid': {
      ctx.clearRect(0, 0, size, size);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4;
      for (let y = 8; y < size; y += 16) {
        ctx.beginPath();
        for (let x = 0; x <= size; x += 4) {
          const wy = y + Math.sin((x / size) * Math.PI * 4) * 5;
          if (x === 0) ctx.moveTo(x, wy);
          else ctx.lineTo(x, wy);
        }
        ctx.stroke();
      }
      break;
    }

    case 'wire-mesh': {
      ctx.clearRect(0, 0, size, size);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      const step = 16;
      for (let i = -size; i < size * 2; i += step) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(i, size);
        ctx.lineTo(i + size, 0);
        ctx.stroke();
      }
      break;
    }
  }

  // Convert RGB luminance into alpha for opaque grayscale textures so canvas
  // `destination-in` masking reveals real paper, charcoal, canvas, and stone grain.
  const transparentPatterns: TexturePatternId[] = [
    'polka-dots',
    'star-dots',
    'wave-grid',
    'wire-mesh',
  ];
  if (!transparentPatterns.includes(pattern)) {
    const img = ctx.getImageData(0, 0, size, size);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const lum = (d[i] * 0.299 + d[i + 1] * 0.587 + d[i + 2] * 0.114) / 255;
      // Stronger gamma curve so paper tooth and grain valleys stay crisp under overlapping dabs
      const alpha = Math.max(0, Math.min(255, Math.round(Math.pow(lum, 2.1) * 255)));
      d[i] = 255;
      d[i + 1] = 255;
      d[i + 2] = 255;
      d[i + 3] = alpha;
    }
    ctx.putImageData(img, 0, 0);
  }

  patternCache.set(pattern, canvas);
  return canvas;
}

const processedTextureCache = new Map<string, HTMLCanvasElement>();

/**
 * Returns a cached texture canvas with contrast, brightness, and invert applied
 * to its alpha mask so every brush preset renders with distinct grain character.
 */
export function getProcessedTextureCanvas(
  pattern: TexturePatternId,
  contrast = 100,
  brightness = 0,
  invert = false
): HTMLCanvasElement | null {
  const base = getTextureCanvas(pattern);
  if (!base) return null;
  if (contrast === 100 && brightness === 0 && !invert) return base;

  const key = `${pattern}|c${Math.round(contrast / 5) * 5}|b${Math.round(brightness / 5) * 5}|i${invert ? 1 : 0}`;
  const cached = processedTextureCache.get(key);
  if (cached) return cached;

  const size = base.width;
  const out = document.createElement('canvas');
  out.width = size;
  out.height = size;
  const ctx = out.getContext('2d');
  if (!ctx) return base;
  ctx.drawImage(base, 0, 0);
  const img = ctx.getImageData(0, 0, size, size);
  const d = img.data;
  const cFactor = Math.max(0.25, contrast / 100);
  const bShift = brightness / 100;

  for (let i = 0; i < d.length; i += 4) {
    let a = d[i + 3] / 255;
    if (invert) a = 1 - a;
    a = (a - 0.5) * cFactor + 0.5 + bShift * 0.45;
    a = Math.max(0, Math.min(1, a));
    d[i] = 255;
    d[i + 1] = 255;
    d[i + 2] = 255;
    d[i + 3] = Math.round(a * 255);
  }
  ctx.putImageData(img, 0, 0);

  if (processedTextureCache.size > 64) {
    processedTextureCache.clear();
  }
  processedTextureCache.set(key, out);
  return out;
}

export function drawStarPath(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  spikes: number,
  outerR: number,
  innerR: number
) {
  let rot = (Math.PI / 2) * 3;
  const step = Math.PI / spikes;
  ctx.beginPath();
  ctx.moveTo(cx, cy - outerR);
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR);
    rot += step;
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR);
    rot += step;
  }
  ctx.lineTo(cx, cy - outerR);
  ctx.closePath();
}
