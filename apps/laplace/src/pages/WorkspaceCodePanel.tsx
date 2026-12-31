import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useTrailStore, workspaceApi, type CodeResults } from '@laplace/sdk';
import { Badge, BentoCell, Button, DataGrid, Input, JsonInspector, SheetCard, StateFrame, TextArea } from '@laplace/ui';
import styles from './Pages.module.css';

export function WorkspaceCodePanel() {
  const navigate = useNavigate();
  const savedCode = useTrailStore((s) => s.getDraft('workspace:code'));
  const saveDraft = useTrailStore((s) => s.saveDraft);
  const [codeQuery, setCodeQuery] = useState(String(savedCode?.query ?? ''));
  const [results, setResults] = useState<CodeResults | undefined>(savedCode?.results as CodeResults | undefined);
  const codeHits = results?.rows ?? [];
  const active = useRef<AbortController | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<{ message: string; append: boolean } | null>(null);
  useEffect(() => () => active.current?.abort(), []);
  const [codePrompt, setCodePrompt] = useState(String(savedCode?.prompt ?? ''));
  const [codeCompletion, setCodeCompletion] = useState<Record<string, unknown> | null>(
    (savedCode?.completion as Record<string, unknown> | null) ?? null,
  );
  const completionRequest = useRef<AbortController | null>(null);
  useEffect(() => () => completionRequest.current?.abort(), []);
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeErr, setCodeErr] = useState<string | null>(null);

  useEffect(() => {
    saveDraft('workspace:code', {
      query: codeQuery,
      results,
      prompt: codePrompt,
      completion: codeCompletion,
    });
  }, [codeQuery, results, codePrompt, codeCompletion, saveDraft]);

  function changeQuery(value: string) {
    active.current?.abort();
    active.current = null;
    setCodeQuery(value);
    setSearching(false);
    setSearchError(null);
    setResults(undefined);
  }

  async function runCodeSearch(append = false) {
    if (!codeQuery.trim() || active.current) return;
    const controller = new AbortController();
    active.current = controller;
    setSearching(true);
    setSearchError(null);
    if (!append) setResults(undefined);
    try {
      const page = await workspaceApi.codeSearchPage(codeQuery, append ? results : undefined, { signal: controller.signal });
      if (!controller.signal.aborted) setResults(page);
    } catch (err) {
      if (!controller.signal.aborted) setSearchError({ message: err instanceof Error ? err.message : 'Code search failed.', append });
    } finally {
      if (active.current === controller) {
        active.current = null;
        setSearching(false);
      }
    }
  }

  async function runCodeComplete() {
    if (!codePrompt.trim() || completionRequest.current) return;
    const controller = new AbortController();
    completionRequest.current = controller;
    setCodeCompletion(null);
    setCodeBusy(true);
    setCodeErr(null);
    try {
      const res = await workspaceApi.codeComplete({ prompt: codePrompt, ooda_rounds: 1 }, { signal: controller.signal });
      if (!controller.signal.aborted) setCodeCompletion(res);
    } catch (err) {
      if (!controller.signal.aborted) setCodeErr(err instanceof Error ? err.message : 'Code completion failed.');
    } finally {
      if (completionRequest.current === controller) {
        completionRequest.current = null;
        setCodeBusy(false);
      }
    }
  }

  return (
    <>
      <BentoCell span={7}>
        <SheetCard
          title="Substrate Code Search"
          subtitle="Searches AST units & indexed workspace files with 4D Fréchet and lexical scoring"
          coverage={results?.coverage}
        >
          <div className={styles.searchRow}>
            <div className={styles.searchInput}>
              <Input
                type="search"
                placeholder="Search indexed symbols, functions, files (e.g. laplace_salience)…"
                value={codeQuery}
                onChange={(e) => changeQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') void runCodeSearch();
                }}
              />
            </div>
            <Button variant="primary" disabled={searching || !codeQuery.trim()} onClick={() => void runCodeSearch()}>
              {searching ? 'Searching…' : 'Search Code'}
            </Button>
          </div>
          {searchError && <StateFrame status="error" error={new Error(searchError.message)} onRetry={() => void runCodeSearch(searchError.append)} />}
          {results && !searching && !searchError && codeHits.length === 0 && (
            <StateFrame
              status="empty"
              emptyMessage={`No indexed workspace code matched “${codeQuery}”. Admit code files in My Data or ingest workspace-code.`}
            />
          )}
          {codeHits.length > 0 && (
            <DataGrid
              label="Code search matches"
              rows={codeHits}
              coverage={results?.coverage}
              rowKey={(r, i) => `${r.file_id}:${r.unit_id ?? r.name}:${i}`}
              columns={[
                { key: 'name', label: 'Symbol', render: (r) => <strong>{r.name || '—'}</strong> },
                { key: 'kind', label: 'Kind', render: (r) => <Badge tone="accent">{r.kind || r.language}</Badge> },
                { key: 'path', label: 'Path', render: (r) => <code>{r.path}</code> },
                {
                  key: 'frechet',
                  label: 'Fréchet',
                  sortable: true,
                  sortValue: (r) => r.frechet_distance,
                  render: (r) => <code>{r.frechet_distance.toFixed(3)}</code>,
                },
                {
                  key: 'open',
                  label: 'Sheet',
                  render: (r) => {
                    const id = r.unit_id || r.file_id;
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
          {results?.nextFile && !searchError && (
            <Button disabled={searching} onClick={() => void runCodeSearch(true)}>
              {searching ? 'Loading…' : 'Load more matches'}
            </Button>
          )}
        </SheetCard>
      </BentoCell>

      <BentoCell span={5}>
        <SheetCard title="Grounded Code Completion" subtitle="Completion and receipt saved while you navigate" icon={<Sparkles size={16} />}>
          {codeErr && <StateFrame status="error" error={new Error(codeErr)} onRetry={() => void runCodeComplete()} />}
          <TextArea
            mono
            placeholder="Describe a function or paste a signature to complete from substrate ASTs…"
            value={codePrompt}
            onChange={(e) => {
              completionRequest.current?.abort();
              completionRequest.current = null;
              setCodeBusy(false);
              setCodeErr(null);
              setCodeCompletion(null);
              setCodePrompt(e.target.value);
            }}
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
              <JsonInspector data={codeCompletion} label="Completion receipt" initialDepth={1} />
            </div>
          )}
        </SheetCard>
      </BentoCell>
    </>
  );
}
