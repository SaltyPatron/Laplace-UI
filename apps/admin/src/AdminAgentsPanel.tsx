import { useEffect, useState } from 'react';
import { Bot, RefreshCw, Save, Send } from 'lucide-react';
import { defaultClient, useResource } from '@laplace/sdk';
import { Badge, BentoCell, BentoGrid, Button, DataGrid, Input, SheetCard, StateFrame, TextArea } from '@laplace/ui';

interface AgentRoute {
  name: string;
  provider: string;
  model: string | null;
  base_url: string;
  key_env: string;
  credential_source: string;
  auth: string;
  credentialed: boolean;
  alias: boolean;
  default: boolean;
}

interface AgentRoutesResp {
  config: string | null;
  default: string | null;
  secret_file: string;
  rows: AgentRoute[];
}

interface AgentConfigResp {
  path: string | null;
  write_path: string | null;
  content: string | null;
}

interface AgentReview {
  provider: string;
  model: string;
  destination: string;
  workspace: string;
  review_id: string;
}

interface AgentReply {
  provider: string;
  model: string;
  reply: string;
  finish_reason: string | null;
  input_tokens: number | null;
  output_tokens: number | null;
  provider_ms: number;
  note: string | null;
}

export function AdminAgentsPanel() {
  const routes = useResource({ key: 'admin:agent-routes', read: (s) => defaultClient.getJson<AgentRoutesResp>('/v1/admin/agents', { signal: s }) });
  const cfg = useResource({ key: 'admin:agent-config', read: (s) => defaultClient.getJson<AgentConfigResp>('/v1/admin/agents/config', { signal: s }) });

  const [configText, setConfigText] = useState('');
  const [dirty, setDirty] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const [model, setModel] = useState('');
  const [prompt, setPrompt] = useState('Reply with the single word OK.');
  const [review, setReview] = useState<AgentReview | null>(null);
  const [reply, setReply] = useState<AgentReply | null>(null);
  const [askErr, setAskErr] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);

  useEffect(() => {
    if (cfg.data && !dirty) setConfigText(cfg.data.content ?? '');
  }, [cfg.data, dirty]);

  async function saveConfig() {
    setSaving(true);
    setSaveMsg(null);
    try {
      const res = await fetch('/v1/admin/agents/config', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'text/plain; charset=utf-8' },
        body: configText,
      });
      if (!res.ok) throw new Error(await res.text());
      const out = (await res.json()) as { path: string; routes: number };
      setSaveMsg(`Saved ${out.routes} routes to ${out.path}`);
      setDirty(false);
      routes.reload();
      cfg.reload();
    } catch (e) {
      setSaveMsg(e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  }

  async function testRoute(dispatch: boolean) {
    setAsking(true);
    setAskErr(null);
    try {
      if (!dispatch) {
        const rev = await defaultClient.postJson<AgentReview>('/v1/admin/agents/ask', {
          prompt,
          model: model.trim() || undefined,
          timeout_seconds: 120,
          review: true,
        });
        setReview(rev);
        setReply(null);
      } else if (review) {
        const out = await defaultClient.postJson<AgentReply>(
          '/v1/admin/agents/ask',
          { prompt, model: model.trim() || undefined, timeout_seconds: 120, expected_review: review.review_id },
          { timeoutMs: 120_000 },
        );
        setReply(out);
        setReview(null);
      }
    } catch (e) {
      setAskErr(e instanceof Error ? e.message : String(e));
    } finally {
      setAsking(false);
    }
  }

  return (
    <BentoGrid>
      <BentoCell span={12}>
        <SheetCard
          title="External Agent Routes"
          subtitle={routes.data ? `Config: ${routes.data.config ?? 'built-in'} · Default: ${routes.data.default ?? 'none'}` : 'External provider routing & credential resolution'}
          icon={<Bot size={16} />}
          actions={<Button size="sm" variant="ghost" icon={<RefreshCw size={13} />} onClick={() => { routes.reload(); cfg.reload(); }}>Refresh</Button>}
        >
          <StateFrame status={routes.status} error={routes.error} onRetry={() => routes.reload()}>
            <DataGrid
              label="External agent routes"
              rows={routes.data?.rows ?? []}
              rowKey={(r) => `${r.alias ? 'a' : 'p'}:${r.name}`}
              columns={[
                { key: 'name', label: 'Route', render: (r) => <><strong>{r.name}</strong> {r.default && <Badge tone="accent">default</Badge>} {r.alias && <Badge>alias</Badge>}</> },
                { key: 'provider', label: 'Provider', render: (r) => <span>{r.provider}</span> },
                { key: 'model', label: 'Model', render: (r) => <code>{r.model ?? '—'}</code> },
                { key: 'cred', label: 'Credential', render: (r) => <Badge tone={r.credentialed ? 'confirmed' : 'refuted'}>{r.credentialed ? `resolved (${r.credential_source})` : 'missing'}</Badge> },
                { key: 'url', label: 'Endpoint', render: (r) => <code>{r.base_url || '—'}</code> },
              ]}
            />
          </StateFrame>
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard title="Test External Route (Two-Step Review)" subtitle="Reviews destination before dispatching outside Laplace" icon={<Send size={16} />}>
          <Input aria-label="Route or model" placeholder="Route alias or provider/model (blank = default)" value={model} onChange={(e) => { setModel(e.target.value); setReview(null); }} />
          <TextArea aria-label="Test prompt" value={prompt} onChange={(e) => { setPrompt(e.target.value); setReview(null); }} />
          {!review ? (
            <Button size="sm" variant="secondary" disabled={asking || !prompt.trim()} onClick={() => void testRoute(false)}>
              Review External Request
            </Button>
          ) : (
            <div>
              <Badge tone="accent">{review.provider} / {review.model} → {review.destination}</Badge>{' '}
              <Button size="sm" variant="primary" disabled={asking} onClick={() => void testRoute(true)}>
                Dispatch to Provider
              </Button>{' '}
              <Button size="sm" variant="ghost" onClick={() => setReview(null)}>Cancel</Button>
            </div>
          )}
          {askErr && <Badge tone="refuted">{askErr}</Badge>}
          {reply && (
            <div>
              <Badge tone="confirmed">{reply.provider}/{reply.model} · {Math.round(reply.provider_ms)} ms</Badge>
              <pre><code>{reply.reply || '(empty)'}</code></pre>
            </div>
          )}
        </SheetCard>
      </BentoCell>

      <BentoCell span={6}>
        <SheetCard
          title="agents.json Configuration"
          subtitle={cfg.data?.path ?? cfg.data?.write_path ?? 'Validated server-side; inline api_key values are rejected'}
          actions={
            <Button size="sm" variant="primary" icon={<Save size={13} />} disabled={!dirty || saving} onClick={() => void saveConfig()}>
              {saving ? 'Saving…' : 'Save agents.json'}
            </Button>
          }
        >
          <TextArea mono value={configText} onChange={(e) => { setConfigText(e.target.value); setDirty(true); setSaveMsg(null); }} />
          {saveMsg && <Badge tone="accent">{saveMsg}</Badge>}
        </SheetCard>
      </BentoCell>
    </BentoGrid>
  );
}
