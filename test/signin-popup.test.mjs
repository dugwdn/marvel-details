// The sign-in pop-up's timing and who-sees-it rules (public/js/signin-popup-core.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { WAIT_MS, REST_MS, atPageEnd, excludedPage, liveProviders, buttons, addTime, restUntil, shouldShow } from '../public/js/signin-popup-core.js';

const NOW = 1_800_000_000_000;
const on = { google: 'client-id.apps.googleusercontent.com', facebook: false, x: false };
const ready = { elapsedMs: WAIT_MS, now: NOW, signedIn: false, pageEnd: true, providers: on, pathname: '/' };

test('waits 12 seconds of time on the site', () => {
  assert.equal(WAIT_MS, 12_000);
  assert.equal(shouldShow({ ...ready, elapsedMs: 11_999 }), false);
  assert.equal(shouldShow(ready), true);
});

test('waits for the end of the page, so it never covers what someone is reading', () => {
  assert.equal(shouldShow({ ...ready, pageEnd: false }), false);
  assert.equal(atPageEnd(0, 800, 8000), false);
  assert.equal(atPageEnd(5000, 800, 8000), false);
  assert.equal(atPageEnd(6500, 800, 8000), true);
  assert.equal(atPageEnd(0, 800, 800), true, 'a page that fits the screen');
});

test('time adds up across pages and skips sleep jumps', () => {
  let t = 0;
  for (let i = 0; i < 6; i++) t = addTime(t, 1000); // page one
  for (let i = 0; i < 6; i++) t = addTime(t, 1000); // page two
  assert.equal(t, 12_000);
  assert.equal(addTime(t, 60_000), 12_000, 'a laptop waking from sleep adds nothing');
  assert.equal(addTime('5000', -3), 5000);
  assert.equal(addTime(null, 1000), 1000);
});

test('signed-in visitors never see it', () => {
  assert.equal(shouldShow({ ...ready, signedIn: true }), false);
  assert.equal(shouldShow({ ...ready, signedIn: true, elapsedMs: 10 * WAIT_MS }), false);
});

test('once a visit, then a 3-day rest after closing', () => {
  assert.equal(shouldShow({ ...ready, shownThisVisit: true }), false);
  assert.equal(REST_MS, 3 * 24 * 3600 * 1000);
  const until = restUntil(NOW);
  assert.equal(shouldShow({ ...ready, restedUntil: until, now: NOW + REST_MS - 1 }), false);
  assert.equal(shouldShow({ ...ready, restedUntil: until, now: NOW + REST_MS + 1 }), true);
});

test('always Google then Facebook, never X; a provider not on yet is "Coming soon"', () => {
  assert.deepEqual(buttons(on), [{ id: 'google', live: true }, { id: 'facebook', live: false }], "today's state");
  assert.deepEqual(buttons({ google: 'id', facebook: true, x: true }), [{ id: 'google', live: true }, { id: 'facebook', live: true }], 'Facebook switches on by itself once its keys are in');
  assert.deepEqual(buttons(undefined), [{ id: 'google', live: false }, { id: 'facebook', live: false }]);
  assert.ok(!buttons({ x: true }).some((b) => b.id === 'x'), 'X never shows');
  assert.deepEqual(liveProviders({ google: null, facebook: false, x: true }), []);
  assert.deepEqual(liveProviders({ google: 'id', facebook: true, x: true }), ['google', 'facebook']);
});

test('shows even when no provider is on yet (all buttons dimmed)', () => {
  assert.equal(shouldShow({ ...ready, providers: { google: null, facebook: false, x: true } }), true);
});

test('never on the sign-in, My Marvel or privacy pages, or inside RightPlace', () => {
  for (const p of ['/account', '/account.html', '/me/', '/me', '/me/index.html', '/privacy', '/privacy.html']) {
    assert.equal(excludedPage(p), true, p);
    assert.equal(shouldShow({ ...ready, pathname: p }), false, p);
  }
  for (const p of ['/', '/quiz/', '/movies/iron-man-1', '/articles/', '/characters/all/', '/more/']) assert.equal(excludedPage(p), false, p);
  assert.equal(shouldShow({ ...ready, search: '?from=rightplace' }), false);
});

test('never while busy (typing, a quiz round, another window)', () => {
  assert.equal(shouldShow({ ...ready, busy: true }), false);
});

test('every page loads the pop-up script', () => {
  const pages = ['index.html', 'about.html', 'quiz/index.html', 'movies/iron-man-1.html'];
  for (const p of pages) {
    const html = fs.readFileSync(new URL(`../public/${p}`, import.meta.url), 'utf8');
    assert.match(html, /<script type="module" src="\/js\/signin-popup\.js(\?v=[0-9a-f]+)?"><\/script>/, p);
  }
});

test('the pop-up offers no X button and says device, not phone', () => {
  const js = fs.readFileSync(new URL('../public/js/signin-popup.js', import.meta.url), 'utf8');
  assert.doesNotMatch(js, /\/api\/auth\/x/);
  // A "Coming soon" button has no link, is out of Tab order and is marked disabled.
  for (const m of js.matchAll(/<span class="dym-pop-btn[^"]*dym-pop-soon"[^>]*>/g)) {
    assert.doesNotMatch(m[0], /href=/);
    assert.match(m[0], /aria-disabled="true"/);
    assert.match(m[0], /tabindex="-1"/);
  }
  assert.equal([...js.matchAll(/dym-pop-soon"/g)].length, 2, 'both providers have a Coming soon form');
  const copy = [...js.matchAll(/>([^<>${}]{3,})</g)].map((m) => m[1]).join(' ');
  assert.doesNotMatch(copy, /\bphone\b/i);
});
