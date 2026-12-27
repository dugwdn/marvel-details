// The callbacks page stays short: small cards, the scenes behind a tap, ten at first on phones.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const read = (f) => fs.readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
const page = read('callbacks/index.html');
const js = read('js/callbacks.js');
const all = JSON.parse(read('data/callbacks.json')).callbacks;
const ctx = { window: { marvelData: { hub: {} } }, document: { addEventListener() {} } };
const ui = vm.runInNewContext(`${js}\nCallbacksUI`, ctx);

test('a card keeps title and films outside, and every scene, source and link inside', () => {
  for (const cb of all) {
    const html = ui.createCallbackCard(cb);
    const [top, inside] = html.split('<details class="callback-more">');
    assert.ok(top.includes(ui.escapeHtml(cb.title)) && top.includes('callback-films') && top.includes('callback-header'), cb.id);
    assert.ok(!top.includes('Unknown film'), cb.id);
    for (const part of [cb.foreshadow.description, cb.fulfillment.description, cb.explanation]) assert.ok(inside.includes(ui.escapeHtml(part)), cb.id);
    assert.ok(inside.includes('callback-source') && inside.includes('Read Full Callback'), cb.id);
  }
});

test('the list folds, and a search or a filter unfolds it', () => {
  assert.ok(ui.FIRST < all.length);
  assert.match(js, /renderResults\(results, !narrowed && !this\.showAll\)/);
});

test('every callback is still a link in the page itself', () => {
  for (const cb of all) assert.ok(page.includes(`href="/callbacks/callback-${cb.id}"`), cb.id);
});

test('every movie filter finds something', () => {
  for (const [, pair] of page.matchAll(/data-filter-movie="([^"]+)"/g)) {
    const [a, b] = pair.split('→').map((x) => x.trim());
    assert.ok(all.some((c) => c.foreshadow.movieId === a && c.fulfillment.movieId === b), pair);
  }
});
