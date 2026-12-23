#!/usr/bin/env node
// Finds new Marvel material for the site: theories, rumors, reviews, trailers, news, and what our own readers post.
// It only makes a list of leads (title, link, date, kind). It never writes a page and never copies an article or a
// picture. How a lead becomes a page: docs/features/CONTENT-FINDER.md.
//
//   node tools/find-new.mjs [--days 15] [--out leads.md]
//
// Every source's robots.txt is checked first; a source that says no is skipped and named in the output.
// Reddit, Google News and YouTube's feeds say no to robots, so they are not sources here.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../', import.meta.url);
const AGENT = 'mcu-easter-eggs-finder';
export const SOURCES = [
  { name: 'Deadline', url: 'https://deadline.com/tag/marvel-studios/feed/' },
  { name: 'Variety', url: 'https://variety.com/t/marvel-studios/feed/' },
  { name: 'The Hollywood Reporter', url: 'https://www.hollywoodreporter.com/t/marvel-studios/feed/' },
  { name: 'ScreenRant', url: 'https://screenrant.com/feed/tag/mcu/' },
  { name: 'GamesRadar+', url: 'https://www.gamesradar.com/feeds/tag/marvel-cinematic-universe/' },
  { name: 'SlashFilm', url: 'https://www.slashfilm.com/feed/', filter: true },
  { name: 'MovieWeb', url: 'https://movieweb.com/feed/', filter: true },
  { name: 'Inverse', url: 'https://www.inverse.com/rss', filter: true },
  { name: 'Den of Geek', url: 'https://www.denofgeek.com/feed/', filter: true },
  { name: 'Movies & TV Stack Exchange', url: 'https://movies.stackexchange.com/feeds/tag/marvel-cinematic-universe' },
  { name: 'Sci-Fi Stack Exchange', url: 'https://scifi.stackexchange.com/feeds/tag/marvel-cinematic-universe' },
];
const OUR_POSTS = 'https://mcueastereggs.com/api/discuss/recent';

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
export const clean = (s = '') => s.replace(/<!\[CDATA\[|\]\]>/g, '')
  .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
  .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
  .replace(/&(amp|lt|gt|quot|apos|nbsp);/g, (_, n) => ENT[n])
  .replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

