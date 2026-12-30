import { useState, type ReactNode } from 'react';
import { Check, Code2, Copy, GitCompare, MessageSquare } from 'lucide-react';
import { resolveModalities, type EntitySheetBootstrap, type ModalityId } from '@laplace/sdk';
import { Badge, Button } from '@laplace/ui';
import styles from './IdentityPlate.module.css';

const MODALITY_LABELS: Record<ModalityId, string> = {
  image: 'Image',
  audio: 'Audio',
  video: 'Video',
  document: 'Document',
  lexical: 'Lexical / Concept',
  world: 'World Entity',
  'chess-player': 'Chess Player',
  'chess-game': 'Chess Game / Opening',
  math: 'Mathematics',
  code: 'Source Code',
  unicode: 'Unicode Atom',
  claim: 'Claim / Assertion',
  witness: 'Witness / Source',
};

export interface IdentityPlateProps {
  entity: EntitySheetBootstrap;
  onAsk?: (entity: EntitySheetBootstrap) => void;
  onCompare?: (entity: EntitySheetBootstrap) => void;
  onInspectJson?: (entity: EntitySheetBootstrap) => void;
  extraActions?: ReactNode;
}

/**
 * Full-width Character Sheet Identity Plate + Epistemic Vitals Strip.
 * Displays Plane 1 identity, detected modalities, decoded mask banks, highways,
 * and Glicko-2 verdict vitals in one scannable header.
 */
export function IdentityPlate({
  entity,
  onAsk,
  onCompare,
  onInspectJson,
  extraActions,
}: IdentityPlateProps) {
  const [copied, setCopied] = useState(false);
  const modalities = resolveModalities(entity);
  const id = entity.ref.id.toLowerCase();
  const bankEntries = Object.entries(entity.banks ?? {});
  const s = entity.standing;

  return (
    <header className={styles.plate}>
      <div className={styles.topRow}>
        <div className={styles.titleCol}>
          <div className={styles.badges}>
            {modalities.map((m) => (
              <Badge key={m} tone="accent">
                {MODALITY_LABELS[m]}
              </Badge>
            ))}
            {entity.highways.map((h) => (
              <Badge key={h} tone="structural">
                {h}
              </Badge>
            ))}
            {bankEntries.map(([k, v]) => (
              <Badge key={k}>
                {k}={v}
              </Badge>
            ))}
          </div>
          <h1 className={styles.title} title={id}>
            {entity.ref.label || id}
          </h1>
          <div className={styles.metaLine}>
            <code>
              {id.slice(0, 12)}…{id.slice(-4)}
            </code>
            <Button
              variant="ghost"
              size="sm"
              icon={copied ? <Check size={13} /> : <Copy size={13} />}
              onClick={() => {
                void navigator.clipboard?.writeText(id);
                setCopied(true);
                setTimeout(() => setCopied(false), 1600);
              }}
            >
              {copied ? 'Copied ID' : 'Copy BLAKE3'}
            </Button>
            {entity.ref.tier != null && <span>Tier {entity.ref.tier}</span>}
            <span>{entity.size.toLocaleString()} parts</span>
            {entity.hilbert && <span>Hilbert {entity.hilbert}</span>}
          </div>
        </div>

        <div className={styles.actions}>
          {onAsk && (
            <Button variant="primary" size="sm" icon={<MessageSquare size={14} />} onClick={() => onAsk(entity)}>
              Ask about this
            </Button>
          )}
          {onCompare && (
            <Button variant="secondary" size="sm" icon={<GitCompare size={14} />} onClick={() => onCompare(entity)}>
              Compare
            </Button>
          )}
          {onInspectJson && (
            <Button variant="ghost" size="sm" icon={<Code2 size={14} />} onClick={() => onInspectJson(entity)}>
              JSON
            </Button>
          )}
          {extraActions}
        </div>
      </div>

      {s && (
        <div className={styles.vitals} aria-label="Epistemic vitals">
          <div className={styles.stat}>
            <span className={styles.statVal}>{s.evidenceCount.toLocaleString()}</span>
            <span className={styles.statLabel}>Evidence rows</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statVal}>{s.confirmed.toLocaleString()}</span>
            <span className={styles.statLabel}>Confirmed</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statVal}>{s.contested.toLocaleString()}</span>
            <span className={styles.statLabel}>Contested</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statVal}>{s.refuted.toLocaleString()}</span>
            <span className={styles.statLabel}>Refuted</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statVal}>{s.thin.toLocaleString()}</span>
            <span className={styles.statLabel}>Thin evidence</span>
          </div>
          <div className={styles.stat}>
            <span className={styles.statVal}>{s.witnessCount.toLocaleString()}</span>
            <span className={styles.statLabel}>Witnesses</span>
          </div>
        </div>
      )}
    </header>
  );
}
