import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';

export interface FirmwareItem {
  id: string;
  name: string;
  path?: string;
  description?: string;
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface WitnessShare {
  witness?: string | null;
  witness_id?: string | null;
  label?: string | null;
  trust?: number | string | null;
  fisher_info?: number | string | null;
  games?: number | string | null;
  share_bp?: number | string | null;
}

export interface ForwardTraceStep {
  step: number;
  routing_round?: number;
  event: string;
  entity_id_hex?: string;
  entity?: string;
  candidate_count?: number;
  support_relation?: string | null;
  support_relation_id_hex?: string | null;
  support_outbound?: boolean;
  support_anchor?: string | null;
  support_sources?: number;
  support_rating?: number | null;
  support_rd?: number | null;
  sequence_occurrences?: number;
}

export interface ForwardPassProof {
  disposition?: string | null;
  firmware?: string | null;
  firmware_id?: string | null;
  program_id?: string | null;
  decision_id?: string | null;
  envelope?: string | null;
  authority_scope?: string | Record<string, unknown> | null;
  session?: string | null;
  participant?: string | null;
  prompt_id?: string | null;
  response_id?: string | null;
  turn_id?: string | null;
  ordinal?: number;
  turns_before?: number;
  witnessed?: boolean;
  reason?: string | null;
  mean_confidence?: number | null;
  top_salience?: number | null;
  wall_us?: number | null;
  db_probes?: number | null;
  work?: {
    wall_us?: number | string;
    db_probes?: number | string;
    preset?: string;
    rows_scanned?: number | string;
    rows?: number;
    truncated?: boolean | number | string | null;
    exhausted_reason?: number | string | null;
  } | null;
  ooda?: { rounds_run?: number; verified?: number | boolean; unverified?: number | boolean; culprit_id?: string | null; culprit_contrast?: number | null } | null;
  ooda_rounds_run?: number | null;
  ooda_verified?: number | boolean | null;
  ooda_unverified?: number | boolean | null;
  culprit_id?: string | null;
  culprit_contrast?: number | null;
  witness_shares?: WitnessShare[] | null;
  steps?: ForwardTraceStep[];
}

export interface ChatPerformance {
  substrate_ms?: number | null;
  elapsed_ms?: number | null;
  first_result_ms?: number | null;
  output_utf8_bytes?: number | null;
  output_codepoints?: number | null;
  output_words?: number | null;
  generated_tokens?: number | null;
  generated_tokens_per_second?: number | null;
}

export interface ChatStreamChunk {
  choices?: { delta?: { content?: string }; finish_reason?: string | null }[];
  laplace?: {
    disposition?: string;
    eff_mu?: number;
    witnesses?: number;
    top_salience?: number;
    work?: ForwardPassProof['work'];
    witness_shares?: WitnessShare[];
    forward_proof?: ForwardPassProof;
    performance?: ChatPerformance;
  };
  metadata?: { session?: string };
}

export interface ChatCompletionResult {
  id: string;
  choices?: { message?: { role: string; content: string }; finish_reason?: string }[];
  metadata?: {
    session?: string;
    performance?: ChatPerformance;
    laplace?: { forward_proof?: ForwardPassProof; provenance?: unknown[] };
  };
  laplace?: {
    disposition?: string;
    abstained?: boolean;
    reason?: string;
    turn_id?: string;
    response_id?: string;
    forward_proof?: ForwardPassProof;
    citations?: { id: string; label: string; strength?: number }[];
  };
}

export interface EvidenceClaimItem {
  type_id?: string | null;
  type_label: string;
  object_id: string;
  object_label: string;
  source_label?: string | null;
  eff_mu?: number | null;
  witness_count?: number | null;
  claim_id?: string | null;
}

export interface EvidenceLookupResult {
  entity_id?: string;
  entity_label?: string;
  evidence?: EvidenceClaimItem[];
  offset?: number;
  limit?: number;
  loaded?: number;
  truncated?: boolean;
  next_offset?: number | null;
}

export class ChatApi {
  constructor(private readonly client: LaplaceClient = defaultClient) {}

  listFirmwares(opts?: RequestOptions) {
    return this.client.getJson<{ data?: FirmwareItem[]; firmwares?: FirmwareItem[] }>('/v1/firmwares', opts);
  }

