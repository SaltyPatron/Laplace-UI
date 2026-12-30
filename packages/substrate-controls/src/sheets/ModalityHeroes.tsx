import { useState } from 'react';
import { chessApi, entityApi, useResource } from '@laplace/sdk';
import { Badge, Button, SheetCard, StateFrame } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';
import { MediaViewport } from '../media/MediaViewport.js';
import { ChessBoard } from '../visuals/ChessBoard.js';
import { registerModality, type ModalityRenderContext } from '../registry/modalityRegistry.js';

function LexicalHero({ entity, raw, onSelectEntity }: ModalityRenderContext) {
  const id = entity.ref.id;
  const tax = useResource({
    key: `taxonomy:${id}`,
    read: (signal) => entityApi.fetchTaxonomy(id, { signal }),
  });

  const senses = (raw.senses ?? []).filter((s) => Boolean(s.synset_label));
  const fallbackFacts =
    senses.length === 0
      ? (raw.salient_facts ?? []).filter((f) => Boolean(f.fact))
      : [];

  return (
    <SheetCard title="Meanings, Glosses & Taxonomy" subtitle="Witnessed senses & hypernym/hyponym hierarchy">
      {senses.length > 0 ? (
        <ol>
          {senses.slice(0, 8).map((s, i) => (
            <li key={s.sense_id_hex ?? i}>
              <span>{s.synset_label}</span>{' '}
              {s.witnesses != null && <Badge>{s.witnesses} witnesses</Badge>}{' '}
              {s.synset_id_hex && (
                <EntityChip
                  entity={{ id: s.synset_id_hex.toLowerCase(), label: 'Synset' }}
                  onSelect={onSelectEntity}
                />
              )}
            </li>
          ))}
        </ol>
      ) : fallbackFacts.length > 0 ? (
        <ol>
          {fallbackFacts.slice(0, 8).map((f, i) => (
            <li key={i}>
              <span>{f.fact}</span> {f.witnesses != null && <Badge>{f.witnesses} witnesses</Badge>}
            </li>
          ))}
        </ol>
      ) : (
        <p>No lexical glosses recorded directly on this handle yet.</p>
      )}
      {tax.data && ((tax.data.broader?.length ?? 0) > 0 || (tax.data.narrower?.length ?? 0) > 0) && (
        <div>
          {(tax.data.broader?.length ?? 0) > 0 && (
            <div>
              <strong>Broader:</strong>{' '}
              {tax.data.broader!.slice(0, 10).map((b) => (
                <EntityChip key={b.id_hex} entity={{ id: b.id_hex, label: b.label }} onSelect={onSelectEntity} />
              ))}
            </div>
          )}
          {(tax.data.narrower?.length ?? 0) > 0 && (
            <div>
              <strong>Narrower:</strong>{' '}
              {tax.data.narrower!.slice(0, 10).map((n) => (
                <EntityChip key={n.id_hex} entity={{ id: n.id_hex, label: n.label }} onSelect={onSelectEntity} />
              ))}
            </div>
          )}
        </div>
      )}
    </SheetCard>
  );
}

function ChessGameHero({ entity }: ModalityRenderContext) {
  const [ply, setPly] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const game = useResource({
    key: `chess-game:${entity.ref.id}`,
    read: (signal) => chessApi.game(entity.ref.id, { signal }),
  });

  const plies = game.data?.plies ?? [];
  const current = plies[Math.min(ply, Math.max(0, plies.length - 1))];
  const fen = current?.fen ?? 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1';

  return (
    <SheetCard
      title="Recorded Chess Game"
      subtitle={game.data ? `${game.data.white} vs ${game.data.black} · ${game.data.result ?? '*'}` : 'Replayable board'}
      actions={
        <Button size="sm" variant="ghost" onClick={() => setFlipped((v) => !v)}>
          Flip board
        </Button>
      }
    >
      <StateFrame status={game.status} error={game.error} onRetry={() => game.reload()}>
        <ChessBoard fen={fen} flipped={flipped} />
        <div>
          <Button size="sm" variant="secondary" disabled={ply <= 0} onClick={() => setPly(0)}>
            Start
          </Button>{' '}
          <Button size="sm" variant="secondary" disabled={ply <= 0} onClick={() => setPly((p) => Math.max(0, p - 1))}>
            Prev
          </Button>{' '}
          <Badge>
            Ply {ply}/{plies.length}
          </Badge>{' '}
          <Button
            size="sm"
            variant="secondary"
            disabled={ply >= plies.length - 1}
            onClick={() => setPly((p) => Math.min(plies.length - 1, p + 1))}
          >
            Next
          </Button>{' '}
          {game.data?.eco && <Badge tone="accent">ECO {game.data.eco}</Badge>}
        </div>
      </StateFrame>
    </SheetCard>
  );
}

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
    <SheetCard title="Statement & Epistemic Standing" subtitle="Structured claim composition with direct witness feedback">
      {stmt && stmt.parts.length > 0 ? (
        <div>
          {stmt.parts.map((p, idx) => (
            <span key={`${p.id}:${idx}`}>
              {idx > 0 ? ' · ' : ''}
              <Badge>{p.role}</Badge>{' '}
              <EntityChip entity={{ id: p.id, label: p.label }} onSelect={onSelectEntity} />
            </span>
          ))}
        </div>
      ) : (
        <p>Claim entity {entity.ref.id}</p>
      )}
      <div>
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void vote('confirm')}>
          Confirm
        </Button>{' '}
        <Button size="sm" variant="secondary" disabled={busy} onClick={() => void vote('contest')}>
          Contest
        </Button>{' '}
        <Button size="sm" variant="danger" disabled={busy} onClick={() => void vote('refute')}>
          Refute
        </Button>
        {note && <p>{note}</p>}
      </div>
    </SheetCard>
  );
}

