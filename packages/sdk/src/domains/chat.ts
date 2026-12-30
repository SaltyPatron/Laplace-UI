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

export interface ChatCompletionResult {
  id: string;
  choices?: { message?: { role: string; content: string }; finish_reason?: string }[];
  laplace?: {
    disposition?: string;
    abstained?: boolean;
    reason?: string;
    turn_id?: string;
    response_id?: string;
    citations?: { id: string; label: string; strength?: number }[];
  };
}

export interface EvidenceLookupResult {
  target?: string;
  claims?: { claim_id: string; text: string; rating?: number; witnesses?: number; sources?: string[] }[];
  total?: number | null;
  truncated?: boolean;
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
      subject_id?: string;
      read_only?: boolean;
    },
    opts?: RequestOptions,
  ) {
    return this.client.postJson<ChatCompletionResult>(
      '/v1/chat/completions',
      {
        model: payload.model ?? 'laplace',
        messages: payload.messages,
        stream: false,
        ...(payload.firmware ? { firmware: payload.firmware } : {}),
        ...(payload.subject_id ? { subject_id: payload.subject_id } : {}),
        ...(payload.read_only != null ? { read_only: payload.read_only } : {}),
      },
      { timeoutMs: 60_000, ...opts },
    );
  }

  evidence(target: string, opts?: RequestOptions) {
    return this.client.getJson<EvidenceLookupResult>(`/v1/evidence/${encodeURIComponent(target)}`, opts);
  }

  conversations(opts?: RequestOptions) {
    return this.client.getJson<{ conversations?: { id: string; title?: string; updated_at?: string }[] }>(
      '/v1/auth/conversations',
      opts,
    );
  }
}

export const chatApi = new ChatApi();
