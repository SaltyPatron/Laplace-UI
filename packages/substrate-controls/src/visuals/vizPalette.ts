import { useSyncExternalStore } from 'react';

export interface VizPalette {
  background: string;
  primary: string;
  muted: string;
  accent: string;
  accent2: string;
  confirmed: string;
  contested: string;
  refuted: string;
  structural: string;
  border: string;
}

const FALLBACK: VizPalette = {
  background: '#090d16',
  primary: '#eef3f9',
  muted: '#8ea0b5',
  accent: '#59a5ff',
  accent2: '#b088ff',
  confirmed: '#34d399',
  contested: '#f5b841',
  refuted: '#f87171',
  structural: '#38bdf8',
  border: '#3b4a63',
};

function resolveColor(varName: string, fallback: string): string {
  if (typeof document === 'undefined' || typeof getComputedStyle === 'undefined') return fallback;
  const raw = getComputedStyle(document.documentElement).getPropertyValue(varName).trim();
  if (!raw) return fallback;
  if (/^#[0-9a-f]{6}$/i.test(raw)) return raw;
  // Normalize rgb/rgba/color-mix via a scratch element only if needed
  const m = raw.match(/rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/i);
  if (m) {
    return `#${[Number(m[1]), Number(m[2]), Number(m[3])]
      .map((n) => Math.max(0, Math.min(255, n)).toString(16).padStart(2, '0'))
      .join('')}`;
  }
  return fallback;
}

export function readVizPalette(): VizPalette {
  return {
    background: resolveColor('--lp-canvas-0', FALLBACK.background),
    primary: resolveColor('--lp-ink-0', FALLBACK.primary),
    muted: resolveColor('--lp-ink-2', FALLBACK.muted),
    accent: resolveColor('--lp-accent', FALLBACK.accent),
    accent2: resolveColor('--lp-accent-2', FALLBACK.accent2),
    confirmed: resolveColor('--lp-status-confirmed', FALLBACK.confirmed),
    contested: resolveColor('--lp-status-contested', FALLBACK.contested),
    refuted: resolveColor('--lp-status-refuted', FALLBACK.refuted),
    structural: resolveColor('--lp-status-structural', FALLBACK.structural),
    border: resolveColor('--lp-border-strong', FALLBACK.border),
  };
}

function hexRgb(hex: string): [number, number, number] | null {
  const v = hex.trim();
  if (!/^#[0-9a-f]{6}$/i.test(v)) return null;
  return [parseInt(v.slice(1, 3), 16), parseInt(v.slice(3, 5), 16), parseInt(v.slice(5, 7), 16)];
}

export function vizRgba(color: string, alpha: number): string {
  const rgb = hexRgb(color);
  if (!rgb) return color;
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${Math.max(0, Math.min(1, alpha))})`;
}

export function lerpHex(a: string, b: string, t: number): string {
  const la = hexRgb(a);
  const lb = hexRgb(b);
  if (!la || !lb) return t < 0.5 ? a : b;
  const p = Math.max(0, Math.min(1, t));
  const ch = (i: 0 | 1 | 2) => Math.round(la[i] + (lb[i] - la[i]) * p);
  return `#${[ch(0), ch(1), ch(2)].map((n) => n.toString(16).padStart(2, '0')).join('')}`;
}

export function metricRampColor(t: number, pal: VizPalette): string {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? lerpHex(pal.structural, pal.confirmed, x * 2) : lerpHex(pal.confirmed, pal.contested, (x - 0.5) * 2);
}

let current: VizPalette = FALLBACK;
let initialized = false;
let rafId = 0;
let stopObserve: (() => void) | null = null;
const listeners = new Set<() => void>();

function equal(a: VizPalette, b: VizPalette): boolean {
  return (
    a.background === b.background &&
    a.primary === b.primary &&
    a.muted === b.muted &&
    a.accent === b.accent &&
    a.accent2 === b.accent2 &&
    a.confirmed === b.confirmed &&
    a.contested === b.contested &&
    a.refuted === b.refuted &&
    a.structural === b.structural
  );
}

function scheduleRefresh() {
  if (typeof window === 'undefined') return;
  window.cancelAnimationFrame(rafId);
  rafId = window.requestAnimationFrame(() => {
    const next = readVizPalette();
    initialized = true;
    if (equal(current, next)) return;
    current = next;
    for (const fn of listeners) fn();
  });
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1 && typeof window !== 'undefined' && typeof document !== 'undefined') {
    if (!initialized) {
      current = readVizPalette();
      initialized = true;
    }
    const observer = new MutationObserver(scheduleRefresh);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class', 'style', 'data-theme', 'data-appearance'],
    });
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    media.addEventListener('change', scheduleRefresh);
    stopObserve = () => {
      window.cancelAnimationFrame(rafId);
      observer.disconnect();
      media.removeEventListener('change', scheduleRefresh);
      stopObserve = null;
    };
  }
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stopObserve?.();
  };
}

function snapshot(): VizPalette {
  if (!initialized && typeof document !== 'undefined') {
    current = readVizPalette();
    initialized = true;
  }
  return current;
}

export function useVizPalette(): VizPalette {
  return useSyncExternalStore(subscribe, snapshot, () => FALLBACK);
}
