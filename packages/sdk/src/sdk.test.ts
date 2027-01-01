import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { LaplaceApiError, type LaplaceClient } from './client.js';
import { SubstrateCache } from './cache.js';
import { formatCoverageSummary, isHonestEmpty } from './coverage.js';
import { resolveModalities } from './modality.js';
import { useTrailStore } from './trail.js';
import { ChatApi } from './domains/chat.js';
import { codePageSize, mergeCodePage, type CodeHit } from './domains/codePage.js';
import { EntityApi, mapConsensusToStrands } from './domains/entity.js';
import { WorkspaceApi } from './domains/platform.js';
import { exhaustedLimit, matchReceipt, proofOutcome, receiptTarget } from './domains/receipts.js';
import type { EntitySheetBootstrap } from './types.js';

describe('witnessed receipt contract', () => {
  const session = 'test.session';
  const turn_id = 'a'.repeat(32);
  const response_id = 'b'.repeat(32);
  const params = new URLSearchParams({ session, turn_id, response_id });
  const target = receiptTarget(params);
  const proof = { session, turn_id, response_id, witnessed: true, steps: [{ step: 1, event: 'resolve' }] };

  it('requires all three IDs, a witnessed turn and the original response', () => {
    const original = { proof, response: '' };
    assert.deepEqual(matchReceipt(target, original), { session, original });
    for (const change of [{ session: 'other' }, { turn_id: response_id }, { response_id: turn_id }, { witnessed: false }, { steps: undefined }]) {
      assert.throws(() => matchReceipt(target, { response: '', proof: { ...proof, ...change } }));
    }
    assert.throws(() => matchReceipt(target, []));
    assert.throws(() => receiptTarget(new URLSearchParams({ session, turn_id })));
    assert.throws(() => receiptTarget(new URLSearchParams({ session, turn: '1' })));
    assert.throws(() => receiptTarget(new URLSearchParams(params + '&session=other')));
  });

  it('keeps session lists distinct from single-turn receipts and rejects duplicates', () => {
    const list = receiptTarget(new URLSearchParams({ session }));
    const ref = { turnId: turn_id, responseId: response_id, recordedAt: '2026-12-30T12:00:00Z' };
    assert.deepEqual(matchReceipt(list, [ref]), { session, items: [ref] });
    assert.throws(() => matchReceipt(list, [ref, ref]));
    assert.throws(() => matchReceipt(list, { proof, response: '' }));
  });

  it('never treats a trace, an error or an exhausted envelope as a completed answer', () => {
    assert.equal(proofOutcome(proof), 'UNKNOWN');
    assert.equal(proofOutcome({ ...proof, disposition: 'truncated: compute envelope exhausted' }), 'TRUNCATED');
    assert.equal(proofOutcome({ ...proof, disposition: 'error: offline' }), 'ERROR');
    assert.equal(proofOutcome({ ...proof, disposition: 'abstained: unknown entity' }), 'ABSTAINED');
    const complete = { ...proof, disposition: 'complete: every obligation is grounded' };
    assert.equal(proofOutcome({ ...complete, work: { truncated: '0', exhausted_reason: 0 } }), 'COMPLETE');
    assert.equal(proofOutcome({ ...complete, work: { truncated: 1 } }), 'TRUNCATED');
    assert.equal(proofOutcome({ ...complete, work: { exhausted_reason: '2' } }), 'TRUNCATED');
    assert.equal(exhaustedLimit({ exhausted_reason: 2 }), 'Database probes');
    assert.equal(exhaustedLimit({ exhausted_reason: 94 }), '94');
  });
});

