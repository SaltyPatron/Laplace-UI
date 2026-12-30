import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  THEME_SUITES,
  compileTheme,
  parseSubstrateTheme,
  serializeThemeForSubstrate,
  type LaplaceThemeV1,
} from './themes.js';

describe('@laplace/tokens theme engine', () => {
  it('guarantees WCAG AA contrast (>= 4.5:1) across all curated preset suites', () => {
    for (const suite of THEME_SUITES) {
      for (const sysDark of [false, true]) {
        const theme: LaplaceThemeV1 = {
          schema: 'laplace-theme-v1',
          id: suite.id,
          name: suite.name,
          mode: suite.mode,
          density: 'dossier',
          radius: 'balanced',
        };
        const compiled = compileTheme(theme, sysDark);
        assert.ok(
          compiled.contrast.inkOnSurface >= 7.0,
          `${suite.id} (sysDark=${sysDark}) inkOnSurface=${compiled.contrast.inkOnSurface} < 7.0`,
        );
        assert.ok(
          compiled.contrast.accentOnSurface >= 4.5,
          `${suite.id} (sysDark=${sysDark}) accentOnSurface=${compiled.contrast.accentOnSurface} < 4.5`,
        );
      }
    }
  });

  it('auto-adjusts extreme custom user colors to remain WCAG AA readable', () => {
    const hostile: LaplaceThemeV1 = {
      schema: 'laplace-theme-v1',
      id: 'custom',
      name: 'Neon Test',
      mode: 'light',
      density: 'comfortable',
      radius: 'soft',
      palette: {
        canvas: '#ffffff',
        surface: '#ffffff',
        accent: '#ffff00', // 1.07:1 raw contrast on white!
        refuted: '#ffcccc',
      },
    };
    const compiled = compileTheme(hostile, false);
    assert.ok(compiled.contrast.accentOnSurface >= 4.5);
    assert.ok(compiled.contrast.warnings.length > 0);
  });

  it('serializes deterministically for BLAKE3 substrate admission and round-trips cleanly', () => {
    const a: LaplaceThemeV1 = {
      schema: 'laplace-theme-v1',
      id: 'custom-user',
      name: 'My Midnight Cyan',
      mode: 'dark',
      density: 'dossier',
      radius: 'balanced',
      palette: { accent: '#00E5FF', canvas: '#09101A' },
    };
    const b: LaplaceThemeV1 = {
      ...a,
      palette: { canvas: '#09101a', accent: '#00e5ff' }, // reversed keys, different case
    };
    const jsonA = serializeThemeForSubstrate(a);
    const jsonB = serializeThemeForSubstrate(b);
    assert.equal(jsonA, jsonB);
    const parsed = parseSubstrateTheme(jsonA);
    assert.deepEqual(parsed?.palette, { accent: '#00e5ff', canvas: '#09101a' });
  });
});
