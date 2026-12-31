import { useState } from 'react';
import { entityApi } from '@laplace/sdk';
import { Badge, Button, SheetCard } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';
import { MediaViewport } from '../media/MediaViewport.js';
import { registerModality, type ModalityRenderContext } from '../registry/modalityRegistry.js';
import { ChessGameHero, ChessPlayerHero, UnicodeHero } from './ChessAndUnicodeHeroes.js';
import { CodeHero, DocumentHero, MathHero, WitnessHero } from './ModalityHeroesExtra.js';
import { LexicalHero, WorldHero } from './WorldAndLexicalHeroes.js';
import styles from './ModalityHeroes.module.css';

function ClaimHero({ entity, onSelectEntity }: ModalityRenderContext) {
  const [note, setNote] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const stmt = entity.statement;

  async function vote(verdict: 'confirm' | 'contest' | 'refute') {
    setBusy(true);
    setNote(null);
    try {
      await entityApi.submitFeedback({ claim_id: entity.ref.id, verdict });
      setNote(`Recorded ${verdict} testimony on this claim.`);
    } catch (err) {
      setNote(err instanceof Error ? err.message : 'Feedback could not be recorded.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SheetCard
      title="Statement & Epistemic Standing"
      subtitle="Structured claim composition with Glicko-2 standing and direct witness feedback"
    >
      <div className={styles.stack}>
        {stmt && stmt.parts.length > 0 ? (
          <div className={styles.claimTriple}>
            {stmt.parts.map((p, idx) => (
              <span key={`${p.id}:${idx}`} className={styles.chipRow}>
                {idx > 0 && <span className={styles.mono}>→</span>}
                <Badge tone={p.role === 'predicate' ? 'accent' : 'structural'}>{p.role}</Badge>
                <EntityChip entity={{ id: p.id, label: p.label }} onSelect={onSelectEntity} />
              </span>
            ))}
          </div>
        ) : (
          <p className={styles.mono}>Claim entity {entity.ref.id}</p>
        )}

        {stmt && (
          <div className={styles.chipRow}>
            {stmt.rating != null && (
              <Badge tone="confirmed">
                Glicko-2 {Math.round(stmt.rating)} ± {Math.round(stmt.deviation ?? 0)}
              </Badge>
            )}
            {stmt.confidence != null && <Badge tone="accent">Confidence {(stmt.confidence * 100).toFixed(1)}%</Badge>}
            <Badge>{stmt.witnesses} witnesses</Badge>
            <Badge>{stmt.matches} matches</Badge>
          </div>
        )}

        <div className={styles.chipRow}>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void vote('confirm')}>
            Confirm
          </Button>
          <Button size="sm" variant="secondary" disabled={busy} onClick={() => void vote('contest')}>
            Contest
          </Button>
          <Button size="sm" variant="danger" disabled={busy} onClick={() => void vote('refute')}>
            Refute
          </Button>
          {note && <span className={styles.muted}>{note}</span>}
        </div>
      </div>
    </SheetCard>
  );
}

let builtinsRegistered = false;

export function registerBuiltinModalities(): void {
  if (builtinsRegistered) return;
  builtinsRegistered = true;

  registerModality({
    id: 'image',
    label: 'Image',
    description: 'Lossless PNG realization from lp-image-v2/v1 Merkle DAG',
    renderHero: ({ entity }) =>
      entity.media ? (
        <SheetCard
          title={`Realized Image (${entity.media.metadata?.codec || 'lp-image'})`}
          subtitle={
            entity.media.metadata?.codec === 'lp-image-v2'
              ? 'Reconstructed losslessly from 2D 8×8 patch & 64×64 region Merkle DAG paths'
              : 'Reconstructed losslessly from PostgreSQL Merkle pixel trajectories'
          }
          fullscreenable
        >
          <MediaViewport
            entityId={entity.ref.id}
            label={entity.ref.label}
            media={entity.media}
            resolveUrl={(f) => entityApi.mediaUrl(entity.ref.id, f)}
          />
        </SheetCard>
      ) : null,
  });

  registerModality({
    id: 'audio',
    label: 'Audio',
    description: 'Lossless WAV/Opus realization from audio DAG',
    renderHero: ({ entity }) =>
      entity.media ? (
        <SheetCard title="Realized Audio" subtitle="Reconstructed from substrate sample DAG">
          <MediaViewport
            entityId={entity.ref.id}
            label={entity.ref.label}
            media={entity.media}
            resolveUrl={() => entityApi.mediaUrl(entity.ref.id)}
          />
        </SheetCard>
      ) : null,
  });

  registerModality({
    id: 'video',
    label: 'Video',
    description: 'Frame-addressable video realization',
    renderHero: ({ entity }) =>
      entity.media ? (
        <SheetCard title="Realized Video Frames" subtitle="Scrub frame trajectories directly from PostgreSQL" fullscreenable>
          <MediaViewport
            entityId={entity.ref.id}
            label={entity.ref.label}
            media={entity.media}
            resolveUrl={(f) => entityApi.mediaUrl(entity.ref.id, f)}
          />
        </SheetCard>
      ) : null,
  });

  registerModality({
    id: 'lexical',
    label: 'Lexical & CILI',
    description: 'Glosses, CILI cross-lingual highways, POS banks & readings',
    renderHero: (ctx) => <LexicalHero {...ctx} />,
  });

  registerModality({
    id: 'world',
    label: 'World Entity',
    description: 'Wikidata properties, highways & connected entity infobox',
    renderHero: (ctx) => <WorldHero {...ctx} />,
  });

  registerModality({
    id: 'chess-game',
    label: 'Chess Game',
    description: 'Interactive replayable board, headers & opening lines',
    renderHero: (ctx) => <ChessGameHero {...ctx} />,
  });

  registerModality({
    id: 'chess-player',
    label: 'Chess Player',
    description: 'Live FIDE profile, color splits, linked handles & recent games',
    renderHero: (ctx) => <ChessPlayerHero {...ctx} />,
  });

  registerModality({
    id: 'math',
    label: 'Mathematics',
    description: 'Formal math banks, definitions & proof dependency graph',
    renderHero: (ctx) => <MathHero {...ctx} />,
  });

  registerModality({
    id: 'code',
    label: 'Source Code',
    description: 'Tree-sitter AST composition, callers/callees & toolchain witnesses',
    renderHero: (ctx) => <CodeHero {...ctx} />,
  });

  registerModality({
    id: 'unicode',
    label: 'Unicode Atom',
    description: 'Tier-0 specimen, UTF-8 bytes, S³ form neighbors & compositions',
    renderHero: (ctx) => <UnicodeHero {...ctx} />,
  });

  registerModality({
    id: 'claim',
    label: 'Claim',
    description: 'Structured assertion with Glicko-2 standing & witness feedback',
    renderHero: (ctx) => <ClaimHero {...ctx} />,
  });

  registerModality({
    id: 'document',
    label: 'Document',
    description: 'File composition, metadata & edition convergence',
    renderHero: (ctx) => <DocumentHero {...ctx} />,
  });

  registerModality({
    id: 'witness',
    label: 'Witness / Source',
    description: 'Testimony origin, trust standing & ingestion runs',
    renderHero: (ctx) => <WitnessHero {...ctx} />,
  });
}
