import { useState } from 'react';
import { Cpu, Download, Receipt } from 'lucide-react';
import { workspaceApi } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, Input, JsonInspector, Select, SheetCard, TextArea } from '@laplace/ui';
import styles from './Pages.module.css';

const SAMPLE_RECIPE = `name sample-corpus
category lexical
witness SampleCorpus
`;

export function WorkspaceFoundryPanel() {
  const [recipeText, setRecipeText] = useState(SAMPLE_RECIPE);
  const [recipeBusy, setRecipeBusy] = useState(false);
  const [recipeResult, setRecipeResult] = useState<Record<string, unknown> | null>(null);
  const [recipeQuote, setRecipeQuote] = useState<Record<string, unknown> | null>(null);

  const [modelName, setModelName] = useState('laplace-substrate-mini');
  const [hiddenDim, setHiddenDim] = useState('256');
  const [format, setFormat] = useState('gguf');
  const [seeds, setSeeds] = useState('dog, king, chess');
  const [synthBusy, setSynthBusy] = useState(false);
  const [synthQuote, setSynthQuote] = useState<Record<string, unknown> | null>(null);
  const [synthResult, setSynthResult] = useState<Record<string, unknown> | null>(null);

  async function compileRecipe() {
    if (!recipeText.trim()) return;
    setRecipeBusy(true);
    try {
      const res = await workspaceApi.compileRecipe(recipeText);
      setRecipeResult(res);
    } catch (err) {
      setRecipeResult({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      setRecipeBusy(false);
    }
  }

  async function quoteRecipe() {
    if (!recipeText.trim()) return;
    setRecipeBusy(true);
    try {
      const res = await workspaceApi.quoteRecipe(recipeText);
      setRecipeQuote(res);
    } catch (err) {
      setRecipeQuote({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      setRecipeBusy(false);
    }
  }

  function synthPayload() {
    return {
      model_name: modelName.trim() || 'laplace-model',
      hidden_dim: Math.max(32, Math.min(4096, Number(hiddenDim) || 256)),
      format,
      seeds: seeds
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    };
  }

  async function runSynthQuote() {
    setSynthBusy(true);
    try {
      setSynthQuote(await workspaceApi.quoteSynthesis(synthPayload()));
    } catch (err) {
      setSynthQuote({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      setSynthBusy(false);
    }
  }

  async function runSynthExport() {
    setSynthBusy(true);
    try {
      setSynthResult(await workspaceApi.exportSynthesis(synthPayload()));
    } catch (err) {
      setSynthResult({ error: err instanceof Error ? err.message : String(err) });
    } finally {
      setSynthBusy(false);
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={6}>
        <SheetCard
          title="Recipe DSL Compiler & Admission Quote"
          subtitle="Validate .recipe manifests against the native parser and compute admission quotes before ingest"
          icon={<Cpu size={16} />}
        >
          <TextArea mono value={recipeText} onChange={(e) => setRecipeText(e.target.value)} />
          <div className={styles.rowBar}>
            <Button variant="primary" size="sm" disabled={recipeBusy || !recipeText.trim()} onClick={() => void compileRecipe()}>
              {recipeBusy ? 'Compiling…' : 'Validate & Compile Recipe'}
            </Button>
            <Button variant="secondary" size="sm" icon={<Receipt size={13} />} disabled={recipeBusy || !recipeText.trim()} onClick={() => void quoteRecipe()}>
              Quote Admission
            </Button>
          </div>
          {recipeResult && (
            <div>
              <Badge tone={recipeResult.error ? 'refuted' : 'confirmed'}>
                {recipeResult.error ? 'Compilation failed' : 'Valid recipe'}
              </Badge>
              <JsonInspector data={recipeResult} label="Recipe compiler output" initialDepth={2} />
            </div>
          )}
          {recipeQuote && <JsonInspector data={recipeQuote} label="Recipe quote" initialDepth={2} />}
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard
          title="Mold-a-Model Synthesis Studio"
          subtitle="Generate zero-gradient-descent GGUF / Safetensors checkpoints directly from substrate eigenmaps & consensus"
          icon={<Download size={16} />}
        >
          <div className={styles.rowBar}>
            <Input aria-label="Model name" placeholder="Model name" value={modelName} onChange={(e) => setModelName(e.target.value)} />
            <Input aria-label="Hidden dimension" placeholder="Hidden dim (256)" value={hiddenDim} onChange={(e) => setHiddenDim(e.target.value)} />
            <Select
              aria-label="Export format"
              value={format}
              onChange={(e) => setFormat(e.target.value)}
              options={[
                { value: 'gguf', label: 'GGUF' },
                { value: 'safetensors', label: 'Safetensors' },
              ]}
            />
          </div>
          <Input aria-label="Seed entities" placeholder="Comma-separated seed entities…" value={seeds} onChange={(e) => setSeeds(e.target.value)} />
          <div className={styles.rowBar}>
            <Button variant="secondary" size="sm" icon={<Receipt size={13} />} disabled={synthBusy} onClick={() => void runSynthQuote()}>
              Quote Synthesis
            </Button>
            <Button variant="primary" size="sm" icon={<Download size={13} />} disabled={synthBusy} onClick={() => void runSynthExport()}>
              {synthBusy ? 'Synthesizing…' : 'Export Model'}
            </Button>
          </div>
          {synthQuote && <JsonInspector data={synthQuote} label="Synthesis quote" initialDepth={2} />}
          {synthResult && (
            <div>
              <Badge tone={synthResult.error ? 'refuted' : 'confirmed'}>
                {synthResult.error ? 'Export failed' : 'Synthesis complete'}
              </Badge>
              {synthResult.raw_weight_bytes_retained != null && (
                <Badge tone="structural">raw_weight_bytes_retained = {String(synthResult.raw_weight_bytes_retained)}</Badge>
              )}
              <JsonInspector data={synthResult} label="Synthesis export receipt" initialDepth={2} />
            </div>
          )}
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
