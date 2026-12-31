import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Compass, Layers, Orbit, Sparkles } from 'lucide-react';
import { defaultClient, searchApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, SheetCard, StateFrame } from '@laplace/ui';
import { EntityChip, GlomeCard } from '@laplace/substrate-controls';
import styles from './Pages.module.css';

interface HighwayDivision {
  division: string;
  slot_count?: number;
  slots?: number;
  description?: string;
}

interface RelationBand {
  band: number;
  name: string;
  consensus_rows?: number;
}

export function ExploreHubPage() {
  const navigate = useNavigate();
  const [focusQuery, setFocusQuery] = useState('dog');
  const [focusId, setFocusId] = useState('739118a25a01c0155d0689e390715dda');
  const [focusLabel, setFocusLabel] = useState('dog');

  const highway = useResource({
    key: 'explore:highway',
    read: (s) => searchApi.highway(undefined, 50, 0, { signal: s }),
  });

  const bands = useResource({
    key: 'explore:bands',
    read: (s) => defaultClient.getJson<{ bands?: RelationBand[] }>('/v1/query/bands', { signal: s }),
  });

  const hwStatus = useResource({
    key: 'explore:hw-status',
    read: (s) => defaultClient.getJson<{ registry_ready?: boolean; has_matching_mask?: boolean; pending_pairs?: number; pending_refreshes?: number }>('/v1/query/highway-status', { signal: s }),
  });

  async function jumpToSubject() {
    const clean = focusQuery.trim();
    if (!clean) return;
    if (/^[0-9a-f]{32}$/i.test(clean)) {
      setFocusId(clean.toLowerCase());
      setFocusLabel(clean.slice(0, 12));
      return;
    }
    const r = await searchApi.resolve(clean);
    if (r.id_hex) {
      setFocusId(r.id_hex.toLowerCase());
      setFocusLabel(r.label || clean);
    }
  }

  const divisions = ((highway.data as { divisions?: HighwayDivision[] } | null)?.divisions ?? []);
  const bandRows = bands.data?.bands ?? [];

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label="S3 Glome and Language Highway Explorer">
          <div className={styles.heroKicker}>
            <Orbit size={13} />
            <span>Plane 3 Form Geometry · S³ / B⁴ Glome &amp; Language Highway</span>
          </div>
          <h1 className={styles.heroTitle}>S³ Hypersphere Glome &amp; Cross-Lingual Highway Divisions</h1>
          <p className={styles.heroSub}>
            Explore 4D Super-Fibonacci codepoints and compositions inside B⁴, inspect highway ROM divisions (CILI, Wikidata, PropBank), and jump directly into any Modality Character Sheet.
          </p>
          <div className={styles.searchRow}>
            <div className={styles.searchInput}>
              <Input
                aria-label="Center Glome on entity"
                placeholder="Center 4D Glome on any word, codepoint, or 32-hex BLAKE3 ID…"
                value={focusQuery}
                onChange={(e) => setFocusQuery(e.target.value)}
                onKeyDown={(e) => { if (e.key === 'Enter') void jumpToSubject(); }}
              />
            </div>
            <Button variant="primary" onClick={() => void jumpToSubject()}>Focus in 4D Glome</Button>
            <Button variant="secondary" onClick={() => navigate(`/entity/${focusId}`)}>Open Character Sheet</Button>
          </div>
          <div className={styles.rowBar}>
            <Button size="sm" variant="ghost" onClick={() => { setFocusQuery('dog'); setFocusId('739118a25a01c0155d0689e390715dda'); setFocusLabel('dog'); }}>dog</Button>
            <Button size="sm" variant="ghost" onClick={() => { setFocusQuery('255'); void searchApi.resolve('255').then((r) => { if (r.id_hex) { setFocusId(r.id_hex.toLowerCase()); setFocusLabel('255'); } }); }}>255</Button>
            <Button size="sm" variant="ghost" onClick={() => { setFocusQuery('king'); void searchApi.resolve('king').then((r) => { if (r.id_hex) { setFocusId(r.id_hex.toLowerCase()); setFocusLabel('king'); } }); }}>king</Button>
            <Button size="sm" variant="ghost" onClick={() => { setFocusQuery('犬'); void searchApi.resolve('犬').then((r) => { if (r.id_hex) { setFocusId(r.id_hex.toLowerCase()); setFocusLabel('犬'); } }); }}>犬 (CJK)</Button>
          </div>
        </section>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard
          title={`4D Form Glome · ${focusLabel}`}
          subtitle="Interactive S³ / B⁴ projection — form neighbors never establish semantic meaning"
          icon={<Sparkles size={16} />}
          fullscreenable
        >
          <GlomeCard
            entityId={focusId}
            label={focusLabel}
            coord={null}
            onSelectEntity={(e) => navigate(`/entity/${e.id}`)}
          />
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard
          title="Language Highway ROM Divisions"
          subtitle="Compiled 64-bit highway bank slots & entity-mask accelerator state"
          icon={<Layers size={16} />}
        >
          {hwStatus.data && (
            <div className={styles.rowBar}>
              <Badge tone={hwStatus.data.registry_ready ? 'confirmed' : 'contested'}>
                Registry: {hwStatus.data.registry_ready ? 'ready' : 'unavailable'}
              </Badge>
              {hwStatus.data.pending_pairs != null && <Badge>{hwStatus.data.pending_pairs.toLocaleString()} pending pairs</Badge>}
            </div>
          )}
          <StateFrame status={highway.status} error={highway.error} emptyMessage="No highway divisions reported." onRetry={() => highway.reload()}>
            <DataGrid
              label="Highway ROM divisions"
              rows={divisions}
              rowKey={(d, i) => `${d.division}:${i}`}
              columns={[
                { key: 'division', label: 'Division', sortable: true, sortValue: (d) => d.division, render: (d) => <strong>{d.division}</strong> },
                { key: 'slots', label: 'ROM Slots', sortable: true, sortValue: (d) => d.slot_count ?? d.slots ?? 0, render: (d) => <code>{(d.slot_count ?? d.slots ?? 0).toLocaleString()}</code> },
                { key: 'desc', label: 'Scope', render: (d) => <span>{d.description ?? 'Canonical highway bank'}</span> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard
          title="Consensus Salience Bands (/v1/query/bands)"
          subtitle="Live relation-band volume across the substrate"
          icon={<Compass size={16} />}
        >
          <StateFrame status={bands.status} error={bands.error} emptyMessage="No salience bands reported." onRetry={() => bands.reload()}>
            <DataGrid
              label="Consensus salience bands"
              rows={bandRows}
              rowKey={(b) => String(b.band)}
              columns={[
                { key: 'band', label: 'Band', render: (b) => <Badge tone="accent">Band {b.band}</Badge> },
                { key: 'name', label: 'Name', render: (b) => <strong>{b.name}</strong> },
                { key: 'rows', label: 'Consensus Rows', sortable: true, sortValue: (b) => b.consensus_rows ?? 0, render: (b) => <code>{(b.consensus_rows ?? 0).toLocaleString()}</code> },
              ]}
            />
          </StateFrame>
          <div className={styles.rowBar}>
            <EntityChip entity={{ id: focusId, label: `Inspect ${focusLabel} Character Sheet` }} onSelect={(e) => navigate(`/entity/${e.id}`)} />
          </div>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
