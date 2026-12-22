// The shared motion file (dugwdn/wdn-website tools/site-standard/motion): the copy is never edited here, and pages keep the tag.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = f => readFileSync(new URL('../' + f, import.meta.url));
// A new version of the shared file means a new number here, in every site.
const SHA = '4c200ffffc57902a11e27c9d6112e6b7cfd1cf52762bb6b17e60dc987a4c0ca5';

test('the shared motion file is the unedited copy', () => {
  assert.equal(createHash('sha256').update(read('public/js/motion.js')).digest('hex'), SHA);
});
test('pages load it', () => {
  for (const page of ['public/index.html', 'public/about.html', 'tools/menu.mjs']) assert.match(read(page).toString(), /motion\.js/, page);
});
