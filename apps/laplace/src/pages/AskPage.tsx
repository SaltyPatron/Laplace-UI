import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Copy, Send } from 'lucide-react';
import { chatApi, useResource, type ChatMessage } from '@laplace/sdk';
import { Badge, Button, Input, Select, SheetCard, StateFrame, TextArea } from '@laplace/ui';
import { EntityChip } from '@laplace/substrate-controls';
import styles from './Pages.module.css';

interface TurnView {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  disposition?: string;
  citations?: { id: string; label: string }[];
  error?: string;
}

/**
 * Viewport-locked Ask workspace (#2151): composer stays reachable while Evidence scrolls independently.
 * Carries explicit subject entity IDs from Character Sheets (#2089).
 */
export function AskPage() {
  const [params, setParams] = useSearchParams();
  const navigate = useNavigate();
  const subjectId = params.get('subject') ?? '';
  const subjectLabel = params.get('label') ?? '';

  const [firmware, setFirmware] = useState('');
  const [draft, setDraft] = useState(subjectLabel ? `What is recorded about "${subjectLabel}"?` : '');
  const [turns, setTurns] = useState<TurnView[]>([]);
  const [sending, setSending] = useState(false);

  const [evidenceQuery, setEvidenceQuery] = useState(subjectLabel || subjectId || '');
  const [activeEvidence, setActiveEvidence] = useState(subjectLabel || subjectId || '');

  const firmwares = useResource({
    key: 'ask:firmwares',
    read: (signal) => chatApi.listFirmwares({ signal }),
  });

  const evidence = useResource({
    key: `ask:evidence:${activeEvidence}`,
    enabled: activeEvidence.trim().length > 0,
    read: (signal) => chatApi.evidence(activeEvidence.trim(), { signal }),
    isEmpty: (d) => (d.claims?.length ?? 0) === 0,
  });

  async function send() {
    const text = draft.trim();
    if (!text || sending) return;
    setDraft('');
    setSending(true);
    const userTurn: TurnView = { id: `u-${Date.now()}`, role: 'user', content: text };
    const nextTurns = [...turns, userTurn];
    setTurns(nextTurns);

    const history: ChatMessage[] = nextTurns.map((t) => ({ role: t.role, content: t.content }));
    try {
      const res = await chatApi.complete({
        messages: history,
        firmware: firmware || undefined,
        subject_id: /^[0-9a-f]{32}$/i.test(subjectId) ? subjectId : undefined,
        read_only: true,
      });
      const reply = res.choices?.[0]?.message?.content ?? '';
      setTurns((prev) => [
        ...prev,
        {
          id: res.id || `a-${Date.now()}`,
          role: 'assistant',
          content: reply || (res.laplace?.reason ? `Abstained: ${res.laplace.reason}` : 'Abstained: no grounded reply.'),
          disposition: res.laplace?.disposition,
          citations: res.laplace?.citations,
        },
      ]);
    } catch (err) {
      setTurns((prev) => [
        ...prev,
        {
          id: `err-${Date.now()}`,
          role: 'assistant',
          content: '',
          error: err instanceof Error ? err.message : 'Request failed.',
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  const fwList = firmwares.data?.firmwares ?? firmwares.data?.data ?? [];

  return (
    <div className={styles.askShell}>
      <section className={styles.askColumn} aria-label="Grounded conversation">
        <div className={styles.rowBar}>
          <strong>Ask Laplace</strong>
          {subjectId && (
            <Badge tone="accent">
              Bound subject: {subjectLabel || subjectId.slice(0, 12)}
            </Badge>
          )}
          {subjectId && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                const next = new URLSearchParams(params);
                next.delete('subject');
                next.delete('label');
                setParams(next);
              }}
            >
              Unbind
            </Button>
          )}
          <Select aria-label="Personality firmware" value={firmware} onChange={(e) => setFirmware(e.target.value)}>
            <option value="">Default firmware</option>
            {fwList.map((f) => (
              <option key={f.id || f.name} value={f.path || f.name}>
                {f.name}
              </option>
            ))}
          </Select>
        </div>

        <div className={styles.askMessages}>
          {turns.length === 0 && (
            <p className={styles.heroSub}>
              Ask a grounded question. Laplace answers from witnessed substrate claims or explicitly abstains.
            </p>
          )}
          {turns.map((t) => (
            <div key={t.id} className={t.role === 'user' ? `${styles.bubble} ${styles.bubbleUser}` : styles.bubble}>
              <div className={styles.rowBar}>
                <strong>{t.role === 'user' ? 'You' : 'Laplace'}</strong>
                {t.disposition && <Badge>{t.disposition}</Badge>}
                {t.content && (
                  <Button
                    size="sm"
                    variant="ghost"
                    icon={<Copy size={13} />}
                    onClick={() => void navigator.clipboard?.writeText(t.content)}
                  >
                    Copy
                  </Button>
                )}
              </div>
              {t.error ? <StateFrame status="error" error={new Error(t.error)} /> : <p>{t.content}</p>}
              {t.citations && t.citations.length > 0 && (
                <div className={styles.rowBar}>
                  {t.citations.map((c) => (
                    <EntityChip
                      key={c.id}
                      entity={{ id: c.id, label: c.label }}
                      onSelect={(ent) => navigate(`/entity/${ent.id}`)}
                    />
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        <div className={styles.composer}>
          <TextArea
            aria-label="Ask Laplace"
            placeholder="Ask a question grounded in the substrate…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault();
                void send();
              }
            }}
          />
          <Button variant="primary" disabled={sending || !draft.trim()} icon={<Send size={15} />} onClick={() => void send()}>
            {sending ? 'Thinking…' : 'Send'}
          </Button>
        </div>
      </section>

      <aside className={styles.evidencePane} aria-label="Evidence lookup">
        <SheetCard
          title="Evidence Lookup"
          subtitle="Inspect supporting claims without sending a turn"
          coverage={
            evidence.data
              ? {
                  loaded: evidence.data.claims?.length ?? 0,
                  total: evidence.data.total ?? null,
                  truncated: Boolean(evidence.data.truncated),
                }
              : null
          }
        >
          <div className={styles.searchRow}>
            <Input
              type="search"
              aria-label="Look up evidence"
              placeholder="Term or entity ID…"
              value={evidenceQuery}
              onChange={(e) => setEvidenceQuery(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') setActiveEvidence(evidenceQuery);
              }}
            />
            <Button size="sm" variant="secondary" onClick={() => setActiveEvidence(evidenceQuery)}>
              Check
            </Button>
          </div>
          <StateFrame
            status={evidence.status}
            error={evidence.error}
            emptyMessage="No direct evidence claims found for this lookup."
            onRetry={() => evidence.reload()}
          >
            {(evidence.data?.claims ?? []).map((c) => (
              <div key={c.claim_id} className={styles.bubble}>
                <p>{c.text}</p>
                <div className={styles.rowBar}>
                  {c.witnesses != null && <Badge tone="confirmed">{c.witnesses} witnesses</Badge>}
                  <EntityChip
                    entity={{ id: c.claim_id, label: 'Open Claim Sheet' }}
                    onSelect={(ent) => navigate(`/entity/${ent.id}`)}
                  />
                </div>
              </div>
            ))}
          </StateFrame>
        </SheetCard>
      </aside>
    </div>
  );
}
