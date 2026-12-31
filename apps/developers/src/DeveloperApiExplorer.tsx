import { useState } from 'react';
import { Copy, Play } from 'lucide-react';
import { adminApi, defaultClient, entityApi, searchApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, SplitPane, StateFrame, TextArea } from '@laplace/ui';

export function DeveloperApiExplorer() {
  const [draft, setDraft] = useState('dog');
  const [resolved, setResolved] = useState('739118a25a01c0155d0689e390715dda');
  const [catalogFilter, setCatalogFilter] = useState('');
  const [selectedOp, setSelectedOp] = useState('ops.api');
  const [opArgs, setOpArgs] = useState('{}');
  const [opRes, setOpRes] = useState<Record<string, unknown> | null>(null);
  const [opErr, setOpErr] = useState<string | null>(null);
  const [opBusy, setOpBusy] = useState(false);
  const [snippetTab, setSnippetTab] = useState<'http' | 'mcp' | 'cli'>('http');
  const [copied, setCopied] = useState(false);

  const read = useResource({
    key: `dev:entity:${resolved}`,
    enabled: /^[0-9a-f]{32}$/i.test(resolved),
    read: (s) => entityApi.fetchRawEntity(resolved, { signal: s }),
  });
  const catalog = useResource({
    key: 'dev:ops-catalog',
    read: (s) => adminApi.opsCatalog({ signal: s }),
  });

  async function lookup() {
    const clean = draft.trim();
    if (!clean) return;
    if (/^[0-9a-f]{32}$/i.test(clean)) {
      setResolved(clean.toLowerCase());
      return;
    }
    const r = await searchApi.resolve(clean);
    if (r.id_hex) setResolved(r.id_hex.toLowerCase());
  }

  async function runOp() {
    setOpBusy(true);
    setOpErr(null);
    try {
      const parsed = JSON.parse(opArgs || '{}') as Record<string, unknown>;
      setOpRes(await defaultClient.postJson<Record<string, unknown>>('/v1/op', { name: selectedOp.trim(), args: parsed, max_rows: 50 }));
    } catch (e) {
      setOpErr(e instanceof Error ? e.message : String(e));
    } finally {
      setOpBusy(false);
    }
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://dev.hartonomous.com';
  const snippet =
    snippetTab === 'http'
      ? `curl -s -X POST "${origin}/v1/op" \\\n  -H "Content-Type: application/json" \\\n  -d '${JSON.stringify({ name: selectedOp, args: JSON.parse(safeJson(opArgs)) })}'`
      : snippetTab === 'mcp'
        ? JSON.stringify(
            {
              jsonrpc: '2.0',
              id: 1,
              method: 'tools/call',
              params: { name: 'op', arguments: { name: selectedOp, args: JSON.parse(safeJson(opArgs)) } },
            },
            null,
            2,
          )
        : `laplace op ${selectedOp} --args '${safeJson(opArgs)}'`;

  const ops = (catalog.data?.operations ?? []).filter(
    (o) => !catalogFilter.trim() || JSON.stringify(o).toLowerCase().includes(catalogFilter.trim().toLowerCase()),
  );

  async function copySnippet() {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1400);
    } catch { /* ignore */ }
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SplitPane
          leftPercent={52}
          left={
            <SheetCard
              title={`Native Operations Catalog (${ops.length})`}
              subtitle="Click any operation to load it into the Split-Pane Invoker & HTTP/MCP/CLI generator (#2099)"
              actions={
                <Input
                  type="search"
                  aria-label="Filter operations"
                  placeholder="Filter ops (salience, chess, highway, realize)…"
                  value={catalogFilter}
                  onChange={(e) => setCatalogFilter(e.target.value)}
                />
              }
            >
              <StateFrame status={catalog.status} error={catalog.error} onRetry={() => catalog.reload()}>
                <DataGrid
                  label="Operations catalog"
                  rows={ops.slice(0, 150)}
                  rowKey={(o, i) => String(o.name ?? i)}
                  columns={[
                    {
                      key: 'name',
                      label: 'Operation',
                      sortable: true,
                      sortValue: (o) => String(o.name ?? ''),
                      render: (o) => {
                        const nm = String(o.name ?? '');
                        return (
                          <Button size="sm" variant={selectedOp === nm ? 'primary' : 'ghost'} onClick={() => { setSelectedOp(nm); setOpRes(null); setOpErr(null); }}>
                            <code>{nm}</code>
                          </Button>
                        );
                      },
                    },
                    { key: 'returns', label: 'Returns', render: (o) => <Badge>{String(o.returns ?? '—')}</Badge> },
                    { key: 'args', label: 'Args', defaultVisible: false, render: (o) => <code>{String(o.args ?? '') || '()'}</code> },
                    {
                      key: 'access',
                      label: 'Access',
                      render: (o) =>
                        o.destructive ? <Badge tone="refuted">destructive</Badge> : o.writable ? <Badge tone="contested">write</Badge> : <Badge tone="confirmed">read</Badge>,
                    },
                  ]}
                />
              </StateFrame>
            </SheetCard>
          }
          right={
            <SheetCard
              title={`Operation Invoker & Snippets · ${selectedOp}`}
              subtitle="Run read operations live and copy exact HTTP, MCP JSON-RPC, or CLI equivalents (#2099, #2152)"
              actions={
                <>
                  {(['http', 'mcp', 'cli'] as const).map((t) => (
                    <Button key={t} size="sm" variant={snippetTab === t ? 'primary' : 'ghost'} onClick={() => setSnippetTab(t)}>
                      {t.toUpperCase()}
                    </Button>
                  ))}
                  <Button size="sm" variant="ghost" icon={<Copy size={12} />} onClick={() => void copySnippet()}>
                    {copied ? 'Copied' : 'Copy'}
                  </Button>
                </>
              }
            >
              <pre>
                <code>{snippet}</code>
              </pre>
              <Input aria-label="Operation name" value={selectedOp} onChange={(e) => setSelectedOp(e.target.value)} />
              <TextArea mono aria-label="Operation JSON args" value={opArgs} onChange={(e) => setOpArgs(e.target.value)} />
              <Button variant="primary" size="sm" icon={<Play size={13} />} disabled={opBusy} onClick={() => void runOp()}>
                {opBusy ? 'Running…' : `Run ${selectedOp}`}
              </Button>
              {opErr && <Badge tone="refuted">{opErr}</Badge>}
              {opRes && <JsonInspector data={opRes} label={`${selectedOp} response`} initialDepth={1} />}
            </SheetCard>
          }
        />
      </BentoCell>

      <BentoCell span={12}>
        <SheetCard title="Live Substrate Entity Read" subtitle="Resolve any surface or 32-hex BLAKE3 handle and inspect the raw JSON contract (#2152)">
          <div>
            <Input
              aria-label="Entity reference or BLAKE3 ID"
              placeholder="Word, reference, or 32-hex entity ID (e.g. cumulonimbus)…"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') void lookup(); }}
            />
            <Button variant="primary" size="sm" onClick={() => void lookup()}>Read Entity JSON</Button>
          </div>
          {resolved && (
            <pre>
              <code>{`curl -s "${origin}/v1/explore/entities/${resolved}"`}</code>
            </pre>
          )}
          <StateFrame status={read.status} error={read.error} onRetry={() => read.reload()}>
            {read.data && <JsonInspector data={read.data} label="Entity JSON payload" />}
          </StateFrame>
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}

function safeJson(raw: string): string {
  try {
    return JSON.stringify(JSON.parse(raw || '{}'));
  } catch {
    return '{}';
  }
}
