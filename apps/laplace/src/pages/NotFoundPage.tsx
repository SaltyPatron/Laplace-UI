import { useNavigate, useParams } from 'react-router-dom';
import { Compass, Orbit } from 'lucide-react';
import { defaultClient, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, SheetCard, StateFrame } from '@laplace/ui';
import { EntityChip } from '@laplace/substrate-controls';
import styles from './Pages.module.css';

interface NotFoundResponse {
  reference: string;
  word_id_hex: string;
  exists: boolean;
  coord: number[];
  decomposition: { ordinal: number; id_hex: string; label: string; tier: number; text_offset: number }[];
  neighbors: { axis: string; id_hex: string; label: string; tier?: number | null; geodesic?: number | null; frechet?: number | null }[];
  suggestions: { surface: string; id_hex: string; distance: number }[];
}

export function NotFoundPage() {
  const { ref = '' } = useParams();
  const navigate = useNavigate();
  const surface = decodeURIComponent(ref);

  const res = useResource({
    key: `explore:notfound:${surface}`,
    enabled: surface.length > 0,
    read: (s) => defaultClient.getJson<NotFoundResponse>(`/v1/explore/notfound?reference=${encodeURIComponent(surface)}`, { signal: s }),
  });

  const data = res.data;
  const shape = (data?.neighbors ?? []).filter((n) => n.axis === 'shape');
  const geodesic = (data?.neighbors ?? []).filter((n) => n.axis === 'geodesic');

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <section className={styles.hero} aria-label="Calculated identity explorer">
          <div className={styles.heroKicker}>
            <Orbit size={13} />
            <span>Calculated BLAKE3 Identity &amp; S³ Form Geometry</span>
          </div>
          <h1 className={styles.heroTitle}>{surface || 'Unknown surface'}</h1>
          <p className={styles.heroSub}>
            Deterministic BLAKE3 identity and 4D S³/B⁴ coordinates calculated without admitting the string. Geometric neighbors reflect form similarity only.
          </p>
          {data && (
            <div className={styles.rowBar}>
              <Badge tone={data.exists ? 'confirmed' : 'contested'}>{data.exists ? 'Admitted in substrate' : 'Not yet admitted'}</Badge>
              <Badge tone="accent">BLAKE3: {data.word_id_hex}</Badge>
              {data.exists && (
                <Button size="sm" variant="primary" onClick={() => navigate(`/entity/${data.word_id_hex}`)}>
                  Open Character Sheet
                </Button>
              )}
              <Button size="sm" variant="secondary" icon={<Compass size={13} />} onClick={() => navigate('/')}>
                Back to Discover
              </Button>
            </div>
          )}
        </section>
      </BentoCell>

      <BentoCell span={12}>
        <StateFrame status={res.status} error={res.error} onRetry={() => res.reload()}>
          {data && (
            <BentoGrid>
              <BentoCell span={4}>
                <SheetCard title={`Similar Spellings (${data.suggestions.length})`}>
                  <DataGrid
                    label="Spelling suggestions"
                    rows={data.suggestions}
                    rowKey={(s) => s.id_hex}
                    columns={[
                      { key: 'surface', label: 'Surface', render: (s) => <EntityChip entity={{ id: s.id_hex, label: s.surface }} onSelect={(e) => navigate(`/entity/${e.id}`)} /> },
                      { key: 'dist', label: 'Edits', render: (s) => <code>{s.distance}</code> },
                    ]}
                  />
                </SheetCard>
              </BentoCell>

              <BentoCell span={4}>
                <SheetCard title={`Closest by Shape · Fréchet (${shape.length})`}>
                  <DataGrid
                    label="Frechet shape neighbors"
                    rows={shape}
                    rowKey={(n) => n.id_hex}
                    columns={[
                      { key: 'label', label: 'Entity', render: (n) => <EntityChip entity={{ id: n.id_hex, label: n.label }} onSelect={(e) => navigate(`/entity/${e.id}`)} /> },
                      { key: 'd', label: 'Fréchet', render: (n) => <code>{n.frechet != null ? n.frechet.toFixed(4) : '—'}</code> },
                    ]}
                  />
                </SheetCard>
              </BentoCell>

              <BentoCell span={4}>
                <SheetCard title={`Closest on S³ · Geodesic (${geodesic.length})`}>
                  <DataGrid
                    label="Geodesic neighbors"
                    rows={geodesic}
                    rowKey={(n) => n.id_hex}
                    columns={[
                      { key: 'label', label: 'Entity', render: (n) => <EntityChip entity={{ id: n.id_hex, label: n.label }} onSelect={(e) => navigate(`/entity/${e.id}`)} /> },
                      { key: 'd', label: 'Geodesic', render: (n) => <code>{n.geodesic != null ? n.geodesic.toFixed(4) : '—'}</code> },
                    ]}
                  />
                </SheetCard>
              </BentoCell>

              <BentoCell span={12}>
                <SheetCard title="Calculated Merkle Decomposition">
                  <div className={styles.rowBar}>
                    {data.decomposition
                      .filter((d) => d.tier <= 2 && d.label.length > 0)
                      .map((d) => (
                        <EntityChip key={`${d.ordinal}:${d.id_hex}`} entity={{ id: d.id_hex, label: d.label === ' ' ? '␠' : d.label, tier: d.tier }} onSelect={(e) => navigate(`/entity/${e.id}`)} />
                      ))}
                  </div>
                </SheetCard>
              </BentoCell>
            </BentoGrid>
          )}
        </StateFrame>
      </BentoCell>
    </BentoGrid>
  );
}
