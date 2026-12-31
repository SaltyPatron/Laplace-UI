import type { CoverageMeta } from '../types.js';

export interface CodeHit {
  file_id: string;
  unit_id?: string;
  path: string;
  name: string;
  kind: string;
  snippet: string;
  language: string;
  matched_key_count?: number;
  frechet_distance: number;
  centroid_distance: number;
  word_overlap: number;
}

export interface CodeResults {
  query: string;
  rows: CodeHit[];
  coverage: CoverageMeta;
  nextFile?: string;
}

export const codePageSize = 30;

export function mergeCodePage(query: string, rows: CodeHit[] | undefined, previous?: CodeResults): CodeResults {
  if (!Array.isArray(rows) || rows.length > codePageSize + 1 ||
      rows.some((r) => typeof r?.file_id !== 'string' || !r.file_id)) {
    throw new Error('Invalid code search page.');
  }
  const prior = previous?.rows ?? [];
  const ids = new Set(prior.map((r) => r.file_id));
  for (const row of rows) ids.add(row.file_id);
  if ((previous && rows[0]?.file_id !== previous.nextFile) || ids.size !== prior.length + rows.length) {
    throw new Error('The search order changed. Run Search Code again to refresh the results.');
  }
  const nextFile = rows[codePageSize]?.file_id;
  const loaded = prior.concat(rows.slice(0, codePageSize));
  return {
    query, rows: loaded, nextFile,
    coverage: {
      loaded: loaded.length, total: nextFile ? null : loaded.length,
      truncated: Boolean(nextFile), cursor: nextFile ? String(loaded.length) : null,
      scope: 'matching files',
    },
  };
}
