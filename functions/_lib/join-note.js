// Shared file from dugwdn/wdn-website tools/join-note/ (README there, ADR-155). Never edit a site's copy.
// What a site keeps about how someone joined: the city their connection was in, how they found the site, the page they
// came in on, their answer to "What made you join?" (tapped, in their own words, and how they say they found us), their
// email, the days they came back, and how long they used each page in their first 7 days. Doug 2026-12-25 and 2026-12-29.
// One row a person (and one a page), deleted with the account.
// Nothing here can stop a sign-in: every failure is logged and swallowed.
export const JOIN_TABLE = 'CREATE TABLE IF NOT EXISTS join_notes (user_id TEXT PRIMARY KEY, city TEXT, region TEXT, country TEXT, source TEXT, landing TEXT, why TEXT, email TEXT, days INTEGER NOT NULL DEFAULT 1, seen INTEGER, at INTEGER NOT NULL)';
/** Added 2026-12-29. Made by itself the first time it is needed, so no site needs a database step. */
const MORE_TABLES = ['CREATE TABLE IF NOT EXISTS join_more (user_id TEXT PRIMARY KEY, own TEXT, found TEXT, at INTEGER NOT NULL)',
  'CREATE TABLE IF NOT EXISTS join_pages (user_id TEXT NOT NULL, page TEXT NOT NULL, seconds INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, page))'];
/** Runs `work`; when a table is missing, makes both and runs it once more. */
async function withTables(db, work) {
  try { return await work(); } catch (e) {
    if (!/no such table/i.test(e.message)) throw e;
    for (const sql of MORE_TABLES) await db.prepare(sql).run();
    return work();
  }
}
export const FROM = 'wdn_from', ASK = 'wdn_why';
const ASK_FOR = 7 * 86400; // seconds the question waits before it is dropped

const jar = (req, name) => {
  for (const p of (req.headers.get('cookie') || '').split(';')) {
    const [k, ...v] = p.trim().split('=');
    if (k === name) { try { return decodeURIComponent(v.join('=')); } catch { return ''; } }
  }
  return '';
};
const word = (v, max) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').replace(/[^\p{L}\p{N} .,'&/_+-]/gu, '').trim().slice(0, max) : '') || null;

/** The first-visit cookie, made safe: { source, landing }. It comes from the browser, so nothing in it is trusted. */
export function readFrom(req) {
  let v = null;
  try { v = JSON.parse(jar(req, FROM)); } catch { /* none */ }
  if (!v || typeof v !== 'object') return { source: null, landing: null };
  const landing = typeof v.p === 'string' && /^\/[\w\-./]*$/.test(v.p) ? v.p.slice(0, 100) : null;
  return { source: word(v.s, 80), landing };
}

/** What someone typed about themselves: one line of plain text, or null. */
const said = (v) => (typeof v === 'string' ? v.replace(/[\s\p{C}]+/gu, ' ').trim().slice(0, 300) : '') || null;
const WATCH = 7 * 86400_000, MAX_PAGES = 40, MAX_SECONDS = 1800;

/** True when the member's own profile says 13 to 17 (the sites with profiles). No page times are kept for them. */
async function isTeen(db, userId) {
  try { return !!await db.prepare("SELECT 1 AS yes FROM profiles WHERE member_id = ? AND age = 'teen'").bind(userId).first(); }
  catch (e) { if (/no such (table|column)/i.test(e.message)) return false; throw e; }
}

/** Adds up the seconds a new member used each page. Only in the first 7 days after joining, and 40 pages at most. */
async function savePages(db, userId, list, now) {
  const row = await db.prepare('SELECT at FROM join_notes WHERE user_id = ?').bind(userId).first();
  if (!row || now - row.at > WATCH) return false;
  if (await isTeen(db, userId)) { await withTables(db, () => db.prepare('DELETE FROM join_pages WHERE user_id = ?').bind(userId).run()); return false; }
  const ok = (Array.isArray(list) ? list.slice(0, 20) : []).filter((x) => Array.isArray(x) && typeof x[0] === 'string' && /^\/[\w\-./]*$/.test(x[0]) && x[0].length <= 100 && Number.isInteger(x[1]) && x[1] > 0 && x[1] <= MAX_SECONDS);
  await withTables(db, async () => {
    for (const [page, seconds] of ok) await db.prepare(`INSERT INTO join_pages (user_id, page, seconds) SELECT ?1, ?2, ?3 WHERE EXISTS (SELECT 1 FROM join_pages WHERE user_id = ?1 AND page = ?2) OR (SELECT COUNT(*) FROM join_pages WHERE user_id = ?1) < ${MAX_PAGES}
      ON CONFLICT(user_id, page) DO UPDATE SET seconds = MIN(86400, seconds + ?3)`).bind(userId, page, seconds).run();
  });
  return true;
}

