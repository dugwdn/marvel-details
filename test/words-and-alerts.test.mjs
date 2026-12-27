// Blocked words judged whole (words.js), and reply emails only after a yes from the address (alerts.js), 2026-12-27.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { handleDiscuss } from '../functions/_lib/discuss.js';
import { hashToken, SESSION } from '../functions/_lib/auth.js';
import { judge } from '../functions/_lib/words.js';
import { CAPS } from '../functions/_lib/alerts.js';

const FINE = ['Are tardigrades from space?', 'They were tardy to the site', 'fire retardant foam', 'tidal retardation', 'They sniggered at him', "A chink in Tony Stark's armor", 'spic and span', 'Skill yourself up', 'the spice trade', 'conspicuous'];
const REFUSED = ['you r3tard', 'retarded!', 'N1gger', 'n i g g e r', 'k.i.k.e', 'hey,kike!', 'chinks', 'wetback', 'kys!', 'kill yourself', 'just k.i.l.l your self', 'k1ll yourself', 'gas the jews', 'f@ggot'];
const HELD = ['nig ger', 'I will kill you, said Thanos', 'I got my wet back pack'];

const O = 'https://mcueastereggs.com', T = 'p:characters/thor';
let mails = [], down = false;
globalThis.fetch = async (u, o) => { if (!String(u).includes('api.brevo.com')) throw new Error('no network in tests: ' + u); if (down) return new Response('', { status: 500 }); mails.push(JSON.parse(o.body)); return Response.json({}); };
async function site(n = 1) {
  const db = new DatabaseSync(':memory:'), dir = new URL('../migrations/', import.meta.url);
  for (const f of fs.readdirSync(dir).filter(x => x.endsWith('.sql')).sort()) db.exec(fs.readFileSync(new URL(f, dir), 'utf8'));
  const st = (q, a = []) => ({ bind: (...b) => st(q, b), first: async () => db.prepare(q).get(...a) ?? null, all: async () => ({ results: db.prepare(q).all(...a) }), run: async () => ({ meta: { changes: db.prepare(q).run(...a).changes } }) });
  const env = { DB: { prepare: q => st(q), batch: async l => { for (const x of l) await x.run(); } }, ASSETS: { fetch: async () => new Response(null) }, BREVO_API_KEY: 'x', MOD_MEMBERS: 'mod' };
  const join = async id => { db.prepare('INSERT INTO users (id, provider, sub, name, created) VALUES (?, ?, ?, ?, ?)').run(id, 'google', id, id, Date.now() - 7e8); db.prepare('INSERT INTO sessions (hash, user_id, expires) VALUES (?, ?, ?)').run(await hashToken('t-' + id), id, Date.now() + 1e8); };
  const go = async (path, { as = '', body, method = body ? 'POST' : 'GET' } = {}) => {
    const wait = [], req = new Request(path.startsWith('http') ? path : O + path, { method, headers: { origin: O, cookie: as && `${SESSION}=t-${as}` }, body: body && JSON.stringify({ ms: 5000, ...body }) });
    const r = await handleDiscuss(req, env, new URL(req.url), { waitUntil: p => wait.push(p) }); await Promise.all(wait);
    return { status: r.status, ...(r.headers.get('content-type')?.includes('json') ? await r.json() : { html: await r.text() }) };
  };
  mails = []; down = false; return { db, go, join };
}
const link = (m, what) => m.htmlContent.match(new RegExp(`https://[^"]+/alerts/${what}\\?k=[0-9a-f]+`))[0];

test('blocked words are judged whole, and a doubtful post waits for a moderator', () => {
  for (const s of FINE) assert.equal(judge(s), '', s);
  for (const s of REFUSED) assert.equal(judge(s), 'no', s);
  for (const s of HELD) assert.equal(judge(s), 'hold', s);
});

test('posts: fine goes up, a slur is refused, a doubtful one is seen by its writer and the moderator only, and counts once shown', async () => {
  const { go, join } = await site(); for (const x of ['ann', 'bo', 'mod']) await join(x);
  const a = await go('/api/discuss', { as: 'ann', body: { t: T, body: 'Are tardigrades from space?' } });
  assert.equal(a.status, 200); assert.equal(a.held, false);
  assert.equal((await go('/api/discuss', { as: 'bo', body: { t: T, body: 'you retard' } })).status, 400);
  const h = await go('/api/discuss', { as: 'bo', body: { parent: a.post.id, body: 'I will kill you, said Thanos' } });
  assert.equal(h.held, true);
  const n = async as => (await go('/api/discuss?t=' + T, { as })).posts;
  assert.equal((await n('')).length, 1); assert.equal((await n('ann')).length, 1); assert.equal((await n('bo')).length, 2);
  assert.ok((await go('/api/discuss/mod', { as: 'mod' })).posts.some(p => p.id === h.post.id));
  await go('/api/discuss/mod', { as: 'mod', body: { id: h.post.id, action: 'show' } });
  const after = await n(''); assert.equal(after.length, 2); assert.equal(after.find(p => p.id === a.post.id).replies, 1);
});

