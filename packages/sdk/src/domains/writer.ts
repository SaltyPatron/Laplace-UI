import { defaultClient, type LaplaceClient, type RequestOptions } from '../client.js';

export type WriterChoiceKind = 'language' | 'sense' | 'upos' | 'deprel' | 'vnrole' | 'lexfile' | 'fnframe';

export interface WriterChoice {
  id: string;
  label: string;
  parts: string[];
  detail: string;
}

export interface WriterEditionResult {
  ids: string[];
  editions: { root: string; witness: string; lineage: string; trust: number }[];
  records: { claim: string; context: string; occurrences: number; score: number }[];
  verified: boolean;
  warning?: string | null;
}

export class WriterApi {
  constructor(private readonly client: LaplaceClient = defaultClient) {}

  choices(kind: WriterChoiceKind, query: string, opts?: RequestOptions) {
    return this.client.getJson<WriterChoice[]>(
      `/v1/writer/choices/${encodeURIComponent(kind)}?q=${encodeURIComponent(query)}`,
      opts,
    );
  }

  languages(names: string[], opts?: RequestOptions) {
    return this.client.postJson<Record<string, string[]>>('/v1/writer/languages', names, opts);
  }

  edition(
    action: 'inspect' | 'record' | 'forget',
    payload: {
      project: string;
      nodes: (string | number[])[];
      accounts: number[];
      languages: number[];
      expected?: string;
    },
    witness?: string,
    opts?: RequestOptions,
  ) {
    const qs = witness ? `?witness=${encodeURIComponent(witness)}` : '';
    return this.client.postJson<WriterEditionResult>(`/v1/writer/editions/${action}${qs}`, payload, opts);
  }
}

export const writerApi = new WriterApi();
