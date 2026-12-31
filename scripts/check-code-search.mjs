import assert from 'node:assert/strict';
import { LaplaceClient, WorkspaceApi, formatCoverageSummary } from '../packages/sdk/dist/index.js';

const key = process.env.LAPLACE_DESKTOP_MCP_KEY;
if (!key) throw new Error('LAPLACE_DESKTOP_MCP_KEY is required for the authenticated desktop check.');
const api = new WorkspaceApi(new LaplaceClient({
  baseUrl: 'https://dev.hartonomous.com',
  defaultTimeoutMs: 60000,
}));
const options = { headers: { Authorization: 'Bearer ' + key } };

async function compare(query, expectedShape) {
  const limit = 200;
  const { rows } = await api.codeSearch(query, limit, options);
  assert.ok(Array.isArray(rows) && rows.length < limit, 'Need an uncapped reference result');
  const ids = rows.map((row) => row.file_id);
  assert.equal(new Set(ids).size, ids.length);
  let page;
  let pages = 0;
  do {
    page = await api.codeSearchPage(query, page, options);
    pages++;
    const loaded = page.rows.length;
    assert.ok(loaded <= ids.length);
    assert.deepEqual(page.rows.map((row) => row.file_id), ids.slice(0, loaded));
    assert.equal(page.nextFile, ids[loaded]);
    assert.equal(page.coverage.loaded, loaded);
    assert.equal(page.coverage.truncated, loaded < ids.length);
    assert.equal(page.coverage.total, loaded < ids.length ? null : ids.length);
    console.log(query, formatCoverageSummary(page.coverage));
  } while (page.nextFile);
  assert.equal(page.rows.length, ids.length);
  const shape = !ids.length ? 'empty' : pages === 1 ? 'single' : 'multiple';
  assert.equal(shape, expectedShape, 'Desktop index no longer exercises the expected page count for ' + query);
}

await compare('lp_id_compose', 'multiple');
await compare('lp_program_layer_round_sliced', 'single');
await compare('laplace_nonexistent_8f697ce3c345', 'empty');