  complete(
    payload: {
      model?: string;
      messages: ChatMessage[];
      firmware?: string;
      envelope?: string;
      session?: string | null;
      subject_id?: string;
      read_only?: boolean;
    },
    opts?: RequestOptions,
  ) {
    return this.client.postJson<ChatCompletionResult>(
      '/v1/chat/completions',
      {
        model: payload.model ?? 'laplace-converse-001',
        messages: payload.messages,
        stream: false,
        ...(payload.firmware && payload.firmware !== 'program' ? { firmware: payload.firmware } : {}),
        ...(payload.envelope && payload.envelope !== 'standard' ? { envelope: payload.envelope } : {}),
        ...(payload.session ? { session: payload.session } : {}),
        ...(payload.subject_id ? { subject_id: payload.subject_id } : {}),
        ...(payload.read_only != null ? { read_only: payload.read_only } : {}),
      },
      { timeoutMs: 60_000, ...opts },
    );
  }

  async *streamComplete(
    payload: {
      model?: string;
      messages: ChatMessage[];
      firmware?: string;
      envelope?: string;
      session?: string | null;
      subject_id?: string;
    },
    opts?: { signal?: AbortSignal; onSession?: (session: string) => void },
  ): AsyncGenerator<ChatStreamChunk> {
    const res = await fetch('/v1/chat/completions', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json', Accept: 'text/event-stream' },
      signal: opts?.signal,
      body: JSON.stringify({
        model: payload.model ?? 'laplace-converse-001',
        stream: true,
        messages: payload.messages,
        ...(payload.firmware && payload.firmware !== 'program' ? { firmware: payload.firmware } : {}),
        ...(payload.envelope && payload.envelope !== 'standard' ? { envelope: payload.envelope } : {}),
        ...(payload.session ? { session: payload.session } : {}),
        ...(payload.subject_id ? { subject_id: payload.subject_id } : {}),
      }),
    });
    const sessionHeader = res.headers.get('x-laplace-session');
    if (sessionHeader) opts?.onSession?.(sessionHeader);
    if (!res.ok) {
      const text = await res.text().catch(() => res.statusText);
      throw new Error(text || `HTTP ${res.status}`);
    }
    const reader = res.body?.getReader();
    if (!reader) return;
    const decoder = new TextDecoder();
    let buffer = '';
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split(/\r?\n/);
      buffer = lines.pop() ?? '';
      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line.startsWith('data:')) continue;
        const data = line.slice(5).trim();
        if (!data || data === '[DONE]') continue;
        try {
          const parsed = JSON.parse(data) as ChatStreamChunk;
          if (parsed.metadata?.session) opts?.onSession?.(parsed.metadata.session);
          yield parsed;
        } catch {
          /* skip partial heartbeat */
        }
      }
    }
  }

  explainReport(
    payload: { prompt: string; depth?: number; beam?: number; steps?: number; top_k?: number },
    opts?: RequestOptions,
  ) {
    return this.client.postJson<{ trace_origin?: string; trace: ForwardTraceStep[] }>(
      '/v1/explain/report',
      {
        prompt: payload.prompt,
        depth: payload.depth ?? 4,
        beam: payload.beam ?? 8,
        academic: false,
        steps: payload.steps ?? 32,
        max_stride: 5,
        spread: 0,
        top_k: payload.top_k ?? 10,
      },
      { timeoutMs: 60_000, ...opts },
    );
  }

  evidence(target: string, params: { limit?: number; offset?: number } = {}, opts?: RequestOptions) {
    const qs = new URLSearchParams();
    if (params.limit != null) qs.set('limit', String(params.limit));
    if (params.offset != null) qs.set('offset', String(params.offset));
    const suffix = qs.toString() ? `?${qs}` : '';
    return this.client.getJson<EvidenceLookupResult>(`/v1/evidence/${encodeURIComponent(target)}${suffix}`, opts);
  }

  conversations(opts?: RequestOptions) {
    return this.client.getJson<{ conversations?: { id: string; title?: string; updated_at?: string }[] }>(
      '/v1/auth/conversations',
      opts,
    );
  }
}

export const chatApi = new ChatApi();
