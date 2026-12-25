// What the UX review of 2026-12-25 fixed must stay fixed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { eggId, addMenu } from '../tools/menu.mjs';
import { htmlFiles } from '../tools/check-links.mjs';

const read = (f) => fs.readFileSync(new URL(`../public/${f}`, import.meta.url), 'utf8');
const hubs = JSON.parse(read('data/movie-hubs.json')).films;

test('every page loads the reading font', () => {
  for (const f of htmlFiles(new URL('../public', import.meta.url).pathname)) assert.match(fs.readFileSync(f, 'utf8'), /family=Barlow/, f);
});

test('site search finds every easter egg and its link lands on it', () => {
  const pages = JSON.parse(read('data/search-pages.json'));
  for (const film of hubs) {
    const html = read(`movies/${film.id}.html`);
    assert.equal(new Set(film.details.map((d) => eggId(d.title))).size, film.details.length, `${film.id}: two eggs share an id`);
    for (const d of film.details) {
      assert.ok(html.includes(`id="${eggId(d.title)}"`), d.title);
      assert.ok(pages.some((p) => p.u === `/movies/${film.id}#${eggId(d.title)}`), d.title);
    }
  }
});

test('movie pages: easter eggs come before the cast photos', () => {
  for (const film of hubs) {
    const html = read(`movies/${film.id}.html`);
    assert.ok(html.indexOf('id="easter-eggs"') < html.indexOf('id="cast"'), film.id);
  }
});

test('the site bar is above a page title written before it', () => {
  const out = addMenu('<html><head></head><body>\n    <header>\n        <h1>Thor</h1>\n    </header>\n    <nav></nav><footer></footer></body></html>', 'characters/x.html');
  assert.ok(out.indexOf('site-brand') < out.indexOf('<h1>Thor'));
  assert.equal(out.match(/<h1/g).length, 1);
});
