import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { filterColumns, snapNumericValue } from './lib/controls.js';

describe('@laplace/ui core control invariants', () => {
  it('NumericSlider snaps cleanly and always reaches exact min/max endpoints (#2163)', () => {
    assert.equal(snapNumericValue(0, 1, 100, 5), 1);
    assert.equal(snapNumericValue(100, 1, 100, 5), 100);
    assert.equal(snapNumericValue(120, 1, 100, 5), 100);
    assert.equal(snapNumericValue(0.37, 0, 1, 0.05), 0.35);
    assert.equal(snapNumericValue(Number.NaN, 10, 50, 1), 10);
  });

  it('DataGrid column picker finds any of 54 columns by display label or raw key (#2154)', () => {
    const cols = Array.from({ length: 54 }, (_, i) => ({
      key: i === 41 ? 'source_trunk_id_hex' : `col_${i}`,
      label: i === 41 ? 'Source Trunk' : `Column ${i}`,
    }));
    assert.equal(filterColumns(cols, '').length, 54);
    assert.equal(filterColumns(cols, 'trunk').length, 1);
    assert.equal(filterColumns(cols, 'source_trunk_id_hex').length, 1);
  });
});
