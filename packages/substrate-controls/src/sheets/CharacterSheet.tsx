import { useEffect, useMemo, useState } from 'react';
import {
  entityApi,
  mapConsensusToStrands,
  resolveModalities,
  useResource,
  useTrailStore,
  type EntityId,
  type EntityRef,
  type EntitySheetBootstrap,
} from '@laplace/sdk';
import { Badge, Button, SheetCard, StateFrame } from '@laplace/ui';
import { MerkleAnatomy } from '../anatomy/MerkleAnatomy.js';
import { MembersPeersCard } from '../anatomy/MembersPeersCard.js';
import { ClaimFeedbackBar } from '../core/ClaimFeedbackBar.js';
import { EntityExportCard } from '../core/EntityExportCard.js';
import { StrandList } from '../core/StrandList.js';
import { resolveModalityPlugins } from '../registry/modalityRegistry.js';
import { GlomeCard } from '../visuals/GlomeCard.js';
import { GraphCard } from '../visuals/GraphCard.js';
import { TaxonomyCard } from '../visuals/TaxonomyCard.js';
import { CharacterSheetLayout } from './CharacterSheetLayout.js';
import { registerBuiltinModalities } from './ModalityHeroes.js';

registerBuiltinModalities();

export interface CharacterSheetProps {
  entityId: EntityId;
  onSelectEntity?: (entity: EntityRef) => void;
  onAsk?: (entity: EntitySheetBootstrap) => void;
  onCompare?: (entity: EntitySheetBootstrap) => void;
  onInspectJson?: (entity: EntitySheetBootstrap) => void;
}

/**
 * Live self-hydrating Modality Character Sheet ("Bingo Book Page").
 * Composes modality hero plugin(s) + 2D Relationship Web + Attested Meanings +
 * 4D Form Geometry + Merkle Anatomy + Witness Roster simultaneously.
 */
