import test from 'node:test';
import assert from 'node:assert/strict';
import { parseFeed, kindOf, allowed, isMarvel, report, SOURCES } from '../tools/find-new.mjs';

test('reads RSS and Atom, with CDATA and coded characters', () => {
  const rss = '<rss><channel><title>Site</title><item><title><![CDATA[Thor &#8216;lives&#8217; &amp; more]]></title><link>https://a.com/x/</link><pubDate>Wed, 23 Dec 2026 03:21:27 +0000</pubDate></item></channel></rss>';
  assert.deepEqual(parseFeed(rss), [{ title: 'Thor ‘lives’ & more', link: 'https://a.com/x/', date: '2026-12-23' }]);
  const atom = '<feed><entry><title type="text">Why?</title><link rel="alternate" href="https://b.com/q" /><published>2026-12-20T13:19:11Z</published></entry></feed>';
  assert.deepEqual(parseFeed(atom), [{ title: 'Why?', link: 'https://b.com/q', date: '2026-12-20' }]);
});

test('drops links that are not https', () => {
  assert.equal(parseFeed('<item><title>x</title><link>javascript:alert(1)</link></item>').length, 0);
});

test('sorts titles by kind', () => {
  assert.equal(kindOf('Marvel Just Confirmed A Long-Running Fan Theory'), 'theory');
  assert.equal(kindOf('Iron Man 4 Rumored To Be In The Works'), 'rumor');
  assert.equal(kindOf("'Avengers: Doomsday' Review"), 'review');
  assert.equal(kindOf('Watch the first trailer'), 'trailer');
  assert.equal(kindOf('Doomsday Ending Explained'), 'detail');
  assert.equal(kindOf('Studio hires a writer'), 'news');
  assert.ok(isMarvel('Thor returns') && !isMarvel('Dune returns'));
});

test('obeys robots.txt', () => {
  assert.equal(allowed('User-agent: *\nDisallow: /', '/feed/'), false);
  assert.equal(allowed('User-agent: BadBot\nDisallow: /\n\nUser-agent: *\nDisallow: /admin', '/feed/'), true);
  assert.equal(allowed('User-agent: *\nDisallow: /\nAllow: /$', '/feed/'), false);
  assert.equal(allowed('User-agent: *\nDisallow: /\nAllow: /feed/', '/feed/tag/'), true);
  assert.equal(allowed('User-agent: *\nDisallow: /*?q=', '/search?q=x'), false);
  assert.equal(allowed('', '/feed/'), true);
});

test('Reddit is not a source, and failures are shown', () => {
  assert.ok(!SOURCES.some((s) => /reddit/.test(s.url)));
  assert.match(report({ leads: [], problems: ['X: HTTP 404'], days: 15, today: '2026-12-23' }), /Could not read\n- X: HTTP 404/);
});
