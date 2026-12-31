import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Database, RefreshCw, Trophy } from 'lucide-react';
import { defaultClient, useResource } from '@laplace/sdk';
import { Badge, BentoCell, Button, DataGrid, Input, Select, SheetCard, StateFrame } from '@laplace/ui';
import { EntityChip } from '@laplace/substrate-controls';
import styles from './Pages.module.css';

interface SourceRow {
  key?: string;
  source_slug?: string;
  id_hex?: string;
  record_id_hex?: string;
  stage?: string | null;
  layer?: string | null;
  role?: string | null;
  witness_kind?: string | null;
  evidence?: number | null;
  sub_witness_count?: number | null;
}

interface LeaderboardRow {
  subject_id?: string;
  subject?: string;
  relation?: string;
  object_id?: string;
  object?: string;
  entity_id_hex?: string;
  label?: string;
  eff_mu?: number | null;
  rating?: number | null;
  witnesses?: number | null;
  matches?: number | null;
}

export function ExploreCatalogPanel() {
  const navigate = useNavigate();
  const [scope, setScope] = useState<'corpus' | 'adhoc' | 'system' | 'all'>('corpus');
  const [filter, setFilter] = useState('');
  const [sort, setSort] = useState<'standing' | 'rating' | 'matches'>('standing');
  const [offset, setOffset] = useState(0);
  const limit = 25;

  const catalog = useResource({
    key: 'explore:catalog-full',
    read: (s) => defaultClient.getJson<{
      counts?: { metric: string; value: number | null }[];
      consensus?: { avgWitnesses?: number | null };
      multi_match_claim_count?: number | null;
      sources?: SourceRow[];
    }>('/v1/explore/catalog', { signal: s }),
  });

  const board = useResource({
    key: `explore:leaderboard:${sort}:${offset}`,
    read: (s) =>
      defaultClient.getJson<{ rows?: LeaderboardRow[]; items?: LeaderboardRow[]; total?: number | null; has_more?: boolean }>(
        `/v1/explore/leaderboard?sort=${sort}&offset=${offset}&limit=${limit}`,
        { signal: s },
      ),
  });

  const allSources = catalog.data?.sources ?? [];
  const filteredSources = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return allSources.filter((s) => {
      if (scope !== 'all' && s.witness_kind && s.witness_kind !== scope) return false;
      if (!q) return true;
      return `${s.key ?? ''} ${s.source_slug ?? ''} ${s.stage ?? ''} ${s.layer ?? ''} ${s.role ?? ''}`.toLowerCase().includes(q);
    });
  }, [allSources, scope, filter]);

  const counts = catalog.data?.counts ?? [];
  const boardRows = board.data?.rows ?? board.data?.items ?? [];

  return (
    <>
      <BentoCell span={12}>
        <SheetCard
          title={`Substrate Source Catalogue (${filteredSources.length} of ${allSources.length})`}
          subtitle="4-table substrate inventory and registered witnesses grouped by corpus, ad-hoc, and system scope"
          icon={<Database size={16} />}
          actions={
            <Button size="sm" variant="ghost" icon={<RefreshCw size={12} />} onClick={() => catalog.reload()}>
              Reload
            </Button>
          }
        >
          <div className={styles.stack}>
            {counts.length > 0 && (
              <div className={styles.rowBar}>
                {counts.slice(0, 6).map((c) => (
                  <Badge key={c.metric} tone="accent">
                    {c.metric.replaceAll('_', ' ')}: {c.value != null ? Number(c.value).toLocaleString() : '—'}
                  </Badge>
                ))}
                {catalog.data?.consensus?.avgWitnesses != null && (
                  <Badge tone="confirmed">Avg matches/claim: {Number(catalog.data.consensus.avgWitnesses).toFixed(2)}</Badge>
                )}
              </div>
            )}
            <div className={styles.rowBar}>
              <Select aria-label="Witness scope" value={scope} onChange={(e) => setScope(e.target.value as typeof scope)}>
                <option value="corpus">Corpus sources</option>
                <option value="adhoc">Ad-hoc / unmapped</option>
                <option value="system">System &amp; session</option>
                <option value="all">All registrations</option>
              </Select>
              <Input type="search" aria-label="Filter sources" placeholder="Filter by source, stage, layer, role…" value={filter} onChange={(e) => setFilter(e.target.value)} />
            </div>
            <StateFrame status={catalog.status} error={catalog.error} emptyMessage="No source registrations matched." onRetry={() => catalog.reload()}>
              <DataGrid
                label="Substrate source catalogue"
                rows={filteredSources}
                rowKey={(s, i) => `${s.record_id_hex ?? s.id_hex ?? s.key ?? i}:${i}`}
                coverage={{ loaded: filteredSources.length, total: allSources.length, truncated: false, scope }}
                columns={[
                  {
                    key: 'name',
                    label: 'Source / Witness',
                    sortable: true,
                    sortValue: (s) => s.key ?? '',
                    render: (s) =>
                      s.id_hex && /^[0-9a-f]{32}$/i.test(s.id_hex) ? (
                        <EntityChip entity={{ id: s.id_hex, label: s.key || s.source_slug || s.id_hex.slice(0, 12) }} onSelect={(e) => navigate(`/entity/${e.id}`)} />
                      ) : (
                        <strong>{s.key || s.source_slug || '—'}</strong>
                      ),
                  },
                  { key: 'stage', label: 'Stage', render: (s) => <Badge>{s.stage ?? '—'}</Badge> },
                  { key: 'role', label: 'Layer / Role', render: (s) => <span>{s.role ?? s.layer ?? '—'}</span> },
                  {
                    key: 'ev',
                    label: 'Assertions (approx)',
                    sortable: true,
                    sortValue: (s) => s.evidence ?? 0,
                    render: (s) => <code>{s.evidence != null ? `~${s.evidence.toLocaleString()}` : '0'}</code>,
                  },
                ]}
              />
            </StateFrame>
          </div>
        </SheetCard>
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard
          title="Global Consensus Leaderboard"
          subtitle="Top substrate standings ranked by Glicko-2 conservative standing, rating, or witness matches"
          icon={<Trophy size={16} />}
          actions={
            <Select aria-label="Leaderboard sort" value={sort} onChange={(e) => { setSort(e.target.value as typeof sort); setOffset(0); }}>
              <option value="standing">Sort: Standing</option>
              <option value="rating">Sort: Rating (μ)</option>
              <option value="matches">Sort: Matches</option>
            </Select>
          }
        >
          <StateFrame status={board.status} error={board.error} emptyMessage="No leaderboard rows returned." onRetry={() => board.reload()}>
            <DataGrid
              label="Global consensus leaderboard"
              rows={boardRows}
              rowKey={(r, i) => `${r.subject_id ?? r.entity_id_hex ?? i}:${i}`}
              columns={[
                {
                  key: 'subj',
                  label: 'Subject',
                  render: (r) => {
                    const id = r.subject_id ?? r.entity_id_hex ?? '';
                    const lbl = r.subject ?? r.label ?? id.slice(0, 12);
                    return /^[0-9a-f]{32}$/i.test(id) ? (
                      <EntityChip entity={{ id, label: lbl }} onSelect={(e) => navigate(`/entity/${e.id}`)} />
                    ) : (
                      <strong>{lbl}</strong>
                    );
                  },
                },
                { key: 'rel', label: 'Relation', render: (r) => <Badge tone="accent">{r.relation ?? 'standing'}</Badge> },
                {
                  key: 'obj',
                  label: 'Object',
                  render: (r) =>
                    r.object_id && /^[0-9a-f]{32}$/i.test(r.object_id) ? (
                      <EntityChip entity={{ id: r.object_id, label: r.object ?? r.object_id.slice(0, 12) }} onSelect={(e) => navigate(`/entity/${e.id}`)} />
                    ) : (
                      <span>{r.object ?? '—'}</span>
                    ),
                },
                { key: 'mu', label: 'Standing', render: (r) => <code>{Math.round(r.eff_mu ?? r.rating ?? 0)}</code> },
                { key: 'wit', label: 'Witnesses / Matches', render: (r) => <code>{(r.witnesses ?? r.matches ?? 0).toLocaleString()}</code> },
              ]}
            />
            <div className={styles.rowBar}>
              <Button size="sm" variant="secondary" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - limit))}>
                Previous
              </Button>
              <Badge>Rows {offset + 1}–{offset + boardRows.length}</Badge>
              <Button size="sm" variant="secondary" disabled={boardRows.length < limit && !board.data?.has_more} onClick={() => setOffset(offset + limit)}>
                Next
              </Button>
            </div>
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </>
  );
}
