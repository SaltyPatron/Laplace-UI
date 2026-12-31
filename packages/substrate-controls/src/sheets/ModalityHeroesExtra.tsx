import { entityApi, useResource } from '@laplace/sdk';
import { Badge, Button, SheetCard } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';
import type { ModalityRenderContext } from '../registry/modalityRegistry.js';

export function MathHero({ entity, raw, onSelectEntity }: ModalityRenderContext) {
  const bankEntries = Object.entries(entity.banks).filter(([, v]) => Boolean(v));
  const outClaims = (raw.consensus_out ?? []).slice(0, 6);
  const facts = (raw.salient_facts ?? []).filter((f) => Boolean(f.fact)).slice(0, 5);
  return (
    <SheetCard title="Mathematical Object & Proof Context" subtitle="Formal banks, definitions, and proof links">
      <div>
        <code>{entity.ref.label}</code>
      </div>
      {bankEntries.length > 0 && (
        <div>
          {bankEntries.map(([k, v]) => (
            <Badge key={k} tone="accent">{k}: {v}</Badge>
          ))}
        </div>
      )}
      {outClaims.length > 0 ? (
        <ol>
          {outClaims.map((c, i) => (
            <li key={`${c.entity_id_hex}:${i}`}>
              <Badge>{c.type}</Badge>{' '}
              <EntityChip entity={{ id: c.entity_id_hex, label: c.entity_label }} onSelect={onSelectEntity} />
              {c.witnesses != null && <Badge tone="confirmed">{c.witnesses} w</Badge>}
            </li>
          ))}
        </ol>
      ) : facts.length > 0 ? (
        <ol>
          {facts.map((f, i) => (
            <li key={i}>{f.fact}</li>
          ))}
        </ol>
      ) : null}
    </SheetCard>
  );
}

export function CodeHero({ entity, raw, onSelectEntity }: ModalityRenderContext) {
  const containers = useResource({
    key: `code-containers:${entity.ref.id}`,
    read: (s) => entityApi.fetchContainers(entity.ref.id, { limit: 6 }, { signal: s }),
  });

  const witnessMap = new Map<string, number>();
  for (const row of [...(raw.consensus_out ?? []), ...(raw.consensus_in ?? [])]) {
    for (const sp of row.spiders ?? []) {
      witnessMap.set(sp.witness_label, (witnessMap.get(sp.witness_label) ?? 0) + 1);
    }
  }
  const witnesses = [...witnessMap.entries()].slice(0, 6);

  return (
    <SheetCard title="Source Code & AST Verification" subtitle="Canonical code entity in Merkle syntax tree with toolchain witnesses">
      <pre>
        <code>{entity.ref.label}</code>
      </pre>
      {(containers.data?.containers?.length ?? 0) > 0 && (
        <div>
          <strong>Containing Modules:</strong>{' '}
          {containers.data!.containers.map((c, idx) => (
            <EntityChip key={`${c.container_id_hex}:${idx}`} entity={{ id: c.container_id_hex, label: c.container_label || c.container_id_hex.slice(0, 10) }} onSelect={onSelectEntity} />
          ))}
        </div>
      )}
      {witnesses.length > 0 && (
        <div>
          <strong>Toolchain &amp; Source Witnesses:</strong>{' '}
          {witnesses.map(([label, count]) => (
            <Badge key={label} tone="confirmed">
              {label} ({count})
            </Badge>
          ))}
        </div>
      )}
    </SheetCard>
  );
}

export function DocumentHero({ entity, onSelectEntity }: ModalityRenderContext) {
  const containers = useResource({
    key: `doc-containers:${entity.ref.id}`,
    read: (s) => entityApi.fetchContainers(entity.ref.id, { limit: 6 }, { signal: s }),
  });

  return (
    <SheetCard
      title="Document Composition"
      subtitle="Byte-exact content-addressed file root"
      actions={
        <a href={`/v1/content/${encodeURIComponent(entity.ref.id)}/raw`} download={entity.ref.label || `${entity.ref.id}.bin`}>
          <Button size="sm" variant="secondary">Download Raw Bytes</Button>
        </a>
      }
    >
      <p><strong>{entity.ref.label}</strong></p>
      {(containers.data?.containers?.length ?? 0) > 0 && (
        <div>
          <strong>Editions / Collections:</strong>{' '}
          {containers.data!.containers.map((c, idx) => (
            <EntityChip key={`${c.container_id_hex}:${idx}`} entity={{ id: c.container_id_hex, label: c.container_label || c.container_id_hex.slice(0, 10) }} onSelect={onSelectEntity} />
          ))}
        </div>
      )}
    </SheetCard>
  );
}