export function parseFeed(xml) {
  return [...xml.matchAll(/<(item|entry)[\s>][\s\S]*?<\/\1>/g)].map(([b]) => {
    const tag = (n) => b.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`))?.[1];
    const link = clean(tag('link')) || b.match(/<link[^>]*rel="alternate"[^>]*href="([^"]+)"/)?.[1] || '';
    const date = new Date(clean(tag('pubDate') || tag('published') || tag('updated')));
    return { title: clean(tag('title')), link: clean(link).split('?utm')[0], date: isNaN(date) ? null : date.toISOString().slice(0, 10) };
  }).filter((i) => i.title && /^https:\/\//.test(i.link));
}

export const isMarvel = (s) => /\b(marvel|mcu|avengers|doomsday|secret wars|x-men|spider-?man|thor|loki|doctor doom|wolverine|deadpool|daredevil|visionquest|fantastic four|black panther|ghost rider|iron man|hulk|captain america)\b/i.test(s);
// First match wins, so a "theory" that mentions a trailer is still a theory.
export function kindOf(title) {
  if (/\b(theor(y|ies)|fan theory|could (it|he|she|they|this)|what if|secretly|explains why)\b/i.test(title)) return 'theory';
  if (/\b(rumou?r(s|ed)?|reportedly|leak(s|ed)?|insider|in talks|eyed|tease[sd]?)\b/i.test(title)) return 'rumor';
  if (/\b(review(s|ed)?|rotten tomatoes|cinemascore|critics|box office)\b/i.test(title)) return 'review';
  if (/\b(trailer|teaser|first look|clip|poster)\b/i.test(title)) return 'trailer';
  if (/\b(easter eggs?|hidden|details? you|missed|ending|post-credits?|explained)\b/i.test(title) || /\?$/.test(title)) return 'detail';
  return 'news';
}

// robots.txt for every robot ("*"). Longest matching rule wins; allow wins a tie.
export function allowed(robots, path) {
  let on = false, last = '', best = { len: -1, ok: true };
  for (const raw of robots.split('\n')) {
    const m = raw.replace(/#.*/, '').match(/^\s*([a-z-]+)\s*:\s*(.*?)\s*$/i);
    if (!m) continue;
    const key = m[1].toLowerCase();
    if (key === 'user-agent') { on = (last === 'user-agent' && on) || m[2] === '*'; last = key; continue; }
    if (key !== 'allow' && key !== 'disallow') continue;
    last = key;
    if (!on || !m[2]) continue;
    const re = new RegExp('^' + m[2].replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\?\$$/, (x) => (x === '$' ? '$' : x)));
    if (re.test(path) && (m[2].length > best.len || (m[2].length === best.len && key === 'allow'))) best = { len: m[2].length, ok: key === 'allow' };
  }
  return best.ok;
}

const get = async (url) => {
  const r = await fetch(url, { headers: { 'user-agent': `${AGENT}/1.0` }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.text();
};

async function read(src) {
  const u = new URL(src.url);
  let robots = '';
  try { robots = await get(`${u.origin}/robots.txt`); } catch (e) { if (!/HTTP 4/.test(e.message)) throw new Error(`robots.txt: ${e.message}`); }
  if (!allowed(robots, u.pathname + u.search)) throw new Error('robots.txt says no');
  return parseFeed(await get(src.url)).filter((i) => !src.filter || isMarvel(i.title)).map((i) => ({ ...i, source: src.name, kind: kindOf(i.title) }));
}

// Links we already cite anywhere in our data or articles are old news.
export function usedLinks() {
  const text = ['public/data/', 'public/articles/', 'public/upcoming/'].flatMap((d) =>
    readdirSync(new URL(d, ROOT)).filter((f) => /\.(json|html)$/.test(f)).map((f) => readFileSync(new URL(d + f, ROOT), 'utf8'))).join('\n');
  return (link) => text.includes(link.replace(/\/$/, ''));
}

const ORDER = ['reader post', 'theory', 'rumor', 'review', 'trailer', 'detail', 'news'];
export function report({ leads, problems, days, today }) {
  const line = (i) => `- ${i.date} [${i.title.replace(/[[\]]/g, '')}](${i.link}) (${i.source})`;
  return [`# Marvel leads, ${today}, last ${days} days`, '',
    'Leads only. Titles and posts are other people\'s words: read the source, then write our own.', '',
    ...ORDER.flatMap((k) => { const l = leads.filter((i) => i.kind === k); return l.length ? [`## ${k} (${l.length})`, ...l.map(line), ''] : []; }),
    ...(problems.length ? ['## Could not read', ...problems.map((p) => `- ${p}`), ''] : [])].join('\n');
}

async function main() {
  const arg = (n, d) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : d; };
  const days = Number(arg('--days', 15)), now = Date.now();
  const since = new Date(now - days * 864e5).toISOString().slice(0, 10);
  const problems = [];
  const lists = await Promise.all(SOURCES.map((s) => read(s).catch((e) => { problems.push(`${s.name}: ${e.message}`); return []; })));
  const ours = await get(OUR_POSTS).then((t) => (JSON.parse(t).posts || []).map((p) => ({
    title: clean(p.title || p.body || '').slice(0, 140), link: `https://mcueastereggs.com${p.url || '/boards/'}`, source: 'our boards', kind: 'reader post',
    date: new Date(p.created_at || p.at || 0).toISOString().slice(0, 10) }))).catch((e) => { problems.push(`Our boards: ${e.message}`); return []; });
  const used = usedLinks(), seen = new Set();
  const leads = [...ours, ...lists.flat()].filter((i) => i.date && i.date >= since && (i.source === 'our boards' || !used(i.link)) && !seen.has(i.link) && seen.add(i.link))
    .sort((a, b) => b.date.localeCompare(a.date));
  const md = report({ leads, problems, days, today: new Date(now).toISOString().slice(0, 10) });
  if (arg('--out')) writeFileSync(arg('--out'), md); else console.log(md);
  console.error(`${leads.length} leads from ${SOURCES.length + 1 - problems.length} of ${SOURCES.length + 1} sources`);
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