test('everyone can be blocked, whatever their key', async () => {
  const { go, join } = await site(); await join('me');
  for (let i = 0; i < 120; i++) {
    const id = 'person-' + i; await join(id);
    const p = (await go('/api/discuss', { as: id, body: { t: T, body: 'hello from ' + i } })).post;
    assert.match(p.by, /^[\w-]{16}$/); assert.equal((await go('/api/discuss/block', { as: 'me', body: { by: p.by } })).status, 200, p.by);
  }
});

test('reply emails: one question first, none without a yes, a stop link that needs no sign-in, and a cap', async () => {
  const { go, join, db } = await site(); for (const x of ['ann', 'bo']) await join(x);
  const say = (as, text, parent) => go('/api/discuss', { as, body: parent ? { parent, body: text } : { t: T, body: text } });
  const calm = () => db.exec("UPDATE posts SET created_at = datetime('now', '-2 days')");
  const a = await say('ann', 'A post by Ann');
  const on = await go('/api/discuss/alerts', { as: 'ann', body: { on: true, email: 'Stranger@Example.org' } });
  assert.equal(on.on, false); assert.equal(on.waiting, true); assert.equal(mails.length, 1);
  assert.doesNotMatch(JSON.stringify(mails[0]), /A post by Ann|>ann</, 'nothing the member typed');
  await say('bo', 'WIN a prize', a.post.id); assert.equal(mails.length, 1, 'no reply email before the yes');
  const yes = link(mails[0], 'yes'), off = link(mails[0], 'stop');
  assert.match((await go(yes)).html, /<button>Turn on reply emails/); assert.equal((await go('/api/discuss/alerts', { as: 'ann' })).on, false, 'opening the link changes nothing: mail apps open links by themselves');
  assert.match((await go(yes, { method: 'POST' })).html, /are on/); assert.equal((await go('/api/discuss/alerts', { as: 'ann' })).on, true);
  await go('/api/discuss/alerts', { as: 'ann', body: { on: true, email: 'stranger@example.org' } }); assert.equal(mails.length, 1, 'the same address again is not asked again');
  for (let i = 0; i < CAPS.reply + 4; i++) { calm(); await say('bo', 'reply number ' + i, a.post.id); }
  assert.equal(mails.length, 1 + CAPS.reply, 'at most ' + CAPS.reply + ' a day to one address');
  assert.ok(mails[2].textContent.includes(off)); await go(off); assert.equal((await go('/api/discuss/alerts', { as: 'ann' })).on, true);
  assert.match((await go(off, { method: 'POST' })).html, /are off/);
  const now = await go('/api/discuss/alerts', { as: 'ann' }); assert.equal(now.on, false); assert.equal(now.waiting, false);
  assert.equal((await go(yes, { method: 'POST' })).status, 404, 'an old yes link cannot turn them back on');
  db.exec("DELETE FROM mail_counts WHERE key LIKE 'r:%'"); calm(); await say('bo', 'after the stop', a.post.id); assert.equal(mails.length, 1 + CAPS.reply);
});

test('one address cannot be flooded with questions, old addresses are asked once, and a failed send says so', async () => {
  const { go, join, db } = await site();
  const all = await Promise.all(Array.from({ length: 12 }, async (_, i) => { await join('m' + i); return go('/api/discuss/alerts', { as: 'm' + i, body: { on: true, email: i % 2 ? 'victim@example.org' : 'VICTIM@example.org' } }); }));
  assert.equal(mails.length, CAPS.confirm); assert.equal(all.filter(r => r.status === 429).length, 12 - CAPS.confirm);
  db.exec("INSERT INTO reply_alerts VALUES ('m9', 'old@example.org') ON CONFLICT DO UPDATE SET email = excluded.email"); await join('bo'); mails = [];
  const p = (await go('/api/discuss', { as: 'm9', body: { t: T, body: 'an old member' } })).post;
  for (const w of ['one', 'two']) await go('/api/discuss', { as: 'bo', body: { parent: p.id, body: 'answer ' + w } });
  assert.equal(mails.length, 1); assert.match(mails[0].subject, /^Turn on/);
  down = true; await join('zed'); const z = await go('/api/discuss/alerts', { as: 'zed', body: { on: true, email: 'zed@example.org' } });
  assert.notEqual(z.status, 200); assert.match(z.error, /could not send/);
  assert.equal((await go('/api/discuss/alerts/yes?k=nope')).status, 404);
});
