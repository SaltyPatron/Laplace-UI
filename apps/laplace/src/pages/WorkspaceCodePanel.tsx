import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useTrailStore, workspaceApi, type CodeCompletionResponse, type CodeResults } from '@laplace/sdk';
import { Badge, BentoCell, Button, DataGrid, Input, JsonInspector, Select, SheetCard, StateFrame, TextArea } from '@laplace/ui';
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
  const [codePath, setCodePath] = useState(String(savedCode?.codePath ?? ''));
  const [verifyCmd, setVerifyCmd] = useState(String(savedCode?.verifyCmd ?? ''));
  const [codeLanguage, setCodeLanguage] = useState(String(savedCode?.codeLanguage ?? 'c'));
  const [codeCompletion, setCodeCompletion] = useState<CodeCompletionResponse | null>(
    (savedCode?.completion as CodeCompletionResponse | null) ?? null,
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
      codePath,
      verifyCmd,
      codeLanguage,
      completion: codeCompletion,
    });
  }, [codeQuery, results, codePrompt, codePath, verifyCmd, codeLanguage, codeCompletion, saveDraft]);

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
      const res = await workspaceApi.codeComplete(
        {
          prompt: codePrompt,
          code_language: codeLanguage,
          code_path: codePath.trim() || undefined,
          verify_cmd: verifyCmd.trim() || undefined,
          max_attempts: 2,
        },
        { signal: controller.signal },
      );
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
          <div className={styles.rowBar}>
            <Select aria-label="Code language" value={codeLanguage} onChange={(e) => setCodeLanguage(e.target.value)}>
              <option value="c">C</option>
              <option value="csharp">C#</option>
              <option value="typescript">TypeScript</option>
              <option value="python">Python</option>
              <option value="sql">SQL</option>
              <option value="rust">Rust</option>
              <option value="go">Go</option>
            </Select>
            <Input
              aria-label="Symbol context path"
              placeholder="Optional scope path (e.g. src/forward/)…"
              value={codePath}
              onChange={(e) => setCodePath(e.target.value)}
            />
          </div>
          <Input
            aria-label="Behavior test command"
            placeholder="Optional behavior test command (verify_cmd); omitted = syntax/build only"
            value={verifyCmd}
            onChange={(e) => setVerifyCmd(e.target.value)}
          />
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
              <div className={styles.rowBar}>
                <Badge tone={codeCompletion.verified ? 'confirmed' : 'refuted'}>
                  {codeCompletion.verified ? 'Verified' : `Unverified (${codeCompletion.failure_kind ?? 'failed'})`}
                </Badge>
                {codeCompletion.checks?.map((chk) => (
                  <Badge
                    key={chk.kind}
                    tone={
                      chk.status === 'passed'
                        ? 'confirmed'
                        : chk.status === 'failed' || chk.status === 'timed_out'
                          ? 'refuted'
                          : 'contested'
                    }
                    title={chk.reason ?? chk.tool ?? undefined}
                  >
                    {chk.kind}: {chk.status}
                    {chk.elapsed_ms != null ? ` (${chk.elapsed_ms} ms)` : ''}
                  </Badge>
                ))}
                {codeCompletion.symbol_context && (
                  <Badge
                    tone={
                      codeCompletion.symbol_context.status === 'complete'
                        ? 'confirmed'
                        : codeCompletion.symbol_context.status === 'reader_error'
                          ? 'refuted'
                          : codeCompletion.symbol_context.truncated
                            ? 'contested'
                            : 'neutral'
                    }
                  >
                    Symbol context: {codeCompletion.symbol_context.status} ({codeCompletion.symbol_context.loaded}
                    {codeCompletion.symbol_context.truncated ? '+' : ''} loaded)
                  </Badge>
                )}
                {codeCompletion.symbol_context?.error && <Badge tone="refuted">{codeCompletion.symbol_context.error}</Badge>}
              </div>
              {codeCompletion.disposition && (
                <div className={styles.rowBar}>
                  <Badge tone="neutral">{codeCompletion.disposition}</Badge>
                </div>
              )}
              {codeCompletion.attempts.length > 0 && (
                <div className={styles.rowBar}>
                  {codeCompletion.attempts.map((a) => (
                    <Badge key={a.attempt} tone={a.verified ? 'confirmed' : 'refuted'} title={a.stderr || a.tool}>
                      #{a.attempt} · {a.check_kind ?? 'check'} · {a.transport_status ?? (a.timed_out ? 'timed_out' : 'completed')} · exit {a.exit_code}
                      {a.elapsed_ms != null ? ` · ${a.elapsed_ms} ms` : ''}
                    </Badge>
                  ))}
                </div>
              )}
              {typeof codeCompletion.code === 'string' && codeCompletion.code.length > 0 && (
                <pre>
                  <code>{codeCompletion.code}</code>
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
