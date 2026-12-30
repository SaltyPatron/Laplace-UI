import {
  contrastRatio,
  ensureContrast,
  isDarkColor,
  mixHex,
  normalizeHex,
  pickReadableInk,
  withAlpha,
} from './color.js';
import {
  DARK_BASE_PALETTE,
  DEFAULT_THEME,
  LIGHT_BASE_PALETTE,
  THEME_SUITES,
  type ColorSchemeMode,
  type DensityMode,
  type LaplaceThemeV1,
  type RadiusMode,
  type ResolvedColorScheme,
  type ThemePalette,
} from './suites.js';

export * from './suites.js';

export interface ThemeContrastReport {
  inkOnSurface: number;
  accentOnSurface: number;
  inkOnAccent: number;
  warnings: string[];
}

export interface CompiledTheme {
  scheme: ResolvedColorScheme;
  palette: ThemePalette;
  vars: Record<string, string>;
  contrast: ThemeContrastReport;
}

export function resolveScheme(mode: ColorSchemeMode, systemPrefersDark: boolean): ResolvedColorScheme {
  if (mode === 'light' || mode === 'dark') return mode;
  return systemPrefersDark ? 'dark' : 'light';
}

export function resolvePalette(theme: LaplaceThemeV1, scheme: ResolvedColorScheme): ThemePalette {
  const suite = THEME_SUITES.find((s) => s.id === theme.id);
  const base =
    theme.id === 'system' || !suite
      ? scheme === 'dark'
        ? DARK_BASE_PALETTE
        : LIGHT_BASE_PALETTE
      : suite.palette;
  const ov = theme.palette ?? {};
  return {
    canvas: normalizeHex(ov.canvas ?? base.canvas, base.canvas),
    surface: normalizeHex(ov.surface ?? base.surface, base.surface),
    rail: normalizeHex(ov.rail ?? base.rail, base.rail),
    accent: normalizeHex(ov.accent ?? base.accent, base.accent),
    secondary: normalizeHex(ov.secondary ?? base.secondary, base.secondary),
    confirmed: normalizeHex(ov.confirmed ?? base.confirmed, base.confirmed),
    contested: normalizeHex(ov.contested ?? base.contested, base.contested),
    refuted: normalizeHex(ov.refuted ?? base.refuted, base.refuted),
    structural: normalizeHex(ov.structural ?? base.structural, base.structural),
  };
}

export function compileTheme(theme: LaplaceThemeV1, systemPrefersDark: boolean): CompiledTheme {
  const requestedScheme = resolveScheme(theme.mode, systemPrefersDark);
  const palette = resolvePalette(theme, requestedScheme);
  const darkSurface = isDarkColor(palette.surface);
  const scheme: ResolvedColorScheme = darkSurface ? 'dark' : 'light';

  const inkPrimary = pickReadableInk(palette.surface, '#0d1c29', '#eef4f9');
  const inkSecondary = ensureContrast(mixHex(inkPrimary, palette.surface, 0.22), palette.surface, 4.5);
  const inkMuted = ensureContrast(mixHex(inkPrimary, palette.surface, 0.38), palette.surface, 4.5);
  const inkOnRail = pickReadableInk(palette.rail, '#0d1c29', '#eef4f9');
  const inkOnRailMuted = ensureContrast(mixHex(inkOnRail, palette.rail, 0.32), palette.rail, 4.5);

  const safeAccent = ensureContrast(palette.accent, palette.surface, 4.5);
  const accentHover = darkSurface ? mixHex(safeAccent, '#ffffff', 0.16) : mixHex(safeAccent, '#000000', 0.16);
  const inkOnAccent = pickReadableInk(safeAccent, '#061217', '#ffffff');
  const safeSecondary = ensureContrast(palette.secondary, palette.surface, 4.5);

  const elevated = darkSurface ? mixHex(palette.surface, '#ffffff', 0.04) : mixHex(palette.surface, palette.canvas, 0.42);
  const subtle = darkSurface ? mixHex(palette.surface, '#ffffff', 0.075) : mixHex(palette.canvas, palette.surface, 0.25);
  const railHover = isDarkColor(palette.rail) ? mixHex(palette.rail, '#ffffff', 0.07) : mixHex(palette.rail, '#000000', 0.06);

  const borderSubtle = withAlpha(inkPrimary, darkSurface ? 0.07 : 0.075);
  const borderDefault = withAlpha(inkPrimary, darkSurface ? 0.12 : 0.13);
  const borderStrong = withAlpha(inkPrimary, darkSurface ? 0.22 : 0.24);
  const surfaceRim = darkSurface ? 'rgba(255, 255, 255, 0.065)' : 'rgba(255, 255, 255, 0.85)';
  const surfaceGlass = withAlpha(palette.surface, darkSurface ? 0.78 : 0.84);

  const safeConfirmed = ensureContrast(palette.confirmed, palette.surface, 4.5);
  const safeContested = ensureContrast(palette.contested, palette.surface, 4.5);
  const safeRefuted = ensureContrast(palette.refuted, palette.surface, 4.5);
  const safeStructural = ensureContrast(palette.structural, palette.surface, 4.5);

  const vars: Record<string, string> = {
    '--lp-bg-canvas': palette.canvas,
    '--lp-bg-surface': palette.surface,
    '--lp-bg-elevated': elevated,
    '--lp-bg-subtle': subtle,
    '--lp-bg-rail': palette.rail,
    '--lp-bg-rail-hover': railHover,
    '--lp-surface-rim': surfaceRim,
    '--lp-surface-glass': surfaceGlass,
    '--lp-ink-primary': inkPrimary,
    '--lp-ink-secondary': inkSecondary,
    '--lp-ink-muted': inkMuted,
    '--lp-ink-on-accent': inkOnAccent,
    '--lp-ink-on-rail': inkOnRail,
    '--lp-ink-on-rail-muted': inkOnRailMuted,
    '--lp-border-subtle': borderSubtle,
    '--lp-border-default': borderDefault,
    '--lp-border-strong': borderStrong,
    '--lp-accent': safeAccent,
    '--lp-accent-hover': accentHover,
    '--lp-accent-subtle': withAlpha(safeAccent, darkSurface ? 0.16 : 0.12),
    '--lp-secondary': safeSecondary,
    '--lp-secondary-subtle': withAlpha(safeSecondary, darkSurface ? 0.16 : 0.12),
    '--lp-epistemic-confirmed': safeConfirmed,
    '--lp-epistemic-confirmed-bg': withAlpha(safeConfirmed, darkSurface ? 0.15 : 0.12),
    '--lp-epistemic-contested': safeContested,
    '--lp-epistemic-contested-bg': withAlpha(safeContested, darkSurface ? 0.16 : 0.13),
    '--lp-epistemic-refuted': safeRefuted,
    '--lp-epistemic-refuted-bg': withAlpha(safeRefuted, darkSurface ? 0.15 : 0.12),
    '--lp-epistemic-structural': safeStructural,
    '--lp-epistemic-structural-bg': withAlpha(safeStructural, darkSurface ? 0.15 : 0.12),
  };

  const inkRatio = contrastRatio(inkPrimary, palette.surface);
  const accentRatio = contrastRatio(safeAccent, palette.surface);
  const onAccentRatio = contrastRatio(inkOnAccent, safeAccent);
  const warnings: string[] = [];
  if (safeAccent !== palette.accent) {
    warnings.push(`Accent adjusted from ${palette.accent} to ${safeAccent} to preserve WCAG AA contrast.`);
  }
  if (onAccentRatio < 4.5) {
    warnings.push(`Button text contrast on accent is ${onAccentRatio.toFixed(2)}:1 (recommend ≥ 4.5:1).`);
  }

  return {
    scheme,
    palette,
    vars,
    contrast: {
      inkOnSurface: Number(inkRatio.toFixed(2)),
      accentOnSurface: Number(accentRatio.toFixed(2)),
      inkOnAccent: Number(onAccentRatio.toFixed(2)),
      warnings,
    },
  };
}

