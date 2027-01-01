import { useEffect, useState, type CSSProperties } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowUpRight, BookOpen, Compass, Image, Search, Sparkles } from 'lucide-react';
import { defaultClient, searchApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, Input, SheetCard, StateFrame } from '@laplace/ui';
import { EntityChip } from '@laplace/substrate-controls';
import { MODALITY_PORTALS } from './discoverPortals.js';
import styles from './Pages.module.css';

function isHumanReadableHighlight(subject: string, relation: string, object: string): boolean {
  if (!subject || !relation || !object) return false;
  if (subject.startsWith('[') || object.startsWith('[')) return false;
  return true;
}

export function DiscoverPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const query = params.get('q') ?? '';
  const [draft, setDraft] = useState(query);
  useEffect(() => setDraft(query), [query]);
  const requestedOffset = Number(params.get('offset'));
  const offset = Number.isSafeInteger(requestedOffset) && requestedOffset > 0 ? requestedOffset : 0;
  function setOffset(value: number) {
    const next = new URLSearchParams(params);
    if (value) next.set('offset', String(value));
    else next.delete('offset');
    setParams(next);
  }
  const [expandedMedia, setExpandedMedia] = useState(false);
  const [showAllBands, setShowAllBands] = useState(false);
  const [capacity, setCapacity] = useState(2048);
  const MAX_CAPACITY = 32768;
  useEffect(() => setCapacity(2048), [query]);
  const limit = 36;

  const browse = useResource({
    key: `discover:browse:${query}:${offset}:${limit}:${capacity}`,
    enabled: query.trim().length > 0,
    read: (signal) => searchApi.browse({ query, offset, limit, capacity }, { signal }),
    isEmpty: (d) => (d.hits?.length ?? 0) === 0,
    isPartial: (d) => Boolean(d.receipt?.candidate_truncated),
  });

  const mediaGallery = useResource({
    key: 'discover:media-gallery',
    enabled: query.trim().length === 0,
    read: (signal) => searchApi.mediaGallery(32, { signal }),
    isEmpty: (d) => (d.items?.length ?? 0) === 0,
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
    setDraft(clean ? term : '');
    if (/^[0-9a-f]{32}$/i.test(clean)) {
      navigate(`/entity/${clean.toLowerCase()}`);
      return;
    }
    const next = new URLSearchParams(params);
    next.delete('offset');
    if (clean) next.set('q', term);
    else next.delete('q');
    setParams(next);
  }

  const hits = browse.data?.hits ?? [];
  const allBands = leaders.data?.bands ?? [];
  const totalReturnedEdges = allBands.reduce(
    (acc, band) => acc + band.rows.filter((e) => isHumanReadableHighlight(e.subject, e.relation, e.object)).length,
    0,
  );
  const visibleBands = showAllBands ? allBands : allBands.slice(0, 6);
  const cleanHighlights = visibleBands.flatMap((band) => {
    const readable = band.rows.filter((e) => isHumanReadableHighlight(e.subject, e.relation, e.object));
    const shown = showAllBands ? readable : readable.slice(0, 3);
    return shown.map((edge) => ({ band: band.name, edge }));
  });
  const mediaItems = mediaGallery.data?.items ?? [];
  const visibleMedia = expandedMedia ? mediaItems : mediaItems.slice(0, 12);

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label="Search the Laplace substrate">
          <svg className={styles.heroGeometry} viewBox="0 0 360 240" fill="none" aria-hidden="true">
            <circle cx="290" cy="40" r="150" stroke="currentColor" strokeWidth="1" opacity="0.16" />
            <circle cx="290" cy="40" r="102" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" opacity="0.22" />
            <circle cx="290" cy="40" r="56" stroke="currentColor" strokeWidth="1" opacity="0.28" />
            <ellipse cx="290" cy="40" rx="150" ry="52" transform="rotate(-24 290 40)" stroke="currentColor" strokeWidth="1" opacity="0.18" />
          </svg>
          <div className={styles.heroKicker}>
            <Sparkles size={13} />
            <span>4-Plane Content-Addressed Merkle Substrate</span>
          </div>
          <h1 className={styles.heroTitle}>Explore every entity, proof, and modality on one hash space.</h1>
          <p className={styles.heroSub}>
            Open any word, concept, theorem, chess grandmaster, source file, or lossless <code>lp-image-v2</code> artwork as a live Modality Character Sheet.
          </p>
          <div className={styles.searchRow}>
            <div className={styles.searchInput}>
              <Input
                type="search"
                aria-label="Search substrate"
                placeholder="Search any word, concept, theorem, chess player, or 32-hex BLAKE3 ID…"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') runSearch(draft);
                }}
              />
            </div>
            <Button variant="primary" size="lg" icon={<Search size={16} />} onClick={() => runSearch(draft)}>
              Search
            </Button>
            {query && (
              <Button variant="ghost" size="lg" onClick={() => runSearch('')}>
                Clear
              </Button>
            )}
          </div>
          <div className={styles.quickRow}>
            <span className={styles.quickLabel}>Try:</span>
            <Button size="sm" variant="ghost" onClick={() => runSearch('dog')}>dog</Button>
            <Button size="sm" variant="ghost" onClick={() => runSearch('cumulonimbus')}>cumulonimbus</Button>
            <Button size="sm" variant="ghost" onClick={() => runSearch('photosynthesis')}>photosynthesis</Button>
            <Button size="sm" variant="ghost" onClick={() => runSearch('255')}>255</Button>
            {mediaItems[0] && (
              <Button size="sm" variant="ghost" onClick={() => navigate(`/entity/${mediaItems[0]!.id_hex}`)}>
                {mediaItems[0]!.label}
              </Button>
            )}
          </div>
        </section>
      </BentoCell>

      {query.trim() ? (
        <BentoCell span={12}>
          <SheetCard
            title={`Results for “${query}”`}
            subtitle="Open any result to inspect its 4-plane Modality Character Sheet"
            coverage={
              browse.data && !browse.busy && !browse.error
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
                offset > 0 ? 'No results at this offset. Return to the first page.' : browse.data?.receipt.candidate_truncated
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
            </StateFrame>
            <div className={styles.rowBar}>
              {offset > 0 && <Button size="sm" variant="ghost" onClick={() => setOffset(0)}>First page</Button>}
              <Button size="sm" variant="ghost" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>
                Previous
              </Button>
              <Button size="sm" variant="ghost" disabled={browse.busy || !!browse.error || hits.length < limit || offset + hits.length >= (browse.data?.receipt.matched_entities ?? 0)} onClick={() => setOffset(offset + limit)}>
                Next page
              </Button>
              {browse.data?.receipt.candidate_truncated && capacity < MAX_CAPACITY && (
                <Button size="sm" variant="secondary" disabled={browse.busy} onClick={() => setCapacity(Math.min(MAX_CAPACITY, capacity * 4))}>
                  Expand frontier ({Math.min(MAX_CAPACITY, capacity * 4).toLocaleString()} candidates)
                </Button>
              )}
              {browse.data?.receipt.candidate_truncated && capacity >= MAX_CAPACITY && (
                <Badge tone="contested">
                  Frontier ceiling ({MAX_CAPACITY.toLocaleString()} candidates) reached — corpus matches beyond this frontier are unexamined
                </Badge>
              )}
            </div>
          </SheetCard>
        </BentoCell>
      ) : (
        <>
          <BentoCell span={12}>
            <div className={styles.portalGrid} role="region" aria-label="Laplace products and modalities">
              {MODALITY_PORTALS.map((portal) => {
                const portalStyle = { '--portal-accent': portal.accentVar } as CSSProperties;
                const inner = (
                  <>
                    <div className={styles.portalTop}>
                      <span className={styles.portalIcon}>{portal.icon}</span>
                      <div className={styles.portalBadges}>
                        <Badge>{portal.badge}</Badge>
                        <ArrowUpRight size={15} className={styles.portalArrow} aria-hidden="true" />
                      </div>
                    </div>
                    <h2 className={styles.portalTitle}>{portal.title}</h2>
                    <p className={styles.portalDesc}>{portal.description}</p>
                  </>
                );
                return portal.external ? (
                  <a key={portal.title} href={portal.href} className={styles.portalCard} style={portalStyle}>
                    {inner}
                  </a>
                ) : (
                  <Link key={portal.title} to={portal.href} className={styles.portalCard} style={portalStyle}>
                    {inner}
                  </Link>
                );
              })}
            </div>
          </BentoCell>

          <BentoCell span={12}>
            <SheetCard
              title="Realized Media Gallery"
              subtitle="Preview from media witnesses. Assets with the same label keep their own identity."
              icon={<Image size={16} />}
              coverage={mediaGallery.data ? { loaded: visibleMedia.length, total: mediaItems.length, truncated: false, scope: 'assets in this preview' } : null}
            >
              <StateFrame
                status={mediaGallery.status}
                error={mediaGallery.error}
                emptyMessage="No realizable media entities discovered in this substrate yet."
                onRetry={() => mediaGallery.reload()}
              >
                <div className={styles.mediaGallery}>
                  {visibleMedia.map((item) => (
                    <Link key={item.id_hex} to={`/entity/${item.id_hex}`} className={styles.mediaTile}>
                      <div className={styles.mediaThumbWrap}>
                        <img
                          className={styles.mediaThumb}
                          src={defaultClient.mediaUrl(item.id_hex, { thumb: true })}
                          alt={item.label}
                          loading="lazy"
                        />
                        <span className={styles.mediaCodecPill}>{item.codec}</span>
                      </div>
                      <div className={styles.mediaFooter}>
                        <strong className={styles.mediaName} title={item.label}>
                          {item.label}
                        </strong>
                        <span className={styles.mediaDims}>
                          {item.width} × {item.height}
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>
                {mediaItems.length > 12 && (
                  <Button size="sm" onClick={() => setExpandedMedia(!expandedMedia)}>
                    {expandedMedia ? 'Show fewer assets' : `Show all ${mediaItems.length} preview assets`}
                  </Button>
                )}
              </StateFrame>
            </SheetCard>
          </BentoCell>

          <BentoCell span={7}>
            <SheetCard
              title="Attested Knowledge Highlights"
              subtitle="Verified consensus claims across active relation bands"
              icon={<Compass size={16} />}
              actions={
                allBands.length > 0 && totalReturnedEdges > cleanHighlights.length ? (
                  <Button size="sm" variant="ghost" onClick={() => setShowAllBands(true)}>
                    Show all returned ({totalReturnedEdges} across {allBands.length} bands)
                  </Button>
                ) : showAllBands && allBands.length > 0 ? (
                  <Button size="sm" variant="ghost" onClick={() => setShowAllBands(false)}>
                    Compact highlights
                  </Button>
                ) : undefined
              }
              coverage={
                allBands.length > 0
                  ? {
                      loaded: cleanHighlights.length,
                      total: totalReturnedEdges,
                      truncated: !showAllBands && cleanHighlights.length < totalReturnedEdges,
                      scope: `${visibleBands.length}/${allBands.length} top-ranked relation bands`,
                    }
                  : null
              }
            >
              <StateFrame status={leaders.status} error={leaders.error} onRetry={() => leaders.reload()}>
                <div className={styles.cardGrid}>
                  {cleanHighlights.map(({ band, edge }) => (
                    <Link
                      key={`${band}:${edge.subject_id}:${edge.object_id}`}
                      to={`/entity/${edge.subject_id.toLowerCase()}`}
                      className={styles.hitCard}
                    >
                      <strong className={styles.hitSubject}>{edge.subject}</strong>
                      <span className={styles.hitRelation}>
                        <span className={styles.hitRelLabel}>{edge.relation}</span> → {edge.object}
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
            <SheetCard title="Witnessed Corpora" subtitle={`${(sources.data?.sources?.length ?? 0).toLocaleString()} attested sources`} icon={<BookOpen size={16} />}>
              <StateFrame status={sources.status} error={sources.error} onRetry={() => sources.reload()}>
                <div className={styles.rowBar}>
                  {(sources.data?.sources ?? []).map((src, idx) => {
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
