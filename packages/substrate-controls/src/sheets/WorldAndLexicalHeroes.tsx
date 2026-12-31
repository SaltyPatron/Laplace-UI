import { useMemo, useState } from 'react';
import { entityApi, useResource, type RawConsensusRow } from '@laplace/sdk';
import { Badge, Button, SheetCard } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';
import type { ModalityRenderContext } from '../registry/modalityRegistry.js';
import styles from './ModalityHeroes.module.css';

function groupByPredicate(rows: RawConsensusRow[]) {
  const map = new Map<string, RawConsensusRow[]>();
  for (const r of rows) {
    const key = r.type || 'related';
    const list = map.get(key) ?? [];
    list.push(r);
    map.set(key, list);
  }
  return [...map.entries()].sort((a, b) => b[1].length - a[1].length);
}

export function LexicalHero({ entity, raw, onSelectEntity }: ModalityRenderContext) {
  const id = entity.ref.id;
  const [showAllSenses, setShowAllSenses] = useState(false);
  const [showAllConns, setShowAllConns] = useState(false);

  const lex = useResource({
    key: `lexicon-hero:${id}`,
    read: (signal) => entityApi.fetchLexicon(id, { signal }),
  });

  const senses = (raw.senses ?? []).filter((s) => Boolean(s.synset_label));
  const fallbackFacts = senses.length === 0 ? (raw.salient_facts ?? []).filter((f) => Boolean(f.fact)) : [];
  const visibleSenses = showAllSenses ? senses : senses.slice(0, 6);
  const visibleFacts = showAllSenses ? fallbackFacts : fallbackFacts.slice(0, 6);

  const readings = lex.data?.readings ?? [];
  const connections = lex.data?.connections ?? [];
  const visibleConns = showAllConns ? connections : connections.slice(0, 12);

  const bankEntries = Object.entries(entity.banks ?? {}).filter(([, v]) => Boolean(v));

  return (
    <SheetCard
      title="Lexical Dossier, Glosses & CILI Highways"
      subtitle="Witnessed senses, grammatical banks, and cross-lingual highway readings"
    >
      <div className={styles.stack}>
        {(entity.highways.length > 0 || bankEntries.length > 0) && (
          <div className={styles.chipRow}>
            {entity.highways.map((h) => (
              <Badge key={h} tone="structural">
                {h}
              </Badge>
            ))}
            {bankEntries.map(([k, v]) => (
              <Badge key={k} tone="accent">
                {k}: {v}
              </Badge>
            ))}
          </div>
        )}

        {senses.length > 0 ? (
          <div>
            <h4 className={styles.sectionTitle}>Attested Senses &amp; Synsets ({senses.length})</h4>
            <ol className={styles.list}>
              {visibleSenses.map((s, i) => (
                <li key={s.sense_id_hex ?? i} className={styles.listItem}>
                  <span className={styles.listText}>{s.synset_label}</span>
                  <div className={styles.chipRow}>
                    {s.witnesses != null && <Badge tone="confirmed">{s.witnesses}w</Badge>}
                    {s.synset_id_hex && (
                      <EntityChip
                        entity={{ id: s.synset_id_hex.toLowerCase(), label: 'Synset' }}
                        onSelect={onSelectEntity}
                      />
                    )}
                  </div>
                </li>
              ))}
            </ol>
            {senses.length > 6 && (
              <div className={styles.footerRow}>
                <Button size="sm" variant="ghost" onClick={() => setShowAllSenses((v) => !v)}>
                  {showAllSenses ? 'Collapse senses' : `Show all ${senses.length} senses`}
                </Button>
              </div>
            )}
          </div>
        ) : fallbackFacts.length > 0 ? (
          <div>
            <h4 className={styles.sectionTitle}>Attested Facts ({fallbackFacts.length})</h4>
            <ol className={styles.list}>
              {visibleFacts.map((f, i) => (
                <li key={i} className={styles.listItem}>
                  <span className={styles.listText}>{f.fact}</span>
                  {f.witnesses != null && <Badge tone="confirmed">{f.witnesses}w</Badge>}
                </li>
              ))}
            </ol>
            {fallbackFacts.length > 6 && (
              <Button size="sm" variant="ghost" onClick={() => setShowAllSenses((v) => !v)}>
                {showAllSenses ? 'Collapse facts' : `Show all ${fallbackFacts.length} facts`}
              </Button>
            )}
          </div>
        ) : (
          <p className={styles.muted}>No lexical glosses recorded directly on this handle yet.</p>
        )}

        {readings.length > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>Cross-Lingual &amp; Lexicon Readings ({readings.length})</h4>
            <div className={styles.chipRow}>
              {readings.map((r, i) => (
                <Badge key={i} tone="accent">
                  {r.text}
                  {r.witnesses != null ? ` · ${r.witnesses}w` : ''}
                </Badge>
              ))}
            </div>
          </div>
        )}

        {connections.length > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>Lexical Highway Links ({connections.length})</h4>
            <div className={styles.chipRow}>
              {visibleConns.map((c, i) => (
                <span key={`${c.claim_id}:${i}`} className={styles.chipRow}>
                  <Badge>{c.relation}</Badge>
                  {c.to_id ? (
                    <EntityChip entity={{ id: c.to_id.toLowerCase(), label: c.to }} onSelect={onSelectEntity} />
                  ) : (
                    <Badge tone="structural">{c.to}</Badge>
                  )}
                </span>
              ))}
            </div>
            {connections.length > 12 && (
              <Button size="sm" variant="ghost" onClick={() => setShowAllConns((v) => !v)}>
                {showAllConns ? 'Show fewer links' : `Show all ${connections.length} links`}
              </Button>
            )}
          </div>
        )}
      </div>
    </SheetCard>
  );
}

