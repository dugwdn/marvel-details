// WDN Live Edit for Cloudflare sites (Workers with static assets, or Pages Functions).
// Built in dugwdn/wdn-website tools/live-edit/worker; each site keeps a copy made by
// `node tools/live-edit/build.mjs` (don't edit the copies).
//
// Sign-in: the site never sees a password. "?wdn-edit" on any page sends the owner to
// webdesignnerd.com, where the WDN Live Edit plugin checks they are signed in to WordPress as an
// Administrator and sends them back with a pass signed by the plugin's Ed25519 key (good for
// 2 minutes, once). This site checks the pass against the plugin's public key and starts a
// 30-day owner session (a random token in an HttpOnly cookie; only its SHA-256 is stored).
//
// Photos: with createLiveEdit({ media: 'MEDIA' }) (an R2 bucket binding) pictures go to R2 under
// site/<host>/<name> (free up to 10 GB), and each photo as it was uploaded under
// site/<host>/originals/<name>, kept for good and shown only to the owner. Without R2 they go to KV.
// Drafts: words and photo changes not saved yet are kept in KV "drafts" until they are saved, so a
// closed tab or a lost connection never loses them.
//
// Storage: one KV namespace bound as LIVE_EDIT: "items" (every override), "img:<id>" (uploaded
// pictures), "sess:<hash>" (owner sessions), "used:<nonce>" (spent passes), "key" (the public key),
// "ed:<hash>" (each change on its own for a day, see "Saving" below), "bak:<YYYY-MM-DD>" (every
// edit as it stood before the first save of that day) and "bak:<date>T<time>" (just before a
// restore), both kept BACKUP_DAYS. The owner downloads everything at /__live-edit/backup and can
// put any of them back.
//
// Saving: "items" is one value, so two saves at the same moment used to overwrite each other. Each
// save now first writes its own "ed:" key, then rebuilds "items" from "items" plus every "ed:" key
// newer than it, writes it, and looks once more. Whichever save writes last has seen all the others.
//
// Sign out everywhere: a pass carries the hub's epoch (it changes when the HQ password changes or
// Doug presses the button in HQ Settings). A session whose epoch is no longer the hub's stops
// working within EPOCH_SECONDS. A hub that can't be reached signs nobody out.
//
// If KV fails (or a daily limit is used up) pages still go out, with the last edits this data
// center saw, and a save answers in plain words instead of an error page.
// Visitors' page views read "items" from this Worker's memory or Cloudflare's edge cache (kept
// VISITOR_SECONDS), not from KV: the free plan allows 100,000 KV reads a day across every site, and
// one read per page view used half of it on 2026-10-13. Only the owner (cookie) reads KV every time.
//
// Use:
//   import { createLiveEdit } from './live-edit/live-edit-worker.js';
//   const liveEdit = createLiveEdit({ siteWide: 'header, footer' });
//   const r = await liveEdit.handle(req, env); if (r) return r;   // its own /__live-edit/* routes
//   return liveEdit.page(req, env, await env.ASSETS.fetch(req));   // adds edits (and the editor) to HTML pages
// React apps (one page that draws every address itself): createLiveEdit({ react: true, ... }) sends
// every page's edits with each page load and keeps them on through React's redraws.
import { APPLY_JS, EDITOR_JS, VERSION } from './live-edit-assets.js';

const HQ = 'https://webdesignnerd.com';
const PASS_PATH = '/?wdn-live-edit-pass=1';
const KEY_URL = HQ + '/wp-json/wdn-live-edit/v1/key';
const EPOCH_URL = HQ + '/wp-json/wdn-live-edit/v1/epoch';
const EPOCH_SECONDS = 300; // a sign out everywhere reaches every site within this long
const COOKIE = 'wdn_le';
const SESSION_DAYS = 30;
const MAX_ITEMS = 500;
const MAX_LEN = 20000;
const MAX_IMG = 10 * 1024 * 1024;   // pictures kept in KV
const MAX_IMG_R2 = 25 * 1024 * 1024; // pictures kept in R2 (createLiveEdit({ media: 'BUCKET' }))
const MAX_DRAFTS = 200;
const MAX_HELD = 300;
const DRAFT_DAYS = 30; // unsaved words left on the server are offered back for this long
const BACKUP_DAYS = 90; // daily backups of the edits are kept this long
const ED_SECONDS = 86400; // how long a change is also kept on its own key
const KV_SHORTEST = 30; // KV's shortest read cache (Cloudflare changelog 2026-01-30)
const VISITOR_SECONDS = 300; // how long a visitor can see the previous edits after Doug saves (he sees his own at once)
const IMG_TYPES = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/gif': 'gif', 'image/webp': 'webp', 'image/avif': 'avif' };

// ---- Small helpers ----

