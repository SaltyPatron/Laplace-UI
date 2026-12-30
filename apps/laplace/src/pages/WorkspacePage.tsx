import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Code2, Cpu, FileUp, Sparkles } from 'lucide-react';
import { useResource, useTrailStore, workspaceApi } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame, TextArea } from '@laplace/ui';
import styles from './Pages.module.css';

export function WorkspacePage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = (params.get('tab') as 'data' | 'foundry' | 'code') || 'data';

  // Preserved Code prompt, search hits & completion receipt across Back navigation (#2181)
  const savedCode = useTrailStore((s) => s.getDraft('workspace:code'));
  const saveDraft = useTrailStore((s) => s.saveDraft);
  const [codeQuery, setCodeQuery] = useState(String(savedCode?.query ?? ''));
  const [codeHits, setCodeHits] = useState<Record<string, unknown>[]>((savedCode?.hits as Record<string, unknown>[]) ?? []);
  const [codeTotal, setCodeTotal] = useState<number | null>((savedCode?.total as number | null) ?? null);
  const [codeTruncated, setCodeTruncated] = useState(Boolean(savedCode?.truncated));
  const [codePrompt, setCodePrompt] = useState(String(savedCode?.prompt ?? ''));
  const [codeCompletion, setCodeCompletion] = useState<Record<string, unknown> | null>(
    (savedCode?.completion as Record<string, unknown> | null) ?? null,
  );
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeErr, setCodeErr] = useState<string | null>(null);

  const [fileName, setFileName] = useState('note.txt');
  const [fileText, setFileText] = useState('');
  const [admitStatus, setAdmitStatus] = useState<string | null>(null);
  const files = useResource({
    key: 'workspace:files',
    enabled: tab === 'data',
    read: (signal) => workspaceApi.contentList(50, { signal }),
    isEmpty: (d) => (d.items?.length ?? 0) === 0,
  });

  const [recipeText, setRecipeText] = useState('name sample\ncategory lexical\nwitness Sample\n');
  const [recipeResult, setRecipeResult] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    saveDraft('workspace:code', {
      query: codeQuery,
      hits: codeHits,
      total: codeTotal,
      truncated: codeTruncated,
      prompt: codePrompt,
      completion: codeCompletion,
    });
  }, [codeQuery, codeHits, codeTotal, codeTruncated, codePrompt, codeCompletion, saveDraft]);

  async function runCodeSearch() {
    if (!codeQuery.trim()) return;
    setCodeBusy(true);
    setCodeErr(null);
    try {
      const res = await workspaceApi.codeSearch(codeQuery.trim(), 30);
      setCodeHits(res.hits ?? []);
      setCodeTotal(res.total ?? null);
      setCodeTruncated(Boolean(res.truncated));
    } catch (err) {
      setCodeErr(err instanceof Error ? err.message : 'Code search failed.');
    } finally {
      setCodeBusy(false);
    }
  }

  async function runCodeComplete() {
    if (!codePrompt.trim()) return;
    setCodeBusy(true);
    setCodeErr(null);
    try {
      const res = await workspaceApi.codeComplete({ prompt: codePrompt.trim(), ooda_rounds: 1 });
      setCodeCompletion(res);
    } catch (err) {
      setCodeErr(err instanceof Error ? err.message : 'Code completion failed.');
    } finally {
      setCodeBusy(false);
    }
  }

  async function admitFile() {
    if (!fileName.trim() || !fileText) return;
    setAdmitStatus('Admitting to substrate…');
    try {
      const res = await workspaceApi.admitText({ name: fileName.trim(), text: fileText });
      setAdmitStatus(`Admitted: ${String(res.content_id ?? res.file_id ?? 'recorded')}`);
      files.reload();
    } catch (err) {
      setAdmitStatus(err instanceof Error ? err.message : 'Admission failed.');
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <div className={styles.rowBar}>
          <Button variant={tab === 'data' ? 'primary' : 'secondary'} icon={<FileUp size={15} />} onClick={() => setParams({ tab: 'data' })}>
            My Data (Vault)
          </Button>
          <Button variant={tab === 'foundry' ? 'primary' : 'secondary'} icon={<Cpu size={15} />} onClick={() => setParams({ tab: 'foundry' })}>
            Foundry &amp; Recipes
          </Button>
          <Button variant={tab === 'code' ? 'primary' : 'secondary'} icon={<Code2 size={15} />} onClick={() => setParams({ tab: 'code' })}>
            Code Intelligence
          </Button>
        </div>
      </BentoCell>

      {tab === 'data' && (
        <>
          <BentoCell span={5}>
            <SheetCard title="Admit Content to Substrate" subtitle="Witnessed as UserPromptContent with exact BLAKE3 round-trip">
              <Input placeholder="Filename (e.g. notes.md)" value={fileName} onChange={(e) => setFileName(e.target.value)} />
              <TextArea placeholder="Paste UTF-8 text or code…" value={fileText} onChange={(e) => setFileText(e.target.value)} />
              <Button variant="primary" disabled={!fileName.trim() || !fileText} onClick={() => void admitFile()}>
                Admit file
              </Button>
              {admitStatus && <p className={styles.heroSub}>{admitStatus}</p>}
            </SheetCard>
          </BentoCell>
          <BentoCell span={7}>
            <SheetCard title="Admitted Workspace Files" subtitle="Recorded file receipts in your active workspace">
              <StateFrame status={files.status} error={files.error} emptyMessage="No files admitted in this workspace yet." onRetry={() => files.reload()}>
                <DataGrid
                  label="Admitted files"
                  rows={files.data?.items ?? []}
                  rowKey={(r, i) => String(r.file_id ?? i)}
                  columns={[
                    { key: 'name', label: 'File', render: (r) => <strong>{String(r.name ?? r.path ?? '—')}</strong> },
                    { key: 'bytes', label: 'Bytes', render: (r) => String(r.bytes ?? '—') },
                    {
                      key: 'file_id',
                      label: 'Entity Sheet',
                      render: (r) =>
                        typeof r.file_id === 'string' ? (
                          <Button size="sm" variant="ghost" onClick={() => navigate(`/entity/${r.file_id}`)}>
                            Open Sheet
                          </Button>
                        ) : (
                          '—'
                        ),
                    },
                  ]}
                />
              </StateFrame>
            </SheetCard>
          </BentoCell>
        </>
      )}

      {tab === 'foundry' && (
        <BentoCell span={12}>
          <SheetCard title="Recipe Compiler & Mold-a-Model Studio" subtitle="Validate .recipe DSL declarations before admission or GGUF export">
            <TextArea mono value={recipeText} onChange={(e) => setRecipeText(e.target.value)} />
            <Button
              variant="primary"
              onClick={() =>
                void workspaceApi
                  .compileRecipe(recipeText)
                  .then(setRecipeResult)
                  .catch((err) => setRecipeResult({ error: err instanceof Error ? err.message : String(err) }))
              }
            >
              Validate &amp; Compile Recipe
            </Button>
            {recipeResult && (
              <div>
                <Badge tone={recipeResult.error ? 'refuted' : 'confirmed'}>
                  {recipeResult.error ? 'Compilation failed' : 'Valid recipe'}
                </Badge>
                <JsonInspector data={recipeResult} label="Recipe compiler output" initialDepth={1} />
              </div>
            )}
          </SheetCard>
        </BentoCell>
      )}

      {tab === 'code' && (
        <>
          <BentoCell span={7}>
            <SheetCard
              title="Substrate Code Search"
              subtitle="Preserves prompt, search hits & completion receipt across Back navigation (#2181, #2182)"
              coverage={codeHits.length > 0 ? { loaded: codeHits.length, total: codeTotal, truncated: codeTruncated } : null}
            >
              <div className={styles.searchRow}>
                <div className={styles.searchInput}>
                  <Input
                    type="search"
                    placeholder="Search indexed Laplace Workspace symbols, functions, files…"
                    value={codeQuery}
                    onChange={(e) => setCodeQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') void runCodeSearch();
                    }}
                  />
                </div>
                <Button variant="primary" disabled={codeBusy} onClick={() => void runCodeSearch()}>
                  {codeBusy ? 'Searching…' : 'Search Code'}
                </Button>
              </div>
              {codeErr && <StateFrame status="error" error={new Error(codeErr)} onRetry={() => void runCodeSearch()} />}
              {codeHits.length > 0 && (
                <DataGrid
                  label="Code search hits"
                  rows={codeHits}
                  rowKey={(r, i) => String(r.id_hex ?? r.entity_id ?? r.path ?? i)}
                  columns={[
                    { key: 'symbol', label: 'Symbol / File', render: (r) => <strong>{String(r.symbol ?? r.path ?? r.label ?? '—')}</strong> },
                    { key: 'path', label: 'Path', render: (r) => <code>{String(r.path ?? r.file ?? '—')}</code> },
                    {
                      key: 'open',
                      label: 'Sheet',
                      render: (r) => {
                        const id = String(r.id_hex ?? r.entity_id ?? '');
                        return /^[0-9a-f]{32}$/i.test(id) ? (
                          <Button size="sm" variant="ghost" onClick={() => navigate(`/entity/${id}`)}>
                            Inspect
                          </Button>
                        ) : (
                          '—'
                        );
                      },
                    },
                  ]}
                />
              )}
            </SheetCard>
          </BentoCell>

          <BentoCell span={5}>
            <SheetCard title="Grounded Code Completion" subtitle="OODA-verified completion preserved across navigation (#2181)" icon={<Sparkles size={16} />}>
              <TextArea
                mono
                placeholder="Describe a function or paste a signature to complete from substrate ASTs…"
                value={codePrompt}
                onChange={(e) => setCodePrompt(e.target.value)}
              />
              <Button variant="primary" size="sm" disabled={codeBusy || !codePrompt.trim()} onClick={() => void runCodeComplete()}>
                Generate Completion
              </Button>
              {codeCompletion && (
                <div>
                  {typeof codeCompletion.text === 'string' && (
                    <pre>
                      <code>{codeCompletion.text}</code>
                    </pre>
                  )}
                  <details>
                    <summary>Inspect completion receipt</summary>
                    <JsonInspector data={codeCompletion} label="Completion receipt" initialDepth={1} />
                  </details>
                </div>
              )}
            </SheetCard>
          </BentoCell>
        </>
      )}
    </BentoGrid>
  );
}
