import { useState } from 'react';
import { Check, Copy, Database, Monitor, Moon, Palette, RotateCcw, Sun } from 'lucide-react';
import clsx from 'clsx';
import {
  THEME_SUITES,
  serializeThemeForSubstrate,
  type ColorSchemeMode,
  type DensityMode,
  type LaplaceThemeV1,
  type RadiusMode,
  type ThemePalette,
} from '@laplace/tokens';
import { Badge } from '../primitives/Badge.js';
import { Button } from '../primitives/Button.js';
import { useTheme } from './ThemeProvider.js';
import styles from './ThemeStudio.module.css';

const PICKER_SLOTS: { key: keyof ThemePalette; label: string }[] = [
  { key: 'canvas', label: 'Canvas' },
  { key: 'surface', label: 'Card Surface' },
  { key: 'rail', label: 'Navigation Rail' },
  { key: 'accent', label: 'Primary Accent' },
  { key: 'secondary', label: 'Secondary' },
  { key: 'confirmed', label: 'Confirmed' },
  { key: 'contested', label: 'Contested' },
  { key: 'refuted', label: 'Refuted' },
  { key: 'structural', label: 'Structural' },
];

export interface ThemeStudioProps {
  /** Optional hook to admit the canonical theme JSON into Laplace as a BLAKE3 entity. */
  onSaveToSubstrate?: (theme: LaplaceThemeV1) => Promise<{ contentId: string }>;
}

/**
 * Full Theme Studio: System/Light/Dark mode, 8 preset suites, live custom color picker
 * with real-time WCAG AA/AAA contrast checks, density/radius controls, and substrate persistence.
 */
export function ThemeStudio({ onSaveToSubstrate }: ThemeStudioProps) {
  const {
    theme,
    compiled,
    setTheme,
    selectSuite,
    setMode,
    setDensity,
    setRadius,
    setPaletteColor,
    resetCustomPalette,
  } = useTheme();
  const [copied, setCopied] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveNote, setSaveNote] = useState<string | null>(null);

  const modes: { id: ColorSchemeMode; label: string; icon: typeof Monitor }[] = [
    { id: 'system', label: 'System', icon: Monitor },
    { id: 'light', label: 'Light', icon: Sun },
    { id: 'dark', label: 'Dark', icon: Moon },
  ];

  const densities: { id: DensityMode; label: string }[] = [
    { id: 'comfortable', label: 'Comfortable' },
    { id: 'dossier', label: 'Dossier' },
    { id: 'operator', label: 'Operator' },
  ];

  const radii: { id: RadiusMode; label: string }[] = [
    { id: 'sharp', label: 'Sharp' },
    { id: 'balanced', label: 'Balanced' },
    { id: 'soft', label: 'Soft' },
  ];

  async function saveToSubstrate() {
    if (!onSaveToSubstrate || saving) return;
    setSaving(true);
    setSaveNote(null);
    try {
      const { contentId } = await onSaveToSubstrate(theme);
      setTheme({ ...theme, substrateId: contentId });
      setSaveNote(`Saved to Laplace substrate (${contentId.slice(0, 12)}…)`);
    } catch (err) {
      setSaveNote(err instanceof Error ? err.message : 'Could not save theme to substrate.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className={styles.studio} aria-label="Theme Studio">
      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Appearance Mode</h3>
        <div className={styles.segmentRow}>
          {modes.map((m) => {
            const Icon = m.icon;
            return (
              <Button
                key={m.id}
                size="sm"
                variant={theme.mode === m.id ? 'primary' : 'secondary'}
                icon={<Icon size={14} />}
                aria-pressed={theme.mode === m.id}
                onClick={() => setMode(m.id)}
              >
                {m.label}
              </Button>
            );
          })}
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Preset Suites</h3>
        <div className={styles.suiteGrid}>
          {THEME_SUITES.map((suite) => (
            <button
              key={suite.id}
              type="button"
              className={clsx(styles.suiteCard, theme.id === suite.id && !theme.palette && styles.suiteActive)}
              onClick={() => selectSuite(suite.id)}
            >
              <span className={styles.suiteName}>{suite.name}</span>
              <span className={styles.suiteDesc}>{suite.description}</span>
              <span className={styles.swatches} aria-hidden="true">
                {[suite.palette.canvas, suite.palette.surface, suite.palette.accent, suite.palette.secondary].map(
                  (hex, idx) => (
                    <span
                      key={idx}
                      className={styles.swatch}
                      style={{ '--swatch-color': hex } as React.CSSProperties}
                    />
                  ),
                )}
              </span>
            </button>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Custom Palette (WCAG Contrast-Guarded)</h3>
        <div className={styles.pickerGrid}>
          {PICKER_SLOTS.map((slot) => (
            <label key={slot.key} className={styles.colorField}>
              <span>{slot.label}</span>
              <input
                type="color"
                className={styles.colorInput}
                aria-label={`${slot.label} color`}
                value={compiled.palette[slot.key]}
                onChange={(e) => setPaletteColor(slot.key, e.target.value)}
              />
            </label>
          ))}
        </div>
        <div className={styles.contrastBar}>
          <Badge tone={compiled.contrast.inkOnSurface >= 7 ? 'confirmed' : 'accent'}>
            Ink {compiled.contrast.inkOnSurface}:1
          </Badge>
          <Badge tone={compiled.contrast.accentOnSurface >= 4.5 ? 'confirmed' : 'contested'}>
            Accent {compiled.contrast.accentOnSurface}:1
          </Badge>
          <Badge tone={compiled.contrast.inkOnAccent >= 4.5 ? 'confirmed' : 'contested'}>
            Button {compiled.contrast.inkOnAccent}:1
          </Badge>
          {compiled.contrast.warnings.map((w) => (
            <Badge key={w} tone="contested">
              {w}
            </Badge>
          ))}
        </div>
      </div>

      <div className={styles.section}>
        <h3 className={styles.sectionTitle}>Density &amp; Corners</h3>
        <div className={styles.segmentRow}>
          {densities.map((d) => (
            <Button
              key={d.id}
              size="sm"
              variant={theme.density === d.id ? 'primary' : 'secondary'}
              aria-pressed={theme.density === d.id}
              onClick={() => setDensity(d.id)}
            >
              {d.label}
            </Button>
          ))}
          {radii.map((r) => (
            <Button
              key={r.id}
              size="sm"
              variant={theme.radius === r.id ? 'primary' : 'secondary'}
              aria-pressed={theme.radius === r.id}
              onClick={() => setRadius(r.id)}
            >
              {r.label}
            </Button>
          ))}
        </div>
      </div>

      <div className={styles.footer}>
        <Button
          size="sm"
          variant="secondary"
          icon={copied ? <Check size={14} /> : <Copy size={14} />}
          onClick={() => {
            void navigator.clipboard?.writeText(serializeThemeForSubstrate(theme));
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? 'Copied theme JSON' : 'Copy theme_v1 JSON'}
        </Button>
        {onSaveToSubstrate && (
          <Button
            size="sm"
            variant="primary"
            disabled={saving}
            icon={<Database size={14} />}
            onClick={() => void saveToSubstrate()}
          >
            {saving ? 'Saving to Laplace…' : 'Save theme to Laplace'}
          </Button>
        )}
        {theme.palette && (
          <Button size="sm" variant="ghost" icon={<RotateCcw size={14} />} onClick={resetCustomPalette}>
            Reset custom colors
          </Button>
        )}
        <span className={styles.status}>
          <Palette size={13} aria-hidden="true" /> {saveNote ?? `Active: ${theme.name} (${compiled.scheme})`}
        </span>
      </div>
    </div>
  );
}
