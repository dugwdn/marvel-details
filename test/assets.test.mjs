// Our CSS and JS links carry ?v=<md5 of the file> so a deploy never pairs new
// HTML with a browser's (or Cloudflare's) 4-hour-old CSS. tools/menu.mjs writes them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { htmlFiles } from '../tools/check-links.mjs';
import { assetVersion, stampImports, versionAssets } from '../tools/menu.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

test('every local CSS and JS link carries the current version of its file', () => {
  const bad = [];
  for (const file of htmlFiles(ROOT)) {
    const html = fs.readFileSync(file, 'utf8');
    const rel = path.relative(ROOT, file);
    for (const [, url] of html.matchAll(/<(?:link|script)\b[^>]*?\s(?:href|src)="(\/(?:css|js)\/[^"]+)"/g)) {
      const [asset, query] = url.split('?');
      if (!fs.existsSync(path.join(ROOT, asset))) continue;
      if (query !== `v=${assetVersion(asset)}`) bad.push(`${rel}: ${url}`);
    }
    for (const [, asset, query] of html.matchAll(/\b(?:from|import)\s*\(?\s*['"](\/js\/[^'"?]+)\??([^'"]*)['"]/g)) {
      if (query !== `v=${assetVersion(asset)}`) bad.push(`${rel}: ${asset} inside the page`);
    }
  }
  assert.deepEqual(bad, [], 'run node tools/menu.mjs');
});

test('versionAssets replaces an old version and leaves other links alone', () => {
  const v = assetVersion('/css/theme.css');
  const html = '<link rel="stylesheet" href="/css/theme.css?v=0000aaaa"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bangers"><a href="/js/x.js">x</a>';
  assert.equal(versionAssets(html),
    `<link rel="stylesheet" href="/css/theme.css?v=${v}"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Bangers"><a href="/js/x.js">x</a>`);
});

test('every script a script imports carries the current version of its file', () => {
  const bad = [];
  let seen = 0;
  for (const name of fs.readdirSync(path.join(ROOT, 'js')).filter((f) => f.endsWith('.js'))) {
    const js = fs.readFileSync(path.join(ROOT, 'js', name), 'utf8').replace(/^\s*\/\/.*$/gm, '');
    // Any quoted address of a script right after from, import or import( counts, however it is written.
    for (const [, url] of js.matchAll(/\b(?:from|import)\s*\(?\s*['"`]([^'"`]+\.js[^'"`]*)['"`]/g)) {
      if (/^https:/.test(url)) continue;
      seen++;
      const [asset, query] = new URL(url, 'https://x/js/').href.replace('https://x', '').split('?');
      if (!fs.existsSync(path.join(ROOT, asset)) || query !== `v=${assetVersion(asset)}`) bad.push(`${name}: ${url}`);
    }
  }
  assert.ok(seen >= 12, `found only ${seen} imports`);
  assert.deepEqual(bad, [], 'run node tools/menu.mjs');
});

test('a change deep down gives every script above it a new address, and a second run changes nothing', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'stamp-'));
  fs.mkdirSync(path.join(root, 'js'));
  const put = (n, s) => fs.writeFileSync(path.join(root, 'js', n), s), read = (n) => fs.readFileSync(path.join(root, 'js', n), 'utf8');
  put('a.js', "import { b } from './b.js';\nconst c = () => import('/js/c.js');");
  put('b.js', "export { c as b } from './c.js?v=00000000';");
  put('c.js', 'export const c = 1;');
  stampImports(root);
  const first = read('a.js');
  assert.match(first, /from '\.\/b\.js\?v=[0-9a-f]{8}'/);
  assert.equal(first.match(/c\.js\?v=(\w+)/)[1], read('b.js').match(/c\.js\?v=(\w+)/)[1], 'one address per file');
  assert.deepEqual(stampImports(root), []);
  put('c.js', 'export const c = 2;');
  assert.deepEqual(stampImports(root), ['b.js', 'a.js']);
  assert.notEqual(read('a.js').match(/b\.js\?v=(\w+)/)[1], first.match(/b\.js\?v=(\w+)/)[1]);
  fs.rmSync(root, { recursive: true });
});
