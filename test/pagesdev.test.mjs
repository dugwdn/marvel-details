// The main pages.dev address and www send people to mcueastereggs.com (301, same path and query).
// The real domain and branch previews pass through untouched.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { toHome } from '../functions/_middleware.js';

test('pages.dev and www go to the domain with a 301', () => {
  for (const from of ['https://mcueastereggs.pages.dev', 'https://www.mcueastereggs.com']) {
    const res = toHome(new Request(from + '/movies/iron-man-1/?ref=x'));
    assert.equal(res.status, 301);
    assert.equal(res.headers.get('location'), 'https://mcueastereggs.com/movies/iron-man-1/?ref=x');
  }
  assert.equal(toHome(new Request('https://mcueastereggs.pages.dev/css/theme.css')).status, 301);
});

test('the domain and branch previews are left alone', () => {
  for (const u of ['https://mcueastereggs.com/', 'https://mcueastereggs.com/quiz/', 'https://mcu-articles-batch-1.mcueastereggs.pages.dev/', 'https://abc123.mcueastereggs.pages.dev/'])
    assert.equal(toHome(new Request(u)), null, u);
});

test('the redirect runs before anything else in the middleware', () => {
  const src = fs.readFileSync(new URL('../functions/_middleware.js', import.meta.url), 'utf8');
  const body = src.slice(src.indexOf('export async function onRequest'));
  assert.ok(body.indexOf('toHome(request)') < body.indexOf('context.next()'));
});
