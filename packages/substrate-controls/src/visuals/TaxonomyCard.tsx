import { RefreshCw } from 'lucide-react';
import { entityApi, useResource, type EntityRef } from '@laplace/sdk';
import { Badge, Button, StateFrame } from '@laplace/ui';
import { EntityChip } from '../core/EntityChip.js';

export function TaxonomyCard({ entityId, onSelectEntity }: { entityId: string; onSelectEntity?: (e: EntityRef) => void }) {
  const tax = useResource({
    key: `taxonomy:${entityId}`,
    read: (s) => entityApi.fetchTaxonomy(entityId, { signal: s }),
    isEmpty: (d) => (d.broader?.length ?? 0) === 0 && (d.narrower?.length ?? 0) === 0,
  });

  const broader = tax.data?.broader ?? [];
  const narrower = tax.data?.narrower ?? [];

  return (
    <StateFrame status={tax.status} error={tax.error} emptyMessage="No hypernym or subclass taxonomy links returned." onRetry={() => tax.reload()}>
      {tax.data && (
        <div>
          <div>
            <strong>Broader Classes ({broader.length})</strong>{' '}
            <Button size="sm" variant="ghost" icon={<RefreshCw size={12} />} onClick={() => tax.reload()}>
              Refresh
            </Button>
          </div>
          <div>
            {broader.length === 0 ? (
              <Badge>None recorded</Badge>
            ) : (
              broader.map((n) => (
                <EntityChip
                  key={n.id_hex}
                  entity={{ id: n.id_hex, label: n.label, kind: n.eff_mu != null ? `μ ${n.eff_mu.toFixed(0)}` : undefined }}
                  onSelect={onSelectEntity}
                />
              ))
            )}
          </div>
          <div>
            <strong>Subclasses &amp; Members ({narrower.length})</strong>
          </div>
          <div>
            {narrower.length === 0 ? (
              <Badge>None recorded</Badge>
            ) : (
              narrower.map((n) => (
                <EntityChip
                  key={n.id_hex}
                  entity={{ id: n.id_hex, label: n.label, kind: n.eff_mu != null ? `μ ${n.eff_mu.toFixed(0)}` : undefined }}
                  onSelect={onSelectEntity}
                />
              ))
            )}
          </div>
        </div>
      )}
    </StateFrame>
  );
}