export function WorldHero({ entity, raw, onSelectEntity }: ModalityRenderContext) {
  const [showAllProps, setShowAllProps] = useState(false);
  const [showAllIncoming, setShowAllIncoming] = useState(false);

  const groupedOut = useMemo(() => groupByPredicate(raw.consensus_out ?? []), [raw.consensus_out]);
  const groupedIn = useMemo(() => groupByPredicate(raw.consensus_in ?? []), [raw.consensus_in]);
  const facts = (raw.salient_facts ?? []).filter((f) => Boolean(f.fact));

  const visibleProps = showAllProps ? groupedOut : groupedOut.slice(0, 10);
  const visibleIn = showAllIncoming ? groupedIn : groupedIn.slice(0, 6);

  return (
    <SheetCard
      title="World Entity Infobox"
      subtitle="Attested properties, highways, and incoming entity links"
    >
      <div className={styles.stack}>
        {entity.highways.length > 0 && (
          <div className={styles.chipRow}>
            {entity.highways.map((h) => (
              <Badge key={h} tone="structural">
                {h}
              </Badge>
            ))}
          </div>
        )}

        {facts.length > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>Key Descriptions ({facts.length})</h4>
            <ul className={styles.list}>
              {facts.slice(0, 4).map((f, i) => (
                <li key={i} className={styles.listItem}>
                  <span className={styles.listText}>{f.fact}</span>
                  {f.witnesses != null && <Badge tone="confirmed">{f.witnesses}w</Badge>}
                </li>
              ))}
            </ul>
          </div>
        )}

        {groupedOut.length > 0 ? (
          <div>
            <h4 className={styles.sectionTitle}>Attested Properties ({groupedOut.length} predicates)</h4>
            <dl className={styles.infobox}>
              {visibleProps.map(([pred, rows]) => (
                <div key={pred} className={styles.infoRow}>
                  <dt className={styles.infoKey}>{pred}</dt>
                  <dd className={styles.infoVal}>
                    {rows.map((r, i) => (
                      <EntityChip
                        key={`${r.entity_id_hex}:${i}`}
                        entity={{ id: r.entity_id_hex.toLowerCase(), label: r.entity_label }}
                        onSelect={onSelectEntity}
                      />
                    ))}
                  </dd>
                </div>
              ))}
            </dl>
            {groupedOut.length > 10 && (
              <Button size="sm" variant="ghost" onClick={() => setShowAllProps((v) => !v)}>
                {showAllProps ? 'Show fewer properties' : `Show all ${groupedOut.length} property groups`}
              </Button>
            )}
          </div>
        ) : (
          <p className={styles.muted}>No outgoing property claims loaded for this world entity.</p>
        )}

        {groupedIn.length > 0 && (
          <div>
            <h4 className={styles.sectionTitle}>Referenced By ({groupedIn.length} incoming relations)</h4>
            <dl className={styles.infobox}>
              {visibleIn.map(([pred, rows]) => (
                <div key={pred} className={styles.infoRow}>
                  <dt className={styles.infoKey}>← {pred}</dt>
                  <dd className={styles.infoVal}>
                    {rows.slice(0, 12).map((r, i) => (
                      <EntityChip
                        key={`${r.entity_id_hex}:${i}`}
                        entity={{ id: r.entity_id_hex.toLowerCase(), label: r.entity_label }}
                        onSelect={onSelectEntity}
                      />
                    ))}
                    {rows.length > 12 && <Badge>+{rows.length - 12} more</Badge>}
                  </dd>
                </div>
              ))}
            </dl>
            {groupedIn.length > 6 && (
              <Button size="sm" variant="ghost" onClick={() => setShowAllIncoming((v) => !v)}>
                {showAllIncoming ? 'Show fewer incoming groups' : `Show all ${groupedIn.length} incoming groups`}
              </Button>
            )}
          </div>
        )}
      </div>
    </SheetCard>
  );
}
