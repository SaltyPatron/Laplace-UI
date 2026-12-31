import { useState, type CSSProperties } from 'react';
import { chessApi, entityApi, useResource, type ChessRecord } from '@laplace/sdk';
import { Badge, Button, SheetCard, StateFrame } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';
import { ChessBoard } from '../visuals/ChessBoard.js';
import type { ModalityRenderContext } from '../registry/modalityRegistry.js';
import styles from './ModalityHeroes.module.css';

function barVar(pct: number): CSSProperties {
  return { '--lp-bar-w': `${pct}%` } as CSSProperties;
}

function WdlBar({ label, rec }: { label: string; rec?: ChessRecord | null }) {
  if (!rec || rec.games <= 0) return null;
  const total = rec.wins + rec.draws + rec.losses || 1;
  const wPct = (rec.wins / total) * 100;
  const dPct = (rec.draws / total) * 100;
  const lPct = (rec.losses / total) * 100;
  const score = ((rec.wins + 0.5 * rec.draws) / total) * 100;
  return (
    <div className={styles.wdlRow}>
      <span>{label}</span>
      <div className={styles.wdlTrack} title={`W ${rec.wins} / D ${rec.draws} / L ${rec.losses}`}>
        <div className={styles.wdlWin} style={barVar(wPct)} />
        <div className={styles.wdlDraw} style={barVar(dPct)} />
        <div className={styles.wdlLoss} style={barVar(lPct)} />
      </div>
      <span className={styles.mono}>
        {score.toFixed(1)}% ({rec.wins}–{rec.draws}–{rec.losses})
      </span>
    </div>
  );
}

