import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Code2, Cpu, Download, Eye, FileUp, Upload } from 'lucide-react';
import { defaultClient, useResource, workspaceApi } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, FilePickerButton, Input, JsonInspector, Select, SheetCard, StateFrame, TextArea } from '@laplace/ui';
import { WorkspaceAuthorityPanel } from './WorkspaceAuthorityPanel.js';
import { WorkspaceCodePanel } from './WorkspaceCodePanel.js';
import { WorkspaceCorpusStudio } from './WorkspaceCorpusStudio.js';
import { WorkspaceFoundryPanel } from './WorkspaceFoundryPanel.js';
import styles from './Pages.module.css';

interface UploadItem {
  name: string;
  bytes: number;
  status: 'queued' | 'uploading' | 'done' | 'error';
  fileId?: string;
  error?: string;
}

type WorkspaceTab = 'data' | 'foundry' | 'code';

export function WorkspacePage({ defaultTab = 'data' }: { defaultTab?: WorkspaceTab }) {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const requested = params.get('tab');
  const tab = requested === 'data' || requested === 'code' || requested === 'foundry' ? requested : defaultTab;
  function selectTab(next: WorkspaceTab) {
    const updated = new URLSearchParams(params);
    updated.set('tab', next);
    setParams(updated);
  }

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
          <Button variant={tab === 'data' ? 'primary' : 'secondary'} icon={<FileUp size={15} />} onClick={() => selectTab('data')}>
            My Data (Vault)
          </Button>
          <Button variant={tab === 'foundry' ? 'primary' : 'secondary'} icon={<Cpu size={15} />} onClick={() => selectTab('foundry')}>
            Foundry &amp; Synthesis
          </Button>
          <Button variant={tab === 'code' ? 'primary' : 'secondary'} icon={<Code2 size={15} />} onClick={() => selectTab('code')}>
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

      {tab === 'code' && <WorkspaceCodePanel />}
    </BentoGrid>
  );
}
