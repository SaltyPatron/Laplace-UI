import { useEffect, useMemo, useState } from 'react';
import { entityApi, formatCoverageSummary, useResource, useTrailStore, type EntityId, type EntityRef } from '@laplace/sdk';
import { Badge, Button, DataGrid, Input, StateFrame } from '@laplace/ui';
import styles from './MembersPeersCard.module.css';

export interface MembersPeersCardProps {
  entityId: EntityId;
  onSelectEntity?: (entity: EntityRef) => void;
}

/**
 * Independent Members (/members) and Peers (/peers) exploration with explicit
 * per-list coverage, peer candidate-set scope disclosure, limit=-1 continuation,
 * and filter persistence across navigation (#2173).
 */
export function MembersPeersCard({ entityId, onSelectEntity }: MembersPeersCardProps) {
  const id = entityId.toLowerCase();
  const draftKey = `entity:links:${id}`;
  const saved = useTrailStore((s) => s.getDraft(draftKey));
  const saveDraft = useTrailStore((s) => s.saveDraft);

  const [tab, setTab] = useState<'members' | 'peers'>((saved?.tab as 'members' | 'peers') ?? 'members');
  const [filter, setFilter] = useState(String(saved?.filter ?? ''));
  const [allMembers, setAllMembers] = useState(Boolean(saved?.allMembers));
  const [allPeers, setAllPeers] = useState(Boolean(saved?.allPeers));

  useEffect(() => {
    saveDraft(draftKey, { tab, filter, allMembers, allPeers });
  }, [draftKey, tab, filter, allMembers, allPeers, saveDraft]);

  const membersRes = useResource({
    key: `entity:members:${id}:${allMembers ? 'all' : '100'}`,
    enabled: /^[0-9a-f]{32}$/.test(id),
    read: (signal) => entityApi.fetchMembers(id, allMembers ? -1 : 100, { signal }),
    isEmpty: (d) => d.members.length === 0,
    isPartial: (d) => d.truncated,
  });

  const peersRes = useResource({
    key: `entity:peers:${id}:${allPeers ? 'all' : '48'}`,
    enabled: /^[0-9a-f]{32}$/.test(id),
    read: (signal) => entityApi.fetchPeers(id, allPeers ? -1 : 48, { signal }),
    isEmpty: (d) => d.peers.length === 0,
    isPartial: (d) => d.truncated,
  });

  const needle = filter.trim().toLowerCase();
  const members = useMemo(() => {
    const rows = membersRes.data?.members ?? [];
    if (!needle) return rows;
    return rows.filter((m) => m.member.toLowerCase().includes(needle) || m.relation.toLowerCase().includes(needle));
  }, [membersRes.data, needle]);

  const peers = useMemo(() => {
    const rows = peersRes.data?.peers ?? [];
    if (!needle) return rows;
    return rows.filter((p) => p.peer.toLowerCase().includes(needle) || p.kind.toLowerCase().includes(needle));
  }, [peersRes.data, needle]);

  const mData = membersRes.data;
  const pData = peersRes.data;

  return (
    <div className={styles.root}>
      <div className={styles.toolbar}>
        <Button size="sm" variant={tab === 'members' ? 'primary' : 'secondary'} onClick={() => setTab('members')}>
          Members ({mData ? `${mData.members.length}${mData.truncated ? '+' : ''}` : '…'})
        </Button>
        <Button size="sm" variant={tab === 'peers' ? 'primary' : 'secondary'} onClick={() => setTab('peers')}>
          Peers ({pData ? `${pData.peers.length}${pData.truncated ? '+' : ''}` : '…'})
        </Button>
        {tab === 'members' && mData && (
          <Badge tone={mData.truncated ? 'contested' : 'confirmed'}>
            {formatCoverageSummary({
              loaded: mData.members.length,
              total: mData.truncated ? null : mData.members.length,
              truncated: mData.truncated,
              truncationReason: mData.truncated ? 'limit' : null,
              scope: allMembers ? 'all recorded members' : mData.scope,
            })}
          </Badge>
        )}
        {tab === 'peers' && pData && (
          <Badge tone={pData.truncated ? 'contested' : 'confirmed'}>
            {formatCoverageSummary({
              loaded: pData.peers.length,
              total: pData.truncated ? null : pData.peers.length,
              truncated: pData.truncated,
              truncationReason: pData.truncated ? 'limit' : null,
              scope: pData.peer_scope,
            })}
          </Badge>
        )}
        {tab === 'members' && mData?.truncated && !allMembers && (
          <Button size="sm" variant="secondary" onClick={() => setAllMembers(true)}>
            Load all members
          </Button>
        )}
        {tab === 'peers' && pData?.truncated && !allPeers && (
          <Button size="sm" variant="secondary" onClick={() => setAllPeers(true)}>
            Load all peers
          </Button>
        )}
      </div>

      <div className={styles.filterRow}>
        <Input
          type="search"
          aria-label="Filter loaded members or peers"
          placeholder={tab === 'members' ? 'Filter loaded members by label or relation…' : 'Filter loaded peers by label or kind…'}
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
      </div>

      {tab === 'members' ? (
        <StateFrame
          status={membersRes.status}
          error={membersRes.error}
          emptyMessage="No attested members recorded for this entity."
          onRetry={() => membersRes.reload()}
        >
          {members.length === 0 && needle ? (
            <Badge tone="neutral">
              No loaded members match “{filter}”{mData?.truncated ? ' (partial list — load all members to search the rest)' : ''}
            </Badge>
          ) : (
            <DataGrid
              label="Entity members"
              rows={members}
              rowKey={(m, i) => `${m.member_id_hex ?? m.member}:${m.relation}:${i}`}
              columns={[
                {
                  key: 'member',
                  label: 'Member',
                  render: (m) =>
                    m.member_id_hex && onSelectEntity ? (
                      <Button size="sm" variant="ghost" onClick={() => onSelectEntity({ id: m.member_id_hex!, label: m.member })}>
                        {m.member || m.member_id_hex.slice(0, 12)}
                      </Button>
                    ) : (
                      <strong>{m.member}</strong>
                    ),
                },
                { key: 'rel', label: 'Relation', render: (m) => <Badge tone="accent">{m.relation}</Badge> },
                { key: 'mu', label: 'Confidence', render: (m) => <code>{m.eff_mu != null ? Number(m.eff_mu).toFixed(3) : '—'}</code> },
                { key: 'wit', label: 'Witnesses', render: (m) => <code>{m.witnesses != null ? m.witnesses.toLocaleString() : '—'}</code> },
              ]}
            />
          )}
        </StateFrame>
      ) : (
        <StateFrame
          status={peersRes.status}
          error={peersRes.error}
          emptyMessage="No peers recorded for this entity."
          onRetry={() => peersRes.reload()}
        >
          {peers.length === 0 && needle ? (
            <Badge tone="neutral">
              No loaded peers match “{filter}”{pData?.truncated ? ' (partial list — load all peers to search the rest)' : ''}
            </Badge>
          ) : (
            <DataGrid
              label="Entity peers"
              rows={peers}
              rowKey={(p, i) => `${p.peer_id_hex ?? p.peer}:${p.kind}:${p.route ?? 0}:${i}`}
              columns={[
                {
                  key: 'peer',
                  label: 'Peer',
                  render: (p) =>
                    p.peer_id_hex && onSelectEntity ? (
                      <Button size="sm" variant="ghost" onClick={() => onSelectEntity({ id: p.peer_id_hex!, label: p.peer })}>
                        {p.peer || p.peer_id_hex.slice(0, 12)}
                      </Button>
                    ) : (
                      <strong>{p.peer}</strong>
                    ),
                },
                { key: 'kind', label: 'Kind', render: (p) => <Badge tone="accent">{p.kind}</Badge> },
                { key: 'route', label: 'Route', render: (p) => <Badge tone="neutral">{p.route === 1 ? 'structural' : 'claim'}</Badge> },
                { key: 'strength', label: 'Strength', render: (p) => <code>{p.strength != null ? p.strength.toFixed(3) : '—'}</code> },
              ]}
            />
          )}
        </StateFrame>
      )}
    </div>
  );
}
