// "Ask about any scene" on /trivia/ (ADR-018). Loads /data/trivia.json once and
// answers in the browser: no server, no account, nothing sent anywhere.
// Matching rules live in trivia-core.js (tested by test/trivia.test.mjs).
import { ask, terms } from './trivia-core.js?v=da10d3f5';
import { closest } from './closest.js?v=608ef740';

const form = document.querySelector('[data-trivia-ask]');
const input = document.getElementById('tv-q');
const list = document.querySelector('[data-trivia-results]');
const status = document.querySelector('[data-trivia-status]');
const chips = document.querySelector('[data-trivia-chips]');
const moreWrap = document.querySelector('[data-trivia-more-wrap]');
const more = document.querySelector('[data-trivia-more]');
const PAGE = 20;
let fixed = '';
let data = null, answers = [], shown = 0, kind = '';

const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
// A fan-spotted detail shows its scene first and who reported it last, so it can be checked.
const factHtml = (f, words) => !f.spotted ? mark(f.text, words)
  : `<span class="tv-scene">${mark(f.scene, words)}</span> ${mark(f.text, words)} <span class="tv-src">${f.by ? `Spotted by ${esc(f.by)}, reported by ` : 'Reported by '}${f.sources.map(u => `<a href="${esc(u)}" rel="noopener nofollow" target="_blank">${esc(host(u))}</a>`).join(' and ')}</span>`;
const esc = s => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
function mark(text, words) {
  let html = esc(text);
  for (const w of words) html = html.replace(new RegExp(`(^|[^\\p{L}\\p{N}])(${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[\\p{L}\\p{N}']*)`, 'giu'), '$1<mark>$2</mark>');
  return html;
}

// No fact answers every word: offer to put the question to the fans on the Quiz and Trivia board.
const fans = document.querySelector('[data-ask-fans]');
function askFans(q, show) {
  if (!fans) return;
  fans.hidden = !show;
  fans.querySelector('a').href = `/boards/quiz-and-trivia?ask=${encodeURIComponent(q)}`;
}

async function load() {
  if (!data) data = await (await fetch('/data/trivia.json')).json();
  return data;
}

function render(reset) {
  const q = input.value.trim();
  if (reset) { list.innerHTML = ''; shown = 0; }
  const pick = kind ? answers.filter(a => a.fact.kind === kind) : answers;
  if (!q) { status.textContent = ''; moreWrap.hidden = true; chips.hidden = true; askFans('', false); return; }
  chips.hidden = !answers.length;
  if (!pick.length) {
    status.textContent = answers.length ? `Nothing under ${kind} for "${q}". Try All.` : `No answer for "${q}" yet. Try fewer words, or ask the fans.`;
    askFans(q, !answers.length);
    moreWrap.hidden = true;
    return;
  }
  if (!shown) {
    status.textContent = fixed ? `No answer for "${q}". Showing "${fixed}".` : pick[0].close ? `No fact matches every word of "${q}" yet. These are the closest.` : `Answers for "${q}"`;
    askFans(q, pick[0].close);
  }
  const words = terms(fixed || q);
  const html = pick.slice(shown, shown + PAGE).map(a => `<li class="tv-answer${a.close ? ' tv-close' : ''}"><p class="tv-answer-meta"><a href="/trivia/${a.work.slug}#${a.fact.id}">${esc(a.work.work)}</a><span>${esc(a.fact.kind)}</span></p><p>${factHtml(a.fact, words)}</p></li>`).join('');
  list.insertAdjacentHTML('beforeend', html);
  shown = Math.min(pick.length, shown + PAGE);
  moreWrap.hidden = shown >= pick.length;
}

async function run() {
  const q = input.value.trim();
  const url = new URL(location.href);
  if (q) url.searchParams.set('q', q); else url.searchParams.delete('q');
  history.replaceState(null, '', url);
  if (!q) { answers = []; render(true); return; }
  status.textContent = 'Looking…';
  const facts = await load();
  answers = ask(facts, q);
  // No fact has the word as typed: the closest spelling instead.
  fixed = answers.length ? '' : closest([...facts.works.map(w => w.work), ...facts.works.flatMap(w => w.facts.map(f => `${f.text} ${f.scene || ''}`))], q);
  if (fixed) answers = ask(facts, fixed);
  if (!answers.length) fixed = '';
  render(true);
  if (window.gtag) window.gtag('event', 'trivia_ask', { has_answer: answers.length > 0 });
}

form.addEventListener('submit', e => { e.preventDefault(); input.blur(); run(); });
let timer;
input.addEventListener('input', () => { clearTimeout(timer); timer = setTimeout(run, 250); });
more.addEventListener('click', () => render(false));
chips.addEventListener('click', e => {
  const b = e.target.closest('button[data-kind]');
  if (!b) return;
  kind = b.dataset.kind;
  for (const c of chips.querySelectorAll('button')) c.setAttribute('aria-pressed', String(c === b));
  render(true);
});

const start = new URLSearchParams(location.search).get('q');
if (start) { input.value = start; run(); }
