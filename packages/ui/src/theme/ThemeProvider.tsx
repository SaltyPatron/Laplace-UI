import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  DEFAULT_THEME,
  THEME_SUITES,
  applyThemeToDocument,
  compileTheme,
  loadStoredTheme,
  saveStoredTheme,
  type ColorSchemeMode,
  type CompiledTheme,
  type DensityMode,
  type LaplaceThemeV1,
  type RadiusMode,
  type ThemePalette,
} from '@laplace/tokens';

interface ThemeContextValue {
  theme: LaplaceThemeV1;
  compiled: CompiledTheme;
  setTheme: (next: LaplaceThemeV1) => void;
  selectSuite: (suiteId: string) => void;
  setMode: (mode: ColorSchemeMode) => void;
  setDensity: (density: DensityMode) => void;
  setRadius: (radius: RadiusMode) => void;
  setPaletteColor: (key: keyof ThemePalette, hex: string) => void;
  resetCustomPalette: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ initialTheme, children }: { initialTheme?: LaplaceThemeV1; children: ReactNode }) {
  const [theme, setThemeState] = useState<LaplaceThemeV1>(() => initialTheme ?? loadStoredTheme());
  const [systemDark, setSystemDark] = useState<boolean>(() =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : false,
  );

  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (e: MediaQueryListEvent) => setSystemDark(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    saveStoredTheme(theme);
    return applyThemeToDocument(theme);
  }, [theme]);

  const compiled = useMemo(() => compileTheme(theme, systemDark), [theme, systemDark]);

  const setTheme = useCallback((next: LaplaceThemeV1) => setThemeState(next), []);

  const selectSuite = useCallback((suiteId: string) => {
    const suite = THEME_SUITES.find((s) => s.id === suiteId);
    if (!suite) return;
    setThemeState((prev) => ({
      ...prev,
      id: suite.id,
      name: suite.name,
      mode: suite.mode,
      palette: undefined,
      substrateId: null,
    }));
  }, []);

  const setMode = useCallback((mode: ColorSchemeMode) => {
    setThemeState((prev) => ({ ...prev, mode, substrateId: null }));
  }, []);

  const setDensity = useCallback((density: DensityMode) => {
    setThemeState((prev) => ({ ...prev, density, substrateId: null }));
  }, []);

  const setRadius = useCallback((radius: RadiusMode) => {
    setThemeState((prev) => ({ ...prev, radius, substrateId: null }));
  }, []);

  const setPaletteColor = useCallback((key: keyof ThemePalette, hex: string) => {
    setThemeState((prev) => ({
      ...prev,
      id: prev.id.startsWith('custom') ? prev.id : 'custom',
      name: prev.id.startsWith('custom') ? prev.name : `${prev.name} (Custom)`,
      palette: { ...(prev.palette ?? {}), [key]: hex },
      substrateId: null,
    }));
  }, []);

  const resetCustomPalette = useCallback(() => {
    setThemeState((prev) => ({ ...prev, palette: undefined, substrateId: null }));
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      compiled,
      setTheme,
      selectSuite,
      setMode,
      setDensity,
      setRadius,
      setPaletteColor,
      resetCustomPalette,
    }),
    [theme, compiled, setTheme, selectSuite, setMode, setDensity, setRadius, setPaletteColor, resetCustomPalette],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme() must be used within <ThemeProvider>.');
  return ctx;
}

export { DEFAULT_THEME };