export function CharacterSheet({
  entityId,
  onSelectEntity,
  onAsk,
  onCompare,
  onInspectJson,
}: CharacterSheetProps) {
  const id = entityId.toLowerCase();
  const pushTrail = useTrailStore((s) => s.push);
  const [fullScan, setFullScan] = useState(false);

  useEffect(() => {
    setFullScan(false);
  }, [id]);

  const boot = useResource({
    key: `sheet-boot:${id}:${fullScan ? 'full' : 'bounded'}`,
    enabled: /^[0-9a-f]{32}$/.test(id),
    read: (signal) => entityApi.fetchSheetBootstrap(id, { signal, full: fullScan }),
  });

  useEffect(() => {
    if (!boot.data) return;
    const { bootstrap } = boot.data;
    const primary = resolveModalities(bootstrap)[0];
    pushTrail({
      key: `entity:${id}`,
      label: bootstrap.ref.label || id.slice(0, 12),
      href: `/entity/${id}`,
      entityId: id,
      modality: primary,
    });
  }, [boot.data, id, pushTrail]);

  const consensus = useMemo(
    () => (boot.data ? mapConsensusToStrands(boot.data.raw) : null),
    [boot.data],
  );

  const witnesses = useMemo(() => {
    const map = new Map<string, { label: string; trust: string; count: number }>();
    for (const s of consensus?.strands ?? []) {
      for (const sp of s.spiders) {
        const prev = map.get(sp.witness.id);
        map.set(sp.witness.id, {
          label: sp.witness.label || sp.witness.id.slice(0, 12),
          trust: sp.trust,
          count: (prev?.count ?? 0) + sp.count,
        });
      }
    }
    return [...map.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [consensus]);

  if (!/^[0-9a-f]{32}$/.test(id)) {
    return (
      <SheetCard title="Invalid entity address" expandable={false}>
        <p>Laplace entity handles are 32 hexadecimal characters (BLAKE3-128).</p>
      </SheetCard>
    );
  }

  return (
    <StateFrame
      status={boot.status}
      error={boot.error}
      loadingLabel={`Loading Character Sheet ${id.slice(0, 12)}…`}
      onRetry={() => boot.reload()}
      onCancel={() => boot.cancel()}
    >
      {boot.data && (
        <CharacterSheetLayout
          entity={boot.data.bootstrap}
          onAsk={onAsk}
          onCompare={onCompare}
          onInspectJson={onInspectJson}
          heroSlot={
            <>
              {resolveModalityPlugins(boot.data.bootstrap)
                .slice(0, 2)
                .map((plugin) => (
                  <div key={plugin.id}>
                    {plugin.renderHero({
                      entity: boot.data!.bootstrap,
                      raw: boot.data!.raw,
                      onSelectEntity,
                    })}
                  </div>
                ))}
            </>
          }
          webSlot={
            <SheetCard
              title="Relationship Web"
              subtitle="Click to inspect · Double-click or button to jump sheets"
              fullscreenable
            >
              <GraphCard
                entityId={id}
                label={boot.data.bootstrap.ref.label || id}
                onSelectEntity={onSelectEntity}
              />
            </SheetCard>
          }
          meaningsSlot={
            <SheetCard
              title="Attested Relations, Taxonomy & Consensus"
              subtitle="Grouped by predicate · Glicko-2 standing, hypernym/subclass tree & claim feedback"
              coverage={consensus?.coverage}
              actions={
                !fullScan && (consensus?.truncatedOut || consensus?.truncatedIn || consensus?.evidenceTruncated) ? (
                  <Button size="sm" variant="secondary" onClick={() => setFullScan(true)}>
                    Load full scan
                  </Button>
                ) : fullScan ? (
                  <Badge tone="confirmed">Full scan loaded</Badge>
                ) : undefined
              }
            >
              {boot.data.bootstrap.statement?.parts &&
                boot.data.bootstrap.statement.parts.length === 3 &&
                !resolveModalities(boot.data.bootstrap).includes('claim') && (
                  <ClaimFeedbackBar claimId={id} parts={boot.data.bootstrap.statement.parts} />
                )}
              <StrandList
                subjectId={id}
                subjectLabel={boot.data.bootstrap.ref.label}
                strands={consensus?.strands ?? []}
                truncatedOut={consensus?.truncatedOut}
                truncatedIn={consensus?.truncatedIn}
                onSelectEntity={onSelectEntity}
              />
              <TaxonomyCard entityId={id} onSelectEntity={onSelectEntity} />
            </SheetCard>
          }
          formSlot={
            <SheetCard
              title="4D Form & Placement (S³ / B⁴)"
              subtitle="Derived form geometry — never semantic meaning"
              fullscreenable
            >
              <GlomeCard
                entityId={id}
                label={boot.data.bootstrap.ref.label || id}
                coord={boot.data.bootstrap.coord}
                raw={boot.data.raw}
                onSelectEntity={onSelectEntity}
              />
            </SheetCard>
          }
          anatomySlot={
            <SheetCard
              title="Merkle Anatomy, Members & Peers"
              subtitle="Appears in (containers) · Made of (children) · Independent Members & Peers coverage"
            >
              <MerkleAnatomy
                entityId={id}
                label={boot.data.bootstrap.ref.label}
                raw={boot.data.raw}
                onSelectEntity={onSelectEntity}
              />
              <MembersPeersCard entityId={id} onSelectEntity={onSelectEntity} />
            </SheetCard>
          }
          witnessesSlot={
            <SheetCard
              title="Witnesses, Provenance & Export"
              subtitle="Sources testifying on loaded strands and JSON bundle export"
              coverage={
                consensus
                  ? {
                      loaded: witnesses.length,
                      total: consensus.truncatedOut || consensus.truncatedIn || consensus.evidenceTruncated ? null : witnesses.length,
                      truncated: Boolean(consensus.truncatedOut || consensus.truncatedIn || consensus.evidenceTruncated),
                      truncationReason: consensus.truncatedOut || consensus.truncatedIn || consensus.evidenceTruncated ? 'limit' : null,
                      scope: consensus.evidenceTruncated ? 'witnesses on loaded strands (evidence truncated)' : 'witnesses on loaded strands',
                    }
                  : null
              }
              actions={
                !fullScan && (consensus?.truncatedOut || consensus?.truncatedIn || consensus?.evidenceTruncated) ? (
                  <Button size="sm" variant="secondary" onClick={() => setFullScan(true)}>
                    Load full scan
                  </Button>
                ) : undefined
              }
            >
              {witnesses.length === 0 ? (
                <p>No witness records attached to the currently loaded strands.</p>
              ) : (
                <div>
                  {witnesses.map(([wid, w]) => (
                    <Badge key={wid} tone="accent" title={wid}>
                      {w.label} · trust {w.trust} · {w.count}g
                    </Badge>
                  ))}
                </div>
              )}
              <EntityExportCard entityId={id} label={boot.data.bootstrap.ref.label || id} />
            </SheetCard>
          }
        />
      )}
    </StateFrame>
  );
}
