// Shared file from dugwdn/wdn-website tools/join-note/ (README there, ADR-155). Never edit a site's copy.
// 1. First visit: remembers, in this browser only, which site or link sent the person and the page they landed on. It is
//    sent nowhere unless they make an account. Not kept in Europe (their law wants a yes first) or when the browser
//    asks sites not to track (Global Privacy Control).
// 2. Right after someone joins: one small card, "What made you join?": tap an answer, write your own, say how you found
//    the site, or close it. Asked once.
// 3. How long each page was open, in front and in use. It stays in this browser tab. Only if the person joins is it sent, and
//    only for their first 7 days. Not in Europe and not with Global Privacy Control, like the first visit.
// Colors come from the script tag: data-bg, data-fg, data-line, data-accent, data-on (text on the accent).
(() => {
  const tag = document.currentScript || document.querySelector('script[src*="join-note.js"]');
  const has = (n) => document.cookie.split(/;\s*/).some((c) => c.startsWith(n + '='));
  const set = (n, v, age) => { document.cookie = `${n}=${encodeURIComponent(v)}; Path=/; Max-Age=${age}; SameSite=Lax; Secure`; };

  /** Where they came from, in a few words. Tagged links win; no referrer means typed in, an app or hidden. */
  function source(ref, search, host, ua) {
    const q = new URLSearchParams(search);
    const utm = ['utm_source', 'utm_campaign'].map((k) => q.get(k)).filter(Boolean).join(' ');
    if (utm) return utm.slice(0, 80);
    // A link opened inside an app, or one that app marked, names the app even when the address is hidden.
    const app = [['fbclid', 'Facebook'], ['igshid', 'Instagram'], ['igsh', 'Instagram'], ['ttclid', 'TikTok'], ['twclid', 'X'], ['epik', 'Pinterest'], ['li_fat_id', 'LinkedIn'], ['gclid', 'a Google ad'], ['msclkid', 'a Bing ad']].find(([k]) => q.has(k))
      || [[/Instagram/, 'Instagram'], [/Messenger|MessengerForiOS|Orca-Android/, 'Messenger'], [/FBAN|FBAV|FB_IAB/, 'Facebook'], [/musical_ly|TikTok|BytedanceWebview/, 'TikTok'], [/Pinterest/, 'Pinterest'], [/Snapchat/, 'Snapchat'], [/LinkedInApp/, 'LinkedIn'], [/WhatsApp/, 'WhatsApp'], [/GSA\//, 'the Google app']].find(([re]) => re.test(ua));
    let from = '';
    try { from = new URL(ref).hostname.replace(/^www\./, ''); } catch { /* none */ }
    from = { 'com.google.android.gm': 'Gmail', 'com.google.android.googlequicksearchbox': 'the Google app', 'com.whatsapp': 'WhatsApp', 'com.facebook.katana': 'Facebook', 'com.facebook.orca': 'Messenger', 'org.telegram.messenger': 'Telegram', 'com.reddit.frontpage': 'Reddit' }[from] || from;
    if (app && (!from || from === host.replace(/^www\./, ''))) return app[1];
    return from && from !== host.replace(/^www\./, '') ? from.slice(0, 80) : 'typed in, an app or hidden';
  }
  const europe = () => { try { return /^(Europe|Atlantic\/(Azores|Madeira|Canary|Reykjavik|Faroe))/.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return true; } };
  const allowed = !europe() && !navigator.globalPrivacyControl;
  const times = !(tag && tag.dataset.times === 'off'); // data-times="off": a site many children use keeps no page times
  if (!has('wdn_from') && allowed) {
    set('wdn_from', JSON.stringify({ s: source(document.referrer, location.search, location.hostname, navigator.userAgent), p: location.pathname.replace(/[^\w\-./]/g, '').slice(0, 100) }), 90 * 86400);
  }

  // Seconds a page was in use: in front, and touched, typed or scrolled in the last minute.
  if (allowed && times) {
    const KEY = 'wdn_pages', TICK = 5;
    let last = Date.now(), sent = Date.now();
    const read = () => { try { return JSON.parse(sessionStorage.getItem(KEY)) || {}; } catch { return {}; } };
    const keep = (o) => { try { sessionStorage.setItem(KEY, JSON.stringify(o)); } catch { /* full or blocked */ } };
    for (const e of ['pointerdown', 'keydown', 'scroll', 'touchstart']) addEventListener(e, () => { last = Date.now(); }, { passive: true, capture: true });
    const flush = () => {
      if (!has('wdn_t')) return;
      const list = Object.entries(read()).filter(([, v]) => v > 0).slice(0, 20);
      if (!list.length) return;
      keep({}); sent = Date.now();
      fetch('/api/why', { method: 'POST', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ pages: list }) }).catch(() => {});
    };
    setInterval(() => {
      if (document.visibilityState === 'visible' && Date.now() - last < 60000) {
        const o = read(), p = location.pathname.replace(/[^\w\-./]/g, '').slice(0, 100) || '/';
        if (p in o || Object.keys(o).length < 20) { o[p] = Math.min(1800, (o[p] || 0) + TICK); keep(o); }
      }
      if (Date.now() - sent > 30000) flush();
    }, TICK * 1000);
    addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') flush(); else last = Date.now(); });
  }

  let busy = false;
  async function ask() {
    if (busy || !has('wdn_why')) return;
    busy = true;
    if (allowed && times) set('wdn_t', '1', 7 * 86400); // just joined: page times may be sent for a week
    let r = null;
    try { const a = await fetch('/api/why', { cache: 'no-store' }); r = a.ok ? await a.json() : null; } catch { busy = false; return; } // offline: try again later
    set('wdn_why', '', 0);
    if (r && r.ask && r.whys && r.whys.length) card(r.whys);
  }
  function card(whys) {
    const d = (tag && tag.dataset) || {}, host = document.createElement('div'), root = host.attachShadow({ mode: 'open' });
    const css = new CSSStyleSheet();
    css.replaceSync(`:host{all:initial}
      section{position:fixed;z-index:2147483000;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));max-width:460px;max-height:calc(100dvh - 24px);overflow:auto;overscroll-behavior:contain;margin:0 auto;box-sizing:border-box;padding:16px;border-radius:16px;
        font:400 17px/1.4 var(--jn-f,system-ui,sans-serif);background:var(--jn-bg);color:var(--jn-fg);border:1px solid var(--jn-line);box-shadow:0 12px 40px #0006;-webkit-text-size-adjust:100%;text-size-adjust:100%}
      header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}
      h2{font:700 20px/1.25 var(--jn-f,system-ui,sans-serif);margin:0;text-wrap:balance}
      div{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      button{font:600 17px/1.25 var(--jn-f,system-ui,sans-serif);min-height:56px;padding:8px 10px;border-radius:12px;border:1px solid var(--jn-line);background:transparent;color:inherit;cursor:pointer;touch-action:manipulation;text-wrap:balance;-webkit-tap-highlight-color:transparent}
      button:focus-visible{outline:3px solid var(--jn-accent);outline-offset:2px}
      button:active,button[aria-pressed=true]{background:var(--jn-accent);color:var(--jn-on);border-color:var(--jn-accent)}
      @media(hover:hover){button:hover{background:var(--jn-accent);color:var(--jn-on);border-color:var(--jn-accent)}}
      .x{min-height:48px;width:48px;flex:none;padding:0;font-size:22px;border-color:transparent}
      form{display:block;margin:12px 0 0}
      label{display:block;font-weight:600;margin:0 0 12px}
      textarea{display:block;box-sizing:border-box;width:100%;height:60px;margin:6px 0 0;padding:10px 12px;font:400 17px/1.35 var(--jn-f,system-ui,sans-serif);color:inherit;background:transparent;border:1px solid var(--jn-line);border-radius:12px;resize:none}
      textarea:focus-visible{outline:3px solid var(--jn-accent);outline-offset:1px}
      .go{width:100%;background:var(--jn-accent);color:var(--jn-on);border-color:var(--jn-accent)}
      .go:disabled{opacity:.55}
      p{margin:0;font-size:18px;font-weight:600}
      @media(prefers-reduced-motion:no-preference){section{animation:in .28s cubic-bezier(.2,.8,.2,1)}@keyframes in{from{transform:translateY(16px);opacity:0}}}`);
    root.adoptedStyleSheets = [css];
    const box = document.createElement('section');
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'One quick question');
    for (const [k, v] of Object.entries({ '--jn-bg': d.bg || '#fff', '--jn-fg': d.fg || '#1a1a1a', '--jn-line': d.line || '#0003', '--jn-accent': d.accent || '#1f5c42', '--jn-on': d.on || '#fff', '--jn-f': getComputedStyle(document.body).fontFamily })) box.style.setProperty(k, v);
    const el = (t, text, cls) => { const n = document.createElement(t); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
    const head = el('header'), grid = el('div'), x = el('button', '\u2715', 'x');
    x.setAttribute('aria-label', 'Close');
    x.onclick = () => host.remove();
    head.append(el('h2', 'What made you join?'), x);
    let why = null;
    const form = el('form'), go = el('button', 'Send', 'go'), field = (text, max) => { const l = el('label', text), t = el('textarea'); t.maxLength = max; t.enterKeyHint = 'done'; t.autocomplete = 'off'; l.append(t); return [l, t]; };
    const [ownL, own] = field('In your own words (optional)', 300), [foundL, found] = field('How did you find us? (optional)', 300);
    const ready = () => { go.disabled = !(why || own.value.trim() || found.value.trim()); };
    for (const w of whys) {
      const b = el('button', w);
      b.type = 'button'; b.setAttribute('aria-pressed', 'false');
      b.onclick = () => { why = why === w ? null : w; for (const o of grid.children) o.setAttribute('aria-pressed', String(o === b && !!why)); ready(); };
      grid.append(b);
    }
    form.oninput = ready;
    // Enter sends, as the key on the phone keyboard says; Shift+Enter makes a new line.
    form.onkeydown = (e) => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); if (!go.disabled) form.requestSubmit(); } };
    form.onsubmit = async (e) => {
      e.preventDefault();
      go.disabled = true;
      let ok = false;
      try { ok = (await fetch('/api/why', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ why, own: own.value, found: found.value }) })).ok; } catch { /* offline */ }
      if (!ok) { go.disabled = false; go.textContent = 'Not saved. Try again'; return; } // what they typed stays
      box.replaceChildren(el('p', 'Thank you.'));
      setTimeout(() => host.remove(), 1600);
    };
    ready();
    form.append(ownL, foundL, go);
    box.append(head, grid, form);
    // The phone keyboard never covers the boxes: the card sits on top of it.
    const vv = window.visualViewport, sit = () => { box.style.bottom = `calc(${Math.max(0, innerHeight - vv.height - vv.offsetTop)}px + 12px)`; box.style.maxHeight = `${vv.height - 24}px`; const f = root.activeElement; if (f && f.tagName === 'TEXTAREA') f.scrollIntoView({ block: 'nearest' }); };
    if (vv) { vv.addEventListener('resize', sit); vv.addEventListener('scroll', sit); }
    root.append(box);
    document.body.append(host);
  }
  addEventListener('load', ask);
  setInterval(ask, 3000); // a sign-in without a page load sets the cookie too; reading a cookie costs nothing
})();
