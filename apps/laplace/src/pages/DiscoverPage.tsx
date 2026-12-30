import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { Compass, Image, Search } from 'lucide-react';
import { searchApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, Input, SheetCard, StateFrame } from '@laplace/ui';
import { EntityChip } from '@laplace/substrate-controls';
import styles from './Pages.module.css';

const QUICK_LAUNCHERS = [
  { label: 'Laplace Logo (PNG)', query: 'd71198076c31a8ab4061d0eccb8acbea' },
  { label: 'Mechanical Logo (PNG)', query: '3d2a77f211d582b811eaa09f1f5311a7' },
  { label: 'Title Bar (PNG)', query: '820595eb21a599b637e40da050287c4c' },
  { label: 'dog (Lexical · CILI)', query: 'dog' },
  { label: 'cumulonimbus', query: 'cumulonimbus' },
  { label: 'photosynthesis', query: 'photosynthesis' },
  { label: '255 (Shared Scalar)', query: '255' },
  { label: 'Magnus Carlsen', query: 'Carlsen' },
];

export function DiscoverPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const query = params.get('q') ?? '';
  const [draft, setDraft] = useState(query);
  const [offset, setOffset] = useState(0);
  const limit = 36;

  const browse = useResource({
    key: `discover:browse:${query}:${offset}:${limit}`,
    enabled: query.trim().length > 0,
    read: (signal) => searchApi.browse({ query: query.trim(), offset, limit, capacity: 2048 }, { signal }),
    isEmpty: (d) => (d.hits?.length ?? 0) === 0,
    isPartial: (d) => Boolean(d.receipt?.candidate_truncated),
  });

  const leaders = useResource({
    key: 'discover:leaders',
    enabled: query.trim().length === 0,
    read: (signal) => searchApi.homeLeaders({ signal }),
  });

  const sources = useResource({
    key: 'discover:catalog',
    enabled: query.trim().length === 0,
    read: (signal) => searchApi.catalog({ signal }),
  });

  function runSearch(term: string) {
    const clean = term.trim();
    setOffset(0);
    setDraft(clean);
    if (/^[0-9a-f]{32}$/i.test(clean)) {
      navigate(`/entity/${clean.toLowerCase()}`);
      return;
    }
    const next = new URLSearchParams(params);
    if (clean) next.set('q', clean);
    else next.delete('q');
    setParams(next);
  }

  const hits = browse.data?.hits ?? [];

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label="Discover substrate entities">
          <h1 className={styles.heroTitle}>Discover &amp; Modality Character Sheets</h1>
          <p className={styles.heroSub}>
            Search any word, concept, ingested logo, theorem, symbol, chess player, or 32-hex BLAKE3 address.
            Every result opens a full-width, 4-plane Character Sheet.
          </p>
          <div className={styles.searchRow}>
            <div className={styles.searchInput}>
              <Input
                type="search"
                aria-label="Search substrate"
                placeholder="Search dog, cumulonimbus, Laplace_Logo.png, 255, or a 32-hex entity ID…"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') runSearch(draft);
                }}
              />
            </div>
            <Button variant="primary" icon={<Search size={15} />} onClick={() => runSearch(draft)}>
              Search
            </Button>
            {query && (
              <Button variant="ghost" onClick={() => runSearch('')}>
                Clear
              </Button>
            )}
          </div>
          <div className={styles.rowBar}>
            {QUICK_LAUNCHERS.map((q) => (
              <Button key={q.query} size="sm" variant="secondary" onClick={() => runSearch(q.query)}>
                {q.label}
              </Button>
            ))}
          </div>
        </section>
      </BentoCell>

      {query.trim() ? (
        <BentoCell span={12}>
          <SheetCard
            title={`Results for “${query}”`}
            subtitle="Click any card to open its full Modality Character Sheet"
            coverage={
              browse.data
                ? {
                    loaded: hits.length,
                    total: browse.data.receipt.candidate_truncated ? null : browse.data.receipt.matched_entities,
                    truncated: Boolean(browse.data.receipt.candidate_truncated),
                    truncationReason: browse.data.receipt.candidate_truncated ? 'candidate_budget' : null,
                    scope: `${browse.data.receipt.matched_entities.toLocaleString()} reached`,
                  }
                : null
            }
          >
            <StateFrame
              status={browse.status}
              error={browse.error}
              emptyMessage={
                browse.data?.receipt.candidate_truncated
                  ? 'No matches in the examined frontier. Try refining the query.'
                  : `No witnessed entities matched “${query}”.`
              }
              onRetry={() => browse.reload()}
              onCancel={() => browse.cancel()}
            >
              <div className={styles.cardGrid}>
                {hits.map((hit) => (
                  <Link key={hit.id_hex} to={`/entity/${hit.id_hex.toLowerCase()}`} className={styles.hitCard}>
                    <strong>{hit.label || hit.id_hex}</strong>
                    <div className={styles.hitMeta}>
                      {hit.type && <Badge tone="accent">{hit.type}</Badge>}
                      {hit.tier != null && <Badge>Tier {hit.tier}</Badge>}
                      {hit.evidence_count != null && <Badge>{hit.evidence_count.toLocaleString()} evidence</Badge>}
                      {(hit.matched_by ?? []).slice(0, 2).map((m) => (
                        <Badge key={m}>{m}</Badge>
                      ))}
                    </div>
                  </Link>
                ))}
              </div>
              <div className={styles.rowBar}>
                <Button size="sm" variant="ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>
                  Previous
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  disabled={hits.length < limit}
                  onClick={() => setOffset(offset + limit)}
                >
                  Next page
                </Button>
              </div>
            </StateFrame>
          </SheetCard>
        </BentoCell>
      ) : (
        <>
          <BentoCell span={7}>
            <SheetCard title="Sampled Consensus Highlights" subtitle="Jump straight into verified Character Sheets" icon={<Compass size={16} />}>
              <StateFrame status={leaders.status} error={leaders.error} onRetry={() => leaders.reload()}>
                <div className={styles.cardGrid}>
                  {(leaders.data?.bands ?? []).slice(0, 6).flatMap((band) =>
                    band.rows.slice(0, 3).map((edge) => (
                      <Link
                        key={`${band.id}:${edge.subject_id}:${edge.object_id}`}
                        to={`/entity/${edge.subject_id.toLowerCase()}`}
                        className={styles.hitCard}
                      >
                        <strong>{edge.subject}</strong>
                        <span className={styles.hitMeta}>
                          {edge.relation} → {edge.object}
                        </span>
                        <div className={styles.hitMeta}>
                          <Badge tone="accent">{band.name}</Badge>
                          {edge.witnesses != null && <Badge tone="confirmed">{edge.witnesses} witnesses</Badge>}
                        </div>
                      </Link>
                    )),
                  )}
                </div>
              </StateFrame>
            </SheetCard>
          </BentoCell>

          <BentoCell span={5}>
            <SheetCard title="Witnessed Sources & Media" subtitle="Ingested corpora powering this substrate" icon={<Image size={16} />}>
              <StateFrame status={sources.status} error={sources.error} onRetry={() => sources.reload()}>
                <div className={styles.rowBar}>
                  {(sources.data?.sources ?? []).slice(0, 28).map((src, idx) => {
                    const label = src.name || src.key || src.source_slug || 'Source';
                    const kind = src.category || src.layer || src.stage;
                    return src.id_hex || src.source_id ? (
                      <EntityChip
                        key={src.id_hex ?? src.source_id ?? idx}
                        entity={{
                          id: (src.id_hex ?? src.source_id)!,
                          label,
                          kind,
                        }}
                        onSelect={(e) => navigate(`/entity/${e.id}`)}
                      />
                    ) : (
                      <Badge key={idx}>{label}</Badge>
                    );
                  })}
                </div>
              </StateFrame>
            </SheetCard>
          </BentoCell>
        </>
      )}
    </BentoGrid>
  );
}
