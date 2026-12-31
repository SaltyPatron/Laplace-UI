import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Network } from 'lucide-react';
import { searchApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, SheetCard, StateFrame } from '@laplace/ui';
import styles from './Pages.module.css';

export function ExploreMeshPanel({ focusId, focusLabel, onRecenter }: { focusId: string; focusLabel: string; onRecenter: (id: string, label: string) => void }) {
  const navigate = useNavigate();
  const [trail, setTrail] = useState<{ id: string; label: string }[]>([{ id: focusId, label: focusLabel }]);

  const mesh = useResource({
    key: `explore:mesh:${focusId}`,
    read: (s) => searchApi.mesh(focusId, 40, 60, { signal: s }),
  });

  function jump(id: string, label: string) {
    setTrail((prev) => {
      const idx = prev.findIndex((p) => p.id === id);
      if (idx >= 0) return prev.slice(0, idx + 1);
      return [...prev.slice(-7), { id, label }];
    });
    onRecenter(id, label);
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title={`Substrate Mesh · ${mesh.data?.label || focusLabel}`}
          subtitle="Bidirectional 1-hop claim ladder — click any neighbor to recenter the mesh or open its Character Sheet"
          icon={<Network size={16} />}
          actions={
            <Button size="sm" variant="primary" onClick={() => navigate(`/entity/${focusId}`)}>
              Open Character Sheet
            </Button>
          }
        >
          <div className={styles.rowBar}>
            {trail.map((c, idx) => (
              <Button key={c.id} size="sm" variant={idx === trail.length - 1 ? 'primary' : 'ghost'} onClick={() => jump(c.id, c.label)}>
                {c.label}
              </Button>
            ))}
            {mesh.data?.hub_type && <Badge tone="accent">{mesh.data.hub_type.replace(/_/g, ' ')}</Badge>}
          </div>
          <StateFrame status={mesh.status} error={mesh.error} emptyMessage="No 1-hop mesh links returned." onRetry={() => mesh.reload()}>
            {mesh.data && (
              <BentoGrid>
                <BentoCell span={6}>
                  <SheetCard title={`Outgoing Claims (${mesh.data.belongs_to.length})`} subtitle="Subject → Relation → Target">
                    <DataGrid
                      label="Outgoing mesh claims"
                      rows={mesh.data.belongs_to}
                      rowKey={(l, i) => `out:${l.id}:${i}`}
                      columns={[
                        { key: 'rel', label: 'Relation', render: (l) => <Badge tone="accent">{l.relation.replace(/_/g, ' ')}</Badge> },
                        {
                          key: 'target',
                          label: 'Target',
                          render: (l) => (
                            <Button size="sm" variant="ghost" icon={<ArrowRight size={12} />} onClick={() => jump(l.id, l.label || l.id)}>
                              {l.label || l.id.slice(0, 12)}
                            </Button>
                          ),
                        },
                        {
                          key: 'sheet',
                          label: 'Sheet',
                          render: (l) => (
                            <Button size="sm" variant="secondary" onClick={() => navigate(`/entity/${l.id}`)}>
                              Inspect
                            </Button>
                          ),
                        },
                      ]}
                    />
                  </SheetCard>
                </BentoCell>
                <BentoCell span={6}>
                  <SheetCard title={`Incoming Claims (${mesh.data.roster.length})`} subtitle="Source → Relation → Subject">
                    <DataGrid
                      label="Incoming mesh claims"
                      rows={mesh.data.roster}
                      rowKey={(l, i) => `in:${l.id}:${i}`}
                      columns={[
                        {
                          key: 'source',
                          label: 'Source',
                          render: (l) => (
                            <Button size="sm" variant="ghost" icon={<ArrowLeft size={12} />} onClick={() => jump(l.id, l.label || l.id)}>
                              {l.label || l.id.slice(0, 12)}
                            </Button>
                          ),
                        },
                        { key: 'rel', label: 'Relation', render: (l) => <Badge>{l.relation.replace(/_/g, ' ')}</Badge> },
                        {
                          key: 'sheet',
                          label: 'Sheet',
                          render: (l) => (
                            <Button size="sm" variant="secondary" onClick={() => navigate(`/entity/${l.id}`)}>
                              Inspect
                            </Button>
                          ),
                        },
                      ]}
                    />
                  </SheetCard>
                </BentoCell>
              </BentoGrid>
            )}
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
