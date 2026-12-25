import { ColorPalette, HSV } from '../types/paint';

export const BUILT_IN_PALETTES: ColorPalette[] = [
  {
    id: 'mineral-ink',
    name: 'Mineral & Ink',
    builtIn: true,
    colors: [
      '#141619', '#2b2f36', '#4c545e', '#7c8591', '#b4bac2', '#ebe7de',
      '#1f4e5f', '#2e6f73', '#5f9387', '#8cb3a4', '#b84737', '#c97b4b',
      '#d9a959', '#e5c687', '#35496e', '#58719c',
    ],
  },
  {
    id: 'studio-basics',
    name: 'Studio Essentials',
    builtIn: true,
    colors: [
      '#000000', '#333333', '#666666', '#999999', '#cccccc', '#ffffff',
      '#d9383a', '#eb6a38', '#f2b705', '#68b04d', '#2f8f83', '#2e6fe6',
      '#5850c4', '#9e47b8', '#d94d8c', '#8c5a3c',
    ],
  },
  {
    id: 'portrait-tones',
    name: 'Skin & Portrait',
    builtIn: true,
    colors: [
      '#fbe6d4', '#f3d1b7', '#e5b593', '#d49a73', '#b97b55', '#965d3b',
      '#6f4027', '#4a2918', '#e6a59c', '#cc7c76', '#a85a5a', '#7c3f42',
      '#d8b8c0', '#b5a2a8', '#7d7f8f', '#4e4b59',
    ],
  },
  {
    id: 'botanical-wash',
    name: 'Botanical Watercolor',
    builtIn: true,
    colors: [
      '#f6f1e7', '#e8d7bd', '#d4b292', '#c87e6d', '#b85c6b', '#874356',
      '#e2b4b8', '#d7c4d8', '#8c9eb5', '#5a7691', '#b6ccb6', '#7fa183',
      '#4f7556', '#33523b', '#80914f', '#545e31',
    ],
  },
  {
    id: 'warm-dusk',
    name: 'Atmospheric Dusk',
    builtIn: true,
    colors: [
      '#1a1a2e', '#28274a', '#443866', '#6d4c7d', '#9e6284', '#c97b7e',
      '#e69e7a', '#f5c78e', '#fbe6b6', '#2a4559', '#3f6a7d', '#6b949e',
      '#a0bcc2', '#d7e3e4', '#593c3c', '#291c22',
    ],
  },
  {
    id: 'pastel-gouache',
    name: 'Gouache & Chalk',
    builtIn: true,
    colors: [
      '#faf6f0', '#f5e1da', '#f2c1b6', '#f4d9a6', '#d8e2bc', '#b6d5c9',
      '#a8c9de', '#b8b8e0', '#dfbdd9', '#e5989b', '#8cb3c7', '#7b9e87',
      '#c9a66b', '#8d7b8c', '#5e6472', '#3a3d45',
    ],
  },
];

export function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0').slice(0, 6);
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return { r: 24, g: 24, b: 28 };
  return {
    r: (num >> 16) & 255,
    g: (num >> 8) & 255,
    b: num & 255,
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function rgbToHsv(r: number, g: number, b: number): HSV {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }

  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return { h, s, v };
}

export function hsvToRgb(h: number, s: number, v: number): { r: number; g: number; b: number } {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const vn = clamp(v, 0, 100) / 100;
  const c = vn * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = vn - c;

  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (hn < 60) [rn, gn, bn] = [c, x, 0];
  else if (hn < 120) [rn, gn, bn] = [x, c, 0];
  else if (hn < 180) [rn, gn, bn] = [0, c, x];
  else if (hn < 240) [rn, gn, bn] = [0, x, c];
  else if (hn < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];

  return {
    r: Math.round((rn + m) * 255),
    g: Math.round((gn + m) * 255),
    b: Math.round((bn + m) * 255),
  };
}

export function hexToHsv(hex: string): HSV {
  const { r, g, b } = hexToRgb(hex);
  return rgbToHsv(r, g, b);
}

export function hsvToHex(h: number, s: number, v: number): string {
  const { r, g, b } = hsvToRgb(h, s, v);
  return rgbToHex(r, g, b);
}

export function rgbToHsl(r: number, g: number, b: number): { h: number; s: number; l: number } {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
        break;
    }
    h *= 60;
  }

  return { h: Math.round(h), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hn = ((h % 360) + 360) % 360;
  const sn = clamp(s, 0, 100) / 100;
  const ln = clamp(l, 0, 100) / 100;
  const c = (1 - Math.abs(2 * ln - 1)) * sn;
  const x = c * (1 - Math.abs(((hn / 60) % 2) - 1));
  const m = ln - c / 2;
  let rn = 0;
  let gn = 0;
  let bn = 0;
  if (hn < 60) [rn, gn, bn] = [c, x, 0];
  else if (hn < 120) [rn, gn, bn] = [x, c, 0];
  else if (hn < 180) [rn, gn, bn] = [0, c, x];
  else if (hn < 240) [rn, gn, bn] = [0, x, c];
  else if (hn < 300) [rn, gn, bn] = [x, 0, c];
  else [rn, gn, bn] = [c, 0, x];
  return rgbToHex((rn + m) * 255, (gn + m) * 255, (bn + m) * 255);
}

export function lerpColor(hexA: string, hexB: string, t: number): string {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = clamp(t, 0, 1);
  return rgbToHex(a.r + (b.r - a.r) * k, a.g + (b.g - a.g) * k, a.b + (b.b - a.b) * k);
}

export function getColorHarmonies(hex: string): { label: string; colors: string[] }[] {
  const hsv = hexToHsv(hex);
  return [
    {
      label: 'Complementary',
      colors: [hex, hsvToHex(hsv.h + 180, hsv.s, hsv.v)],
    },
    {
      label: 'Analogous',
      colors: [
        hsvToHex(hsv.h - 30, hsv.s, hsv.v),
        hex,
        hsvToHex(hsv.h + 30, hsv.s, hsv.v),
      ],
    },
    {
      label: 'Triadic',
      colors: [
        hex,
        hsvToHex(hsv.h + 120, hsv.s, hsv.v),
        hsvToHex(hsv.h + 240, hsv.s, hsv.v),
      ],
    },
    {
      label: 'Split',
      colors: [
        hex,
        hsvToHex(hsv.h + 150, hsv.s, hsv.v),
        hsvToHex(hsv.h + 210, hsv.s, hsv.v),
      ],
    },
  ];
}
