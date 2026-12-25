// Shared file from dugwdn/wdn-website tools/join-note/ (README there, ADR-155). Never edit a site's copy.
// What a site keeps about how someone joined: the city their connection was in, how they found the site, the page they
// came in on, one tapped answer to "What made you join?", their email, and the days they came back. Doug 2026-12-25. One row a person, deleted with the account.
// Nothing here can stop a sign-in: every failure is logged and swallowed.
export const JOIN_TABLE = 'CREATE TABLE IF NOT EXISTS join_notes (user_id TEXT PRIMARY KEY, city TEXT, region TEXT, country TEXT, source TEXT, landing TEXT, why TEXT, email TEXT, days INTEGER NOT NULL DEFAULT 1, seen INTEGER, at INTEGER NOT NULL)';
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
 * /api/why for a signed-in person. GET { ask, whys }; POST { why } saves one of the site's own answers, once.
 * The site checks who is signed in and that a POST came from its own pages.
 */
export async function whyRoute(db, req, userId, whys) {
  try {
    if (req.method === 'GET') {
      const row = await db.prepare('SELECT why FROM join_notes WHERE user_id = ?').bind(userId).first();
      return say({ ask: !!row && !row.why, whys });
    }
    if (req.method !== 'POST') return say({ error: 'not here' }, 404);
    const t = await req.text();
    let why = null;
    if (t.length < 500) try { why = JSON.parse(t)?.why; } catch { /* not ours */ }
    if (!whys.includes(why)) return say({ error: 'pick one' }, 400);
    await db.prepare('UPDATE join_notes SET why = ? WHERE user_id = ? AND why IS NULL').bind(why, userId).run();
    return say({ ok: true });
  } catch (e) { console.log(`join note: ${e.message}`); return say({ ask: false }); }
}

/** Part of deleting an account. Only a missing table is let through: there is nothing to delete then. */
export async function forgetJoin(db, userId) {
  try { await db.prepare('DELETE FROM join_notes WHERE user_id = ?').bind(userId).run(); }
  catch (e) { if (!/no such table/i.test(e.message)) throw e; }
}