describe('code search pagination contract', () => {
  const files: CodeHit[] = Array.from({ length: 2 * codePageSize + 1 }, (_, i) => ({
    file_id: String(i), path: 'src/' + i, name: 'unit', kind: 'file', snippet: '', language: 'ts',
    frechet_distance: 0, centroid_distance: 0, word_overlap: 0,
  }));
  const first = mergeCodePage('unit', files.slice(0, codePageSize + 1));

  it('proves completion at zero, one full page or two full pages', () => {
    assert.equal(mergeCodePage('unit', []).coverage.total, 0);
    assert.equal(mergeCodePage('unit', files.slice(0, codePageSize)).coverage.total, codePageSize);
    assert.equal(first.coverage.total, null);
    assert.equal(first.coverage.cursor, String(codePageSize));
    const last = mergeCodePage('unit', files.slice(codePageSize, -1), first);
    assert.deepEqual(last.rows, files.slice(0, -1));
    assert.equal(last.coverage.total, 2 * codePageSize);
    assert.equal(last.coverage.truncated, false);
    assert.equal(last.coverage.cursor, null);
  });

  it('rejects missing data, duplicated IDs and shifted pages without destroying the previous result', () => {
    assert.throws(() => mergeCodePage('unit', undefined), /Invalid/);
    assert.throws(() => mergeCodePage('unit', files), /Invalid/);
    assert.throws(() => mergeCodePage('unit', [{ ...files[0]!, file_id: '' }]), /Invalid/);
    assert.throws(() => mergeCodePage('unit', [files[0]!, files[0]!]), /order changed/);
    assert.throws(() => mergeCodePage('unit', [], first), /order changed/);
    assert.throws(() => mergeCodePage('unit', files.slice(codePageSize + 1), first), /order changed/);
    assert.throws(() => mergeCodePage('unit', [files[codePageSize]!, files[0]!], first), /order changed/);
    const retry = mergeCodePage('unit', files.slice(codePageSize), first);
    assert.equal(first.rows.length, codePageSize);
    assert.deepEqual(mergeCodePage('unit', files.slice(-1), retry).rows, files);
  });

  it('refuses to resume a different query or a finished search before sending requests', async () => {
    const api = new WorkspaceApi();
    await assert.rejects(api.codeSearchPage('other', first), /no matching continuation/);
    await assert.rejects(api.codeSearchPage('unit', mergeCodePage('unit', [])), /no matching continuation/);
  });
});

