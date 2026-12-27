// functions/_lib/live-edit/ is a copy from dugwdn/wdn-website tools/live-edit. A hand edit here, or
// half a copy, fails this test. To see whether a newer copy exists: node tools/live-edit/versions.mjs there.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { APPLY_JS, EDITOR_JS, VERSION } from '../functions/_lib/live-edit/live-edit-assets.js';
import { createLiveEdit } from '../functions/_lib/live-edit/live-edit-worker.js';

test('the Live Edit copy is whole and unchanged', () => {
  const worker = readFileSync(new URL('../functions/_lib/live-edit/live-edit-worker.js', import.meta.url), 'utf8');
  assert.equal(createHash('sha256').update([worker, APPLY_JS, EDITOR_JS].join('\0')).digest('hex').slice(0, 12), VERSION);
});

test('pages stay up without the edit storage, or when it fails', async () => {
  const le = createLiveEdit();
  const page = () => new Response('<html><body>hi</body></html>', { headers: { 'content-type': 'text/html' } });
  const dead = new Proxy({}, { get: () => async () => { throw new Error('KV get() limit exceeded for the day.'); } });
  const say = console.error; console.error = () => {};
  try {
    for (const env of [{}, { LIVE_EDIT: dead }]) {
      const r = await le.page(new Request('https://example.com/'), env, page());
      assert.equal(r.status, 200);
      assert.equal(await r.text(), '<html><body>hi</body></html>');
    }
  } finally { console.error = say; }
});
