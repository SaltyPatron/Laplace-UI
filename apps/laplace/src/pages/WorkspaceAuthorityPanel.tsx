import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck } from 'lucide-react';
import { defaultClient, useResource } from '@laplace/sdk';
import { Badge, BentoCell, Button, DataGrid, SheetCard, StateFrame } from '@laplace/ui';
import styles from './Pages.module.css';

interface AuthorityPackage {
  package_id: string;
  display_name: string;
  visibility: string;
  granted: boolean;
  min_trust: number;
  updated_at: string;
  witness_ids: string[];
}

interface AuthorityPackageListResponse {
  tenant: string;
  include_all?: boolean;
  packages: AuthorityPackage[];
}

export function WorkspaceAuthorityPanel() {
  const navigate = useNavigate();
  const [loaded, setLoaded] = useState(false);

  const list = useResource({
    key: 'ws:authority-packages',
    enabled: loaded,
    read: (s) => defaultClient.getJson<AuthorityPackageListResponse>('/v1/authority/packages', { signal: s }),
  });

  const rows = list.data?.packages ?? [];

  return (
    <BentoCell span={12}>
      <SheetCard
        title="Knowledge & Authority Packages"
        subtitle="Workspace package grants, minimum trust gates, and eligible substrate witnesses"
        icon={<ShieldCheck size={16} />}
        actions={
          <Button
            size="sm"
            variant={loaded ? 'ghost' : 'primary'}
            onClick={() => {
              if (!loaded) setLoaded(true);
              else list.reload();
            }}
          >
            {loaded ? 'Refresh Access' : 'Check Package Access'}
          </Button>
        }
      >
        {!loaded ? (
          <p className={styles.heroSub}>
            Grants apply to your active workspace. Check access to inspect curated knowledge packages and launch scoped Ask sessions.
          </p>
        ) : (
          <StateFrame status={list.status} error={list.error} emptyMessage="No authority packages returned for this workspace." onRetry={() => list.reload()}>
            <DataGrid
              label="Knowledge authority packages"
              rows={rows}
              rowKey={(p) => p.package_id}
              columns={[
                { key: 'name', label: 'Package', render: (p) => <><strong>{p.display_name}</strong> <code>{p.package_id}</code></> },
                { key: 'vis', label: 'Visibility', render: (p) => <Badge>{p.visibility}</Badge> },
                { key: 'grant', label: 'Access', render: (p) => <Badge tone={p.granted ? 'confirmed' : 'neutral'}>{p.granted ? 'Granted' : 'Not granted'}</Badge> },
                { key: 'trust', label: 'Min Trust', render: (p) => <code>{p.min_trust}</code> },
                { key: 'wit', label: 'Witnesses', render: (p) => <code>{p.witness_ids?.length ?? 0}</code> },
                {
                  key: 'ask',
                  label: 'Action',
                  render: (p) =>
                    p.granted && (p.witness_ids?.length ?? 0) > 0 ? (
                      <Button size="sm" variant="secondary" onClick={() => navigate(`/ask?package=${encodeURIComponent(p.package_id)}`)}>
                        Start Scoped Ask
                      </Button>
                    ) : (
                      <span>—</span>
                    ),
                },
              ]}
            />
          </StateFrame>
        )}
      </SheetCard>
    </BentoCell>
  );
}
