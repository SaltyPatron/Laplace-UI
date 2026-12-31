import { defaultClient, type RequestOptions } from '../client.js';
import type { components } from '../generated/openapi.js';
import type { ForwardPassProof } from './chat.js';

type Reference = components['schemas']['ReceiptReference'];
type Original = { response: string; proof: ForwardPassProof };
export type SavedReceipts = { session: string; items: Reference[] } | { session: string; original: Original };

// lp_limit_reason in Laplace-Native/include/laplace/envelope.h
const limits = ['None', 'Wall time', 'Database probes', 'Rows scanned', 'Allocated bytes', 'Hops', 'Output tokens'];
export function exhaustedLimit(work: ForwardPassProof['work']) {
  const code = work?.exhausted_reason;
  if (code == null || code === '' || code === 0 || code === '0') return null;
  return limits[Number(code)] ?? String(code);
}

export function proofOutcome(proof: ForwardPassProof) {
  const state = proof.disposition?.split(':', 1)[0]?.toLowerCase().trim();
  if (state === 'error') return 'ERROR';
  if (state === 'refused') return 'REFUSED';
  const truncated = proof.work?.truncated;
  if (state === 'truncated' || state === 'resource-bounded' || exhaustedLimit(proof.work) ||
      truncated === true || Number(truncated) > 0) return 'TRUNCATED';
  if (state === 'abstained') return 'ABSTAINED';
  if (state === 'unresolved' || state === 'nothing responds') return 'UNRESOLVED';
  if (state === 'ambiguous') return 'AMBIGUOUS';
  if (state === 'stopped') return 'STOPPED';
  if (Number(proof.ooda?.unverified ?? proof.ooda_unverified) > 0) return 'UNVERIFIED';
  return state === 'complete' ? 'COMPLETE' : 'UNKNOWN';
}

const id = /^[0-9a-f]{32}$/i;
export function receiptTarget(params: URLSearchParams) {
  const session = params.get('session') ?? '';
  const turn = params.get('turn_id');
  const response = params.get('response_id');
  const list = turn === null && response === null;
  if (params.has('turn') || !/^[a-z0-9._@-]{1,128}$/i.test(session) ||
      ['session', 'turn_id', 'response_id'].some((key) => params.getAll(key).length > 1) ||
      (!list && (!id.test(turn ?? '') || !id.test(response ?? '')))) {
    throw new Error('A receipt needs one session and either both turn and response IDs or neither.');
  }
  return { session, turn, response, list };
}

export function matchReceipt(target: ReturnType<typeof receiptTarget>, data: Original | Reference[]): SavedReceipts {
  const { session, turn, response, list } = target;
  if (Array.isArray(data)) {
    if (list && data.every((r) => r && id.test(r.turnId) && id.test(r.responseId) && Number.isFinite(Date.parse(r.recordedAt))) &&
        new Set(data.map((r) => r.turnId)).size === data.length) return { session, items: data };
  } else if (!list && data?.proof?.witnessed === true && data.proof.session === session &&
      data.proof.turn_id === turn && data.proof.response_id === response &&
      Array.isArray(data.proof.steps) && typeof data.response === 'string') {
    return { session, original: data };
  }
  throw new Error('The returned receipt does not match the requested conversation and turn.');
}

export async function readSavedReceipts(params: URLSearchParams, opts?: RequestOptions): Promise<SavedReceipts> {
  const target = receiptTarget(params);
  const path = '/v1/auth/conversations/receipts' + (target.list ? '' : '/' + target.turn + '/' + target.response);
  const query = new URLSearchParams({ session: target.session });
  const data = await defaultClient.getJson<Original | Reference[]>(path + '?' + query, opts);
  return matchReceipt(target, data);
}