describe('@laplace/sdk core guarantees', () => {
  it('coalesces concurrent reads for the same key and preserves shared work if only one reader aborts', async () => {
    const cache = new SubstrateCache();
    let calls = 0;
    const loader = async (signal: AbortSignal) => {
      calls += 1;
      await new Promise((r) => setTimeout(r, 25));
      signal.throwIfAborted();
      return { ok: true };
    };

    const c1 = new AbortController();
    const c2 = new AbortController();
    const p1 = cache.read('entity:abc', loader, { signal: c1.signal });
    const p2 = cache.read('entity:abc', loader, { signal: c2.signal });

    c1.abort(); // First reader leaves; second reader must still receive the coalesced result.
    await assert.rejects(p1);
    const res = await p2;
    assert.deepEqual(res, { ok: true });
    assert.equal(calls, 1);
  });

  it('distinguishes honest empty reads from timed-out or truncated reads', () => {
    assert.equal(isHonestEmpty({ loaded: 0, total: 0, truncated: false }, 0), true);
    assert.equal(isHonestEmpty({ loaded: 0, total: null, truncated: true, truncationReason: 'timeout' }, 0), false);
    const label = formatCoverageSummary({
      loaded: 100,
      total: null,
      truncated: true,
      truncationReason: 'candidate_budget',
      scope: '1-hop peers',
    });
    assert.match(label, /100\+ \(partial\)/);
    assert.match(label, /candidate budget reached/);
  });

  it('resolves multi-modal entities deterministically from masks, highways, and media probes', () => {
    const logo: EntitySheetBootstrap = {
      ref: { id: 'a'.repeat(32), label: 'Laplace_Logo.png', tier: 5, kind: 'file' },
      exists: true,
      coord: [0.1, 0.2, 0.3, 0.4],
      hilbert: '1234',
      size: 2,
      banks: { kind: 'file' },
      highways: [],
      media: { mediaKind: 'image', mimeType: 'image/png', width: 1024, height: 1024, channels: 4 },
      standing: null,
    };
    assert.deepEqual(resolveModalities(logo), ['image']);

    const dog: EntitySheetBootstrap = {
      ref: { id: 'b'.repeat(32), label: 'dog', tier: 1 },
      exists: true,
      coord: [0.1, 0.2, 0.3, 0.4],
      hilbert: '5678',
      size: 3,
      banks: { upos: 'NOUN', lexfile: 'noun.animal' },
      highways: ['i46360', 'Q144'],
      media: null,
      standing: null,
    };
    assert.deepEqual(resolveModalities(dog), ['world', 'lexical']);

    const codepointA: EntitySheetBootstrap = {
      ref: { id: 'c'.repeat(32), label: 'A', tier: 0, kind: 'codepoint' },
      exists: true,
      coord: [0.1, 0.2, 0.3, 0.4],
      hilbert: '04e6',
      size: 0,
      banks: {},
      highways: [],
      media: null,
      standing: null,
    };
    assert.deepEqual(resolveModalities(codepointA), ['unicode']);

    const carlsen: EntitySheetBootstrap = {
      ref: { id: 'd'.repeat(32), label: 'MagnusCarlsen', tier: 1 },
      exists: true,
      coord: null,
      hilbert: null,
      size: 13,
      banks: {},
      highways: ['fide:1503014', 'Q106807'],
      media: null,
      standing: null,
    };
    assert.deepEqual(resolveModalities(carlsen), ['chess-player', 'world']);
  });

  it('classifies Glicko-2 conservative confidence strands without falsely marking positive thin claims refuted', () => {
    const { strands } = mapConsensusToStrands({
      id_hex: 'a'.repeat(32),
      label: 'Albert Einstein',
      exists: true,
      consensus_out: [
        {
          direction: 'out',
          type: 'author',
          entity_id_hex: 'b'.repeat(32),
          entity_label: 'Relativity',
          eff_mu: 0.053,
          witnesses: 1,
          spiders: [{ witness_id_hex: '1'.repeat(32), witness_label: 'Wikidata', trust: 0.9, games: 1, score: 1 }],
        },
        {
          direction: 'out',
          type: 'instance of',
          entity_id_hex: 'c'.repeat(32),
          entity_label: 'human',
          eff_mu: 0.78,
          witnesses: 4,
          spiders: [{ witness_id_hex: '1'.repeat(32), witness_label: 'Wikidata', trust: 0.9, games: 4, score: 1 }],
        },
        {
          direction: 'out',
          type: 'disputed',
          entity_id_hex: 'd'.repeat(32),
          entity_label: 'X',
          eff_mu: 0.12,
          witnesses: 2,
          spiders: [
            { witness_id_hex: '1'.repeat(32), witness_label: 'W1', trust: 0.9, games: 1, score: 1 },
            { witness_id_hex: '2'.repeat(32), witness_label: 'W2', trust: 0.9, games: 1, score: 0 },
          ],
        },
        {
          direction: 'out',
          type: 'falsehood',
          entity_id_hex: 'e'.repeat(32),
          entity_label: 'Y',
          eff_mu: 0.04,
          witnesses: 1,
          spiders: [{ witness_id_hex: '2'.repeat(32), witness_label: 'W2', trust: 0.9, games: 1, score: 0 }],
        },
      ],
    });
    assert.deepEqual(strands.map((s) => s.state), ['thin', 'confirmed', 'contested', 'refuted']);
  });

  it('propagates directional consensus and evidence truncation flags into CharacterSheet coverage', () => {
    const partial = mapConsensusToStrands({
      id_hex: 'a'.repeat(32),
      label: 'dog',
      exists: true,
      consensus_out: [
        { direction: 'out', type: 'hypernym', entity_id_hex: 'b'.repeat(32), entity_label: 'canine', eff_mu: 0.9, witnesses: 3 },
      ],
      scan: { consensus_out_truncated: true, consensus_in_truncated: false, evidence_truncated: true },
    });
    assert.equal(partial.truncatedOut, true);
    assert.equal(partial.truncatedIn, false);
    assert.equal(partial.evidenceTruncated, true);
    assert.equal(partial.coverage.truncated, true);
    assert.equal(partial.coverage.total, null);
    assert.match(partial.coverage.scope ?? '', /outbound truncated/);

    const full = mapConsensusToStrands({
      id_hex: 'a'.repeat(32),
      label: 'dog',
      exists: true,
      consensus_out: [
        { direction: 'out', type: 'hypernym', entity_id_hex: 'b'.repeat(32), entity_label: 'canine', eff_mu: 0.9, witnesses: 3 },
      ],
      scan: { full: true, consensus_out_truncated: false, consensus_in_truncated: false, evidence_truncated: false },
    });
    assert.equal(full.coverage.truncated, false);
    assert.equal(full.coverage.total, 1);
  });

  it('serializes paged /v1/evidence params and preserves 422 code completion receipts with symbol_context', async () => {
    const calls: { url: string; body?: unknown }[] = [];
    const fakeClient = {
      getJson: async (url: string) => {
        calls.push({ url });
        return { entity_id: 'a'.repeat(32), entity_label: 'dog', evidence: [], offset: 40, limit: 40, loaded: 0, truncated: false, next_offset: null };
      },
      postJson: async (url: string, body: unknown) => {
        calls.push({ url, body });
        if (url === '/v1/chat/completions') {
          return { id: 'chatcmpl-1', choices: [{ message: { role: 'assistant', content: 'Princeton' } }] };
        }
        throw new LaplaceApiError('Unprocessable Entity', {
          status: 422,
          payload: {
            id: 'codecmpl-1',
            object: 'code.completion',
            model: 'laplace-code-001',
            code_language: 'c',
            code: '',
            verified: false,
            failure_kind: 'compiler_error',
            attempts: [],
            symbol_context: { status: 'complete', code_path: 'src/forward/', loaded: 12, truncated: false, page_size: 32, max_symbols: 256, symbols: [] },
          },
        });
      },
    } as unknown as LaplaceClient;

    const chat = new ChatApi(fakeClient);
    await chat.evidence('dog', { limit: 40, offset: 40 });
    assert.equal(calls[0]!.url, '/v1/evidence/dog?limit=40&offset=40');

    await chat.complete({ messages: [{ role: 'user', content: 'Where did Albert Einstein die?' }] });
    assert.equal(calls[1]!.url, '/v1/chat/completions');
    assert.equal((calls[1]!.body as { model?: string }).model, 'laplace-converse-001');

    const ws = new WorkspaceApi(fakeClient);
    const res = await ws.codeComplete({ prompt: 'int f(void)', code_language: 'c', code_path: 'src/forward/', max_attempts: 2 });
    assert.equal(calls[2]!.url, '/v1/code/completions');
    assert.deepEqual(calls[2]!.body, {
      model: 'laplace-code-001',
      prompt: 'int f(void)',
      code_language: 'c',
      code_path: 'src/forward/',
      max_attempts: 2,
    });
    const ent = new EntityApi({
      getJson: async (url: string) => {
        calls.push({ url });
        if (url.includes('/members')) {
          return {
            members: {
              id_hex: 'a'.repeat(32),
              members: [{ member: 'canine', relation: 'hypernym', member_id_hex: 'b'.repeat(32), eff_mu: 0.9, witnesses: 4 }],
              truncated: !url.includes('limit=-1'),
              limit: url.includes('limit=-1') ? null : 100,
            },
            coverage: { truncated: !url.includes('limit=-1'), scope: 'members' },
          };
        }
        return {
          peers: {
            id_hex: 'a'.repeat(32),
            peers: [{ peer: 'cat', kind: 'co-hyponym', strength: 0.8, peer_id_hex: 'c'.repeat(32), route: 0 }],
            truncated: !url.includes('limit=-1'),
            limit: url.includes('limit=-1') ? null : 48,
            peer_scope: 'ranked_claims_and_containers',
          },
          coverage: { truncated: !url.includes('limit=-1'), scope: 'ranked_claims_and_containers' },
        };
      },
    } as unknown as LaplaceClient);
    const boundedM = await ent.fetchMembers('a'.repeat(32), 100);
    assert.equal(boundedM.truncated, true);
    const allM = await ent.fetchMembers('a'.repeat(32), -1);
    assert.equal(allM.truncated, false);
    const boundedP = await ent.fetchPeers('a'.repeat(32), 48);
    assert.equal(boundedP.truncated, true);
    assert.equal(boundedP.peer_scope, 'ranked_claims_and_containers');
    const allP = await ent.fetchPeers('a'.repeat(32), -1);
    assert.equal(allP.truncated, false);

    assert.equal(res.verified, false);
    assert.equal(res.symbol_context?.status, 'complete');
    assert.equal(res.symbol_context?.loaded, 12);
  });

  it('preserves trail entries and drafts across navigation', () => {
    useTrailStore.getState().clear();
    useTrailStore.getState().push({ key: 'ent:1', label: 'cumulonimbus', href: '/entity/1', modality: 'lexical' });
    useTrailStore.getState().push({ key: 'ent:2', label: 'c', href: '/entity/2', modality: 'unicode' });
    useTrailStore.getState().saveDraft('code:search', { query: 'lp_realize', cursor: 4 });
    assert.equal(useTrailStore.getState().entries.length, 2);
    assert.deepEqual(useTrailStore.getState().getDraft('code:search'), { query: 'lp_realize', cursor: 4 });
    useTrailStore.getState().truncateTo(0);
    assert.equal(useTrailStore.getState().entries.length, 1);
  });
});
