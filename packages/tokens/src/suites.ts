export type ColorSchemeMode = 'system' | 'light' | 'dark';
export type ResolvedColorScheme = 'light' | 'dark';
export type DensityMode = 'comfortable' | 'dossier' | 'operator';
export type RadiusMode = 'sharp' | 'balanced' | 'soft';

export interface ThemePalette {
  canvas: string;
  surface: string;
  rail: string;
  accent: string;
  secondary: string;
  confirmed: string;
  contested: string;
  refuted: string;
  structural: string;
}

/**
 * Canonical content-addressable Laplace theme payload.
 * Deterministic JSON serialization lets Laplace store, version, and share user themes
 * as first-class BLAKE3 entities in the substrate.
 */
export interface LaplaceThemeV1 {
  schema: 'laplace-theme-v1';
  id: string;
  name: string;
  mode: ColorSchemeMode;
  density: DensityMode;
  radius: RadiusMode;
  palette?: Partial<ThemePalette>;
  substrateId?: string | null;
}

export interface ThemeSuite {
  id: string;
  name: string;
  description: string;
  mode: ColorSchemeMode;
  palette: ThemePalette;
}

export const LIGHT_BASE_PALETTE: ThemePalette = {
  canvas: '#f5f7fa',
  surface: '#ffffff',
  rail: '#0c121e',
  accent: '#0d9488',
  secondary: '#2563eb',
  confirmed: '#15803d',
  contested: '#b45309',
  refuted: '#be123c',
  structural: '#c2410c',
};

export const DARK_BASE_PALETTE: ThemePalette = {
  canvas: '#090c12',
  surface: '#0f141e',
  rail: '#070a0f',
  accent: '#2dd4bf',
  secondary: '#60a5fa',
  confirmed: '#34d399',
  contested: '#fbbf24',
  refuted: '#fb7185',
  structural: '#fb923c',
};

export const THEME_SUITES: readonly ThemeSuite[] = [
  {
    id: 'system',
    name: 'System Default',
    description: 'Matches your operating system appearance automatically.',
    mode: 'system',
    palette: DARK_BASE_PALETTE,
  },
  {
    id: 'obsidian',
    name: 'Obsidian Instrument',
    description: 'Deep slate-navy dossier surfaces with luminous teal signal.',
    mode: 'dark',
    palette: DARK_BASE_PALETTE,
  },
  {
    id: 'alabaster',
    name: 'Alabaster Studio',
    description: 'Crisp editorial paper surfaces with deep ocean teal.',
    mode: 'light',
    palette: LIGHT_BASE_PALETTE,
  },
  {
    id: 'cobalt',
    name: 'Cobalt Glome',
    description: 'Aerospace indigo depth paired with electric sky accents.',
    mode: 'dark',
    palette: {
      canvas: '#080e1c',
      surface: '#0f182d',
      rail: '#060a14',
      accent: '#56b4ff',
      secondary: '#a78bfa',
      confirmed: '#34d399',
      contested: '#fbbf24',
      refuted: '#fb7185',
      structural: '#f59e0b',
    },
  },
  {
    id: 'archive',
    name: 'Amber Archive',
    description: 'Warm charcoal reading room with gilded ochre highlights.',
    mode: 'dark',
    palette: {
      canvas: '#121110',
      surface: '#1a1816',
      rail: '#0c0b0a',
      accent: '#e8b35a',
      secondary: '#8ecae6',
      confirmed: '#68c98e',
      contested: '#f3a73b',
      refuted: '#e56b6f',
      structural: '#d4845a',
    },
  },
  {
    id: 'emerald',
    name: 'Emerald Ledger',
    description: 'Forest slate surfaces with crisp mint-emerald telemetry.',
    mode: 'dark',
    palette: {
      canvas: '#091411',
      surface: '#0f1f1b',
      rail: '#060e0c',
      accent: '#34d399',
      secondary: '#60a5fa',
      confirmed: '#4ade80',
      contested: '#facc15',
      refuted: '#f87171',
      structural: '#d97706',
    },
  },
  {
    id: 'high-contrast-dark',
    name: 'High-Contrast Dark (AAA)',
    description: 'Maximum contrast pitch canvas for low-vision & glare environments.',
    mode: 'dark',
    palette: {
      canvas: '#000000',
      surface: '#0a0d12',
      rail: '#000000',
      accent: '#5ef2e6',
      secondary: '#7cc4ff',
      confirmed: '#5cf2a3',
      contested: '#ffd452',
      refuted: '#ff8090',
      structural: '#ffaa66',
    },
  },
  {
    id: 'high-contrast-light',
    name: 'High-Contrast Light (AAA)',
    description: 'Maximum contrast pure white paper with deep ink.',
    mode: 'light',
    palette: {
      canvas: '#ffffff',
      surface: '#f8fafc',
      rail: '#000000',
      accent: '#005752',
      secondary: '#0b4a8b',
      confirmed: '#0b5d38',
      contested: '#854d0e',
      refuted: '#991b2b',
      structural: '#7c3a16',
    },
  },
] as const;

export const DEFAULT_THEME: LaplaceThemeV1 = {
  schema: 'laplace-theme-v1',
  id: 'system',
  name: 'System Default',
  mode: 'system',
  density: 'dossier',
  radius: 'balanced',
};
