import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Maximize2, Minimize2, Monitor } from 'lucide-react';
import clsx from 'clsx';
import { formatCoverageSummary, type CoverageMeta } from '@laplace/sdk';
import { Badge } from '../primitives/Badge.js';
import { Button } from '../primitives/Button.js';
import styles from './SheetCard.module.css';

export interface SheetCardProps {
  title: string;
  subtitle?: string;
  icon?: ReactNode;
  coverage?: CoverageMeta | null;
  actions?: ReactNode;
  expandable?: boolean;
  fullscreenable?: boolean;
  className?: string;
  children: ReactNode;
}

/**
 * Universal Character Sheet & Workspace Card.
 * Standardizes Expand-in-place, Browser Fullscreen, Coverage disclosure,
 * and deterministic Escape unwinding with focus restoration (#2158).
 */
export function SheetCard({
  title,
  subtitle,
  icon,
  coverage,
  actions,
  expandable = true,
  fullscreenable = false,
  className,
  children,
}: SheetCardProps) {
  const [expanded, setExpanded] = useState(false);
  const [fullscreen, setFullscreen] = useState(false);
  const cardRef = useRef<HTMLElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.fullscreenElement) {
        e.preventDefault();
        setExpanded(false);
        queueMicrotask(() => triggerRef.current?.focus());
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [expanded]);

  useEffect(() => {
    const onFsChange = () => setFullscreen(document.fullscreenElement === cardRef.current);
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  async function toggleFullscreen() {
    if (!cardRef.current) return;
    if (document.fullscreenElement === cardRef.current) {
      await document.exitFullscreen().catch(() => {});
    } else {
      await cardRef.current.requestFullscreen?.().catch(() => {});
    }
  }

  return (
    <>
      {expanded && <div className={styles.scrim} aria-hidden="true" onClick={() => setExpanded(false)} />}
      <section
        ref={cardRef}
        aria-label={title}
        data-expanded={expanded ? 'true' : undefined}
        className={clsx(styles.card, expanded && styles.expanded, className)}
      >
        <header className={styles.header}>
          <div className={styles.titleGroup}>
            {icon}
            <div>
              <h2 className={styles.title}>{title}</h2>
              {subtitle && <p className={styles.subtitle}>{subtitle}</p>}
            </div>
            {coverage && (
              <Badge tone={coverage.truncated ? 'contested' : 'neutral'} title={formatCoverageSummary(coverage)}>
                {formatCoverageSummary(coverage)}
              </Badge>
            )}
          </div>
          <div className={styles.actions}>
            {actions}
            {expandable && (
              <span className={styles.chromeAction}>
                <Button
                  ref={triggerRef}
                  variant="ghost"
                  size="sm"
                  aria-expanded={expanded}
                  aria-label={expanded ? `Restore ${title}` : `Expand ${title}`}
                  title={expanded ? 'Restore' : 'Expand'}
                  icon={expanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                  onClick={() => setExpanded((v) => !v)}
                />
              </span>
            )}
            {fullscreenable && (
              <span className={styles.chromeAction}>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={fullscreen ? `Exit fullscreen ${title}` : `Fullscreen ${title}`}
                  title={fullscreen ? 'Exit fullscreen' : 'Fullscreen'}
                  icon={<Monitor size={14} />}
                  onClick={() => void toggleFullscreen()}
                />
              </span>
            )}
          </div>
        </header>
        <div className={styles.body}>{children}</div>
      </section>
    </>
  );
}
