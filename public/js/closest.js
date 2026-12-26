// Search that forgives typos (Doug 2026-12-26). Used only when nothing matches what was typed,
// so a correct search never changes. Pure functions, no page access.

/** Letters apart: a wrong, missing or extra letter is 1, and so are two swapped letters. Stops counting past `max`. */
export function apart(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let p2 = [], p1 = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    let low = i;
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(p1[j] + 1, row[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], p2[j - 2] + 1);
      low = Math.min(low, row[j]);
    }
    if (low > max) return max + 1;
    p2 = p1; p1 = row;
  }
  return p1[b.length];
}

const plain = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f'’]/g, '');
const wordsOf = (s) => plain(s).match(/[a-z0-9]+/g) || [];

/** Every word in the texts, once, in order. */
export function knownWords(texts) {
  const known = new Set();
  for (const t of texts) for (const w of wordsOf(t)) known.add(w);
  return known;
}

/**
 * The search as the site spells it ("wolverene" -> "wolverine"), or '' when no close word exists or nothing needs fixing.
 * texts: what the search looks through, the most important first (titles before long text): on a tie the earlier word wins.
 * Hand in knownWords(texts) instead when the same texts are searched again and again.
 * A word may be off by one letter from 4 letters up, by two from 7 up. Shorter words are never guessed.
 */
export function closest(texts, query) {
  const typed = wordsOf(query);
  if (!typed.length || typed.length > 6) return '';
  const known = texts instanceof Set ? texts : knownWords(texts), out = [];
  for (const t of typed) {
    if (known.has(t)) { out.push(t); continue; }
    const max = t.length >= 7 ? 2 : t.length >= 4 ? 1 : 0;
    let best = '', off = max + 1, starts = false;
    for (const w of known) {
      if (w.startsWith(t)) { starts = true; break; }
      if (!max || w.length < 3) continue;
      // A different first letter is a rarer slip than one inside the word, so it loses a tie.
      const d = apart(t, w, max) + (w[0] === t[0] ? 0 : 0.5);
      if (d < off && d <= max + 0.5) { best = w; off = d; }
    }
    if (!starts && !best) return '';
    out.push(starts ? t : best);
  }
  const fixed = out.join(' ');
  return fixed === typed.join(' ') ? '' : fixed;
}

/** The line that says what is being shown instead, right above the results. Without a fix it goes away. */
export function fixNote(before, typed, fix) {
  if (!before) return;
  let p = document.getElementById('search-fix');
  if (!fix) { if (p) p.remove(); return; }
  if (!p) { p = document.createElement('p'); p.id = 'search-fix'; p.className = 'search-fix'; p.setAttribute('role', 'status'); }
  if (p.nextElementSibling !== before) before.before(p);
  p.textContent = `No match for "${typed.trim()}". Showing "${fix}".`;
}

// The lists written as plain scripts (callbacks, characters, scenes, rabbit holes, the map) use it from here.
if (typeof window !== 'undefined') window.mcuClosest = { closest, fixNote, has: (text, fix) => fix.split(' ').every((w) => plain(text).includes(w)) };
