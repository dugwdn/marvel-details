// Shared file from dugwdn/wdn-website tools/join-note/ (README there, ADR-155). Never edit a site's copy.
// 1. First visit: remembers, in this browser only, which site or link sent the person and the page they landed on. It is
//    sent nowhere unless they make an account. Not kept in Europe (their law wants a yes first) or when the browser
//    asks sites not to track (Global Privacy Control).
// 2. Right after someone joins: one small card, "What made you join?", one tap or close. Asked once.
// Colors come from the script tag: data-bg, data-fg, data-line, data-accent, data-on (text on the accent).
(() => {
  const tag = document.currentScript || document.querySelector('script[src*="join-note.js"]');
  const has = (n) => document.cookie.split(/;\s*/).some((c) => c.startsWith(n + '='));
  const set = (n, v, age) => { document.cookie = `${n}=${encodeURIComponent(v)}; Path=/; Max-Age=${age}; SameSite=Lax; Secure`; };

  /** Where they came from, in a few words. Tagged links win; no referrer means typed in, an app or hidden. */
  function source(ref, search, host) {
    const q = new URLSearchParams(search);
    const utm = ['utm_source', 'utm_campaign'].map((k) => q.get(k)).filter(Boolean).join(' ');
    if (utm) return utm.slice(0, 80);
    let from = '';
    try { from = new URL(ref).hostname.replace(/^www\./, ''); } catch { /* none */ }
    return from && from !== host.replace(/^www\./, '') ? from.slice(0, 80) : 'typed in, an app or hidden';
  }
  const europe = () => { try { return /^(Europe|Atlantic\/(Azores|Madeira|Canary|Reykjavik|Faroe))/.test(Intl.DateTimeFormat().resolvedOptions().timeZone); } catch { return true; } };
  if (!has('wdn_from') && !europe() && !navigator.globalPrivacyControl) {
    set('wdn_from', JSON.stringify({ s: source(document.referrer, location.search, location.hostname), p: location.pathname.replace(/[^\w\-./]/g, '').slice(0, 100) }), 90 * 86400);
  }

  let busy = false;
  async function ask() {
    if (busy || !has('wdn_why')) return;
    busy = true;
    let r = null;
    try { const a = await fetch('/api/why', { cache: 'no-store' }); r = a.ok ? await a.json() : null; } catch { busy = false; return; } // offline: try again later
    set('wdn_why', '', 0);
    if (r && r.ask && r.whys && r.whys.length) card(r.whys);
  }
  function card(whys) {
    const d = (tag && tag.dataset) || {}, host = document.createElement('div'), root = host.attachShadow({ mode: 'open' });
    const css = new CSSStyleSheet();
    css.replaceSync(`:host{all:initial}
      section{position:fixed;z-index:2147483000;left:12px;right:12px;bottom:calc(12px + env(safe-area-inset-bottom));max-width:460px;margin:0 auto;box-sizing:border-box;padding:16px;border-radius:16px;
        font:400 17px/1.4 var(--jn-f,system-ui,sans-serif);background:var(--jn-bg);color:var(--jn-fg);border:1px solid var(--jn-line);box-shadow:0 12px 40px #0006;-webkit-text-size-adjust:100%;text-size-adjust:100%}
      header{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:0 0 12px}
      h2{font:700 20px/1.25 var(--jn-f,system-ui,sans-serif);margin:0;text-wrap:balance}
      div{display:grid;grid-template-columns:1fr 1fr;gap:8px}
      button{font:600 17px/1.25 var(--jn-f,system-ui,sans-serif);min-height:56px;padding:8px 10px;border-radius:12px;border:1px solid var(--jn-line);background:transparent;color:inherit;cursor:pointer;touch-action:manipulation;text-wrap:balance;-webkit-tap-highlight-color:transparent}
      button:focus-visible{outline:3px solid var(--jn-accent);outline-offset:2px}
      button:active,button[aria-pressed=true]{background:var(--jn-accent);color:var(--jn-on);border-color:var(--jn-accent)}
      @media(hover:hover){button:hover{background:var(--jn-accent);color:var(--jn-on);border-color:var(--jn-accent)}}
      .x{min-height:48px;width:48px;flex:none;padding:0;font-size:22px;border-color:transparent}
      p{margin:0;font-size:18px;font-weight:600}
      @media(prefers-reduced-motion:no-preference){section{animation:in .28s cubic-bezier(.2,.8,.2,1)}@keyframes in{from{transform:translateY(16px);opacity:0}}}`);
    root.adoptedStyleSheets = [css];
    const box = document.createElement('section');
    box.setAttribute('role', 'region');
    box.setAttribute('aria-label', 'One quick question');
    for (const [k, v] of Object.entries({ '--jn-bg': d.bg || '#fff', '--jn-fg': d.fg || '#1a1a1a', '--jn-line': d.line || '#0003', '--jn-accent': d.accent || '#1f5c42', '--jn-on': d.on || '#fff', '--jn-f': getComputedStyle(document.body).fontFamily })) box.style.setProperty(k, v);
    const el = (t, text, cls) => { const n = document.createElement(t); if (text) n.textContent = text; if (cls) n.className = cls; return n; };
    const head = el('header'), grid = el('div'), x = el('button', '✕', 'x');
    x.setAttribute('aria-label', 'Close');
    x.onclick = () => host.remove();
    head.append(el('h2', 'What made you join?'), x);
    for (const w of whys) {
      const b = el('button', w);
      b.onclick = async () => {
        b.setAttribute('aria-pressed', 'true');
        for (const o of grid.children) o.disabled = true;
        let ok = false;
        try { ok = (await fetch('/api/why', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ why: w }) })).ok; } catch { /* offline */ }
        box.replaceChildren(el('p', ok ? 'Thank you.' : 'That did not save, and that is fine.'));
        setTimeout(() => host.remove(), 1600);
      };
      grid.append(b);
    }
    box.append(head, grid);
    root.append(box);
    document.body.append(host);
  }
  addEventListener('load', ask);
  setInterval(ask, 3000); // a sign-in without a page load sets the cookie too; reading a cookie costs nothing
})();
