/**
 * Pure WCAG 2.1 color math & accessible token derivation for custom user themes.
 * Zero external dependencies; deterministic across hosts and browsers.
 */

export interface Rgb {
  r: number;
  g: number;
  b: number;
}

const HEX6 = /^#?([0-9a-f]{6})$/i;
const HEX3 = /^#?([0-9a-f]{3})$/i;

export function normalizeHex(input: string, fallback = '#0b7a75'): string {
  const trimmed = input.trim();
  const m6 = HEX6.exec(trimmed);
  if (m6 && m6[1]) return `#${m6[1].toLowerCase()}`;
  const m3 = HEX3.exec(trimmed);
  if (m3 && m3[1]) {
    const [a, b, c] = m3[1].toLowerCase().split('');
    return `#${a}${a}${b}${b}${c}${c}`;
  }
  return fallback;
}

export function hexToRgb(hex: string): Rgb {
  const norm = normalizeHex(hex);
  const n = parseInt(norm.slice(1), 16);
  return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((c) => c.toString(16).padStart(2, '0'))
      .join('')
  );
}

export function mixHex(a: string, b: string, weightB: number): string {
  const t = Math.max(0, Math.min(1, weightB));
  const ca = hexToRgb(a);
  const cb = hexToRgb(b);
  return rgbToHex({
    r: ca.r + (cb.r - ca.r) * t,
    g: ca.g + (cb.g - ca.g) * t,
    b: ca.b + (cb.b - ca.b) * t,
  });
}

export function withAlpha(hex: string, alpha: number): string {
  const { r, g, b } = hexToRgb(hex);
  const a = Math.max(0, Math.min(1, alpha));
  return `rgba(${r}, ${g}, ${b}, ${Number(a.toFixed(3))})`;
}

function linearize(channel: number): number {
  const s = channel / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  return 0.2126 * linearize(r) + 0.7152 * linearize(g) + 0.0722 * linearize(b);
}

export function contrastRatio(fgHex: string, bgHex: string): number {
  const l1 = relativeLuminance(fgHex);
  const l2 = relativeLuminance(bgHex);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function isDarkColor(hex: string): boolean {
  return relativeLuminance(hex) < 0.22;
}

/** Picks dark or light ink with the highest WCAG contrast against bgHex. */
export function pickReadableInk(bgHex: string, darkInk = '#08121a', lightInk = '#f6fafd'): string {
  return contrastRatio(darkInk, bgHex) >= contrastRatio(lightInk, bgHex) ? darkInk : lightInk;
}

/**
 * Nudges fgHex toward light or dark until it reaches minRatio against bgHex
 * so user-picked custom colors never create unreadable text or borders.
 */
export function ensureContrast(fgHex: string, bgHex: string, minRatio = 4.5): string {
  const current = normalizeHex(fgHex);
  if (contrastRatio(current, bgHex) >= minRatio) return current;
  const target = isDarkColor(bgHex) ? '#ffffff' : '#050a0f';
  let lo = 0;
  let hi = 1;
  let best = target;
  for (let i = 0; i < 14; i++) {
    const mid = (lo + hi) / 2;
    const candidate = mixHex(current, target, mid);
    if (contrastRatio(candidate, bgHex) >= minRatio) {
      best = candidate;
      hi = mid;
    } else {
      lo = mid;
    }
  }
  return best;
}