/** Deterministic canonical JSON payload for substrate admission (same theme = same BLAKE3 handle). */
export function serializeThemeForSubstrate(theme: LaplaceThemeV1): string {
  const canonical: Record<string, unknown> = {
    schema: 'laplace-theme-v1',
    id: theme.id,
    name: theme.name,
    mode: theme.mode,
    density: theme.density,
    radius: theme.radius,
  };
  if (theme.palette && Object.keys(theme.palette).length > 0) {
    const sortedPalette: Record<string, string> = {};
    for (const key of Object.keys(theme.palette).sort() as (keyof ThemePalette)[]) {
      const val = theme.palette[key];
      if (val) sortedPalette[key] = normalizeHex(val);
    }
    if (Object.keys(sortedPalette).length > 0) canonical.palette = sortedPalette;
  }
  return JSON.stringify(canonical, null, 2);
}

export function parseSubstrateTheme(raw: string): LaplaceThemeV1 | null {
  try {
    const parsed = JSON.parse(raw) as Partial<LaplaceThemeV1>;
    if (parsed.schema !== 'laplace-theme-v1' || typeof parsed.id !== 'string' || typeof parsed.name !== 'string') {
      return null;
    }
    const mode: ColorSchemeMode = parsed.mode === 'light' || parsed.mode === 'dark' ? parsed.mode : 'system';
    const density: DensityMode =
      parsed.density === 'comfortable' || parsed.density === 'operator' ? parsed.density : 'dossier';
    const radius: RadiusMode = parsed.radius === 'sharp' || parsed.radius === 'soft' ? parsed.radius : 'balanced';
    return {
      schema: 'laplace-theme-v1',
      id: parsed.id,
      name: parsed.name,
      mode,
      density,
      radius,
      palette: parsed.palette,
      substrateId: parsed.substrateId ?? null,
    };
  } catch {
    return null;
  }
}

export const THEME_STORAGE_KEY = 'laplace.ui.theme.v1';

export function loadStoredTheme(): LaplaceThemeV1 {
  if (typeof localStorage === 'undefined') return DEFAULT_THEME;
  try {
    const raw = localStorage.getItem(THEME_STORAGE_KEY);
    return (raw && parseSubstrateTheme(raw)) || DEFAULT_THEME;
  } catch {
    return DEFAULT_THEME;
  }
}

export function saveStoredTheme(theme: LaplaceThemeV1): void {
  if (typeof localStorage === 'undefined') return;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, serializeThemeForSubstrate(theme));
  } catch {
    /* storage unavailable */
  }
}

/** Applies a theme to documentElement and returns a disposer for system-preference listener. */
export function applyThemeToDocument(theme: LaplaceThemeV1, root?: HTMLElement): () => void {
  const el = root ?? (typeof document !== 'undefined' ? document.documentElement : null);
  if (!el) return () => {};

  const apply = (prefersDark: boolean) => {
    const compiled = compileTheme(theme, prefersDark);
    el.dataset.colorScheme = compiled.scheme;
    el.dataset.density = theme.density;
    el.dataset.radius = theme.radius;
    el.dataset.themeId = theme.id;
    for (const [k, v] of Object.entries(compiled.vars)) {
      el.style.setProperty(k, v);
    }
  };

  const mq =
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)')
      : null;
  apply(mq?.matches ?? false);

  if (!mq || theme.mode !== 'system') return () => {};
  const onChange = (e: MediaQueryListEvent) => apply(e.matches);
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
