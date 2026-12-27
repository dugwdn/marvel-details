// The blocked-word check. The same file runs in Credible Theories (worker/words.js), MCU Easter Eggs and Credible
// Scriptures (functions/_lib/words.js): change all three together. Whole words only (2026-12-27): the old check ran all
// the words together first, so "Are tardigrades from space?" was refused.
//
// judge(text) -> 'no'   a slur or a threat: refused
//                'hold' could be one split in two, or could be harmless: a moderator reads it before anyone else sees it
//                ''     fine
const LONG = ['nigger', 'nigga', 'faggot', 'wetback', 'tranny', 'retard'];   // refused inside a longer word too: "retarded"
const SHORT = ['kike', 'spic', 'chink', 'kys'];                             // refused only as the whole word, or with an s
const THREATS = ['kill yourself', 'kill your self', 'gas the jews'];
const DOUBTFUL = ['i will kill you', 'ill kill you'];                       // a threat, or a line from a story
const HARMLESS = /^(?:(?:fire|flame)?retard(?:ants?|ation|ing)|snigger(?:s|ed|ing)?)$/;
const SAYINGS = /\bchinks? in (?:[a-z]+(?:['\u2019]s?)? ){0,3}armou?r\b|\bspic(?: and |-and-| & )span\b/g;
const LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', $: 's', '!': 'i' };

const letters = (w) => w.replace(/[013457@$!]/g, (c) => LEET[c]).replace(/[^a-z]/g, '');
const slur = (w) => !HARMLESS.test(w) && (LONG.some((b) => w.includes(b)) || SHORT.some((b) => w === b || w === b + 's'));

export function judge(text) {
  const raw = String(text ?? '').toLowerCase().replace(SAYINGS, ' ').split(/\s+/).map((w) => w.replace(/[!?.,;:]+$/, ''));
  const words = raw.map(letters).filter(Boolean);
  // a word as typed ("k.i.k.e"), and its pieces ("hey,kike")
  if (words.some(slur) || raw.some((w) => w.split(/[^a-z0-9@$!]+/).map(letters).some(slur))) return 'no';
  // letters typed one by one: "n i g g e r"
  if ((words.map((w) => (w.length === 1 ? w : ' ')).join('').match(/[a-z]{3,}/g) || []).some(slur)) return 'no';
  const line = ` ${words.join(' ')} `;
  if (THREATS.some((t) => line.includes(` ${t} `) || words.includes(t.replace(/ /g, '')))) return 'no';
  if (DOUBTFUL.some((t) => line.includes(` ${t} `) || words.includes(t.replace(/ /g, '')))) return 'hold';
  // a slur cut into whole pieces: "nig ger". It must start and end where words do, so "are tardigrades" is fine.
  for (let i = 0; i < words.length; i++) {
    for (let j = i + 1, w = words[i]; j < words.length && j < i + 7; j++) {
      w += words[j];
      if (w.length > 9) break;
      if ([...LONG, ...SHORT].some((b) => w === b || w === b + 's')) return 'hold';
    }
  }
  return '';
}

/** The stricter of several texts: 'no' before 'hold' before ''. */
export const judgeAll = (...texts) => { const r = texts.map(judge); return r.includes('no') ? 'no' : r.includes('hold') ? 'hold' : ''; };