const b64u = {
  enc: bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''),
  dec: s => { const t = String(s).replace(/=+$/, '').replace(/-/g, '+').replace(/_/g, '/'); return Uint8Array.from(atob(t + '==='.slice((t.length + 3) % 4)), c => c.charCodeAt(0)); },
};
const hex = buf => [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
const sha256 = async s => hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

export function readCookie(header, name) {
  for (const part of String(header || '').split(';')) {
    const i = part.indexOf('=');
    if (i > 0 && part.slice(0, i).trim() === name) return decodeURIComponent(part.slice(i + 1).trim());
  }
  return '';
}

const json = (body, status = 200, extra = {}) =>
  new Response(JSON.stringify(body), { status, headers: Object.assign({ 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' }, extra) });
const fail = (message, status = 400) => json({ message }, status);

// JSON that is safe inside <script>.
const scriptJson = v => JSON.stringify(v).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

// ---- Cleaning what the editor sends (same rules as the WordPress plugin's clean()) ----

const KEEP_TAGS = new Set(['a', 'b', 'strong', 'em', 'i', 'u', 's', 'small', 'sub', 'sup', 'br', 'span', 'mark', 'code', 'abbr', 'time']);
const escText = s => String(s).replace(/&(?![a-z0-9#]+;)/gi, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const escAttr = s => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// Web, mail and phone links, site paths, and relative paths like "topics/index.html" (no scheme,
// so never javascript: or data:). Relative links were once dropped, which emptied every card link.
const okHref = h => /^(https?:\/\/|mailto:|tel:|sms:|\/(?!\/)|#|\?)/i.test(h) || /^(\.{1,2}\/)*[\w~%-][\w~%.\-\/]*([?#][^\s"'<>]*)?$/.test(h) && !/^[a-z][a-z0-9+.-]*:/i.test(h);

// Rebuilds every tag from scratch: only inline formatting tags survive, links keep only a safe
// href, target and rel, other tags keep only class; everything else (scripts, styles, handlers,
// comments) is dropped. Edited elements only ever hold inline words, so nothing real is lost.
export function cleanHtml(html) {
  let s = String(html || '').replace(/<!--[\s\S]*?-->/g, '');
  s = s.replace(/<(script|style|iframe|object|embed|template|noscript|svg|math)\b[\s\S]*?<\/\1\s*>/gi, '');
  let out = '';
  let last = 0;
  const open = [];
  const re = /<(\/?)([a-zA-Z][a-zA-Z0-9]*)\b([^>]*)>/g;
  let m;
  while ((m = re.exec(s))) {
    out += escText(s.slice(last, m.index));
    last = re.lastIndex;
    const close = m[1] === '/';
    const tag = m[2].toLowerCase();
    if (!KEEP_TAGS.has(tag)) continue;
    if (close) {
      const at = open.lastIndexOf(tag);
      if (at === -1) continue;
      while (open.length > at) out += '</' + open.pop() + '>';
      continue;
    }
    const attrs = {};
    m[3].replace(/([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*(?:=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g, (_, k, a, b, c) => { attrs[k.toLowerCase()] = a ?? b ?? c ?? ''; });
    let keep = '';
    if (tag === 'a') {
      if (attrs.href && okHref(attrs.href.trim())) keep += ' href="' + escAttr(attrs.href.trim()) + '"';
      if (attrs.target === '_blank') keep += ' target="_blank"';
      if (attrs.rel) keep += ' rel="' + escAttr(attrs.rel.replace(/[^a-z\s]/gi, '')) + '"';
    }
    if (attrs.class) keep += ' class="' + escAttr(attrs.class.replace(/[^\w\s-]/g, '')) + '"';
    if (tag === 'br') { out += '<br>'; continue; }
    out += '<' + tag + keep + '>';
    open.push(tag);
  }
  out += escText(s.slice(last));
  while (open.length) out += '</' + open.pop() + '>';
  return out;
}

const plain = s => String(s || '').replace(/<[^>]*>/g, '').replace(/&nbsp;/g, ' ').trim();

const okUrl = u => typeof u === 'string' && u.length < 2000 && /^(https:\/\/|\/(?!\/))/i.test(u) && !/["'<>\s]/.test(u);
// Same rules as live-edit-apply.js (safeSrcset, safeSizes, cleanFrame, SIZE_NAMES).
const okSrcset = s => typeof s === 'string' && s.length < 2000 && s.split(',').every(p => /^\s*(https:\/\/|\/(?!\/))[^\s"'<>,]+\s+\d{2,5}w\s*$/i.test(p));
const okSizes = s => typeof s === 'string' && s.length < 300 && /^[\w\s().:,%-]+$/.test(s);
const SIZE_NAMES = ['phone', 'tablet', 'laptop', 'big'];
const num = (v, lo, hi) => { const n = Number(v); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, Math.round(n * 100) / 100)) : null; };

function cleanValue(type, v) {
  if (type === 'image') {
    const src = v && typeof v.src === 'string' ? v.src.trim() : '';
    if (!okUrl(src)) throw new Error('That picture address will not work.');
    const out = { src, alt: v && typeof v.alt === 'string' ? plain(v.alt).slice(0, 300) : '' };
    const w = num(v.w, 1, 20000), h = num(v.h, 1, 20000);
    if (w && h) { out.w = Math.round(w); out.h = Math.round(h); }
    if (okSrcset(v.srcset)) { out.srcset = v.srcset.trim(); if (okSizes(v.sizes)) out.sizes = v.sizes.trim(); }
    // The photo as it was uploaded, kept for good (never shown to visitors).
    if (okUrl(v.original)) out.original = v.original;
    if (v.frame && typeof v.frame === 'object') {
      const frame = {};
      for (const s of SIZE_NAMES) {
        const f = v.frame[s];
        if (!f || typeof f !== 'object') continue;
        const x = num(f.x, 0, 100), y = num(f.y, 0, 100), z = num(f.z, 1, 4);
        if (x == null || y == null || z == null) continue;
        const one = { x, y, z };
        // The photo's own box for this size (ADR-131): width %, shape, where it sits; g = which side cover fills.
        const w = num(f.w, 10, 100), r = num(f.r, 0.2, 5);
        if (w != null && f.w != null) one.w = w;
        if (r != null && f.r != null) one.r = r;
        if (['l', 'c', 'r'].includes(f.p)) one.p = f.p;
        if (['w', 'h'].includes(f.g)) one.g = f.g;
        frame[s] = one;
      }
      if (Object.keys(frame).length) out.frame = frame;
    }
    if (Array.isArray(v.hide)) { const hide = SIZE_NAMES.filter(s => v.hide.includes(s)); if (hide.length) out.hide = hide; }
    // A background photo goes inside url(""), so it may not hold parens or backslashes.
    if (v.bg === true) { if (/[()\\]/.test(src)) throw new Error('That picture address will not work.'); out.bg = true; }
    return out;
  }
  const html = typeof v === 'string' ? v : '';
  if (html.length > MAX_LEN) throw new Error('That text is too long.');
  const clean = cleanHtml(html);
  if (!plain(clean)) throw new Error("Words can't be empty.");
  return clean;
}

export function cleanItem(input) {
  if (!input || typeof input !== 'object') throw new Error('Nothing to save.');
  const scope = String(input.scope || '');
  if (scope !== '*' && !/^\/[^\s<>"]*$/.test(scope)) throw new Error('Unknown page.');
  const key = String(input.key || '');
  if (!key || key.length > 1000 || /[<{}\x00-\x1f]/.test(key)) throw new Error('Unknown element.');
  const tag = String(input.tag || '').toLowerCase();
  if (!/^[a-z][a-z0-9]{0,9}$/.test(tag)) throw new Error('Unknown element.');
  const type = input.type === 'image' ? 'image' : 'text';
  const bg = type === 'image' && input.value && input.value.bg === true;
  if (type === 'image' && tag !== 'img' && !bg) throw new Error('Pictures only replace pictures.');
  if (bg && tag === 'img') throw new Error('Pictures only replace pictures.');
  const prev = [];
  for (const p of Array.isArray(input.prev) ? input.prev.slice(-10) : []) {
    try { if (p && 'value' in p) prev.push({ value: cleanValue(type, p.value), t: String(p.t || '').slice(0, 40) }); } catch { /* drop a bad old version */ }
  }
  return {
    id: scope + ' ' + key, scope, key, tag, type,
    orig: String(input.orig || '').slice(0, MAX_LEN), // only compared in the browser, never printed as HTML
    value: cleanValue(type, input.value),
    t: new Date().toISOString(),
    prev,
  };
}

// Hold mode: the changes that wait for Save. Each is cleaned like a saved one, and none is ever
// shown to visitors. { ops: { id: { op: 'set', item, t } | { op: 'remove', t } }, cleared }
const ISO = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d{1,3})?Z$/;
export function cleanHeld(input) {
  const out = { ops: {}, cleared: input && ISO.test(String(input.cleared || '')) ? String(input.cleared) : '' };
  const all = input && input.ops && typeof input.ops === 'object' ? Object.entries(input.ops) : [];
  all.sort((a, b) => String((b[1] && b[1].t) || '').localeCompare(String((a[1] && a[1].t) || '')));
  for (const [id, op] of all.slice(0, MAX_HELD)) {
    const t = String((op && op.t) || '');
    if (!ISO.test(t)) continue;
    if (op.op === 'remove') {
      if (id.length <= 1100 && /^(\*|\/[^\s<>"]*) [^<{}\x00-\x1f]+$/.test(id)) out.ops[id] = { op: 'remove', t };
    } else if (op.op === 'set') {
      try { const it = cleanItem(op.item); it.t = t; out.ops[it.id] = { op: 'set', item: it, t }; } catch { /* a bad one is left out */ }
    }
  }
  return out;
}

// ---- The pass from webdesignnerd.com ----

async function publicKey(kv, fetchKey) {
  let key = await kv.get('key');
  if (!key) {
    // Trusted on first use, then pinned: the plugin's public key never changes unless reset.
    const r = await fetchKey(KEY_URL);
    if (!r.ok) throw new Error('Could not reach webdesignnerd.com for the sign-in key.');
    const j = await r.json();
    if (!j || j.alg !== 'Ed25519' || b64u.dec(j.key).length !== 32) throw new Error('The sign-in key looks wrong.');
    key = j.key;
    await kv.put('key', key);
  }
  return key;
}

/** Checks a pass ("payload.signature", base64url) for this site. Returns its payload or throws. */
export async function verifyPass(token, host, keyB64, now = Date.now()) {
  const [p, sig] = String(token || '').split('.');
  if (!p || !sig) throw new Error('No pass.');
  const key = await crypto.subtle.importKey('raw', b64u.dec(keyB64), { name: 'Ed25519' }, false, ['verify']);
  const ok = await crypto.subtle.verify({ name: 'Ed25519' }, key, b64u.dec(sig), new TextEncoder().encode(p));
  if (!ok) throw new Error('That pass is not from webdesignnerd.com.');
  const body = JSON.parse(new TextDecoder().decode(b64u.dec(p)));
  if (body.site !== host) throw new Error('That pass is for another site.');
  if (!(body.exp * 1000 > now)) throw new Error('That pass has expired. Try again.');
  if (!body.n || String(body.n).length < 16) throw new Error('No pass.');
  return body;
}

// ---- The module ----

export function createLiveEdit(options = {}) {
  const o = Object.assign({ siteWide: 'body > header, body > footer, header, footer', skip: '', binding: 'LIVE_EDIT', fetch: (u, i) => fetch(u, i) }, options);
  const kvOf = env => env[o.binding];
  // visitorSeconds: how long visitors may see the edits from before a save (0 = read KV on every
  // page view with KV's shortest cache, 30 s, so a save shows on the next load where it was made and
  // within about 30 seconds everywhere else; costs one KV read per view).
  const keep = Number.isFinite(o.visitorSeconds) && o.visitorSeconds >= 0 ? Math.floor(o.visitorSeconds) : VISITOR_SECONDS;
  // mediaHost: keep photos under one host's folder in R2, so several addresses that share one
  // KV store (a live site and its demo) also share their photos. Default: the page's own host.
  const mediaDir = url => 'site/' + (o.mediaHost || url.host) + '/';
  const r2Of = env => (o.media && env[o.media] && typeof env[o.media].put === 'function' ? env[o.media] : null);
  // A search-friendly file name from the editor ("blue-patio-front-door-960.webp"), made unique.
  const fileName = (req, ext) => {
    const m = /filename="([^"]*)"/i.exec(req.headers.get('content-disposition') || '');
    const base = (m ? m[1] : '').toLowerCase().replace(/\.[a-z0-9]{2,5}$/, '').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80);
    const rand = hex(crypto.getRandomValues(new Uint8Array(3)).buffer);
    return (base ? base + '-' : '') + rand + '.' + ext;
  };
  const okName = n => /^[a-z0-9][a-z0-9_.-]{0,120}$/i.test(n) && !n.includes('..');

  async function owner(req, env) {
    const kv = kvOf(env);
    const token = readCookie(req.headers.get('cookie'), COOKIE);
    if (!kv || !token) return false;
    const sess = await kv.get('sess:' + (await sha256(token)));
    if (!sess) return false;
    const mine = sess.startsWith('e:') ? sess.slice(2) : ''; // sessions from before epochs hold '1'
    const now = await hubEpoch();
    if (now === null || now === mine) return true;
    // This session may be newer than the copy in memory: ask the hub again before saying no.
    const again = await hubEpoch(true);
    return again === null || again === mine;
  }

  // The hub's current epoch, or null when it can't say (an older hub, or no answer).
  let epoch = { value: null, at: 0 };
  async function hubEpoch(ask) {
    const age = Date.now() - epoch.at;
    if (age < (ask ? 5000 : (epoch.value === null ? 60 : EPOCH_SECONDS) * 1000)) return epoch.value;
    let value = null;
    try {
      const r = await o.fetch(EPOCH_URL, { signal: AbortSignal.timeout(2000) });
      const j = r.ok ? await r.json() : null;
      if (j && typeof j.epoch === 'string' && j.epoch) value = j.epoch;
    } catch { /* nobody is signed out because the hub is slow */ }
    epoch = { value, at: Date.now() };
    return value;
  }

  // ttl: seconds KV may serve its copy at this location (KV's own default is 60, its shortest 30).
  async function items(kv, fresh, ttl = 60) {
    const all = await kv.get('items', fresh ? { type: 'json' } : { type: 'json', cacheTtl: ttl });
    return all && typeof all === 'object' ? all : {};
  }

  // Visitors' copy of "items": memory first (this Worker instance), then the edge cache, then KV.
  // Cache API calls are free and don't count against KV or Worker limits.
  const memo = new Map(); // host -> { all, until }
  const cacheKey = url => new Request(url.origin + '/__live-edit/cached-items');
  const lastKey = url => new Request(url.origin + '/__live-edit/last-items'); // only used when KV fails
  const edgeCache = () => (typeof caches !== 'undefined' && caches.default) || null;
  async function visitorItems(kv, url, now = Date.now()) {
    const hit = memo.get(url.host);
    if (hit && hit.until > now) return hit.all;
    // Older versions are the owner's only, so they never go into the shared copy.
    const shared = async () => Object.fromEntries(Object.entries(await items(kv, false, keep ? 60 : KV_SHORTEST)).map(([id, { prev, ...rest }]) => [id, rest]));
    if (!keep) return shared();
    let all = null;
    const cache = edgeCache();
    try { const r = cache && await cache.match(cacheKey(url)); if (r) all = await r.json(); } catch { /* fall back to KV */ }
    if (!all) {
      all = await shared();
      const copy = seconds => new Response(JSON.stringify(all), { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=' + seconds } });
      try { if (cache) { await cache.put(cacheKey(url), copy(keep)); await cache.put(lastKey(url), copy(7 * 86400)); } } catch { /* still fine without it */ }
    }
    memo.set(url.host, { all, until: now + keep * 1000 });
    return all;
  }
  // The last edits seen here, for when KV does not answer.
  async function lastSeen(url) {
    const hit = memo.get(url.host);
    if (hit) return hit.all;
    try { const cache = edgeCache(); const r = cache && await cache.match(lastKey(url)); if (r) return await r.json(); } catch { /* none */ }
    return null;
  }

  // ---- Saving (see the top) ----

  const edKey = async id => 'ed:' + (await sha256(id)).slice(0, 40);
  const RESTORED = 'ed:restored'; // its time: changes made before the last restore no longer count

  // "items" plus every change on its own key that "items" does not hold yet.
  async function current(kv, base) {
    const all = Object.assign({}, base || await items(kv, true));
    const keys = [];
    try {
      let cursor;
      do { const r = await kv.list({ prefix: 'ed:', cursor }); keys.push(...r.keys); cursor = r.list_complete ? null : r.cursor; } while (cursor);
    } catch { return { all, added: 0 }; } // the list limit is used up: "items" alone, as before
    const mark = keys.find(k => k.name === RESTORED);
    const since = (mark && mark.metadata && mark.metadata.t) || '';
    const have = new Map();
    for (const it of Object.values(all)) have.set(await edKey(it.id), it);
    let added = 0;
    for (const { name, metadata } of keys) {
      if (name === RESTORED || !metadata || !(metadata.t > since)) continue;
      const it = have.get(name);
      if (it && !(metadata.t > String(it.t || ''))) continue;
      if (metadata.del) { if (it) { delete all[it.id]; added++; } continue; }
      const one = await kv.get(name, { type: 'json' });
      if (one && one.id) { all[one.id] = one; added++; }
    }
    return { all, added };
  }

  // KV takes one write a second to the same key; a busy moment is waited out.
  async function putItems(kv, all) {
    for (let i = 0; ; i++) {
      try { return await kv.put('items', JSON.stringify(all)); }
      catch (e) {
        if (i >= 4 || !/429|too many requests/i.test(e && e.message)) throw e;
        await new Promise(done => setTimeout(done, (o.retryMs ?? 1100) * (1 + Math.random() / 2)));
      }
    }
  }

  // This instance and this data center show the new edits at once; others within VISITOR_SECONDS.
  async function show(url, all) {
    if (keep) memo.set(url.host, { all, until: Date.now() + keep * 1000 });
    try { const cache = edgeCache(); if (cache) { await cache.delete(cacheKey(url)); await cache.delete(lastKey(url)); } } catch { /* expires on its own */ }
  }

  // One change: it = the new override, or null to go back to the original.
  async function change(kv, url, all, id, it) {
    // The first save of each day keeps the edits as they were, so any day's start can be put back.
    const bak = 'bak:' + new Date().toISOString().slice(0, 10);
    if (!(await kv.get(bak))) await kv.put(bak, JSON.stringify(all), { expirationTtl: BACKUP_DAYS * 86400 });
    const t = it ? it.t : new Date().toISOString();
    await kv.put(await edKey(id), JSON.stringify(it || { del: true }), { expirationTtl: ED_SECONDS, metadata: it ? { t } : { t, del: 1 } });
    let next = Object.assign({}, all);
    if (it) next[id] = it; else delete next[id];
    for (let i = 0; i < 5; i++) {
      await putItems(kv, next);
      const look = await current(kv, next); // did another save land meanwhile?
      next = look.all;
      if (!look.added) break;
    }
    await show(url, next);
  }

  const sameOrigin = (req, url) => req.headers.get('origin') === url.origin;

  async function handle(req, env) {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/__live-edit/')) return null;
    // Which copy this site runs (public, says nothing about its content).
    if (url.pathname === '/__live-edit/version') return json({ version: VERSION });
    try { return await answer(req, env, url); }
    catch (e) {
      console.error('Live Edit:', e && e.message);
      return fail(/limit exceeded/i.test(e && e.message)
        ? "Today's free storage limit is used up, so this did not go through. It starts again at midnight UTC (7 PM in Ohio, 8 PM in summer). What is already on the site is safe."
        : 'The edit storage did not answer, so this may not have gone through. Try again in a minute. What is already on the site is safe.', 503);
    }
  }

  async function answer(req, env, url) {
    const kv = kvOf(env);
    if (!kv) return fail('Live Edit storage is not connected on this site.', 503);
    const path = url.pathname.slice('/__live-edit/'.length);

    if (path === 'start') {
      const back = new URL(url.searchParams.get('back') || '/', url.origin);
      if (back.origin !== url.origin) return fail('Wrong address.');
      return Response.redirect(HQ + PASS_PATH + '&site=' + encodeURIComponent(url.host) + '&back=' + encodeURIComponent(back.href), 302);
    }

    if (path === 'auth') {
      try {
        const pass = await verifyPass(url.searchParams.get('t'), url.host, await publicKey(kv, o.fetch));
        if (await kv.get('used:' + pass.n)) throw new Error('That pass was already used. Try again.');
        await kv.put('used:' + pass.n, '1', { expirationTtl: 600 });
        if (typeof pass.e === 'string' && pass.e) epoch = { value: pass.e, at: Date.now() };
        const token = b64u.enc(crypto.getRandomValues(new Uint8Array(32)));
        await kv.put('sess:' + (await sha256(token)), typeof pass.e === 'string' && pass.e ? 'e:' + pass.e.slice(0, 100) : '1', { expirationTtl: SESSION_DAYS * 86400 });
        const back = new URL(url.searchParams.get('back') || '/', url.origin);
        const to = back.origin === url.origin ? back : new URL('/', url.origin);
        to.searchParams.set('wdn-edit', '1');
        return new Response(null, { status: 302, headers: {
          location: to.href,
          'set-cookie': `${COOKIE}=${token}; Path=/; Max-Age=${SESSION_DAYS * 86400}; HttpOnly; Secure; SameSite=Lax`,
          'cache-control': 'no-store',
        } });
      } catch (e) {
        return new Response('Live Edit sign-in did not work: ' + e.message, { status: 403, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
      }
    }

    if (path === 'signout') {
      const token = readCookie(req.headers.get('cookie'), COOKIE);
      if (token) await kv.delete('sess:' + (await sha256(token)));
      return new Response(null, { status: 302, headers: { location: '/', 'set-cookie': `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Lax` } });
    }

    if (path.startsWith('img/') && (req.method === 'GET' || req.method === 'HEAD')) {
      const name = path.slice(4);
      if (!okName(name)) return new Response('Not found', { status: 404 });
      const r2 = r2Of(env);
      const obj = r2 && await r2.get(mediaDir(url) + name);
      if (obj) return new Response(req.method === 'HEAD' ? null : obj.body, { headers: {
        'content-type': (obj.httpMetadata && obj.httpMetadata.contentType) || 'application/octet-stream',
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff',
      } });
      const { value, metadata } = await kv.getWithMetadata('img:' + name, { type: 'arrayBuffer', cacheTtl: 86400 });
      if (!value) return new Response('Not found', { status: 404 });
      return new Response(req.method === 'HEAD' ? null : value, { headers: {
        'content-type': (metadata && metadata.type) || 'application/octet-stream',
        'cache-control': 'public, max-age=31536000, immutable',
        'x-content-type-options': 'nosniff',
      } });
    }

    // Everything below changes something: the owner only, from this site's own pages.
    if (!(await owner(req, env))) return fail('Only the site owner can edit.', 403);

    // A photo as it was uploaded (owner only, never cached by others).
    if (path.startsWith('original/') && req.method === 'GET') {
      const name = path.slice(9);
      if (!okName(name)) return new Response('Not found', { status: 404 });
      const r2 = r2Of(env);
      const obj = r2 && await r2.get(mediaDir(url) + 'originals/' + name);
      let body = obj && obj.body, ctype = obj && obj.httpMetadata && obj.httpMetadata.contentType;
      if (!obj) { const k = await kv.getWithMetadata('orig:' + name, { type: 'arrayBuffer' }); body = k.value; ctype = k.metadata && k.metadata.type; }
      if (!body) return new Response('Not found', { status: 404 });
      return new Response(body, { headers: { 'content-type': ctype || 'application/octet-stream', 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'content-disposition': 'attachment; filename="' + name + '"' } });
    }
    // Unsaved changes kept on the server (owner only).
    if (path === 'draft' && req.method === 'GET') return json({ drafts: await liveDrafts(kv) }, 200, { 'cache-control': 'private, no-store' });

    // Backups (owner only). A download is a plain link, so it is checked by the owner cookie alone.
    // Hold mode: the changes kept until Save (owner only).
    if (path === 'held' && req.method === 'GET') return json(await heldState(kv), 200, { 'cache-control': 'private, no-store' });
    if (path === 'backup' && req.method === 'GET') {
      const day = new Date().toISOString().slice(0, 10);
      return new Response(JSON.stringify({ site: url.host, saved: new Date().toISOString(), items: (await current(kv)).all }, null, 1), { headers: {
        'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, no-store',
        'content-disposition': `attachment; filename="${url.host}-live-edit-${day}.json"`,
      } });
    }
    if (path === 'backups' && req.method === 'GET') {
      const days = [];
      let cursor;
      do { const r = await kv.list({ prefix: 'bak:', cursor }); for (const k of r.keys) days.push(k.name.slice(4)); cursor = r.list_complete ? null : r.cursor; } while (cursor);
      return json({ days: days.sort().reverse() });
    }

    if (!sameOrigin(req, url)) return fail('Wrong origin.', 403);

    // Put a backup back, or a downloaded backup file (its "items"). What is there now is kept first
    // as its own backup with the time on it, so every restore can itself be undone.
    if (path === 'restore' && req.method === 'POST') {
      let back;
      const day = url.searchParams.get('day');
      if (day) {
        if (!/^\d{4}-\d{2}-\d{2}(T\d{2}-\d{2}-\d{2})?$/.test(day)) return fail('Unknown day.');
        back = await kv.get('bak:' + day, { type: 'json' });
        if (!back) return fail('There is no backup for that day.', 404);
      } else {
        try { const j = await req.json(); back = j && j.items; } catch { return fail('That file is not a Live Edit backup.'); }
        if (!back || typeof back !== 'object' || Array.isArray(back)) return fail('That file is not a Live Edit backup.');
      }
      const all = {};
      for (const it of Object.values(back)) {
        try { const c = cleanItem(it); c.t = typeof it.t === 'string' ? it.t.slice(0, 40) : c.t; all[c.id] = c; } catch { /* skip a bad one */ }
        if (Object.keys(all).length >= MAX_ITEMS) break;
      }
      const restored = Object.keys(all).length;
      const skipped = Object.keys(back).length - restored;
      // A file with nothing usable in it would wipe every edit. (A day that began with no edits may.)
      if (!restored && (skipped || !day)) return fail('That backup has no edits this site can use, so nothing was changed.');
      const at = new Date().toISOString();
      const before = at.slice(0, 19).replace(/:/g, '-');
      await kv.put('bak:' + before, JSON.stringify((await current(kv)).all), { expirationTtl: BACKUP_DAYS * 86400 });
      await kv.put(RESTORED, '', { expirationTtl: 2 * ED_SECONDS, metadata: { t: at } });
      await putItems(kv, all);
      await show(url, all);
      return json(Object.assign({ restored, before }, skipped ? { skipped } : {}));
    }

    if (path === 'item' && req.method === 'POST') {
      let it;
      try { it = cleanItem(await req.json()); } catch (e) { return fail(e.message); }
      const { all } = await current(kv);
      if (!all[it.id] && Object.keys(all).length >= MAX_ITEMS) return fail('Too many saved changes. Use Original on a few first.');
      await change(kv, url, all, it.id, it);
      return json(it);
    }
    if (path === 'item' && req.method === 'DELETE') {
      const id = url.searchParams.get('id') || '';
      const { all } = await current(kv);
      if (!all[id]) return fail('That change was already removed.', 404);
      await change(kv, url, all, id, null);
      return json({ removed: id });
    }
    if (path === 'draft' && req.method === 'POST') {
      let j;
      try { j = await req.json(); } catch { return fail('Nothing to keep.'); }
      const drafts = await liveDrafts(kv);
      if (j && j.item) {
        let it;
        try { it = cleanItem(j.item); } catch (e) { return fail(e.message); }
        drafts[it.id] = { item: it, t: it.t };
        const ids = Object.keys(drafts).sort((a, b) => String(drafts[b].t).localeCompare(String(drafts[a].t)));
        for (const id of ids.slice(MAX_DRAFTS)) delete drafts[id];
      } else {
        const id = String((j && j.id) || '');
        if (!drafts[id]) return json({ kept: false });
        delete drafts[id];
      }
      await kv.put('drafts', JSON.stringify(drafts));
      return json({ kept: true });
    }
    if (path === 'held' && req.method === 'POST') {
      let j;
      try { j = await req.json(); } catch { return fail('Nothing to keep.'); }
      const state = cleanHeld(j);
      await kv.put('held', JSON.stringify(state));
      return json({ kept: Object.keys(state.ops).length });
    }
    if (path === 'upload' && req.method === 'POST') {
      const type = (req.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
      if (!IMG_TYPES[type]) return fail('Pictures must be JPG, PNG, GIF, WebP or AVIF.');
      const r2 = r2Of(env);
      const max = r2 ? MAX_IMG_R2 : MAX_IMG;
      const body = await req.arrayBuffer();
      if (!body.byteLength) return fail('That picture is empty.');
      if (body.byteLength > max) return fail('That picture is over ' + (max >> 20) + ' MB. Try a smaller one.');
      const original = req.headers.get('x-wdn-le-original') === '1';
      const name = fileName(req, IMG_TYPES[type]);
      if (r2) await r2.put(mediaDir(url) + (original ? 'originals/' : '') + name, body, { httpMetadata: { contentType: type } });
      else await kv.put((original ? 'orig:' : 'img:') + name, body, { metadata: { type } });
      return json({ url: '/__live-edit/' + (original ? 'original/' : 'img/') + name });
    }
    return fail('Not found', 404);
  }

  // Adds this page's overrides (and, for the owner, the editor) to an HTML response.
  async function page(req, env, res) {
    const kv = kvOf(env);
    const type = res.headers.get('content-type') || '';
    if (!kv || req.method !== 'GET' || !type.includes('text/html') || res.status !== 200) return res;
    const url = new URL(req.url);
    let isOwner = false, all, hold;
    try {
      isOwner = await owner(req, env);
      all = isOwner ? await items(kv, true) : await visitorItems(kv, url);
      if (isOwner && url.searchParams.has('wdn-le-hold')) hold = await heldState(kv);
    } catch (e) {
      // The storage is not answering: the page still goes out, as visitors last saw it.
      console.error('Live Edit:', e && e.message);
      isOwner = false;
      all = await lastSeen(url);
      if (!all) return res;
      hold = null;
    }
    if (url.searchParams.has('wdn-edit') && !isOwner && hold !== null) {
      return Response.redirect(url.origin + '/__live-edit/start?back=' + encodeURIComponent(url.pathname + url.search), 302);
    }
    const pagePath = url.pathname || '/';
    // A React app changes pages without asking the server, so it gets every page's edits.
    const mine = Object.values(all).filter(it => o.react || it.scope === '*' || it.scope === pagePath);
    if (!mine.length && !isOwner) return res;

    const shown = isOwner ? mine : mine.map(({ prev, ...rest }) => rest);
    let html = '<script data-wdn-live-edit>' + APPLY_JS + '\nWDNLiveEdit.apply(document,' + scriptJson(shown) + ',' + scriptJson({ page: pagePath, siteWide: o.siteWide, react: !!o.react }) + ');</script>';
    // Inside the editor's All sizes preview: the changes only, never a second editor.
    if (isOwner && !url.searchParams.has('wdn-le-frame')) {
      const cfg = { items: mine, page: pagePath, siteWide: o.siteWide, skip: o.skip, open: url.searchParams.has('wdn-edit'), react: !!o.react, backups: '/__live-edit' };
      // The site's look editor, opened on this page from the bar (ADR-144): a same-site address with {page} in it.
      if (o.lookUrl) cfg.lookUrl = o.lookUrl;
      // ?wdn-le-hold: changes are kept until Save instead of going live one by one.
      if (hold) cfg.hold = hold;
      html += '<script data-wdn-live-edit>' + EDITOR_JS + '\nWDNLiveEdit.startEditor((function(c){c.adapter=WDNLiveEdit.restAdapter({base:"/__live-edit",uploadUrl:"/__live-edit/upload"});return c;})(' + scriptJson(cfg) + '));</script>';
    }
    const out = inject(res, html);
    const headers = new Headers(out.headers);
    headers.delete('content-length');
    headers.delete('etag');
    if (isOwner) headers.set('cache-control', 'private, no-store');
    return new Response(out.body, { status: out.status, statusText: out.statusText, headers });
  }

  return { handle, page, owner };
}

async function heldState(kv) {
  const s = await kv.get('held', { type: 'json' });
  return cleanHeldShape(s);
}
const cleanHeldShape = s => ({ ops: s && s.ops && typeof s.ops === 'object' ? s.ops : {}, cleared: (s && typeof s.cleared === 'string' && s.cleared) || '' });

// The server's unsaved changes, without any older than DRAFT_DAYS.
async function liveDrafts(kv) {
  const all = await kv.get('drafts', { type: 'json' });
  const out = {};
  const since = Date.now() - DRAFT_DAYS * 86400000;
  if (all && typeof all === 'object') for (const [id, d] of Object.entries(all)) if (d && d.item && Date.parse(d.t) > since) out[id] = d;
  return out;
}

// End of <body>, with HTMLRewriter on Cloudflare (tests pass their own).
function inject(res, html) {
  if (typeof HTMLRewriter === 'undefined') throw new Error('HTMLRewriter is not available');
  return new HTMLRewriter().on('body', { element(el) { el.append(html, { html: true }); } }).transform(res);
}