function UnicodeHero({ entity }: ModalityRenderContext) {
  const cp = entity.ref.label ? entity.ref.label.codePointAt(0) : undefined;
  const hex = cp != null ? `U+${cp.toString(16).toUpperCase().padStart(4, '0')}` : 'Tier 0';
  return (
    <SheetCard title={`Unicode Specimen · ${hex}`} subtitle="Tier-0 S³ Super-Fibonacci atom in DUCET order">
      <div aria-label="Glyph specimen">
        <Badge tone="accent">{hex}</Badge>{' '}
        <Badge>{entity.ref.label || '(control)'}</Badge>
        {entity.coord && <Badge tone="structural">S³ ({entity.coord.map((v) => v.toFixed(3)).join(', ')})</Badge>}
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
    description: 'Glosses, CILI cross-lingual highways, POS banks & taxonomy',
    renderHero: (ctx) => <LexicalHero {...ctx} />,
  });

  registerModality({
    id: 'world',
    label: 'World Entity',
    description: 'Wikidata properties, aliases & taxonomic classes',
    renderHero: (ctx) => <LexicalHero {...ctx} />,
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
    description: 'FIDE profile, linked handles & career standings',
    renderHero: ({ entity }) => (
      <SheetCard title="Chess Player Dossier" subtitle="Open full career, linked accounts, and game archives in Laplace Chess">
        <p>
          <strong>{entity.ref.label}</strong>
        </p>
        <a href={`/chess/players/${encodeURIComponent(entity.ref.label)}`}>
          <Button variant="primary" size="sm">
            Open full player career in Laplace Chess
          </Button>
        </a>
      </SheetCard>
    ),
  });

  registerModality({
    id: 'math',
    label: 'Mathematics',
    description: 'Formal math banks, formulas, sequences & proof dependencies',
    renderHero: ({ entity }) => (
      <SheetCard title="Mathematical Object" subtitle="Formal banks, definitions, and proof links">
        <code>{entity.ref.label}</code>
      </SheetCard>
    ),
  });

  registerModality({
    id: 'code',
    label: 'Source Code',
    description: 'Tree-sitter AST composition & toolchain verification witnesses',
    renderHero: ({ entity }) => (
      <SheetCard title="Source Code & AST" subtitle="Canonical code entity in Merkle syntax tree">
        <pre>
          <code>{entity.ref.label}</code>
        </pre>
      </SheetCard>
    ),
  });

  registerModality({
    id: 'unicode',
    label: 'Unicode Atom',
    description: 'Tier-0 codepoint specimen & S³ locality',
    renderHero: (ctx) => <UnicodeHero {...ctx} />,
  });

  registerModality({
    id: 'claim',
    label: 'Claim',
    description: 'Structured assertion with Glicko-2 standing & feedback',
    renderHero: (ctx) => <ClaimHero {...ctx} />,
  });

  registerModality({
    id: 'document',
    label: 'Document',
    description: 'File composition & multi-edition convergence',
    renderHero: ({ entity }) => (
      <SheetCard title="Document Composition" subtitle="Byte-exact content-addressed file root">
        <p>{entity.ref.label}</p>
      </SheetCard>
    ),
  });

  registerModality({
    id: 'witness',
    label: 'Witness / Source',
    description: 'Testimony origin, trust tier & ingestion runs',
    renderHero: ({ entity }) => (
      <SheetCard title="Witness Trunk" subtitle="Source testimony provenance & run history">
        <p>{entity.ref.label}</p>
        <a href={`/admin/ingestion?source_id=${entity.ref.id}`}>
          <Button variant="secondary" size="sm">
            Inspect ingestion runs for this source
          </Button>
        </a>
      </SheetCard>
    ),
  });
}
