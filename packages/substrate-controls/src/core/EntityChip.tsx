import { useRef, useState } from 'react';
import { defaultClient, type EntityRef, type RawEntityPreview } from '@laplace/sdk';
import styles from './EntityChip.module.css';

export interface EntityChipProps {
  entity: EntityRef;
  href?: string;
  onSelect?: (entity: EntityRef) => void;
}

const previewCache = new Map<string, RawEntityPreview>();

/**
 * Clickable entity handle chip with lazy hover/focus quick-peek card (#2149).
 * Clicking flips directly to that entity's full Character Sheet.
 */
export function EntityChip({ entity, href, onSelect }: EntityChipProps) {
  const idLower = entity.id.toLowerCase();
  const display = entity.label || `Entity · ${idLower.slice(0, 12)}`;
  const target = href ?? `/entity/${idLower}`;
  const [open, setOpen] = useState(false);
  const [preview, setPreview] = useState<RawEntityPreview | null>(() => previewCache.get(idLower) ?? null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  function showPeek() {
    if (!/^[0-9a-f]{32}$/.test(idLower)) return;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(() => {
      setOpen(true);
      if (previewCache.has(idLower)) {
        setPreview(previewCache.get(idLower)!);
        return;
      }
      void defaultClient
        .getJson<RawEntityPreview>(`/v1/explore/entities/${idLower}/preview`, { timeoutMs: 5000 })
        .then((res) => {
          previewCache.set(idLower, res);
          setPreview(res);
        })
        .catch(() => {});
    }, 280);
  }

  function hidePeek() {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setOpen(false);
  }

  return (
    <span className={styles.wrap} onMouseEnter={showPeek} onMouseLeave={hidePeek} onFocus={showPeek} onBlur={hidePeek}>
      <a
        href={target}
        className={styles.chip}
        title={idLower}
        onClick={(e) => {
          hidePeek();
          if (onSelect) {
            e.preventDefault();
            onSelect(entity);
          }
        }}
      >
        <span>{display}</span>
        {entity.kind && <span className={styles.meta}>{entity.kind}</span>}
      </a>
      {open && (
        <span className={styles.hoverCard} role="tooltip">
          <strong>{preview?.label || display}</strong>
          <span className={styles.hoverMeta}>
            {preview?.category || preview?.type || (entity.tier != null ? `Tier ${entity.tier}` : 'Entity')}
            {preview?.tier != null ? ` · T${preview.tier}` : ''}
            {preview?.evidence_count != null ? ` · ${preview.evidence_count.toLocaleString()} evidence` : ''}
          </span>
          <code className={styles.hoverId}>{idLower.slice(0, 16)}…</code>
        </span>
      )}
    </span>
  );
}
