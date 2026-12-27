// Search forgives typos: the closest spelling, only when nothing matches what was typed (js/closest.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { closest } from '../public/js/closest.js';
import { joined, rank, respell } from '../public/js/search.js';

const texts = ["Wolverine", "Black Widow", "Spider-Man", "T'Challa / Black Panther", 'A longer text about the vibranium shield'];

test('a slip is fixed: a wrong, missing, extra or swapped letter', () => {
  assert.equal(closest(texts, 'wolverene'), 'wolverine');
  assert.equal(closest(texts, 'balck widow'), 'black widow');
  assert.equal(closest(texts, 'spidr man'), 'spider man');
  assert.equal(closest(texts, 'vibrranium'), 'vibranium');
  assert.equal(closest(texts, 'tchala'), 'tchalla');
});

test('nothing is guessed for a right word, the start of a word, a short word or nonsense', () => {
  for (const q of ['wolverine', 'wolv', 'spi', 'xq', 'xyzzyplugh', '']) assert.equal(closest(texts, q), '', q);
});

test('site search: the respelled search finds the page', () => {
  const items = [{ t: 'Wolverine', u: '/w', k: 'Character', hay: 'wolverine', extra: 'logan' }, { t: 'Loki', u: '/l', k: 'Character', hay: 'loki', extra: 'laufeyson' }];
  assert.equal(rank(items, 'wolverene').length, 0);
  assert.equal(rank(items, respell(items, 'wolverene'))[0].u, '/w');
});

test('site search: "Spider-Man" is found typed as one word, and "dr" means doctor', () => {
  const item = (t) => ({ t, u: `/${t}`, k: 'Character', hay: joined(t.toLowerCase()), extra: '' });
  const items = ['Spider-Man', 'Ant-Man', 'X-Men', 'Doctor Strange', 'Loki'].map(item);
  for (const [q, t] of [['spiderman', 'Spider-Man'], ['spider man', 'Spider-Man'], ['antman', 'Ant-Man'], ['xmen', 'X-Men'], ['dr strange', 'Doctor Strange'], ['Dr. Strange', 'Doctor Strange']]) {
    assert.deepEqual(rank(items, q).map((i) => i.t), [t], q);
  }
});
