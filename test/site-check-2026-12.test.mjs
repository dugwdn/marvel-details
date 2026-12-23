import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (f) => fs.readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');

// Each run of tools/build-media.mjs used to add one more copy of the cast gallery (15 by 2026-12-23).
test('each movie hub shows the cast gallery once', () => {
  for (const hub of ['iron-man-1', 'iron-man-2', 'iron-man-3', 'avengers-1', 'endgame']) {
    assert.equal(read(`movies/${hub}.html`).split('id="cast"').length - 1, 1, hub);
  }
});

test('the credits page has no empty links', () => {
  assert.doesNotMatch(read('credits.html'), /href="(null|undefined|)"/);
});

test('an empty ad box takes no room on any screen', () => {
  assert.match(read('css/theme.css'), /\.ad-box:not\(:has\(ins\[data-ad-status="filled"\]\)\) \{\s*min-height: 0; max-height: 0/);
});