export function ChessPlayerHero({ entity }: ModalityRenderContext) {
  const name = entity.ref.label;
  const player = useResource({
    key: `chess-player-hero:${name}`,
    enabled: Boolean(name),
    read: (signal) => chessApi.player(name, 8, 0, { signal }),
  });

  const d = player.data;
  const fide = d?.fide;

  return (
    <SheetCard
      title="Chess Player Dossier"
      subtitle={
        fide
          ? `${fide.title ? `${fide.title} ` : ''}${fide.name || name}${fide.federation ? ` · ${fide.federation}` : ''} · FIDE #${fide.id}`
          : 'Live FIDE profile, color splits, linked accounts & recent recorded games'
      }
      actions={
        <a href={`/chess/players/${encodeURIComponent(name)}`}>
          <Button variant="primary" size="sm">
            Full Career Sheet
          </Button>
        </a>
      }
    >
      <StateFrame
        status={player.status}
        error={player.error}
        loadingLabel={`Loading player record for ${name}…`}
        onRetry={() => player.reload()}
      >
        {d && (
          <div className={styles.stack}>
            <div className={styles.chipRow}>
              {fide?.title && <Badge tone="accent">{fide.title}</Badge>}
              {fide?.federation && <Badge tone="structural">{fide.federation}</Badge>}
              {fide?.standard != null && <Badge tone="confirmed">Classical {fide.standard}</Badge>}
              {fide?.rapid != null && <Badge>Rapid {fide.rapid}</Badge>}
              {fide?.blitz != null && <Badge>Blitz {fide.blitz}</Badge>}
              {d.peak_rating != null && <Badge tone="accent">Peak {d.peak_rating}</Badge>}
              <Badge>{d.overall.games.toLocaleString()} recorded games</Badge>
            </div>

            <div className={styles.wdlWrap}>
              <WdlBar label="Overall" rec={d.overall} />
              <WdlBar label="White" rec={d.as_white} />
              <WdlBar label="Black" rec={d.as_black} />
            </div>

            {(d.aliases?.length ?? 0) > 0 && (
              <div>
                <h4 className={styles.sectionTitle}>Linked Accounts ({d.aliases!.length})</h4>
                <div className={styles.chipRow}>
                  {d.aliases!.map((a, idx) => (
                    <Badge key={idx} tone="structural">
                      {a.kind}: {a.handle || a.name}
                      {a.games != null ? ` (${a.games.toLocaleString()})` : ''}
                    </Badge>
                  ))}
                </div>
              </div>
            )}

            <div className={styles.dualGrid}>
              {(d.opponents?.length ?? 0) > 0 && (
                <div className={styles.subPanel}>
                  <h4 className={styles.sectionTitle}>
                    Top Opponents ({d.opponents_total?.toLocaleString() ?? d.opponents!.length})
                  </h4>
                  <ul className={styles.list}>
                    {d.opponents!.slice(0, 6).map((op) => (
                      <li key={op.name} className={styles.listItem}>
                        <a href={`/chess/players/${encodeURIComponent(op.name)}`}>{op.name}</a>
                        <span className={styles.mono}>
                          {op.games}g ({op.wins}–{op.draws}–{op.losses})
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {(d.games?.length ?? 0) > 0 && (
                <div className={styles.subPanel}>
                  <h4 className={styles.sectionTitle}>Recent Recorded Games</h4>
                  <ul className={styles.list}>
                    {d.games.slice(0, 6).map((g) => (
                      <li key={g.id} className={styles.listItem}>
                        <a href={`/chess/games/${g.id}`}>
                          {g.white || '?'} vs {g.black || '?'}
                        </a>
                        <div className={styles.chipRow}>
                          {g.eco && <Badge tone="accent">{g.eco}</Badge>}
                          <Badge>{g.result || '*'}</Badge>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </div>
        )}
      </StateFrame>
    </SheetCard>
  );
}

export function ChessGameHero({ entity }: ModalityRenderContext) {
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
        <div className={styles.chipRow}>
          <Button size="sm" variant="ghost" onClick={() => setFlipped((v) => !v)}>
            Flip board
          </Button>
          <a href={`/chess/games/${entity.ref.id}`}>
            <Button size="sm" variant="primary">
              Full Game Audit
            </Button>
          </a>
        </div>
      }
    >
      <StateFrame status={game.status} error={game.error} onRetry={() => game.reload()}>
        <div className={styles.stack}>
          {game.data && (
            <div className={styles.chipRow}>
              {game.data.white && (
                <a href={`/chess/players/${encodeURIComponent(game.data.white)}`}>
                  <Badge tone="accent">White: {game.data.white}</Badge>
                </a>
              )}
              {game.data.black && (
                <a href={`/chess/players/${encodeURIComponent(game.data.black)}`}>
                  <Badge>Black: {game.data.black}</Badge>
                </a>
              )}
              {game.data.eco && <Badge tone="structural">ECO {game.data.eco}</Badge>}
              {game.data.event && <Badge>{game.data.event}</Badge>}
              {game.data.date && <Badge>{game.data.date}</Badge>}
            </div>
          )}
          <ChessBoard fen={fen} flipped={flipped} />
          <div className={styles.chipRow}>
            <Button size="sm" variant="secondary" disabled={ply <= 0} onClick={() => setPly(0)}>
              Start
            </Button>
            <Button size="sm" variant="secondary" disabled={ply <= 0} onClick={() => setPly((p) => Math.max(0, p - 1))}>
              Prev
            </Button>
            <Badge>
              Ply {ply}/{plies.length}
            </Badge>
            <Button
              size="sm"
              variant="secondary"
              disabled={ply >= plies.length - 1}
              onClick={() => setPly((p) => Math.min(plies.length - 1, p + 1))}
            >
              Next
            </Button>
            <Button
              size="sm"
              variant="secondary"
              disabled={ply >= plies.length - 1}
              onClick={() => setPly(Math.max(0, plies.length - 1))}
            >
              End
            </Button>
          </div>
        </div>
      </StateFrame>
    </SheetCard>
  );
}

export function UnicodeHero({ entity, onSelectEntity }: ModalityRenderContext) {
  const id = entity.ref.id;
  const label = entity.ref.label || '';
  const cp = label ? label.codePointAt(0) : undefined;
  const hex = cp != null ? `U+${cp.toString(16).toUpperCase().padStart(4, '0')}` : 'Tier 0';
  const utf8Hex = label
    ? [...new TextEncoder().encode(label)].map((b) => b.toString(16).toUpperCase().padStart(2, '0')).join(' ')
    : '—';

  const neighbors = useResource({
    key: `unicode-neighbors:${id}`,
    read: (signal) => entityApi.fetchNeighbors(id, 16, { signal }),
  });

  const words = useResource({
    key: `unicode-words:${id}`,
    read: (signal) => entityApi.fetchContainers(id, { limit: 18 }, { signal }),
  });

  const structural = neighbors.data?.neighbors?.structural ?? [];
  const containers = words.data?.containers ?? [];

  return (
    <SheetCard title={`Unicode Specimen · ${hex}`} subtitle="Tier-0 S³ Super-Fibonacci atom in DUCET order">
      <div className={styles.stack}>
        <div className={styles.specimenRow}>
          <div className={styles.specimenGlyph} aria-label="Glyph specimen">
            {label || '∅'}
          </div>
          <div className={styles.specimenMeta}>
            <div className={styles.chipRow}>
              <Badge tone="accent">{hex}</Badge>
              {cp != null && <Badge>Dec {cp}</Badge>}
              <Badge tone="structural">UTF-8 {utf8Hex}</Badge>
            </div>
            {entity.coord && (
              <span className={styles.mono}>
                S³ ({entity.coord.map((v) => v.toFixed(4)).join(', ')})
              </span>
            )}
            {entity.hilbert && <span className={styles.mono}>Hilbert {entity.hilbert}</span>}
          </div>
        </div>

        {structural.length > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>
              S³ Local Form Neighborhood ({structural.length} nearest — form ≠ meaning)
            </h4>
            <div className={styles.chipRow}>
              {structural.map((n, i) =>
                n.neighbor_id_hex ? (
                  <EntityChip
                    key={`${n.neighbor_id_hex}:${i}`}
                    entity={{
                      id: n.neighbor_id_hex.toLowerCase(),
                      label: `${n.neighbor}${n.geodesic != null ? ` (${n.geodesic.toFixed(3)})` : ''}`,
                    }}
                    onSelect={onSelectEntity}
                  />
                ) : (
                  <Badge key={i}>{n.neighbor}</Badge>
                ),
              )}
            </div>
          </div>
        )}

        {containers.length > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>
              Compositions Built From This Atom ({words.data?.total?.toLocaleString() ?? containers.length})
            </h4>
            <div className={styles.chipRow}>
              {containers.map((c, i) => (
                <EntityChip
                  key={`${c.container_id_hex}:${i}`}
                  entity={{
                    id: c.container_id_hex,
                    label: c.container_label || c.container_id_hex.slice(0, 10),
                  }}
                  onSelect={onSelectEntity}
                />
              ))}
            </div>
          </div>
        )}
      </div>
    </SheetCard>
  );
}
