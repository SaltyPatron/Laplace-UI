import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { BookOpen, Code2, Compass, Crown, Gamepad2, Image, Search, Sigma } from 'lucide-react';
import { defaultClient, searchApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, Input, SheetCard, StateFrame } from '@laplace/ui';
import { EntityChip } from '@laplace/substrate-controls';
import styles from './Pages.module.css';

const MEDIA_SHOWCASE = [
  { id: 'd71198076c31a8ab4061d0eccb8acbea', title: 'Laplace Logo', spec: '1448×1086 · lp-image-v1' },
  { id: '3d2a77f211d582b811eaa09f1f5311a7', title: 'Mechanical Logo', spec: '1448×1086 · 4ch RGBA' },
  { id: '820595eb21a599b637e40da050287c4c', title: 'Title Bar', spec: '2172×724 · lp-image-v1' },
  { id: 'df82eac1b7691ff75baf19fb270cd63e', title: 'Atom Tier', spec: '1672×941 · Tier Art' },
  { id: '388ea168db53e52dd62d3884b7bb9604', title: 'Transformer Tier', spec: '1672×941 · Tier Art' },
  { id: 'fc5bf9eb284cb2097591e41d919778e5', title: 'Foundry Tier', spec: '1672×941 · Tier Art' },
];

const MODALITY_PORTALS = [
  {
    title: 'Laplace Chess',
    badge: 'Product',
    description: 'World FIDE GM/IM leaderboards, 26,191 recorded players, SAN board replay, Play vs Laplace, and Syzygy.',
    href: '/chess',
    external: true,
    icon: <Crown size={17} />,
  },
  {
    title: 'Lexicon & Languages',
    badge: 'CILI · WordNet',
    description: 'Cross-lingual synsets, attested definitions, taxonomy trees, and Universal Dependencies grammar.',
    href: '/?q=dog',
    external: false,
    icon: <BookOpen size={17} />,
  },
  {
    title: 'Visual & Media Codec',
    badge: 'lp-image-v1',
    description: 'Lossless pixel/channel Merkle DAGs realized on demand from PostgreSQL — zero raw BLOB columns.',
    href: '/entity/d71198076c31a8ab4061d0eccb8acbea',
    external: false,
    icon: <Image size={17} />,
  },
  {
    title: 'Mathematics & Scalars',
    badge: 'OEIS · Mathlib4',
    description: 'Shared numeric entities (`255`), theorems, integer sequences, and formal proofs on one hash space.',
    href: '/?q=255',
    external: false,
    icon: <Sigma size={17} />,
  },
  {
    title: 'Arena & Tournaments',
    badge: 'Product',
    description: 'Graphle, Highway Race, Provenance Detective, Craft (COMBINE), Blind Matchup, and hosted brackets.',
    href: '/arena',
    external: true,
    icon: <Gamepad2 size={17} />,
  },
  {
    title: 'Developers & Proofs',
    badge: 'Product',
    description: 'Interactive Merkle storage proofs, 302 native SQL/MCP/HTTP operations, OpenAPI, and API keys.',
    href: '/developers',
    external: true,
    icon: <Code2 size={17} />,
  },
];

