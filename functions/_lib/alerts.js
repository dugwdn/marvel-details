// Reply emails go only to an address whose owner said yes (2026-12-27). Before this, a member could type anyone's address
// and that person got every reply, with no way to stop it but the member's own account page. The same file runs in Credible
// Theories (worker/alerts.js) and MCU Easter Eggs (functions/_lib/alerts.js): change both together.
//
//   the account page saves an address  -> one email with a yes button; nothing else is sent until it is pressed
//   the link in that email             -> a small page with one button (mail apps open links by themselves, so opening the
//                                         page changes nothing; the button does)
//   "Stop these emails" in every email -> the same kind of page, no sign-in needed
//
// Tables are made on first use, like the other board tables. reply_confirms: one row per member, ok = 1 after the yes.
// mail_counts: how many emails went out today, by a one-way key, never an address; older days are dropped.

export const ALERT_SCHEMA = [
  `CREATE TABLE IF NOT EXISTS reply_confirms (member_id TEXT PRIMARY KEY, email TEXT NOT NULL, token TEXT NOT NULL, ok INTEGER NOT NULL DEFAULT 0,
    asked_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE UNIQUE INDEX IF NOT EXISTS reply_confirms_token ON reply_confirms (token)`,
  `CREATE TABLE IF NOT EXISTS mail_counts (day TEXT NOT NULL, key TEXT NOT NULL, n INTEGER NOT NULL, PRIMARY KEY (day, key))`,
];
/** A day: reply emails to one address, yes emails to one address, yes emails one member can ask for, and all of them together. */
export const CAPS = { reply: 10, confirm: 2, member: 3, all: 200 };
const GOOD_FOR = '-7 days';   // how long a yes link works

const day = () => new Date().toISOString().slice(0, 10);
const key = async (kind, v) => kind + ':' + [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(kind + '|' + v.trim().toLowerCase())))].slice(0, 12).map((x) => x.toString(16).padStart(2, '0')).join('');
/** Take one place out of today's `cap`. One statement, so requests sent together can never pass it. */
async function take(d, k, cap) {
  return !!(await d.prepare('INSERT INTO mail_counts (day, key, n) VALUES (?1, ?2, 1) ON CONFLICT (day, key) DO UPDATE SET n = n + 1 WHERE n < ?3 RETURNING n').bind(day(), k, cap).first());
}

/** Where a member's reply emails stand: { on, waiting, email, token }. */
export async function alertState(d, member) {
  const r = await d.prepare('SELECT a.email, c.ok, c.token FROM reply_alerts a LEFT JOIN reply_confirms c ON c.member_id = a.member_id AND c.email = a.email WHERE a.member_id = ?').bind(member).first();
  return { on: !!r?.ok, waiting: !!r && !r.ok, asked: !!r?.token, email: r?.email || '', token: r?.token || '' };
}

/** Ask the owner of an address for a yes. `send({ yes, stop })` sends the email and answers true when it went out. -> '' or why not. */
export async function askYes(d, origin, member, email, send) {
  if (!(await take(d, await key('m', member), CAPS.member)) || !(await take(d, await key('c', email), CAPS.confirm)) || !(await take(d, 'all', CAPS.all))) {
    return 'That is all the links we can send today. Look for the last one in your spam folder, or try again tomorrow.';
  }
  const token = [...crypto.getRandomValues(new Uint8Array(24))].map((x) => x.toString(16).padStart(2, '0')).join('');
  await d.batch([
    d.prepare('INSERT INTO reply_alerts (member_id, email) VALUES (?, ?) ON CONFLICT (member_id) DO UPDATE SET email = excluded.email').bind(member, email),
    d.prepare("INSERT INTO reply_confirms (member_id, email, token) VALUES (?, ?, ?) ON CONFLICT (member_id) DO UPDATE SET email = excluded.email, token = excluded.token, ok = 0, asked_at = datetime('now')").bind(member, email, token),
    d.prepare("DELETE FROM mail_counts WHERE day < date('now', '-2 days')"),
  ]);
  return (await send({ yes: `${origin}/api/discuss/alerts/yes?k=${token}`, stop: stopLink(origin, token) })) ? '' : 'We could not send the email just now. Your address is saved. Try again in a few minutes.';
}
export const stopLink = (origin, token) => `${origin}/api/discuss/alerts/stop?k=${token}`;

/** Room for one more reply email to this address today? */
export const roomForReply = async (d, email) => (await take(d, await key('r', email), CAPS.reply)) && (await take(d, 'all', CAPS.all));

export const alertsOff = (d, member) => d.batch(['reply_alerts', 'reply_confirms'].map((t) => d.prepare(`DELETE FROM ${t} WHERE member_id = ?`).bind(member)));

/** The two pages an email opens: GET shows one button, POST does it. `look` = { name, page, ink, button, buttonText, radius, home, account }. */
export async function alertPage(req, url, d, look) {
  const what = url.pathname.endsWith('/yes') ? 'yes' : 'stop', k = url.searchParams.get('k') || '', post = req.method === 'POST';
  const row = /^[0-9a-f]{48}$/.test(k) ? await d.prepare(`SELECT member_id, ok, asked_at > datetime('now', '${GOOD_FOR}') AS fresh FROM reply_confirms WHERE token = ?`).bind(k).first() : null;
  const page = (title, text, button, status = 200) => new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>${title} | ${look.name}</title>
<style>html{font-size:18px;-webkit-text-size-adjust:100%;text-size-adjust:100%}body{margin:0;min-height:100vh;display:grid;place-items:center;background:${look.page};color:${look.ink};font:1rem/1.5 system-ui,sans-serif}main{box-sizing:border-box;width:100%;max-width:520px;padding:24px 16px}h1{font-size:1.7rem;line-height:1.2;margin:0 0 12px;text-wrap:balance}p{margin:0 0 20px;text-wrap:pretty}button,a{box-sizing:border-box;display:block;width:100%;min-height:56px;padding:14px;border:2px solid ${look.button};border-radius:${look.radius}px;background:${look.button};color:${look.buttonText};font:700 1.05rem/1.3 system-ui,sans-serif;text-align:center;text-decoration:none;cursor:pointer}button:hover,a:hover{filter:brightness(1.08)}button:focus-visible,a:focus-visible{outline:3px solid ${look.ink};outline-offset:3px}</style></head>
<body><main><h1>${title}</h1><p>${text}</p>${button ? `<form method="post" action="${url.pathname}?k=${k}"><button>${button}</button></form>` : `<a href="${look.home}">Go to ${look.name}</a>`}</main></body></html>`,
    { status, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store', 'referrer-policy': 'same-origin', 'x-robots-tag': 'noindex' } });
  if (what === 'stop') {
    if (!row) return page('These emails are off', 'You will not get reply emails at this address.');
    if (!post) return page('Stop reply emails?', `You will get no more emails about replies on ${look.name}.`, 'Stop these emails');
    await alertsOff(d, row.member_id);
    return page('These emails are off', 'You will not get reply emails at this address. Your address is deleted from the list.');
  }
  if (row?.ok) return page('Reply emails are on', 'We will email you when someone answers one of your posts.');
  if (!row || !row.fresh) return page('This link has run out', 'Open your account page and save your address again. We will send you a new link.', '', 404);
  if (!post) return page('Turn on reply emails?', `${look.name} will email you when someone answers one of your posts. Every email has a link that stops them.`, 'Turn on reply emails');
  await d.prepare('UPDATE reply_confirms SET ok = 1 WHERE token = ?').bind(k).run();
  return page('Reply emails are on', 'We will email you when someone answers one of your posts.');
}
