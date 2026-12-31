import { useMemo, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { defaultClient } from '@laplace/sdk';
import { Badge, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame } from '@laplace/ui';
import styles from './DevelopersApp.module.css';

interface ContractRow {
  name: string;
  description: string;
  contract: unknown;
}

const MCP_VERSION = '2025-06-18';

async function fetchHttpOpenApi(): Promise<{ version: string; rows: ContractRow[] }> {
  const doc = await defaultClient.getJson<{
    info?: { version?: string };
    paths?: Record<string, Record<string, { summary?: string; tags?: string[] }>>;
  }>('/openapi/v1.json');
  const rows: ContractRow[] = Object.entries(doc.paths ?? {}).flatMap(([path, ops]) =>
    Object.entries(ops)
      .filter(([verb]) => /^(get|post|put|patch|delete|head|options)$/i.test(verb))
      .map(([verb, op]) => ({
        name: `${verb.toUpperCase()} ${path}`,
        description: op.summary || op.tags?.join(', ') || '',
        contract: op,
      })),
  );
  return { version: doc.info?.version ?? 'v1', rows };
}

async function fetchMcpTools(): Promise<{ version: string; rows: ContractRow[] }> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Accept: 'application/json, text/event-stream',
  };
  async function rpc(method: string, id?: number, params: object = {}) {
    const res = await fetch('/v1/mcp', {
      method: 'POST',
      credentials: 'include',
      headers,
      body: JSON.stringify({ jsonrpc: '2.0', method, id, params }),
    });
    if (!res.ok) throw new Error(`MCP discovery returned HTTP ${res.status}`);
    if (method === 'initialize') {
      const sid = res.headers.get('Mcp-Session-Id');
      if (sid) headers['Mcp-Session-Id'] = sid;
    }
    if (id === undefined) return null;
    const body = (await res.json()) as { error?: { message?: string }; result?: Record<string, unknown> };
    if (body.error) throw new Error(body.error.message || 'MCP discovery error');
    return body.result ?? {};
  }
  try {
    const init = (await rpc('initialize', 1, {
      protocolVersion: MCP_VERSION,
      capabilities: {},
      clientInfo: { name: 'laplace-ui', version: '1.0' },
    })) as { serverInfo?: { version?: string } } | null;
    headers['MCP-Protocol-Version'] = MCP_VERSION;
    await rpc('notifications/initialized');
    const list = (await rpc('tools/list', 2)) as { tools?: { name: string; description?: string; inputSchema?: unknown }[] } | null;
    const rows: ContractRow[] = (list?.tools ?? []).map((t) => ({
      name: t.name,
      description: t.description ?? '',
      contract: t.inputSchema ?? {},
    }));
    return { version: init?.serverInfo?.version ?? MCP_VERSION, rows };
  } finally {
    if (headers['Mcp-Session-Id']) {
      await fetch('/v1/mcp', { method: 'DELETE', credentials: 'include', headers }).catch(() => {});
    }
  }
}

export function DeveloperContractsTab() {
  const [channel, setChannel] = useState<'HTTP' | 'MCP'>('HTTP');
  const [filter, setFilter] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [version, setVersion] = useState<string | null>(null);
  const [rows, setRows] = useState<ContractRow[] | null>(null);
  const [selected, setSelected] = useState<ContractRow | null>(null);

  async function discover(nextChannel: 'HTTP' | 'MCP' = channel) {
    setBusy(true);
    setErr(null);
    setSelected(null);
    try {
      const res = nextChannel === 'HTTP' ? await fetchHttpOpenApi() : await fetchMcpTools();
      setVersion(res.version);
      setRows(res.rows);
      if (res.rows[0]) setSelected(res.rows[0]);
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
      setRows(null);
    } finally {
      setBusy(false);
    }
  }

  const filtered = useMemo(() => {
    const q = filter.trim().toLowerCase();
    return (rows ?? []).filter((r) => !q || `${r.name} ${r.description}`.toLowerCase().includes(q));
  }, [rows, filter]);

  return (
    <SheetCard
      title={`Live ${channel} Contract Discovery${rows ? ` (${filtered.length} of ${rows.length})` : ''}`}
      subtitle="Inspect live OpenAPI HTTP endpoints or negotiate a temporary MCP JSON-RPC session for tool schemas"
      actions={
        <div className={styles.inlineBar}>
          <Button size="sm" variant={channel === 'HTTP' ? 'primary' : 'ghost'} onClick={() => { setChannel('HTTP'); void discover('HTTP'); }}>
            HTTP OpenAPI
          </Button>
          <Button size="sm" variant={channel === 'MCP' ? 'primary' : 'ghost'} onClick={() => { setChannel('MCP'); void discover('MCP'); }}>
            MCP Tools
          </Button>
          <Button size="sm" variant="secondary" icon={<RefreshCw size={12} />} disabled={busy} onClick={() => void discover(channel)}>
            {busy ? 'Discovering…' : `Load ${channel}`}
          </Button>
        </div>
      }
    >
      <div className={styles.stack}>
        <div className={styles.inlineBar}>
          {version && <Badge tone="confirmed">{channel} v{version}</Badge>}
          <span className={styles.mutedText}>
            Applications authenticate with <code>Authorization: Bearer YOUR_API_KEY</code>. Loading MCP opens and closes a temporary discovery session.
          </span>
        </div>
        {err && <StateFrame status="error" error={new Error(err)} onRetry={() => void discover(channel)} />}
        {!rows && !busy && !err && (
          <StateFrame status="empty" emptyMessage={`Click "Load ${channel}" above to discover the live ${channel} contract from this host.`} />
        )}
        {rows && (
          <>
            <Input
              type="search"
              aria-label="Filter contract operations"
              placeholder="Filter endpoints or MCP tools (models, query, embeddings, chess, explore)…"
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
            />
            <div className={styles.catalogScroll}>
              <DataGrid
                label={`${channel} contract catalog`}
                rows={filtered}
                rowKey={(r) => r.name}
                coverage={{ loaded: filtered.length, total: rows.length, truncated: false, scope: `${channel} contract` }}
                columns={[
                  {
                    key: 'name',
                    label: channel === 'HTTP' ? 'Endpoint' : 'MCP Tool',
                    sortable: true,
                    sortValue: (r) => r.name,
                    render: (r) => (
                      <Button size="sm" variant={selected?.name === r.name ? 'primary' : 'ghost'} onClick={() => setSelected(r)}>
                        <code className={styles.opNameCode}>{r.name}</code>
                      </Button>
                    ),
                  },
                  { key: 'desc', label: 'Summary', render: (r) => <span>{r.description || '—'}</span> },
                ]}
              />
            </div>
            {selected && (
              <JsonInspector data={selected.contract} label={`Schema · ${selected.name}`} initialDepth={2} />
            )}
          </>
        )}
      </div>
    </SheetCard>
  );
}
