/**
 * Pure numeric slider snapping that always allows exact min and max endpoints (#2163).
 */
export function snapNumericValue(raw: number, min: number, max: number, step: number): number {
  if (!Number.isFinite(raw)) return min;
  if (raw <= min) return min;
  if (raw >= max) return max;
  if (step <= 0) return raw;
  const steps = Math.round((raw - min) / step);
  const snapped = min + steps * step;
  const precision = (String(step).split('.')[1] ?? '').length;
  const rounded = Number(snapped.toFixed(precision));
  return Math.max(min, Math.min(max, rounded));
}

export interface ColumnSpec {
  key: string;
  label: string;
}

/** Matches DataGrid columns by display label or raw key (#2154). */
export function filterColumns<C extends ColumnSpec>(columns: readonly C[], query: string): C[] {
  const q = query.trim().toLowerCase();
  if (!q) return [...columns];
  return columns.filter((c) => c.label.toLowerCase().includes(q) || c.key.toLowerCase().includes(q));
}
