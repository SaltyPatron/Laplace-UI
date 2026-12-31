import { useNavigate } from 'react-router-dom';
import { ArrowLeft, Layers } from 'lucide-react';
import { defaultClient, searchApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, Button, DataGrid, SheetCard, StateFrame } from '@laplace/ui';
import { EntityChip } from '@laplace/substrate-controls';
import styles from './Pages.module.css';

interface HighwayDivision {
  division: string;
  slot_count?: number;
  slots?: number;
  description?: string;
}

export function ExploreHighwayPanel({
  activeDivision,
  divOffset,
  onOpenDivision,
  onClearDivision,
}: {
  activeDivision: string | null;
  divOffset: number;
  onOpenDivision: (div: string, offset?: number) => void;
  onClearDivision: () => void;
}) {
  const navigate = useNavigate();
  const pageSize = 30;

  const highway = useResource({
    key: 'explore:highway',
    read: (s) => searchApi.highway(undefined, 50, 0, { signal: s }),
  });

  const divisionRoster = useResource({
    key: `explore:highway:${activeDivision ?? ''}:${divOffset}`,
    enabled: Boolean(activeDivision),
    read: (s) => searchApi.highway(activeDivision ?? undefined, pageSize, divOffset, { signal: s }),
  });

  const hwStatus = useResource({
    key: 'explore:hw-status',
    read: (s) =>
      defaultClient.getJson<{ registry_ready?: boolean; has_matching_mask?: boolean; pending_pairs?: number }>(
        '/v1/query/highway-status',
        { signal: s },
      ),
  });

  const divisions = (highway.data?.divisions ?? []) as HighwayDivision[];
  const members = divisionRoster.data?.members ?? [];
  const rosterTotal = divisionRoster.data?.slot_count ?? 0;

  if (activeDivision) {
    return (
      <BentoCell span={12}>
        <SheetCard
          title={`Highway ROM Division · ${activeDivision}`}
          subtitle={divisionRoster.data?.description ?? 'Compiled 64-bit highway ROM anchor slots'}
          icon={<Layers size={16} />}
          coverage={
            divisionRoster.data
              ? {
                  loaded: members.length,
                  total: rosterTotal,
                  offset: divOffset,
                  limit: pageSize,
                  truncated: divOffset + members.length < rosterTotal,
                }
              : null
          }
          actions={
            <Button size="sm" variant="secondary" icon={<ArrowLeft size={13} />} onClick={onClearDivision}>
              All Divisions
            </Button>
          }
        >
          <div className={styles.rowBar}>
            <Button size="sm" variant="ghost" disabled={divOffset === 0} onClick={() => onOpenDivision(activeDivision, 0)}>
              First
            </Button>
            <Button size="sm" variant="ghost" disabled={divOffset === 0} onClick={() => onOpenDivision(activeDivision, Math.max(0, divOffset - pageSize))}>
              Previous
            </Button>
            <Badge tone="accent">
              Slots {(divOffset + 1).toLocaleString()}–{(divOffset + members.length).toLocaleString()} of {rosterTotal.toLocaleString()}
            </Badge>
            <Button size="sm" variant="ghost" disabled={divOffset + members.length >= rosterTotal} onClick={() => onOpenDivision(activeDivision, divOffset + pageSize)}>
              Next
            </Button>
            <Button
              size="sm"
              variant="ghost"
              disabled={divOffset + members.length >= rosterTotal}
              onClick={() => onOpenDivision(activeDivision, Math.max(0, Math.floor((rosterTotal - 1) / pageSize) * pageSize))}
            >
              Last
            </Button>
          </div>
          <StateFrame status={divisionRoster.status} error={divisionRoster.error} emptyMessage="No ROM anchor slots returned at this offset." onRetry={() => divisionRoster.reload()}>
            <DataGrid
              label={`Highway division ${activeDivision} anchors`}
              rows={members}
              rowKey={(m) => m.entity_id_hex}
              columns={[
                {
                  key: 'anchor',
                  label: 'Anchor',
                  render: (m) => (
                    <EntityChip entity={{ id: m.entity_id_hex, label: m.entity_label }} onSelect={(e) => navigate(`/entity/${e.id}`)} />
                  ),
                },
                { key: 'id', label: 'BLAKE3 ID', render: (m) => <code>{m.entity_id_hex.slice(0, 14)}…</code> },
                {
                  key: 'present',
                  label: 'Substrate State',
                  render: (m) => <Badge tone={m.present ? 'confirmed' : 'neutral'}>{m.present ? 'Admitted' : 'ROM slot'}</Badge>,
                },
                {
                  key: 'claims',
                  label: 'Sampled Claims',
                  sortable: true,
                  sortValue: (m) => m.claim_count,
                  render: (m) => <code>{m.claim_count.toLocaleString()}</code>,
                },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>
    );
  }

  return (
    <BentoCell span={12}>
      <SheetCard
        title="Language Highway ROM Divisions"
        subtitle="Select any division to browse its compiled ROM anchor roster and jump into Character Sheets"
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
              {
                key: 'division',
                label: 'Division',
                sortable: true,
                sortValue: (d) => d.division,
                render: (d) => (
                  <Button size="sm" variant="ghost" onClick={() => onOpenDivision(d.division)}>
                    {d.division}
                  </Button>
                ),
              },
              {
                key: 'slots',
                label: 'ROM Slots',
                sortable: true,
                sortValue: (d) => d.slot_count ?? d.slots ?? 0,
                render: (d) => <code>{(d.slot_count ?? d.slots ?? 0).toLocaleString()}</code>,
              },
              { key: 'desc', label: 'Scope', render: (d) => <span>{d.description ?? 'Canonical highway bank'}</span> },
              {
                key: 'browse',
                label: 'Inspect',
                render: (d) => (
                  <Button size="sm" variant="secondary" onClick={() => onOpenDivision(d.division)}>
                    Browse Roster
                  </Button>
                ),
              },
            ]}
          />
        </StateFrame>
      </SheetCard>
    </BentoCell>
  );
}
