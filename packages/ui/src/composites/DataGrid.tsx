import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, Columns3, RotateCcw } from 'lucide-react';
import { formatCoverageSummary, type CoverageMeta } from '@laplace/sdk';
import { filterColumns } from '../lib/controls.js';
import { Button } from '../primitives/Button.js';
import { Input } from '../primitives/Input.js';
import styles from './DataGrid.module.css';

export { filterColumns };

export interface DataGridColumn<T> {
  key: string;
  label: string;
  defaultVisible?: boolean;
  sortable?: boolean;
  sortValue?: (row: T) => string | number | null | undefined;
  render: (row: T) => ReactNode;
}

export interface DataGridProps<T> {
  label: string;
  rows: readonly T[];
  rowKey: (row: T, index: number) => string;
  columns: readonly DataGridColumn<T>[];
  coverage?: CoverageMeta;
  searchableText?: (row: T) => string;
  emptyMessage?: string;
  actions?: ReactNode;
}

/**
 * Contained DataGrid with floating searchable Column Picker popover (fixes #2154),
 * stable sort/filter state, and honest CoverageMeta footer (#2171-#2180).
 */
export function DataGrid<T>({
  label,
  rows,
  rowKey,
  columns,
  coverage,
  searchableText,
  emptyMessage = 'No rows to display.',
  actions,
}: DataGridProps<T>) {
  const defaultVisible = useMemo(
    () => new Set(columns.filter((c) => c.defaultVisible !== false).map((c) => c.key)),
    [columns],
  );
  const [visibleKeys, setVisibleKeys] = useState<Set<string>>(() => new Set(defaultVisible));
  const [pickerOpen, setPickerOpen] = useState(false);
  const [colQuery, setColQuery] = useState('');
  const [rowQuery, setRowQuery] = useState('');
  const [sort, setSort] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!pickerOpen) return;
    const onDown = (e: MouseEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) setPickerOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPickerOpen(false);
    };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [pickerOpen]);

  const activeColumns = useMemo(
    () => columns.filter((c) => visibleKeys.has(c.key)),
    [columns, visibleKeys],
  );
  const matchingColumns = useMemo(() => filterColumns(columns, colQuery), [columns, colQuery]);

  const processedRows = useMemo(() => {
    const q = rowQuery.trim().toLowerCase();
    let list = q && searchableText ? rows.filter((r) => searchableText(r).toLowerCase().includes(q)) : [...rows];
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col?.sortValue) {
        const mult = sort.dir === 'asc' ? 1 : -1;
        list = [...list].sort((a, b) => {
          const va = col.sortValue!(a);
          const vb = col.sortValue!(b);
          if (va == null && vb == null) return 0;
          if (va == null) return 1;
          if (vb == null) return -1;
          if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * mult;
          return String(va).localeCompare(String(vb)) * mult;
        });
      }
    }
    return list;
  }, [rows, rowQuery, searchableText, sort, columns]);

  function toggleColumn(key: string) {
    setVisibleKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        if (next.size > 1) next.delete(key);
      } else {
        next.add(key);
      }
      return next;
    });
  }

  function toggleSort(key: string) {
    setSort((prev) =>
      prev?.key === key ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: 'asc' },
    );
  }

  return (
    <div className={styles.wrap} aria-label={label}>
      <div className={styles.toolbar}>
        <div className={styles.toolsLeft}>
          {searchableText && (
            <Input
              type="search"
              className={styles.searchBox}
              placeholder="Filter loaded rows…"
              aria-label={`Filter ${label}`}
              value={rowQuery}
              onChange={(e) => setRowQuery(e.target.value)}
            />
          )}
          {actions}
        </div>
        <div className={styles.toolsRight}>
          <div className={styles.pickerAnchor} ref={pickerRef}>
            <Button
              variant="secondary"
              size="sm"
              aria-expanded={pickerOpen}
              icon={<Columns3 size={14} />}
              onClick={() => setPickerOpen((v) => !v)}
            >
              Columns ({activeColumns.length}/{columns.length})
            </Button>
            {pickerOpen && (
              <div className={styles.pickerPopover} role="dialog" aria-label="Choose visible columns">
                <Input
                  type="search"
                  placeholder="Find column by label or key…"
                  aria-label="Find column"
                  value={colQuery}
                  onChange={(e) => setColQuery(e.target.value)}
                  autoFocus
                />
                <div className={styles.pickerList}>
                  {matchingColumns.map((col) => (
                    <label key={col.key} className={styles.pickerItem}>
                      <input
                        type="checkbox"
                        checked={visibleKeys.has(col.key)}
                        onChange={() => toggleColumn(col.key)}
                      />
                      <span>{col.label}</span>
                      <span className={styles.pickerKey}>{col.key}</span>
                    </label>
                  ))}
                </div>
                <div className={styles.pickerFoot}>
                  <Button
                    variant="ghost"
                    size="sm"
                    icon={<RotateCcw size={13} />}
                    onClick={() => setVisibleKeys(new Set(defaultVisible))}
                  >
                    Restore defaults
                  </Button>
                  <Button variant="primary" size="sm" onClick={() => setPickerOpen(false)}>
                    Done
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className={styles.scroller}>
        <table className={styles.table}>
          <thead>
            <tr>
              {activeColumns.map((col) => (
                <th key={col.key} className={styles.th} scope="col">
                  {col.sortable && col.sortValue ? (
                    <button type="button" className={styles.sortBtn} onClick={() => toggleSort(col.key)}>
                      <span>{col.label}</span>
                      {sort?.key === col.key &&
                        (sort.dir === 'asc' ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {processedRows.length === 0 ? (
              <tr>
                <td className={styles.td} colSpan={activeColumns.length}>
                  {rowQuery.trim() ? 'No loaded rows match the current filter.' : emptyMessage}
                </td>
              </tr>
            ) : (
              processedRows.map((row, idx) => (
                <tr key={rowKey(row, idx)} className={styles.row}>
                  {activeColumns.map((col) => (
                    <td key={col.key} className={styles.td}>
                      {col.render(row)}
                    </td>
                  ))}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <footer className={styles.footer}>
        <span>
          {coverage
            ? formatCoverageSummary(coverage, processedRows.length)
            : `${processedRows.length.toLocaleString()} of ${rows.length.toLocaleString()} loaded rows`}
        </span>
      </footer>
    </div>
  );
}
