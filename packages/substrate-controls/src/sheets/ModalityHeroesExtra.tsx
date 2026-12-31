import { useState } from 'react';
import { entityApi, useResource } from '@laplace/sdk';
import { Badge, Button, SheetCard } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';
import type { ModalityRenderContext } from '../registry/modalityRegistry.js';
import styles from './ModalityHeroes.module.css';

export function MathHero({ entity, raw, onSelectEntity }: ModalityRenderContext) {
  const [showAll, setShowAll] = useState(false);
  const bankEntries = Object.entries(entity.banks ?? {}).filter(([, v]) => Boolean(v));
  const outClaims = raw.consensus_out ?? [];
  const inClaims = raw.consensus_in ?? [];
  const facts = (raw.salient_facts ?? []).filter((f) => Boolean(f.fact));

  const visOut = showAll ? outClaims : outClaims.slice(0, 10);
  const visIn = showAll ? inClaims : inClaims.slice(0, 10);

  return (
    <SheetCard
      title="Mathematical Object & Proof Dependencies"
      subtitle="Formal banks, definitions, uses (outgoing) and used-by (incoming) proof links"
    >
      <div className={styles.stack}>
        <pre className={styles.codePlate}>
          <code>{entity.ref.label}</code>
        </pre>

        {bankEntries.length > 0 && (
          <div className={styles.chipRow}>
            {bankEntries.map(([k, v]) => (
              <Badge key={k} tone="accent">
                {k}: {v}
              </Badge>
            ))}
          </div>
        )}

        {facts.length > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>Attested Statements ({facts.length})</h4>
            <ul className={styles.list}>
              {facts.slice(0, 5).map((f, i) => (
                <li key={i} className={styles.listItem}>
                  <span className={styles.listText}>{f.fact}</span>
                  {f.witnesses != null && <Badge tone="confirmed">{f.witnesses}w</Badge>}
                </li>
              ))}
            </ul>
          </div>
        )}

        {(outClaims.length > 0 || inClaims.length > 0) && (
          <div className={styles.dualGrid}>
            <div className={styles.subPanel}>
              <h4 className={styles.sectionTitle}>Uses / Outgoing ({outClaims.length})</h4>
              {visOut.length === 0 ? (
                <p className={styles.muted}>No outgoing dependencies loaded.</p>
              ) : (
                <ul className={styles.list}>
                  {visOut.map((c, i) => (
                    <li key={`${c.entity_id_hex}:${i}`} className={styles.listItem}>
                      <div className={styles.chipRow}>
                        <Badge>{c.type}</Badge>
                        <EntityChip
                          entity={{ id: c.entity_id_hex.toLowerCase(), label: c.entity_label }}
                          onSelect={onSelectEntity}
                        />
                      </div>
                      {c.witnesses != null && <Badge tone="confirmed">{c.witnesses}w</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div className={styles.subPanel}>
              <h4 className={styles.sectionTitle}>Used By / Incoming ({inClaims.length})</h4>
              {visIn.length === 0 ? (
                <p className={styles.muted}>No incoming references loaded.</p>
              ) : (
                <ul className={styles.list}>
                  {visIn.map((c, i) => (
                    <li key={`${c.entity_id_hex}:${i}`} className={styles.listItem}>
                      <div className={styles.chipRow}>
                        <EntityChip
                          entity={{ id: c.entity_id_hex.toLowerCase(), label: c.entity_label }}
                          onSelect={onSelectEntity}
                        />
                        <Badge>{c.type}</Badge>
                      </div>
                      {c.witnesses != null && <Badge tone="confirmed">{c.witnesses}w</Badge>}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}

        {(outClaims.length > 10 || inClaims.length > 10) && (
          <Button size="sm" variant="ghost" onClick={() => setShowAll((v) => !v)}>
            {showAll
              ? 'Collapse dependencies'
              : `Show all ${outClaims.length} outgoing & ${inClaims.length} incoming`}
          </Button>
        )}
      </div>
    </SheetCard>
  );
}

export function CodeHero({ entity, raw, onSelectEntity }: ModalityRenderContext) {
  const [showAll, setShowAll] = useState(false);
  const containers = useResource({
    key: `code-containers:${entity.ref.id}`,
    read: (s) => entityApi.fetchContainers(entity.ref.id, { limit: 12 }, { signal: s }),
  });

  const outClaims = raw.consensus_out ?? [];
  const inClaims = raw.consensus_in ?? [];
  const witnessMap = new Map<string, { count: number; trust: number }>();
  for (const row of [...outClaims, ...inClaims]) {
    for (const sp of row.spiders ?? []) {
      const prev = witnessMap.get(sp.witness_label);
      witnessMap.set(sp.witness_label, {
        count: (prev?.count ?? 0) + sp.games,
        trust: Math.max(prev?.trust ?? 0, sp.trust),
      });
    }
  }
  const witnesses = [...witnessMap.entries()].sort((a, b) => b[1].trust - a[1].trust);

  return (
    <SheetCard
      title="Source Code, AST & Toolchain Verification"
      subtitle="Canonical syntax node, callers/callees, containing modules & OODA witnesses"
    >
      <div className={styles.stack}>
        <pre className={styles.codePlate}>
          <code>{entity.ref.label}</code>
        </pre>

        {(containers.data?.containers?.length ?? 0) > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>
              Containing Modules / Files ({containers.data?.total?.toLocaleString() ?? containers.data!.containers.length})
            </h4>
            <div className={styles.chipRow}>
              {containers.data!.containers.map((c, idx) => (
                <EntityChip
                  key={`${c.container_id_hex}:${idx}`}
                  entity={{
                    id: c.container_id_hex,
                    label: c.container_label || c.container_id_hex.slice(0, 10),
                  }}
                  onSelect={onSelectEntity}
                />
              ))}
            </div>
          </div>
        )}

        {(outClaims.length > 0 || inClaims.length > 0) && (
          <div className={styles.dualGrid}>
            <div className={styles.subPanel}>
              <h4 className={styles.sectionTitle}>References / Calls ({outClaims.length})</h4>
              <ul className={styles.list}>
                {(showAll ? outClaims : outClaims.slice(0, 8)).map((c, i) => (
                  <li key={`${c.entity_id_hex}:${i}`} className={styles.listItem}>
                    <div className={styles.chipRow}>
                      <Badge>{c.type}</Badge>
                      <EntityChip
                        entity={{ id: c.entity_id_hex.toLowerCase(), label: c.entity_label }}
                        onSelect={onSelectEntity}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            </div>

            <div className={styles.subPanel}>
              <h4 className={styles.sectionTitle}>Callers / Referenced By ({inClaims.length})</h4>
              <ul className={styles.list}>
                {(showAll ? inClaims : inClaims.slice(0, 8)).map((c, i) => (
                  <li key={`${c.entity_id_hex}:${i}`} className={styles.listItem}>
                    <div className={styles.chipRow}>
                      <EntityChip
                        entity={{ id: c.entity_id_hex.toLowerCase(), label: c.entity_label }}
                        onSelect={onSelectEntity}
                      />
                      <Badge>{c.type}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        )}

        {(outClaims.length > 8 || inClaims.length > 8) && (
          <Button size="sm" variant="ghost" onClick={() => setShowAll((v) => !v)}>
            {showAll ? 'Collapse references' : `Show all ${outClaims.length + inClaims.length} code links`}
          </Button>
        )}

        {witnesses.length > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>Toolchain &amp; Source Witnesses ({witnesses.length})</h4>
            <div className={styles.chipRow}>
              {witnesses.map(([label, info]) => (
                <Badge key={label} tone={info.trust >= 0.85 ? 'confirmed' : 'accent'}>
                  {label} · trust {info.trust.toFixed(2)} · {info.count}g
                </Badge>
              ))}
            </div>
          </div>
        )}
      </div>
    </SheetCard>
  );
}

export function DocumentHero({ entity, raw, onSelectEntity }: ModalityRenderContext) {
  const [showAll, setShowAll] = useState(false);
  const containers = useResource({
    key: `doc-containers:${entity.ref.id}`,
    read: (s) => entityApi.fetchContainers(entity.ref.id, { limit: 12 }, { signal: s }),
  });

  const metadataClaims = raw.consensus_out ?? [];
  const visMeta = showAll ? metadataClaims : metadataClaims.slice(0, 10);

  return (
    <SheetCard
      title="Document Composition"
      subtitle="Byte-exact content-addressed file root & edition provenance"
      actions={
        <a
          href={`/v1/content/${encodeURIComponent(entity.ref.id)}/raw`}
          download={entity.ref.label || `${entity.ref.id}.bin`}
        >
          <Button size="sm" variant="secondary">
            Download Raw Bytes
          </Button>
        </a>
      }
    >
      <div className={styles.stack}>
        <pre className={styles.codePlate}>
          <code>{entity.ref.label}</code>
        </pre>

        {(containers.data?.containers?.length ?? 0) > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>
              Editions &amp; Collections ({containers.data?.total?.toLocaleString() ?? containers.data!.containers.length})
            </h4>
            <div className={styles.chipRow}>
              {containers.data!.containers.map((c, idx) => (
                <EntityChip
                  key={`${c.container_id_hex}:${idx}`}
                  entity={{
                    id: c.container_id_hex,
                    label: c.container_label || c.container_id_hex.slice(0, 10),
                  }}
                  onSelect={onSelectEntity}
                />
              ))}
            </div>
          </div>
        )}

        {metadataClaims.length > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>Document Metadata ({metadataClaims.length})</h4>
            <dl className={styles.infobox}>
              {visMeta.map((c, i) => (
                <div key={`${c.entity_id_hex}:${i}`} className={styles.infoRow}>
                  <dt className={styles.infoKey}>{c.type}</dt>
                  <dd className={styles.infoVal}>
                    <EntityChip
                      entity={{ id: c.entity_id_hex.toLowerCase(), label: c.entity_label }}
                      onSelect={onSelectEntity}
                    />
                  </dd>
                </div>
              ))}
            </dl>
            {metadataClaims.length > 10 && (
              <Button size="sm" variant="ghost" onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Show fewer metadata rows' : `Show all ${metadataClaims.length} metadata rows`}
              </Button>
            )}
          </div>
        )}
      </div>
    </SheetCard>
  );
}

export function WitnessHero({ entity, raw, onSelectEntity }: ModalityRenderContext) {
  const [showAll, setShowAll] = useState(false);
  const containers = useResource({
    key: `witness-containers:${entity.ref.id}`,
    read: (s) => entityApi.fetchContainers(entity.ref.id, { limit: 12 }, { signal: s }),
  });

  const outClaims = raw.consensus_out ?? [];
  const inClaims = raw.consensus_in ?? [];
  const visOut = showAll ? outClaims : outClaims.slice(0, 10);

  return (
    <SheetCard
      title="Witness & Source Trunk Dossier"
      subtitle="Testimony origin, trust standing, attested scope & ingestion runs"
      actions={
        <a href={`/admin/ingestion?source_id=${entity.ref.id}`}>
          <Button variant="secondary" size="sm">
            Inspect Ingestion Runs
          </Button>
        </a>
      }
    >
      <div className={styles.stack}>
        <div className={styles.chipRow}>
          <Badge tone="accent">{entity.ref.label}</Badge>
          {entity.standing?.rating != null && (
            <Badge tone="confirmed">
              Rating {Math.round(entity.standing.rating)} ± {Math.round(entity.standing.deviation ?? 0)}
            </Badge>
          )}
          <Badge>{outClaims.length} outgoing claims</Badge>
          <Badge>{inClaims.length} incoming links</Badge>
        </div>

        {(containers.data?.containers?.length ?? 0) > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>
              Parent Collections ({containers.data?.total?.toLocaleString() ?? containers.data!.containers.length})
            </h4>
            <div className={styles.chipRow}>
              {containers.data!.containers.map((c, idx) => (
                <EntityChip
                  key={`${c.container_id_hex}:${idx}`}
                  entity={{
                    id: c.container_id_hex,
                    label: c.container_label || c.container_id_hex.slice(0, 10),
                  }}
                  onSelect={onSelectEntity}
                />
              ))}
            </div>
          </div>
        )}

        {outClaims.length > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>Source Metadata Claims ({outClaims.length})</h4>
            <dl className={styles.infobox}>
              {visOut.map((c, i) => (
                <div key={`${c.entity_id_hex}:${i}`} className={styles.infoRow}>
                  <dt className={styles.infoKey}>{c.type}</dt>
                  <dd className={styles.infoVal}>
                    <EntityChip
                      entity={{ id: c.entity_id_hex.toLowerCase(), label: c.entity_label }}
                      onSelect={onSelectEntity}
                    />
                  </dd>
                </div>
              ))}
            </dl>
            {outClaims.length > 10 && (
              <Button size="sm" variant="ghost" onClick={() => setShowAll((v) => !v)}>
                {showAll ? 'Show fewer metadata claims' : `Show all ${outClaims.length} metadata claims`}
              </Button>
            )}
          </div>
        )}
      </div>
    </SheetCard>
  );
}
