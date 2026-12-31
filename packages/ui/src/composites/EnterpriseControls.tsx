import { useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { Copy, Pause, Play } from 'lucide-react';
import { Badge } from '../primitives/Badge.js';
import { Button } from '../primitives/Button.js';
import { Input } from '../primitives/Input.js';
import styles from './EnterpriseControls.module.css';

export interface DiffViewerProps {
  leftLabel?: string;
  rightLabel?: string;
  leftText: string;
  rightText: string;
}

export function DiffViewer({ leftLabel = 'Before', rightLabel = 'After', leftText, rightText }: DiffViewerProps) {
  const leftLines = useMemo(() => leftText.split(/\r?\n/), [leftText]);
  const rightLines = useMemo(() => rightText.split(/\r?\n/), [rightText]);
  const count = Math.max(leftLines.length, rightLines.length);

  return (
    <div className={styles.diffWrap} role="region" aria-label={`${leftLabel} vs ${rightLabel} diff`}>
      <div className={styles.diffCol}>
        <div className={styles.diffHead}>{leftLabel}</div>
        <div className={styles.diffBody}>
          {Array.from({ length: count }, (_, i) => {
            const a = leftLines[i] ?? '';
            const b = rightLines[i] ?? '';
            const changed = a !== b;
            return (
              <div key={i} className={`${styles.diffLine} ${changed && a ? styles.diffDel : ''}`}>
                <span className={styles.diffNum}>{i < leftLines.length ? i + 1 : ''}</span>
                <span>{a}</span>
              </div>
            );
          })}
        </div>
      </div>
      <div className={styles.diffCol}>
        <div className={styles.diffHead}>{rightLabel}</div>
        <div className={styles.diffBody}>
          {Array.from({ length: count }, (_, i) => {
            const a = leftLines[i] ?? '';
            const b = rightLines[i] ?? '';
            const changed = a !== b;
            return (
              <div key={i} className={`${styles.diffLine} ${changed && b ? styles.diffAdd : ''}`}>
                <span className={styles.diffNum}>{i < rightLines.length ? i + 1 : ''}</span>
                <span>{b}</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

export interface LiveLogStreamProps {
  lines: string[];
  label?: string;
  emptyMessage?: string;
}

export function LiveLogStream({ lines, label = 'Live output stream', emptyMessage = 'No log lines yet.' }: LiveLogStreamProps) {
  const [follow, setFollow] = useState(true);
  const [filter, setFilter] = useState('');
  const [copied, setCopied] = useState(false);
  const preRef = useRef<HTMLPreElement | null>(null);

  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return q ? lines.filter((l) => l.toLowerCase().includes(q)) : lines;
  }, [lines, filter]);

  useEffect(() => {
    if (follow && preRef.current) {
      preRef.current.scrollTop = preRef.current.scrollHeight;
    }
  }, [visible.length, follow]);

  async function copyAll() {
    try {
      await navigator.clipboard.writeText(visible.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch { /* clipboard unavailable */ }
  }

  return (
    <div className={styles.logWrap} role="region" aria-label={label}>
      <div className={styles.logBar}>
        <Input type="search" aria-label={`Filter ${label}`} placeholder="Filter log lines…" value={filter} onChange={(e) => setFilter(e.target.value)} />
        <div>
          <Badge>{visible.length} / {lines.length} lines</Badge>{' '}
          <Button size="sm" variant={follow ? 'primary' : 'ghost'} icon={follow ? <Pause size={12} /> : <Play size={12} />} onClick={() => setFollow((v) => !v)}>
            {follow ? 'Auto-scroll' : 'Paused'}
          </Button>{' '}
          <Button size="sm" variant="ghost" icon={<Copy size={12} />} onClick={() => void copyAll()}>
            {copied ? 'Copied' : 'Copy'}
          </Button>
        </div>
      </div>
      <pre ref={preRef} className={styles.logPre}>
        <code>{visible.length > 0 ? visible.join('\n') : emptyMessage}</code>
      </pre>
    </div>
  );
}

export interface SplitPaneProps {
  left: ReactNode;
  right: ReactNode;
  leftPercent?: number;
}

export function SplitPane({ left, right, leftPercent = 50 }: SplitPaneProps) {
  const clamped = Math.max(25, Math.min(75, leftPercent));
  return (
    <div className={styles.splitWrap} style={{ '--lp-split-left': `${clamped}%` } as CSSProperties}>
      <div>{left}</div>
      <div>{right}</div>
    </div>
  );
}

export interface FilterBarProps {
  children: ReactNode;
  label?: string;
}

export function FilterBar({ children, label = 'Filters' }: FilterBarProps) {
  return (
    <div className={styles.filterBar} role="group" aria-label={label}>
      {children}
    </div>
  );
}