/** An address the sign-in service says is really theirs, or null. */
export const okEmail = (v) => (typeof v === 'string' && v.length <= 254 && /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(v) ? v.toLowerCase() : null);

/** Call once, only when an account was just made. Returns true when it was saved. */
export async function saveJoin(db, req, userId, { email = null, now = Date.now() } = {}) {
  try {
    const cf = req.cf || {}, f = readFrom(req);
    await db.prepare('INSERT OR IGNORE INTO join_notes (user_id, city, region, country, source, landing, email, seen, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(userId, word(cf.city, 60), word(cf.region, 60), word(cf.country, 2), f.source, f.landing, okEmail(email), now, now).run();
    return true;
  } catch (e) { console.log(`join note: ${e.message}`); return false; }
}

/** Call when a signed-in person opens the site: counts each day they come back (UTC days), one write a day. */
export async function markSeen(db, userId, now = Date.now()) {
  try {
    await db.prepare('UPDATE join_notes SET days = days + (CAST(seen / 86400000 AS INTEGER) < CAST(?1 / 86400000 AS INTEGER)), seen = ?1 WHERE user_id = ?2 AND seen < ?1 - 3600000').bind(now, userId).run();
  } catch (e) { console.log(`join note: ${e.message}`); }
}

/** Set beside the session cookie after saveJoin said true: tells join-note.js to ask its one question. */
export const askCookie = `${ASK}=1; Path=/; Secure; SameSite=Lax; Max-Age=${ASK_FOR}`;

const say = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/**
 * /api/why for a signed-in person. GET { ask, whys }; POST { why, own, found } saves their answer once: one of the site's
 * own answers, their own words, how they found us, or any of the three. POST { pages: [[page, seconds]] } adds page time.
 * The site checks who is signed in and that a POST came from its own pages.
 */
export async function whyRoute(db, req, userId, whys, now = Date.now()) {
  try {
    if (req.method === 'GET') {
      const row = await db.prepare('SELECT why FROM join_notes WHERE user_id = ?').bind(userId).first();
      const more = row && !row.why && await withTables(db, () => db.prepare('SELECT 1 AS yes FROM join_more WHERE user_id = ?').bind(userId).first());
      return say({ ask: !!row && !row.why && !more, whys });
    }
    if (req.method !== 'POST') return say({ error: 'not here' }, 404);
    const t = await req.text();
    let j = null;
    if (t.length < 4000) try { j = JSON.parse(t); } catch { /* not ours */ }
    if (j?.pages) return say({ ok: await savePages(db, userId, j.pages, now) });
    const why = whys.includes(j?.why) ? j.why : null, own = said(j?.own), found = said(j?.found);
    if (!why && !own && !found) return say({ error: 'pick one or write something' }, 400);
    if (why) await db.prepare('UPDATE join_notes SET why = ? WHERE user_id = ? AND why IS NULL').bind(why, userId).run();
    if (own || found) await withTables(db, () => db.prepare('INSERT OR IGNORE INTO join_more (user_id, own, found, at) SELECT ?1, ?2, ?3, ?4 WHERE EXISTS (SELECT 1 FROM join_notes WHERE user_id = ?1)').bind(userId, own, found, now).run());
    return say({ ok: true });
  } catch (e) { console.log(`join note: ${e.message}`); return say({ ask: false }); }
}

/** Part of deleting an account. Only a missing table is let through: there is nothing to delete then. */
export async function forgetJoin(db, userId) {
  for (const t of ['join_notes', 'join_more', 'join_pages']) {
    try { await db.prepare(`DELETE FROM ${t} WHERE user_id = ?`).bind(userId).run(); }
    catch (e) { if (!/no such table/i.test(e.message)) throw e; }
  }
}
