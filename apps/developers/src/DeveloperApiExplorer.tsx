import { useMemo, useState } from 'react';
import { Copy, Download, Play } from 'lucide-react';
import { adminApi, defaultClient, searchApi, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, SplitPane, StateFrame, Switch, TextArea } from '@laplace/ui';
import { DeveloperContractsTab } from './DeveloperContractsTab.js';
import styles from './DevelopersApp.module.css';

export function DeveloperApiExplorer() {
  const [mode, setMode] = useState<'ops' | 'contracts'>('ops');
  const [draft, setDraft] = useState('dog');
  const [resolved, setResolved] = useState('739118a25a01c0155d0689e390715dda');
  const [fullScan, setFullScan] = useState(false);
  const [consensusLimit, setConsensusLimit] = useState('80');
  const [evidenceLimit, setEvidenceLimit] = useState('40');
  const [catalogFilter, setCatalogFilter] = useState('');
  const [selectedOp, setSelectedOp] = useState('ops.api');
  const [opArgs, setOpArgs] = useState('{}');
  const [opRes, setOpRes] = useState<Record<string, unknown> | null>(null);
  const [opErr, setOpErr] = useState<string | null>(null);
  const [opBusy, setOpBusy] = useState(false);
  const [snippetTab, setSnippetTab] = useState<'http' | 'mcp' | 'cli'>('http');
  const [copied, setCopied] = useState(false);

  const entityQuery = useMemo(() => {
    const qs = new URLSearchParams();
    if (fullScan) qs.set('full', 'true');
    else {
      if (consensusLimit.trim()) qs.set('consensus_limit', consensusLimit.trim());
      if (evidenceLimit.trim()) qs.set('evidence_limit', evidenceLimit.trim());
    }
    return qs.toString();
  }, [fullScan, consensusLimit, evidenceLimit]);

  const read = useResource({
    key: `dev:entity:${resolved}:${entityQuery}`,
    enabled: /^[0-9a-f]{32}$/i.test(resolved),
    read: (s) =>
      defaultClient.getJson<Record<string, unknown>>(
        `/v1/explore/entities/${resolved}${entityQuery ? `?${entityQuery}` : ''}`,
        { signal: s },
      ),
  });

  const catalog = useResource({
    key: 'dev:ops-catalog',
    read: (s) => adminApi.opsCatalog({ signal: s }),
  });

  const allOps = catalog.data?.operations ?? [];
  const ops = useMemo(() => {
    const q = catalogFilter.trim().toLowerCase();
    return q ? allOps.filter((o) => JSON.stringify(o).toLowerCase().includes(q)) : allOps;
  }, [allOps, catalogFilter]);

  const activeOpMeta = useMemo(
    () => allOps.find((o) => String(o.name ?? '') === selectedOp.trim()) ?? null,
    [allOps, selectedOp],
  );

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

  function downloadEntityJson() {
    if (!read.data) return;
    const blob = new Blob([JSON.stringify(read.data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `laplace-${resolved}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://dev.hartonomous.com';
  const entityPath = `/v1/explore/entities/${resolved}${entityQuery ? `?${entityQuery}` : ''}`;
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
        <div className={styles.inlineBar}>
          <Button size="sm" variant={mode === 'ops' ? 'primary' : 'secondary'} onClick={() => setMode('ops')}>
            Native Operations &amp; Entity Read ({allOps.length || 302})
          </Button>
          <Button size="sm" variant={mode === 'contracts' ? 'primary' : 'secondary'} onClick={() => setMode('contracts')}>
            Live HTTP OpenAPI &amp; MCP Tool Discovery
          </Button>
        </div>
      </BentoCell>

      {mode === 'contracts' ? (
        <BentoCell span={12}>
          <DeveloperContractsTab />
        </BentoCell>
      ) : (
        <BentoCell span={12}>
          <SplitPane
            leftPercent={52}
            left={
              <SheetCard
                title={`Native Operations Catalog (${ops.length}${ops.length !== allOps.length ? ` of ${allOps.length}` : ''})`}
                subtitle="Select any operation to inspect its signature, execute it live, or copy HTTP, MCP, and CLI snippets"
              >
                <div className={styles.stack}>
                  <Input
                    type="search"
                    aria-label="Filter operations"
                    placeholder="Filter operations (salience, chess, highway, realize, blake3)…"
                    value={catalogFilter}
                    onChange={(e) => setCatalogFilter(e.target.value)}
                  />
                  <StateFrame status={catalog.status} error={catalog.error} onRetry={() => catalog.reload()}>
                    <div className={styles.catalogScroll}>
                      <DataGrid
                        label="Operations catalog"
                        rows={ops}
                        rowKey={(o, i) => String(o.name ?? i)}
                        coverage={{ loaded: ops.length, total: allOps.length, truncated: false, scope: 'Registered substrate operations' }}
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
                                  <code className={styles.opNameCode}>{nm}</code>
                                </Button>
                              );
                            },
                          },
                          {
                            key: 'meta',
                            label: 'Access & Returns',
                            render: (o) => (
                              <div className={styles.inlineBar}>
                                {o.destructive ? <Badge tone="refuted">destructive</Badge> : o.writable ? <Badge tone="contested">write</Badge> : <Badge tone="confirmed">read</Badge>}
                                <Badge>{String(o.returns ?? '—')}</Badge>
                              </div>
                            ),
                          },
                          { key: 'args', label: 'Args', defaultVisible: false, render: (o) => <code>{String(o.args ?? '') || '()'}</code> },
                        ]}
                      />
                    </div>
                  </StateFrame>
                </div>
              </SheetCard>
            }
            right={
              <div className={styles.rightCol}>
                <SheetCard
                  title={`Operation Invoker · ${selectedOp}`}
                  subtitle="Execute read operations live and copy HTTP, MCP JSON-RPC, or CLI equivalents"
                >
                  <div className={styles.stack}>
                    <div className={styles.inlineBar}>
                      {(['http', 'mcp', 'cli'] as const).map((t) => (
                        <Button key={t} size="sm" variant={snippetTab === t ? 'primary' : 'ghost'} onClick={() => setSnippetTab(t)}>
                          {t.toUpperCase()}
                        </Button>
                      ))}
                      <Button size="sm" variant="secondary" icon={<Copy size={12} />} onClick={() => void copySnippet()}>
                        {copied ? 'Copied' : 'Copy Snippet'}
                      </Button>
                    </div>
                    {activeOpMeta && (
                      <div className={styles.sigBox}>
                        <Badge tone={activeOpMeta.destructive ? 'refuted' : activeOpMeta.writable ? 'contested' : 'confirmed'}>
                          {activeOpMeta.destructive ? 'destructive' : activeOpMeta.writable ? 'write' : 'read'}
                        </Badge>
                        <Badge>returns {String(activeOpMeta.returns ?? '—')}</Badge>
                        <code>({String(activeOpMeta.args ?? '')})</code>
                      </div>
                    )}
                    <pre>
                      <code>{snippet}</code>
                    </pre>
                    <Input aria-label="Operation name" value={selectedOp} onChange={(e) => setSelectedOp(e.target.value)} />
                    <TextArea mono aria-label="Operation JSON args" value={opArgs} onChange={(e) => setOpArgs(e.target.value)} />
                    <div className={styles.inlineBar}>
                      <Button variant="primary" size="sm" icon={<Play size={13} />} disabled={opBusy} onClick={() => void runOp()}>
                        {opBusy ? 'Running…' : `Run ${selectedOp}`}
                      </Button>
                      {opErr && <Badge tone="refuted">{opErr}</Badge>}
                    </div>
                    {opRes && <JsonInspector data={opRes} label={`${selectedOp} response`} initialDepth={1} />}
                  </div>
                </SheetCard>

                <SheetCard
                  title="Live Substrate Entity Read"
                  subtitle="Resolve any surface or 32-hex BLAKE3 handle with configurable scan bounds"
                  actions={
                    read.data ? (
                      <Button size="sm" variant="ghost" icon={<Download size={12} />} onClick={downloadEntityJson}>
                        Download JSON
                      </Button>
                    ) : undefined
                  }
                >
                  <div className={styles.stack}>
                    <div className={styles.inlineBar}>
                      <div className={styles.growInput}>
                        <Input
                          aria-label="Entity reference or BLAKE3 ID"
                          placeholder="Word, reference, or 32-hex entity ID (e.g. cumulonimbus)…"
                          value={draft}
                          onChange={(e) => setDraft(e.target.value)}
                          onKeyDown={(e) => { if (e.key === 'Enter') void lookup(); }}
                        />
                      </div>
                      <Button variant="primary" size="sm" onClick={() => void lookup()}>Read Entity JSON</Button>
                    </div>
                    <div className={styles.inlineBar}>
                      <Switch checked={fullScan} onChange={setFullScan} label="Full scan (unbounded)" />
                      {!fullScan && (
                        <>
                          <Input aria-label="Consensus limit" placeholder="Consensus limit (-1 = all)" value={consensusLimit} onChange={(e) => setConsensusLimit(e.target.value)} />
                          <Input aria-label="Evidence limit" placeholder="Evidence limit (-1 = all)" value={evidenceLimit} onChange={(e) => setEvidenceLimit(e.target.value)} />
                        </>
                      )}
                    </div>
                    {resolved && (
                      <pre>
                        <code>{`curl -s "${origin}${entityPath}"`}</code>
                      </pre>
                    )}
                    <StateFrame status={read.status} error={read.error} onRetry={() => read.reload()}>
                      {read.data && <JsonInspector data={read.data} label="Entity JSON payload" />}
                    </StateFrame>
                  </div>
                </SheetCard>
              </div>
            }
          />
        </BentoCell>
      )}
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
