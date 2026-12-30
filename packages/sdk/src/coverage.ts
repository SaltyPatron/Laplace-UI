import type { CoverageMeta } from './types.js';

export function formatCoverageSummary(meta: CoverageMeta, filteredCount?: number): string {
  const base =
    meta.total != null
      ? `${meta.loaded.toLocaleString()} of ${meta.total.toLocaleString()}`
      : meta.truncated
        ? `${meta.loaded.toLocaleString()}+ (partial)`
        : `${meta.loaded.toLocaleString()}`;

  const parts = [base];
  if (filteredCount != null && filteredCount !== meta.loaded) {
    parts.push(`${filteredCount.toLocaleString()} matching filters`);
  }
  if (meta.truncated) {
    const reason =
      meta.truncationReason === 'timeout'
        ? 'timed out before completion'
        : meta.truncationReason === 'candidate_budget'
          ? 'candidate budget reached'
          : meta.truncationReason === 'hop_budget'
            ? 'hop budget reached'
            : meta.cursor
              ? 'more pages available'
              : 'bounded read';
    parts.push(reason);
  }
  if (meta.scope) parts.push(meta.scope);
  return parts.join(' · ');
}

export function isHonestEmpty(meta: CoverageMeta | null | undefined, itemCount: number): boolean {
  if (itemCount > 0) return false;
  if (!meta) return true;
  return !meta.truncated && meta.truncationReason !== 'timeout';
}
