// The shared motion file (dugwdn/wdn-website tools/site-standard/motion): the copy is never edited here, and pages keep the tag.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = f => readFileSync(new URL('../' + f, import.meta.url));
// A new version of the shared file means a new number here, in every site.
const SHA = '1378bfe1150f92e2c37be86fef2f9b4a4e6daf9c985d030b281decf172363e47';

test('the shared motion file is the unedited copy', () => {
  assert.equal(createHash('sha256').update(read('public/js/motion.js')).digest('hex'), SHA);
});
test('pages load it', () => {
  for (const page of ['public/index.html', 'public/about.html', 'tools/menu.mjs']) assert.match(read(page).toString(), /motion\.js/, page);
});
test('the moves are wired: search unrolls, an empty discussion shows grey bars', () => {
  assert.match(read('public/js/search.js').toString(), /WDNMotion\?\.unroll\(box, toggle\)/);
  assert.equal(read('public/js/discuss.js').toString().match(/WDNMotion\?\.wait\(spot, 3\)/g).length, 2);
});
