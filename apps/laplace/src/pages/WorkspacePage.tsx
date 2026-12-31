import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Code2, Cpu, Download, Eye, FileUp, Sparkles, Upload } from 'lucide-react';
import { defaultClient, useResource, useTrailStore, workspaceApi } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, FilePickerButton, Input, JsonInspector, Select, SheetCard, StateFrame, TextArea } from '@laplace/ui';
import { WorkspaceAuthorityPanel } from './WorkspaceAuthorityPanel.js';
import { WorkspaceCorpusStudio } from './WorkspaceCorpusStudio.js';
import { WorkspaceFoundryPanel } from './WorkspaceFoundryPanel.js';
import styles from './Pages.module.css';

interface CodeHitRow {
  file_id: string;
  unit_id?: string;
  path: string;
  name: string;
  kind: string;
  snippet: string;
  language: string;
  matched_key_count?: number;
  frechet_distance: number;
  centroid_distance: number;
  word_overlap: number;
}

interface UploadItem {
  name: string;
  bytes: number;
  status: 'queued' | 'uploading' | 'done' | 'error';
  fileId?: string;
  error?: string;
}

export function WorkspacePage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const tab = (params.get('tab') as 'data' | 'foundry' | 'code') || 'data';

  const savedCode = useTrailStore((s) => s.getDraft('workspace:code'));
  const saveDraft = useTrailStore((s) => s.saveDraft);
  const [codeQuery, setCodeQuery] = useState(String(savedCode?.query ?? ''));
  const [codeHits, setCodeHits] = useState<CodeHitRow[]>((savedCode?.hits as CodeHitRow[]) ?? []);
  const [codeIndexed, setCodeIndexed] = useState<{ files: number; chunks: number } | null>(
    (savedCode?.indexed as { files: number; chunks: number } | null) ?? null,
  );
  const [codeSearched, setCodeSearched] = useState(Boolean(savedCode?.searched));
  const [codePrompt, setCodePrompt] = useState(String(savedCode?.prompt ?? ''));
  const [codeCompletion, setCodeCompletion] = useState<Record<string, unknown> | null>(
    (savedCode?.completion as Record<string, unknown> | null) ?? null,
  );
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeErr, setCodeErr] = useState<string | null>(null);

  const [fileName, setFileName] = useState('note.txt');
  const [fileText, setFileText] = useState('');
  const [admitStatus, setAdmitStatus] = useState<string | null>(null);
  const [uploadMode, setUploadMode] = useState<'text' | 'code' | 'document' | 'media' | 'binary'>('media');
  const [uploads, setUploads] = useState<UploadItem[]>([]);
  const [previewId, setPreviewId] = useState<string | null>(null);

  const files = useResource({
    key: 'workspace:files',
    enabled: tab === 'data',
    read: (signal) => workspaceApi.contentList(50, { signal }),
    isEmpty: (d) => (d.items?.length ?? 0) === 0,
  });

  const filePreview = useResource({
    key: `workspace:preview:${previewId ?? ''}`,
    enabled: Boolean(previewId),
    read: (signal) => defaultClient.getJson<Record<string, unknown>>(`/v1/content/${encodeURIComponent(previewId!)}?compact=true`, { signal }),
  });

  useEffect(() => {
    saveDraft('workspace:code', {
      query: codeQuery,
      hits: codeHits,
      indexed: codeIndexed,
      searched: codeSearched,
      prompt: codePrompt,
      completion: codeCompletion,
    });
  }, [codeQuery, codeHits, codeIndexed, codeSearched, codePrompt, codeCompletion, saveDraft]);

  async function runCodeSearch() {
    if (!codeQuery.trim()) return;
    setCodeBusy(true);
    setCodeErr(null);
    try {
      const res = await workspaceApi.codeSearch(codeQuery.trim(), 30);
      setCodeHits(res.rows ?? []);
      setCodeIndexed({ files: res.indexed_files ?? 0, chunks: res.indexed_chunks ?? 0 });
      setCodeSearched(true);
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

  async function uploadSelectedFiles(list: FileList | null) {
    if (!list || list.length === 0) return;
    const batch = Array.from(list);
    setUploads((prev) => [...batch.map((f) => ({ name: f.name, bytes: f.size, status: 'queued' as const })), ...prev]);
    for (const file of batch) {
      setUploads((prev) => prev.map((u) => (u.name === file.name && u.status === 'queued' ? { ...u, status: 'uploading' } : u)));
      try {
        const res = await workspaceApi.admitBinary(uploadMode, { name: file.name, path: file.name }, file);
        const fid = String(res.file_id ?? res.content_id ?? '');
        setUploads((prev) => prev.map((u) => (u.name === file.name && u.status === 'uploading' ? { ...u, status: 'done', fileId: fid } : u)));
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        setUploads((prev) => prev.map((u) => (u.name === file.name && u.status === 'uploading' ? { ...u, status: 'error', error: msg } : u)));
      }
    }
    files.reload();
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <div className={styles.rowBar}>
          <Button variant={tab === 'data' ? 'primary' : 'secondary'} icon={<FileUp size={15} />} onClick={() => setParams({ tab: 'data' })}>
            My Data (Vault)
          </Button>
          <Button variant={tab === 'foundry' ? 'primary' : 'secondary'} icon={<Cpu size={15} />} onClick={() => setParams({ tab: 'foundry' })}>
            Foundry &amp; Synthesis
          </Button>
          <Button variant={tab === 'code' ? 'primary' : 'secondary'} icon={<Code2 size={15} />} onClick={() => setParams({ tab: 'code' })}>
            Code Intelligence
          </Button>
        </div>
      </BentoCell>

      {tab === 'data' && (
        <>
          <BentoCell span={5}>
            <SheetCard title="Admit Binary or Text to Substrate" subtitle="Exact BLAKE3 Merkle admission for PNG/WAV/Video/PDF/Code/Text">
              <div className={styles.rowBar}>
                <Select
                  aria-label="Binary admission modality"
                  value={uploadMode}
                  onChange={(e) => setUploadMode(e.target.value as typeof uploadMode)}
                  options={[
                    { value: 'media', label: 'Media (PNG/WAV/MP4)' },
                    { value: 'document', label: 'Document (PDF/MD)' },
                    { value: 'code', label: 'Source Code' },
                    { value: 'text', label: 'Plain Text' },
                    { value: 'binary', label: 'Raw Binary' },
                  ]}
                />
                <FilePickerButton
                  label="Upload Files"
                  icon={<Upload size={13} />}
                  onFiles={(list) => void uploadSelectedFiles(list)}
                />
              </div>
              {uploads.length > 0 && (
                <DataGrid
                  label="Upload queue"
                  rows={uploads}
                  rowKey={(u, i) => `${u.name}:${i}`}
                  columns={[
                    { key: 'name', label: 'File', render: (u) => <strong>{u.name}</strong> },
                    { key: 'bytes', label: 'Size', render: (u) => <code>{u.bytes.toLocaleString()} B</code> },
                    {
                      key: 'status',
                      label: 'Status',
                      render: (u) => (
                        <Badge tone={u.status === 'done' ? 'confirmed' : u.status === 'error' ? 'refuted' : 'accent'}>
                          {u.status === 'error' ? u.error : u.status}
                        </Badge>
                      ),
                    },
                    {
                      key: 'open',
                      label: 'Sheet',
                      render: (u) =>
                        u.fileId && /^[0-9a-f]{32}$/i.test(u.fileId) ? (
                          <Button size="sm" variant="ghost" onClick={() => navigate(`/entity/${u.fileId}`)}>
                            Open
                          </Button>
                        ) : (
                          '—'
                        ),
                    },
                  ]}
                />
              )}

              <Input placeholder="Inline text filename (e.g. notes.md)" value={fileName} onChange={(e) => setFileName(e.target.value)} />
              <TextArea placeholder="Or paste UTF-8 text / code directly…" value={fileText} onChange={(e) => setFileText(e.target.value)} />
              <Button variant="secondary" disabled={!fileName.trim() || !fileText} onClick={() => void admitFile()}>
                Admit inline text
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
                    { key: 'name', label: 'File', render: (r) => <strong>{String(r.label ?? r.name ?? r.path ?? '—')}</strong> },
                    { key: 'bytes', label: 'Bytes', render: (r) => <code>{Number(r.bytes ?? 0).toLocaleString()}</code> },
                    {
                      key: 'file_id',
                      label: 'Actions',
                      render: (r) =>
                        typeof r.file_id === 'string' ? (
                          <div className={styles.rowBar}>
                            <Button size="sm" variant="ghost" icon={<Eye size={12} />} onClick={() => setPreviewId(String(r.file_id))}>
                              Verify Readback
                            </Button>
                            <a href={`/v1/content/${encodeURIComponent(String(r.file_id))}/raw`} download>
                              <Button size="sm" variant="ghost" icon={<Download size={12} />}>Raw</Button>
                            </a>
                            <Button size="sm" variant="secondary" onClick={() => navigate(`/entity/${r.file_id}`)}>
                              Sheet
                            </Button>
                          </div>
                        ) : (
                          '—'
                        ),
                    },
                  ]}
                />
              </StateFrame>
              {previewId && (
                <div>
                  <div className={styles.rowBar}>
                    <Badge tone="confirmed">Verified Round-Trip Readback · {previewId.slice(0, 12)}…</Badge>
                    <Button size="sm" variant="ghost" onClick={() => setPreviewId(null)}>Close Preview</Button>
                  </div>
                  <StateFrame status={filePreview.status} error={filePreview.error} onRetry={() => filePreview.reload()}>
                    {filePreview.data && (
                      <>
                        {typeof filePreview.data.text === 'string' && (
                          <pre>
                            <code>{filePreview.data.text.slice(0, 4000)}</code>
                          </pre>
                        )}
                        <JsonInspector data={filePreview.data} label="Verified content receipt" initialDepth={1} />
                      </>
                    )}
                  </StateFrame>
                </div>
              )}
            </SheetCard>
          </BentoCell>
          <WorkspaceAuthorityPanel />
        </>
      )}

      {tab === 'foundry' && (
        <>
          <BentoCell span={12}>
            <WorkspaceFoundryPanel />
          </BentoCell>
          <WorkspaceCorpusStudio />
        </>
      )}

      {tab === 'code' && (
        <>
          <BentoCell span={7}>
            <SheetCard
              title="Substrate Code Search"
              subtitle="Searches AST units & indexed workspace files with 4D Fréchet and lexical scoring"
              coverage={codeHits.length > 0 ? { loaded: codeHits.length, total: codeHits.length, truncated: false } : null}
            >
              <div className={styles.searchRow}>
                <div className={styles.searchInput}>
                  <Input
                    type="search"
                    placeholder="Search indexed symbols, functions, files (e.g. laplace_salience)…"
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
              {codeIndexed && (
                <div className={styles.rowBar}>
                  <Badge tone="accent">{codeIndexed.files.toLocaleString()} indexed files</Badge>
                  <Badge>{codeIndexed.chunks.toLocaleString()} AST chunks</Badge>
                  <Badge tone={codeHits.length > 0 ? 'confirmed' : 'neutral'}>{codeHits.length} matches</Badge>
                </div>
              )}
              {codeErr && <StateFrame status="error" error={new Error(codeErr)} onRetry={() => void runCodeSearch()} />}
              {codeSearched && !codeBusy && !codeErr && codeHits.length === 0 && (
                <StateFrame
                  status="empty"
                  emptyMessage={`No indexed workspace code matched “${codeQuery}”. Admit code files in My Data or ingest workspace-code.`}
                />
              )}
              {codeHits.length > 0 && (
                <DataGrid
                  label="Code search matches"
                  rows={codeHits}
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
            </SheetCard>
          </BentoCell>

          <BentoCell span={5}>
            <SheetCard title="Grounded Code Completion" subtitle="OODA-verified completion preserved across navigation" icon={<Sparkles size={16} />}>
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
                  <JsonInspector data={codeCompletion} label="Completion receipt" initialDepth={1} />
                </div>
              )}
            </SheetCard>
          </BentoCell>
        </>
      )}
    </BentoGrid>
  );
}
