import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { SubstrateCache } from './cache.js';
import { formatCoverageSummary, isHonestEmpty } from './coverage.js';
import { resolveModalities } from './modality.js';
import { useTrailStore } from './trail.js';
import type { EntitySheetBootstrap } from './types.js';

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
