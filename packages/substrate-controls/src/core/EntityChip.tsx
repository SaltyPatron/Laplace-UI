import type { EntityRef } from '@laplace/sdk';
import styles from './EntityChip.module.css';

export interface EntityChipProps {
  entity: EntityRef;
  href?: string;
  onSelect?: (entity: EntityRef) => void;
}

/** Clickable entity handle chip that flips directly to that entity's Character Sheet. */
export function EntityChip({ entity, href, onSelect }: EntityChipProps) {
  const display = entity.label || `Entity · ${entity.id.slice(0, 12)}`;
  const target = href ?? `/entity/${entity.id.toLowerCase()}`;

  return (
    <a
      href={target}
      className={styles.chip}
      title={entity.id}
      onClick={(e) => {
        if (onSelect) {
          e.preventDefault();
          onSelect(entity);
        }
      }}
    >
      <span>{display}</span>
      {entity.kind && <span className={styles.meta}>{entity.kind}</span>}
    </a>
  );
}
