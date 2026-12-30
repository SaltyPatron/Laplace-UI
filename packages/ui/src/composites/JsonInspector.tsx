import { useMemo, useState } from 'react';
import { ChevronDown, ChevronRight, Copy } from 'lucide-react';
import { Button } from '../primitives/Button.js';
import { Input } from '../primitives/Input.js';
import styles from './JsonInspector.module.css';

export interface JsonInspectorProps {
  data: unknown;
  initialDepth?: number;
  label?: string;
}

function JsonNode({
  name,
  value,
  depth,
  initialDepth,
  query,
}: {
  name?: string;
  value: unknown;
  depth: number;
  initialDepth: number;
  query: string;
}) {
  const [open, setOpen] = useState(depth < initialDepth);
  const isArr = Array.isArray(value);
  const isObj = value !== null && typeof value === 'object';

  if (!isObj) {
    const rendered =
      typeof value === 'string' ? (
        <span className={styles.str}>{JSON.stringify(value)}</span>
      ) : typeof value === 'number' || typeof value === 'boolean' ? (
        <span className={styles.num}>{String(value)}</span>
      ) : (
        <span className={styles.meta}>null</span>
      );
    return (
      <div>
        {name !== undefined && (
          <>
            <span className={styles.key}>{name}</span>
            <span className={styles.meta}>: </span>
          </>
        )}
        {rendered}
      </div>
    );
  }

  const entries = isArr
    ? value.map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);
  const filtered = query
    ? entries.filter(
        ([k, v]) =>
          k.toLowerCase().includes(query) ||
          (typeof v !== 'object' && String(v).toLowerCase().includes(query)),
      )
    : entries;
  const shown = open ? filtered.slice(0, 200) : [];

  return (
    <div>
      <button type="button" className={styles.toggle} onClick={() => setOpen((v) => !v)}>
        {open ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        {name !== undefined && <span className={styles.key}>{name}:</span>}
        <span className={styles.meta}>
          {isArr ? `[${entries.length}]` : `{${entries.length}}`}
        </span>
      </button>
      {open && (
        <div className={styles.node}>
          {shown.map(([k, v]) => (
            <JsonNode key={k} name={k} value={v} depth={depth + 1} initialDepth={initialDepth} query={query} />
          ))}
          {filtered.length > shown.length && (
            <div className={styles.meta}>… {filtered.length - shown.length} more entries (refine filter or copy raw JSON)</div>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Bounded collapsible JSON tree viewer with key/value search and exact raw copy (fixes #2152).
 */
export function JsonInspector({ data, initialDepth = 2, label = 'JSON response' }: JsonInspectorProps) {
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);
  const raw = useMemo(() => JSON.stringify(data, null, 2), [data]);

  return (
    <div className={styles.wrap} aria-label={label}>
      <div className={styles.toolbar}>
        <Input
          type="search"
          className={styles.search}
          placeholder="Filter keys or scalar values…"
          aria-label={`Filter ${label}`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button
          variant="secondary"
          size="sm"
          icon={<Copy size={14} />}
          onClick={() => {
            void navigator.clipboard?.writeText(raw);
            setCopied(true);
            setTimeout(() => setCopied(false), 1800);
          }}
        >
          {copied ? 'Copied JSON' : `Copy raw (${raw.length.toLocaleString()} chars)`}
        </Button>
      </div>
      <div className={styles.tree}>
        <JsonNode value={data} depth={0} initialDepth={initialDepth} query={query.trim().toLowerCase()} />
      </div>
    </div>
  );
}