function isHumanReadableHighlight(subject: string, relation: string, object: string): boolean {
  if (!subject || !object) return false;
  if (subject.startsWith('[') || object.startsWith('[')) return false;
  if (/cldr|word_relations|meronym\.n|holonym\.n/i.test(`${subject} ${relation} ${object}`)) return false;
  return true;
}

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
  const cleanHighlights = (leaders.data?.bands ?? [])
    .flatMap((band) =>
      band.rows
        .filter((e) => isHumanReadableHighlight(e.subject, e.relation, e.object))
        .slice(0, 3)
        .map((edge) => ({ band: band.name, edge })),
    )
    .slice(0, 9);

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label="Search the Laplace substrate">
          <h1 className={styles.heroTitle}>Laplace Substrate</h1>
          <p className={styles.heroSub}>
            One content-addressed Merkle DAG powering Lexicons, Chess, Visual Media, Mathematics, Code, and Grounded Intelligence.
          </p>
          <div className={styles.searchRow}>
            <div className={styles.searchInput}>
              <Input
                type="search"
                aria-label="Search substrate"
                placeholder="Search any word, concept, theorem, chess player, or paste a 32-hex BLAKE3 ID…"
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
            <Button size="sm" variant="secondary" onClick={() => runSearch('dog')}>dog</Button>
            <Button size="sm" variant="secondary" onClick={() => runSearch('cumulonimbus')}>cumulonimbus</Button>
            <Button size="sm" variant="secondary" onClick={() => runSearch('photosynthesis')}>photosynthesis</Button>
            <Button size="sm" variant="secondary" onClick={() => runSearch('255')}>255</Button>
            <Button size="sm" variant="secondary" onClick={() => navigate('/entity/d71198076c31a8ab4061d0eccb8acbea')}>
              Laplace Logo (PNG)
            </Button>
          </div>
        </section>
      </BentoCell>

      {query.trim() ? (
        <BentoCell span={12}>
          <SheetCard
            title={`Results for “${query}”`}
            subtitle="Open any result to inspect its 4-plane Modality Character Sheet"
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
                    </div>
                  </Link>
                ))}
              </div>
              <div className={styles.rowBar}>
                <Button size="sm" variant="ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>
                  Previous
                </Button>
                <Button size="sm" variant="ghost" disabled={hits.length < limit} onClick={() => setOffset(offset + limit)}>
                  Next page
                </Button>
              </div>
            </StateFrame>
          </SheetCard>
        </BentoCell>
      ) : (
        <>
          <BentoCell span={12}>
            <div className={styles.portalGrid} role="region" aria-label="Laplace products and modalities">
              {MODALITY_PORTALS.map((portal) =>
                portal.external ? (
                  <a key={portal.title} href={portal.href} className={styles.portalCard}>
                    <div className={styles.portalHead}>
                      <span className={styles.rowBar}>
                        {portal.icon}
                        <span>{portal.title}</span>
                      </span>
                      <Badge tone="accent">{portal.badge}</Badge>
                    </div>
                    <p className={styles.portalDesc}>{portal.description}</p>
                  </a>
                ) : (
                  <Link key={portal.title} to={portal.href} className={styles.portalCard}>
                    <div className={styles.portalHead}>
                      <span className={styles.rowBar}>
                        {portal.icon}
                        <span>{portal.title}</span>
                      </span>
                      <Badge tone="structural">{portal.badge}</Badge>
                    </div>
                    <p className={styles.portalDesc}>{portal.description}</p>
                  </Link>
                ),
              )}
            </div>
          </BentoCell>

          <BentoCell span={12}>
            <SheetCard
              title="Realized Media Gallery"
              subtitle="Ingested Laplace artwork reconstructed live from PostgreSQL Merkle DAG paths — click any piece to open its Character Sheet"
              icon={<Image size={16} />}
            >
              <div className={styles.mediaGallery}>
                {MEDIA_SHOWCASE.map((item) => (
                  <Link key={item.id} to={`/entity/${item.id}`} className={styles.mediaTile}>
                    <div className={styles.mediaThumbWrap}>
                      <img
                        className={styles.mediaThumb}
                        src={defaultClient.mediaUrl(item.id)}
                        alt={item.title}
                        loading="lazy"
                      />
                    </div>
                    <strong>{item.title}</strong>
                    <span className={styles.hitMeta}>{item.spec}</span>
                  </Link>
                ))}
              </div>
            </SheetCard>
          </BentoCell>

          <BentoCell span={7}>
            <SheetCard title="Attested Knowledge Highlights" subtitle="Verified consensus claims across active witnesses" icon={<Compass size={16} />}>
              <StateFrame status={leaders.status} error={leaders.error} onRetry={() => leaders.reload()}>
                <div className={styles.cardGrid}>
                  {cleanHighlights.map(({ band, edge }) => (
                    <Link
                      key={`${band}:${edge.subject_id}:${edge.object_id}`}
                      to={`/entity/${edge.subject_id.toLowerCase()}`}
                      className={styles.hitCard}
                    >
                      <strong>{edge.subject}</strong>
                      <span className={styles.hitMeta}>
                        {edge.relation} → {edge.object}
                      </span>
                      <div className={styles.hitMeta}>
                        <Badge tone="accent">{band}</Badge>
                        {edge.witnesses != null && <Badge tone="confirmed">{edge.witnesses} witnesses</Badge>}
                      </div>
                    </Link>
                  ))}
                </div>
              </StateFrame>
            </SheetCard>
          </BentoCell>

          <BentoCell span={5}>
            <SheetCard title="Witnessed Corpora" subtitle="Click any witness to open its provenance sheet" icon={<BookOpen size={16} />}>
              <StateFrame status={sources.status} error={sources.error} onRetry={() => sources.reload()}>
                <div className={styles.rowBar}>
                  {(sources.data?.sources ?? []).slice(0, 28).map((src, idx) => {
                    const label = src.name || src.key || src.source_slug || 'Source';
                    const kind = src.category || src.layer || src.stage;
                    return src.id_hex || src.source_id ? (
                      <EntityChip
                        key={src.id_hex ?? src.source_id ?? idx}
                        entity={{ id: (src.id_hex ?? src.source_id)!, label, kind }}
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
