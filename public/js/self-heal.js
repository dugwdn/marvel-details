// Shared file from dugwdn/wdn-website tools/site-standard/self-heal/ (README there, ADR-176). Never edit a site's copy.
// Repairs in the visitor's browser what can be repaired without a person, and reports it as one line with no names:
//   stale  this page is older than the site (its files are gone after an update): loads the page again, once
//   load   a script, style or picture did not arrive: tries again, then loads the page again, once
//   code   our own code stopped: only reported, because only a code change can fix that
// It never reloads over something typed: then it asks first. Loads before the site's other scripts.
(() => {
  const TO = 'https://webdesignnerd.com/hq/api/site-error', KEY = 'wdn_heal', seen = new Set();
  const get = () => { try { return JSON.parse(sessionStorage.getItem(KEY)); } catch { return null; } };
  const put = (v) => { try { v ? sessionStorage.setItem(KEY, JSON.stringify(v)) : sessionStorage.removeItem(KEY); return true; } catch { return false; } };
  function report(kind, words, healed) {
    const id = [kind, location.pathname, words, healed].join('|');
    if (seen.has(id) || seen.size > 4) return;
    seen.add(id);
    // Global Privacy Control is respected: the repair still works, nothing is reported.
    if (navigator.globalPrivacyControl || !/^https:$/.test(location.protocol)) return;
    fetch(TO, { method: 'POST', mode: 'cors', credentials: 'omit', keepalive: true, headers: { 'content-type': 'application/json' }, body: JSON.stringify({ kind, page: location.pathname, words: String(words || '').slice(0, 120), healed }) }).catch(() => {});
  }
  // React writes what is typed into defaultValue too, so boxes a person typed in are also remembered here.
  const boxes = new Set();
  addEventListener('input', (e) => { const t = e.composedPath()[0]; if (t && t.matches && t.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=range]),[contenteditable]')) boxes.add(t); }, true);
  const typed = () => [...boxes].some((e) => e.isConnected && (e.value || e.isContentEditable && e.textContent)) || [...document.querySelectorAll('textarea,input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])')].some((e) => e.value && e.value !== e.defaultValue);

  let healing = false;
  async function heal(kind, words) {
    if (healing) return;
    healing = true;
    const before = get();
    if (before && before.page === location.pathname && Date.now() - before.at < 600000) { put(null); report(kind, words, false); return; } // the reload did not help
    if (!navigator.onLine) await new Promise((r) => addEventListener('online', r, { once: true }));
    try { if (!(await fetch(location.href, { method: 'HEAD', cache: 'no-store' })).ok) throw 0; } catch { healing = false; return; } // the site itself is down: the site watch sees that
    if (typed()) return ask(kind);
    again(kind);
  }
  function again(kind) {
    if (!put({ kind, page: location.pathname, at: Date.now() })) return; // without a memory it could reload forever
    location.reload();
  }
  function ask(kind) {
    const bar = document.createElement('div'), b = document.createElement('button');
    bar.setAttribute('role', 'alert');
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:520px;margin:0 auto;padding:16px;border-radius:14px;background:#14181b;color:#fff;font:600 17px/1.4 system-ui,sans-serif;box-shadow:0 12px 40px #0006';
    bar.textContent = 'This page has been updated. Copy anything you typed, then load it again.';
    b.textContent = 'Load again';
    b.style.cssText = 'display:block;width:100%;min-height:52px;margin-top:12px;border:0;border-radius:12px;background:#fff;color:#14181b;font:700 17px system-ui,sans-serif;cursor:pointer';
    b.onclick = () => again(kind);
    bar.append(b);
    document.body.append(bar);
  }

  // Back from a repair: if nothing breaks in the next 4 seconds, it worked.
  const was = get();
  if (was && was.page === location.pathname) setTimeout(() => { if (!healing && get()) { report(was.kind, '', true); put(null); } }, 4000);

  const STALE = /dynamically imported module|Importing a module script failed|error loading dynamically|ChunkLoadError|Loading chunk|Unexpected token '<'/i;
  const ours = (u) => { try { return new URL(u, location.href).origin === location.origin; } catch { return false; } };
  addEventListener('error', (e) => {
    const t = e.target;
    if (t && t !== window && t.tagName) { // a file did not arrive
      const src = t.src || t.href;
      if (!src || !ours(src)) return;
      if (t.tagName === 'IMG') { if (!t.dataset.again) { t.dataset.again = '1'; setTimeout(() => { t.src = src; }, 2000); } return; }
      if (t.tagName === 'SCRIPT' || (t.tagName === 'LINK' && t.rel === 'stylesheet')) heal('load', '');
      return;
    }
    if (STALE.test(e.message || '')) return heal('stale', '');
    if (e.filename && ours(e.filename) && !/^ResizeObserver/.test(e.message)) report('code', e.message, false);
  }, true);
  addEventListener('unhandledrejection', (e) => {
    const m = String((e.reason && e.reason.message) || e.reason || '');
    if (STALE.test(m)) return heal('stale', '');
    // Only our own files, never a browser add-on, a cancelled request or a lost connection.
    if (e.reason && e.reason.stack && e.reason.stack.includes(location.origin + '/') && !/AbortError|NotAllowedError|Failed to fetch|NetworkError|Load failed/.test(e.reason.name + ' ' + m)) report('code', m, false);
  });
})();
