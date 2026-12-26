/* Recently viewed: a short row of the last pages this person opened, one tap away (Doug 2026-12-26).
   Shared file from dugwdn/wdn-website tools/site-standard/recent (README there). Never edit a copy.
   Kept in this browser only: no account, nothing is sent anywhere, and "Clear" empties it.

   <script src="/assets/recent.js" defer
     data-keep="article.story"            pages that count: kept when this selector is on the page
     data-title="h1"                      where the name comes from (default h1; none on the page: the tab title)
     data-img="main img"                  where the picture comes from (default "main img"; none is fine)
     data-place="before:footer; after:.hero"   where the row goes: the first one found on the page
     data-words="Recently viewed"         the row's heading
     data-max="4"></script>               how many show
*/
(function () {
  'use strict';
  var me = document.currentScript, KEY = 'wdn-recent', SAVE = 12;
  var opt = function (k, d) { return (me && me.getAttribute('data-' + k)) || d; };
  var read = function () { try { var v = JSON.parse(localStorage.getItem(KEY)); return Array.isArray(v) ? v.filter(ok) : []; } catch (e) { return []; } };
  var write = function (v) { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch (e) {} };
  // Only this site's own pages and pictures are ever drawn, whatever the stored list says.
  function ok(x) { return x && typeof x.u === 'string' && /^\/(?![\/\\])/.test(x.u) && typeof x.t === 'string' && x.t && (!x.i || (typeof x.i === 'string' && /^\/(?![\/\\])/.test(x.i))); }
  var here = location.pathname;

  function keep(item) {
    if (!ok(item)) return;
    write([item].concat(read().filter(function (x) { return x.u !== item.u; })).slice(0, SAVE));
  }
  function fromPage() {
    var sel = opt('keep', ''), h = document.querySelector(opt('title', 'h1'));
    if (!sel || !document.querySelector(sel)) return;
    var name = (h && (h.getAttribute('data-recent-title') || h.textContent)) || document.title.split(' | ')[0];
    var pic = document.querySelector(opt('img', 'main img')), src = '';
    if (pic) try { var a = new URL(pic.currentSrc || pic.getAttribute('src') || '', location.href); if (a.origin === location.origin) src = a.pathname + a.search; } catch (e) {}
    keep({ u: here, t: name.replace(/\s+/g, ' ').trim().slice(0, 90), i: src });
  }

  var STYLE = '.rv{margin:32px 0}.rv[hidden]{display:none}.rv-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:0 0 10px}'
    + '.rv .rv-top h2{margin:0;font-size:max(17px,1.25rem);line-height:1.2}'
    + '.rv .rv-clear{flex:none;min-height:48px;padding:0 12px;border:0;background:none;color:inherit;font:inherit;font-size:max(17px,1rem);font-weight:600;cursor:pointer;border-radius:8px}'
    + '.rv ul{list-style:none;margin:0;padding:0;display:grid;gap:10px;grid-template-columns:repeat(var(--rv-n,1),minmax(0,1fr))}.rv li{margin:0;padding:0;min-width:0}'
    + '.rv .rv-go{display:flex;align-items:center;gap:12px;height:100%;min-height:72px;box-sizing:border-box;padding:8px;border:1px solid var(--rv-line,currentColor);border-radius:var(--rv-r,12px);background:var(--rv-bg,transparent);color:var(--rv-ink,inherit);text-decoration:none}'
    + '.rv .rv-go img{flex:none;width:72px;height:56px;margin:0;object-fit:cover;border-radius:calc(var(--rv-r,12px) - 4px)}'
    + '.rv .rv-go span{min-width:0;padding:0 4px;font-size:max(17px,1rem);font-weight:600;line-height:1.3;text-wrap:balance;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}'
    + '.rv .rv-clear:hover{box-shadow:inset 0 0 0 2px var(--rv-hover,currentColor)}'
    + '.rv .rv-go:hover,.rv .rv-clear:hover{color:var(--rv-hover,inherit)}.rv .rv-go:hover{border-color:var(--rv-hover,currentColor)}'
    + '.rv .rv-go:focus-visible,.rv .rv-clear:focus-visible{outline:3px solid var(--rv-hover,currentColor);outline-offset:2px}'
    + '@media (max-width:899px){.rv ul{grid-template-columns:repeat(min(2,var(--rv-n,1)),minmax(0,1fr))}.rv ul[data-n="3"]{grid-template-columns:1fr}}@media (max-width:640px){.rv ul{grid-template-columns:1fr}}@media print{.rv{display:none}}';

  function row() {
    var list = read().filter(function (x) { return x.u !== here; }).slice(0, +opt('max', 4));
    if (!list.length) return;
    var spot, where;
    opt('place', 'before:footer').split(';').some(function (p) {
      var m = p.trim().match(/^(before|after|in):(.+)$/);
      spot = m && document.querySelector(m[2].trim()); where = m && m[1];
      return spot;
    });
    if (!spot) return;
    var st = document.createElement('style'); st.textContent = STYLE; document.head.prepend(st);
    var sec = document.createElement('section');
    sec.className = 'rv'; sec.setAttribute('aria-labelledby', 'rv-h');
    var top = document.createElement('div'); top.className = 'rv-top';
    var h = document.createElement('h2'); h.id = 'rv-h'; h.textContent = opt('words', 'Recently viewed');
    var clear = document.createElement('button'); clear.type = 'button'; clear.className = 'rv-clear'; clear.textContent = 'Clear';
    clear.setAttribute('aria-label', 'Clear ' + h.textContent.toLowerCase());
    clear.addEventListener('click', function () { write([]); sec.hidden = true; });
    top.append(h, clear);
    var ul = document.createElement('ul'); ul.style.setProperty('--rv-n', list.length); ul.setAttribute('data-n', list.length);
    list.forEach(function (x) {
      var li = document.createElement('li'), a = document.createElement('a'), s = document.createElement('span');
      a.className = 'rv-go'; a.href = x.u; s.textContent = x.t;
      if (x.i) { var i = document.createElement('img'); i.src = x.i; i.alt = ''; i.loading = 'lazy'; i.decoding = 'async'; i.width = 72; i.height = 56; i.addEventListener('error', function () { i.remove(); }); a.append(i); }
      a.append(s); li.append(a); ul.append(li);
    });
    sec.append(top, ul);
    if (where === 'before') spot.before(sec); else if (where === 'after') spot.after(sec); else spot.append(sec);
  }

  window.WDNRecent = { list: read, keep: keep };
  function start() { row(); fromPage(); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
