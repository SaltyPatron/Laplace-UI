import { useState } from 'react';
import { FileCode2 } from 'lucide-react';
import { defaultClient } from '@laplace/sdk';
import { ActionConfirmDialog, Badge, BentoCell, Button, Input, JsonInspector, SheetCard, TextArea } from '@laplace/ui';
import styles from './Pages.module.css';

interface LintResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
  summary?: { trust_class?: string };
}

interface PreviewResult {
  executed: boolean;
  ok: boolean;
  timed_out: boolean;
  exit_code: number | null;
  lint: LintResult;
  stderr: string;
  claims_count: number;
  records_count: number;
  claims: string[];
  obligations: string[];
}

interface AdmissionResult {
  executed: boolean;
  ok: boolean;
  timed_out: boolean;
  source: string;
  witness: string;
  trust_class: string;
}

export function WorkspaceCorpusStudio() {
  const [filename, setFilename] = useState('sample.txt');
  const [sample, setSample] = useState('');
  const [dsl, setDsl] = useState('');
  const [source, setSource] = useState('');
  const [witness, setWitness] = useState('');
  const [lint, setLint] = useState<LintResult | null>(null);
  const [preview, setPreview] = useState<PreviewResult | null>(null);
  const [admission, setAdmission] = useState<AdmissionResult | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  const bytes = new TextEncoder().encode(sample).length;
  const sampleReady = Boolean(filename.trim()) && bytes > 0 && bytes <= 2_097_152;
  const admitReady = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(source.trim()) && Boolean(witness.trim()) && Boolean(preview?.ok && preview.executed && preview.lint?.valid);

  function resetChecks() {
    setLint(null);
    setPreview(null);
    setAdmission(null);
    setErr(null);
  }

  async function runAction(kind: 'draft' | 'lint' | 'inspect' | 'admit') {
    setBusy(kind);
    setErr(null);
    if (kind !== 'admit') resetChecks();
    try {
      if (kind === 'draft') {
        const res = await defaultClient.postJson<{ recipe_dsl: string; lint: LintResult }>('/v1/recipe-studio/draft', { filename, sample });
        setDsl(res.recipe_dsl);
        setLint(res.lint);
      } else if (kind === 'lint') {
        const res = await defaultClient.postJson<LintResult>('/v1/recipe-studio/lint', { filename, recipe_dsl: dsl });
        setLint(res);
      } else if (kind === 'inspect') {
        const res = await defaultClient.postJson<PreviewResult>('/v1/recipe-studio/inspect', { filename, sample, recipe_dsl: dsl });
        setLint(res.lint);
        setPreview(res);
      } else {
        const res = await defaultClient.postJson<AdmissionResult>('/v1/recipe-studio/admit', {
          filename,
          sample,
          recipe_dsl: dsl,
          source_name: source.trim(),
          witness_name: witness.trim(),
        });
        setAdmission(res);
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(null);
      setConfirmOpen(false);
    }
  }

  return (
    <BentoCell span={12}>
      <SheetCard
        title="Corpus Recipe Studio"
        subtitle="Draft, lint, offline-inspect, and admit declarative corpus recipes directly against Laplace-Engine"
        icon={<FileCode2 size={16} />}
      >
        <div className={styles.stack}>
          <div className={styles.rowBar}>
            <Input aria-label="Sample filename" placeholder="Sample filename (e.g. entries.tsv)" value={filename} onChange={(e) => { setFilename(e.target.value); resetChecks(); }} />
            <Badge>{bytes.toLocaleString()} / 2,097,152 UTF-8 bytes</Badge>
          </div>
          <TextArea mono aria-label="Sample text" placeholder="Paste a permitted text/TSV/JSONL sample to draft or inspect…" value={sample} onChange={(e) => { setSample(e.target.value); resetChecks(); }} />
          <TextArea mono aria-label="Corpus recipe DSL" placeholder="Corpus recipe DSL (click Draft Recipe to synthesize from sample)…" value={dsl} onChange={(e) => { setDsl(e.target.value); resetChecks(); }} />
          <div className={styles.rowBar}>
            <Button size="sm" variant="secondary" disabled={busy != null || !sampleReady} onClick={() => void runAction('draft')}>
              {busy === 'draft' ? 'Drafting…' : dsl ? 'Replace with Draft' : 'Draft Recipe'}
            </Button>
            <Button size="sm" variant="secondary" disabled={busy != null || !dsl.trim()} onClick={() => void runAction('lint')}>
              {busy === 'lint' ? 'Linting…' : 'Lint Recipe'}
            </Button>
            <Button size="sm" variant="primary" disabled={busy != null || !sampleReady || !dsl.trim()} onClick={() => void runAction('inspect')}>
              {busy === 'inspect' ? 'Inspecting…' : 'Inspect Sample (Offline)'}
            </Button>
          </div>
          {err && <Badge tone="refuted">{err}</Badge>}
          {lint && (
            <div className={styles.rowBar}>
              <Badge tone={lint.valid ? 'confirmed' : 'refuted'}>{lint.valid ? 'Lint passed' : 'Lint failed'}</Badge>
              {[...(lint.errors ?? []), ...(lint.warnings ?? [])].map((m, i) => <Badge key={i} tone="contested">{m}</Badge>)}
            </div>
          )}
          {preview && (
            <div className={styles.stack}>
              <div className={styles.rowBar}>
                <Badge tone={preview.ok && preview.executed ? 'confirmed' : 'refuted'}>
                  {preview.records_count} records · {preview.claims_count} claims
                </Badge>
                {preview.stderr && <Badge tone="contested">{preview.stderr}</Badge>}
              </div>
              <JsonInspector data={{ claims: preview.claims, obligations: preview.obligations }} label="Offline inspection claims & obligations" initialDepth={1} />
              {preview.ok && preview.executed && preview.lint?.valid && (
                <div className={styles.rowBar}>
                  <Input aria-label="Corpus source slug" placeholder="Source slug (e.g. my-lexicon)" value={source} onChange={(e) => setSource(e.target.value)} />
                  <Input aria-label="Witness name" placeholder="Witness name" value={witness} onChange={(e) => setWitness(e.target.value)} />
                  <Button size="sm" variant="primary" disabled={!admitReady || busy != null} onClick={() => setConfirmOpen(true)}>
                    Review Corpus Admission (Write)
                  </Button>
                </div>
              )}
            </div>
          )}
          {admission && (
            <div className={styles.rowBar}>
              <Badge tone={admission.ok ? 'confirmed' : 'contested'}>
                {admission.ok ? 'Admission completed' : 'Admission unconfirmed'} · {admission.source} · {admission.witness} ({admission.trust_class})
              </Badge>
            </div>
          )}
        </div>
        <ActionConfirmDialog
          open={confirmOpen}
          title={`Admit ${filename} into platform corpus?`}
          summary="Writes attested records from this sample under the declared source and witness."
          effects={[`Source: ${source}`, `Witness: ${witness}`, `Trust class: ${preview?.lint?.summary?.trust_class ?? 'UserCuratedResource'}`]}
          confirmLabel="Admit Sample"
          onCancel={() => setConfirmOpen(false)}
          onConfirm={() => void runAction('admit')}
        />
      </SheetCard>
    </BentoCell>
  );
}
