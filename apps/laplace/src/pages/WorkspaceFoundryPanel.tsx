import { useState } from 'react';
import { Cpu, Download, Receipt } from 'lucide-react';
import { workspaceApi } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, Input, JsonInspector, Select, SheetCard, TextArea } from '@laplace/ui';
import styles from './Pages.module.css';

const STARTER_RECIPES: { id: string; label: string; json: string }[] = [
  {
    id: 'dense-4l',
    label: 'Dense 4-layer GQA (laplace-blake3-v1)',
    json: JSON.stringify(
      {
        kind: 'laplace.recipe',
        name: 'laplace-foundry-dense4',
        structure: 'dense',
        hidden_size: 256,
        num_layers: 4,
        intermediate_size: 768,
        tie_embeddings: false,
        embed: { op: 'coord' },
        lm_head: { op: 'trajectory' },
        compile: 'continuation',
        layers: Array.from({ length: 4 }, () => ({
          kv_heads: 2,
          heads: [{ op: 'context' }, { op: 'context' }, { op: 'relation' }, { op: 'relation' }],
          ffn: { op: 'unary' },
        })),
      },
      null,
      2,
    ),
  },
  {
    id: 'dense-6l-tied',
    label: 'Dense 6-layer tied GQA (laplace-blake3-v1)',
    json: JSON.stringify(
      {
        kind: 'laplace.recipe',
        name: 'laplace-foundry-dense6',
        structure: 'dense',
        hidden_size: 384,
        num_layers: 6,
        intermediate_size: 1024,
        tie_embeddings: true,
        embed: { op: 'coord' },
        lm_head: { op: 'trajectory' },
        compile: 'continuation',
        layers: Array.from({ length: 6 }, () => ({
          kv_heads: 2,
          heads: [{ op: 'context' }, { op: 'context' }, { op: 'relation' }, { op: 'relation' }, { op: 'highway' }, { op: 'consensus' }],
          ffn: { op: 'unary' },
        })),
      },
      null,
      2,
    ),
  },
];

export function WorkspaceFoundryPanel() {
  const [starterId, setStarterId] = useState(STARTER_RECIPES[0]!.id);
  const [recipeText, setRecipeText] = useState(STARTER_RECIPES[0]!.json);
  const [recipeBusy, setRecipeBusy] = useState(false);
  const [recipeResult, setRecipeResult] = useState<Record<string, unknown> | null>(null);
  const [recipeQuote, setRecipeQuote] = useState<Record<string, unknown> | null>(null);

  const [filename, setFilename] = useState('laplace-blake3-v1.gguf');
  const [vocabSize, setVocabSize] = useState('32000');
  const [format, setFormat] = useState('gguf');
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
      format,
      filename: filename.trim() || `laplace-blake3-v1.${format}`,
      vocab_size: Math.max(1000, Number(vocabSize) || 32000),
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
          title="Transformer Architecture Recipe Compiler"
          subtitle="Compile laplace.recipe JSON graphs (embed/attention/FFN/lm_head ops) with zero gradient descent"
          icon={<Cpu size={16} />}
        >
          <Select
            aria-label="Starter architecture recipe"
            value={starterId}
            onChange={(e) => {
              const hit = STARTER_RECIPES.find((r) => r.id === e.target.value);
              if (hit) {
                setStarterId(hit.id);
                setRecipeText(hit.json);
              }
            }}
            options={STARTER_RECIPES.map((r) => ({ value: r.id, label: r.label }))}
          />
          <TextArea mono value={recipeText} onChange={(e) => setRecipeText(e.target.value)} />
          <div className={styles.rowBar}>
            <Button variant="primary" size="sm" disabled={recipeBusy || !recipeText.trim()} onClick={() => void compileRecipe()}>
              {recipeBusy ? 'Compiling…' : 'Validate & Compile Recipe'}
            </Button>
            <Button variant="secondary" size="sm" icon={<Receipt size={13} />} disabled={recipeBusy} onClick={() => void quoteRecipe()}>
              Quote Compile
            </Button>
          </div>
          {recipeResult && (
            <div>
              <Badge tone={recipeResult.error ? 'refuted' : 'confirmed'}>
                {recipeResult.error ? 'Compilation failed' : 'Valid laplace.recipe'}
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
            <Input aria-label="Output filename" placeholder="laplace-blake3-v1.gguf" value={filename} onChange={(e) => setFilename(e.target.value)} />
            <Input aria-label="Vocabulary size" placeholder="32000" value={vocabSize} onChange={(e) => setVocabSize(e.target.value)} />
            <Select
              aria-label="Export format"
              value={format}
              onChange={(e) => {
                setFormat(e.target.value);
                setFilename(`laplace-blake3-v1.${e.target.value}`);
              }}
              options={[
                { value: 'gguf', label: 'GGUF' },
                { value: 'safetensors', label: 'Safetensors' },
              ]}
            />
          </div>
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
