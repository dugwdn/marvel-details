/* Shared motion, level "B Crisp" (Doug, 2026-12-22). Source: dugwdn/wdn-website tools/site-standard/motion/.
   Copy this file to a site; never edit the copy. Rules and how to use it: README.md beside the source.
   <script src="/motion.js" defer data-wipe="main figure img"></script>
   Every move ends inside 400 ms and nothing moves when the visitor asked for less motion.
   Two things last longer on purpose: holding a delete button (the wait is the safety) and a progress bar (real work). */
(function () {
  'use strict';
  var me = document.currentScript;
  var calmPref = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var EASE = 'cubic-bezier(.2,.8,.2,1)';
  var still = function () { return calmPref.matches || !Element.prototype.animate; };

  /* Looks that need no script calls: a press you can see, and <details> that grow in place.
     Zero-specificity selectors, so any rule a site already has wins. */
  var CSS = '@media (prefers-reduced-motion:no-preference){' +
    '@keyframes m-press{to{scale:.97}}' +
    ':where(button,[role=button],.btn,.button,input[type=submit]):where(:active:not(:disabled,[data-m-still])){animation:m-press .1s ' + EASE + ' forwards}' +
    '@supports selector(::details-content) and (interpolate-size:allow-keywords){' +
    ':where(details:not(nav details,header details,[data-m-still])){interpolate-size:allow-keywords}' +
    'details:not(nav details,header details,[data-m-still])::details-content{block-size:0;overflow:clip;overflow-clip-margin:8px;' +
    'transition:block-size .26s ' + EASE + ',content-visibility .26s allow-discrete}' +
    'details:not(nav details,header details,[data-m-still])[open]::details-content{block-size:auto}}' +
    ':where([data-m-focus]>*){transition:opacity .2s}}' +
    '[data-m-focus]:has(>details[open])>details:not([open],:hover,:focus-within){opacity:.55}' +
    /* On/off switch: <input type="checkbox" class="m-switch">. Color of "on": --m-on. */
    'input.m-switch{appearance:none;-webkit-appearance:none;position:relative;flex:none;display:inline-block;box-sizing:border-box;width:60px;min-width:60px;height:48px;min-height:48px;' +
    'margin:0;padding:0;border:0;background:none;box-shadow:none;cursor:pointer}' +
    'input.m-switch::before{content:"";position:absolute;inset:8px 0;border-radius:16px;background:var(--m-off,#7b8494);transition:background .2s}' +
    'input.m-switch::after{content:"";position:absolute;top:12px;left:4px;width:24px;height:24px;border-radius:12px;background:#fff;box-shadow:0 1px 3px #0006}' +
    'input.m-switch:checked::before{background:var(--m-on,#0f7a4d)}input.m-switch:checked::after{left:32px}input.m-switch:disabled{opacity:.5;cursor:default}' +
    'input.m-switch:focus-visible{outline:3px solid var(--m-on,#0f7a4d);outline-offset:2px;border-radius:12px}' +
    '@media(prefers-reduced-motion:reduce){input.m-switch::before{transition:none}}' +
    '@media(forced-colors:active){input.m-switch{appearance:auto;-webkit-appearance:auto}}' +
    /* Hold to confirm: the fill is the button's own text color, so it shows on any look. */
    ':where([data-m-hold]){position:relative}[data-m-hold]{user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;touch-action:manipulation}' +
    '[data-m-hold]::after{content:"";position:absolute;inset:0;border-radius:inherit;background:currentColor;opacity:.3;clip-path:inset(0 100% 0 0);pointer-events:none}' +
    '.m-note{position:fixed;z-index:2147483000;left:0;top:0;max-width:min(280px,calc(100vw - 16px));padding:10px 14px;border-radius:10px;background:#14171d;color:#fff;font:600 17px/1.3 system-ui,sans-serif;' +
    'text-align:center;box-shadow:0 0 0 1px #fff3,0 8px 24px #0006;pointer-events:none}' +
    '.m-bubble{white-space:nowrap;transform-origin:50% 130%}.m-bubble::after{content:"";position:absolute;top:100%;left:50%;margin-left:-7px;border:7px solid transparent;border-bottom:0;border-top-color:#14171d}' +
    /* Loading bars. They stay unseen for the first 150 ms, so a fast answer never flashes them. */
    '.m-bars{display:grid;gap:12px;animation:m-late 1ms .15s both}.m-bars>i{display:block;height:48px;border-radius:10px;background:currentColor;opacity:.14}' +
    '@keyframes m-late{from{visibility:hidden}to{visibility:visible}}' +
    '@media(prefers-reduced-motion:no-preference){.m-bars>i{mask:linear-gradient(100deg,#000 35%,#0006 50%,#000 65%) 100% 0/300% 100%;-webkit-mask:linear-gradient(100deg,#000 35%,#0006 50%,#000 65%) 100% 0/300% 100%;animation:m-shine 1.2s linear infinite}' +
    '@keyframes m-shine{to{mask-position:0 0;-webkit-mask-position:0 0}}}' +
    '.m-over{position:absolute;inset:0;overflow:clip;pointer-events:none;margin:0;animation:none}' +
    '.m-bar{position:absolute;inset:0;overflow:hidden;background:var(--m-track)}.m-bar>i{position:absolute;inset:0;background:var(--m-fill);transform-origin:0 50%;transform:scaleX(0)}' +
    '@media print{.m-hide{clip-path:none!important}}' +
    '.m-hide{clip-path:inset(0 0 calc(100% - 1px) 0)}';
  try {
    var sheet = new CSSStyleSheet();
    sheet.replaceSync(CSS);
    document.adoptedStyleSheets = document.adoptedStyleSheets.concat(sheet);
  } catch (e) { /* an old browser keeps the plain look */ }

  /* Success you can feel: the button beats once and one ring leaves it. Used again and again,
     it calms down: from the third time in a row only the small beat is left. */
  var seen = {}, last = '';
  function pulse(el, key) {
    if (!el) return;
    key = key || el.id || el.className || el.tagName;
    if (key !== last) { seen[key] = 0; last = key; }
    var n = seen[key] = (seen[key] || 0) + 1;
    if (still()) return;
    el.animate([{ scale: 1 }, { scale: n > 2 ? 1.015 : 1.035, offset: 0.4 }, { scale: 1 }], { duration: 320, easing: EASE });
    if (n > 2) return;
    var cs = getComputedStyle(el), clear = /^(transparent|rgba\(0, 0, 0, 0\))$/;
    var color = clear.test(cs.backgroundColor) ? cs.color : cs.backgroundColor;
    var base = cs.boxShadow === 'none' ? '' : cs.boxShadow + ', ';
    el.animate([{ boxShadow: base + '0 0 0 0 ' + color }, { boxShadow: base + '0 0 0 12px transparent' }],
      { duration: 368, easing: 'ease-out' });
  }

  /* Change an icon or label with a short blur, so it turns into the new one instead of jumping. */
  function swap(el, change) {
    if (!el) return;
    if (typeof change === 'function') change(); else if (change != null) el.textContent = change;
    if (still()) return;
    el.animate([{ filter: 'blur(6px)', opacity: 0.2 }, { filter: 'blur(0)', opacity: 1 }], { duration: 180, easing: EASE });
  }

  /* Grow a box that a script shows by turning off `hidden`. */
  function grow(el) {
    if (!el || still()) return;
    var h = el.getBoundingClientRect().height;
    if (!h) return;
    el.animate([{ height: '0px', overflow: 'clip', opacity: 0.4 }, { height: h + 'px', overflow: 'clip', opacity: 1 }],
      { duration: 260, easing: EASE });
  }

  /* Pictures below the first screen are uncovered top to bottom. Never words, never the first screen
     (hiding those slows the load time Google measures). */
  /* One pixel row stays uncovered: a browser counts a fully covered picture as never on screen. */
  function wipe(list) {
    if (still() || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (rows) {
      rows.forEach(function (r) { if (r.isIntersecting) { io.unobserve(r.target); show(r.target); } });
    }, { rootMargin: '0px 0px -40px 0px' });
    function show(img) {
      var go = function () {
        if (!img.classList.contains('m-hide')) return;
        img.classList.remove('m-hide');
        img.animate([{ clipPath: 'inset(0 0 99% 0)' }, { clipPath: 'inset(0 0 0 0)' }],
          { duration: 380, easing: 'cubic-bezier(.6,0,.2,1)' });
      };
      if (img.complete !== false) return go();
      img.addEventListener('load', go, { once: true });
      img.addEventListener('error', go, { once: true });
      setTimeout(go, 1500);
    }
    Array.prototype.forEach.call(list, function (img) {
      var r = img.getBoundingClientRect();
      /* A picture parked off to the side (a row you swipe) stays as it is: swiping it in is already the reveal. */
      if (r.left >= innerWidth || r.right <= 0) return;
      if (r.top < innerHeight || !r.width || r.height < 80 || getComputedStyle(img).clipPath !== 'none') return;
      img.classList.add('m-hide');
      io.observe(img);
    });
  }

  /* Rubber band for things we build to be dragged (never page scroll): px past the end in, px to move out. */
  function band(over, max) {
    max = max || 16;
    return (over < 0 ? -1 : 1) * max * (1 - Math.exp(-Math.abs(over) / 60));
  }

  /* ---- The ten control moves (Doug, 2026-12-25, ADR-162). Most work from an attribute alone. ---- */
  var D = document, press = { el: null, box: null, at: 0 };
  function up(e, sel) { return e.target && e.target.closest ? e.target.closest(sel) : null; }
  /* The button behind whatever happens next: menus and boxes start from it. */
  D.addEventListener('click', function (e) {
    var b = up(e, 'button,a,summary,[role=button],label');
    if (b) press = { el: b, box: b.getBoundingClientRect(), at: performance.now() };
  }, true);
  function origin(from) {
    if (from && from.getBoundingClientRect) from = from.getBoundingClientRect();
    if (!from && performance.now() - press.at < 1000) from = press.box;
    return from && from.width ? from : null;
  }

  /* 1. Toggle squash: the knob of an .m-switch stretches as it slides. */
  D.addEventListener('change', function (e) {
    var s = e.target;
    if (!s.matches || !s.matches('input.m-switch') || still()) return;
    var a = { left: '4px', width: '24px' }, b = { left: '32px', width: '24px' }, on = s.checked;
    var mid = { left: '10px', width: '40px', height: '20px', top: '14px', offset: 0.45 };
    try { s.animate([on ? a : b, mid, on ? b : a], { duration: 260, easing: EASE, pseudoElement: '::after' }); } catch (x) { /* it still switches */ }
  });

  /* 2. Hold to confirm: <button data-m-hold="Keep holding to delete">. The button's own click runs only after a full
     hold, so a site keeps its normal click or submit handler. A click made without a press (voice control, a switch)
     cannot hold, so it is asked for a second time instead. */
  var HOLD = 800, held = null, pass = null, eat = null, asked = null, note = null, noteT = 0;
  function say(el, words, ms) {
    unsay();
    note = D.createElement('div'); note.className = 'm-note'; note.setAttribute('role', 'status');
    (el.closest('dialog[open]') || D.body).appendChild(note); note.textContent = words;
    var r = el.getBoundingClientRect(), n = note.getBoundingClientRect(), y = r.top - n.height - 8;
    place(note, Math.max(8, Math.min(innerWidth - n.width - 8, r.left + r.width / 2 - n.width / 2)), y < 8 ? r.bottom + 8 : y);
    noteT = setTimeout(unsay, ms || Math.max(2200, words.length * 60));
  }
  /* A pop-up with a transform makes "fixed" start at its own corner, so check where it landed and correct it. */
  function place(el, x, y) {
    el.style.left = x + 'px'; el.style.top = y + 'px';
    var n = el.getBoundingClientRect();
    if (Math.abs(n.left - x) > 1 || Math.abs(n.top - y) > 1) { el.style.left = 2 * x - n.left + 'px'; el.style.top = 2 * y - n.top + 'px'; }
  }
  function unsay() { clearTimeout(noteT); if (note) note.remove(); note = null; }
  function off(el) { return el.disabled || el.getAttribute('aria-disabled') === 'true'; }
  function holdStart(el, x, y) {
    if (held || off(el)) return;
    unsay(); asked = null;
    held = { el: el, x: x, y: y };
    try {
      held.a = el.animate([{ clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0 0 0)' }], { duration: HOLD, fill: 'forwards', pseudoElement: '::after' });
    } catch (x2) { /* no fill to see, the hold still counts */ }
    held.t = setTimeout(function () {
      var h = held; held = null; eat = h.el;
      if (h.a) h.a.cancel();
      if (h.el.isConnected && !off(h.el)) { pass = h.el; h.el.click(); pass = null; }
    }, HOLD);
  }
  function holdStop(quiet) {
    var h = held; if (!h) return;
    held = null; clearTimeout(h.t);
    if (h.a) { if (still()) h.a.cancel(); else { h.a.updatePlaybackRate(-4); h.a.onfinish = function () { h.a.cancel(); }; } }
    if (!quiet) say(h.el, h.el.getAttribute('data-m-hold') || 'Keep holding');
  }
  D.addEventListener('pointerdown', function (e) {
    eat = null;
    var b = up(e, '[data-m-hold]');
    if (b && e.button === 0 && e.isPrimary !== false) holdStart(b, e.clientX, e.clientY);
  }, true);
  D.addEventListener('pointermove', function (e) {
    if (!held || held.x == null) return;
    var r = held.el.getBoundingClientRect();
    if (e.clientX < r.left - 12 || e.clientX > r.right + 12 || e.clientY < r.top - 12 || e.clientY > r.bottom + 12) holdStop();
  }, true);
  D.addEventListener('pointerup', function () { if (held) { eat = held.el; holdStop(); } }, true);
  D.addEventListener('pointercancel', function () { holdStop(true); }, true);
  addEventListener('blur', function () { holdStop(true); });
  D.addEventListener('contextmenu', function (e) { if (up(e, '[data-m-hold]')) e.preventDefault(); }, true);
  var keyed = false;
  D.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (keyed && e.repeat) { e.preventDefault(); return; }   /* a key still down must not press the next button too */
    var b = up(e, '[data-m-hold]');
    if (!b) return;
    e.preventDefault(); keyed = true; if (!e.repeat) holdStart(b);
  }, true);
  D.addEventListener('keyup', function (e) {
    if (!keyed || (e.key !== 'Enter' && e.key !== ' ')) return;
    keyed = false; eat = null; e.preventDefault(); holdStop();
  }, true);
  addEventListener('click', function (e) {
    var b = up(e, '[data-m-hold]');
    if (!b || b === pass) return;
    if (eat === b || e.detail > 0) { eat = null; e.preventDefault(); e.stopImmediatePropagation(); return; }
    if (asked === b) { asked = null; unsay(); return; }
    e.preventDefault(); e.stopImmediatePropagation();
    if (off(b)) return;
    asked = b; say(b, 'Press again to confirm', 6000);
    setTimeout(function () { if (asked === b) asked = null; }, 6000);
  }, true);

  /* 3. Magnetic button: <a data-m-magnet><span>Words</span></a>. Mouse only, one per page. */
  D.addEventListener('pointermove', function (e) {
    if (e.pointerType !== 'mouse') return;
    var b = D.querySelector('[data-m-magnet]');
    if (!b || still()) return;
    var was = b.style.translate.split(' '), r = b.getBoundingClientRect();
    var dx = e.clientX - (r.left - (parseFloat(was[0]) || 0) + r.width / 2), dy = e.clientY - (r.top - (parseFloat(was[1]) || 0) + r.height / 2);
    var near = Math.abs(dx) < r.width / 2 + 28 && Math.abs(dy) < r.height / 2 + 28;
    if (!near && !b.style.translate) return;
    var lim = function (v, half, max) { return near ? Math.max(-max, Math.min(max, v / half * max)).toFixed(1) + 'px' : '0px'; };
    [[b, 6, 4], [b.firstElementChild, 5, 3]].forEach(function (p) {
      if (!p[0]) return;
      p[0].style.transition = 'translate .18s ' + EASE;
      p[0].style.translate = lim(dx, r.width / 2, p[1]) + ' ' + lim(dy, r.height / 2, p[2]);
    });
  }, { passive: true });

  /* 4. Tab pill glide: data-m-tabs on the row. The front edge arrives first, the back edge catches up. */
  var ON = '[aria-selected=true],[aria-pressed=true],[aria-checked=true],[aria-current]:not([aria-current=false]),.active,.on,.is-on,.is-active';
  function chosen(row) { return row.querySelector(row.getAttribute('data-m-on') || ON); }
  function glide(to, from) {
    if (!to || !from || still()) return;
    var row = to.parentElement, f = from.getBoundingClientRect ? from.getBoundingClientRect() : from, t = to.getBoundingClientRect();
    if (!f.width || !t.width || Math.abs(f.top - t.top) > 4 || Math.abs(f.left - t.left) < 2) return;
    var keep = to.style.transition; to.style.transition = 'none';
    var cs = getComputedStyle(to), p = D.createElement('i'), see = [];
    ['backgroundColor', 'backgroundImage', 'borderRadius', 'borderTop', 'borderBottom', 'borderLeft', 'borderRight', 'boxShadow'].forEach(function (k) { p.style[k] = cs[k]; });
    var clear = { backgroundColor: 'transparent', backgroundImage: 'none', borderColor: 'transparent', boxShadow: 'none' };
    see = [clear, clear];
    to.style.transition = keep;
    var rs = getComputedStyle(row), pos = rs.position === 'static';
    var old = [row.style.position, row.style.isolation];
    if (pos) row.style.position = 'relative';
    row.style.isolation = 'isolate';
    var box = row.getBoundingClientRect(), bl = parseFloat(rs.borderLeftWidth) || 0, x = function (r) { return r.left - box.left - bl + row.scrollLeft; };
    var w = row.clientWidth, L0 = x(f), L1 = x(t), R0 = w - L0 - f.width, R1 = w - L1 - t.width, ahead = L1 > L0;
    p.setAttribute('aria-hidden', 'true');
    p.style.cssText += ';position:absolute;z-index:-1;margin:0;padding:0;box-sizing:border-box;pointer-events:none;top:' + (t.top - box.top - (parseFloat(rs.borderTopWidth) || 0) + row.scrollTop) + 'px;height:' + t.height + 'px;width:auto;min-width:0;max-width:none;left:' + L1 + 'px;right:' + R1 + 'px';
    row.appendChild(p);
    to.animate(see, { duration: 340 });
    p.animate([{ left: L0 + 'px' }, { left: L1 + 'px' }], { duration: ahead ? 340 : 190, easing: EASE });
    p.animate([{ right: R0 + 'px' }, { right: R1 + 'px' }], { duration: ahead ? 190 : 340, easing: EASE });
    setTimeout(function () { p.remove(); if (pos) row.style.position = old[0]; row.style.isolation = old[1]; }, 340);
  }
  D.addEventListener('click', function (e) {
    var row = up(e, '[data-m-tabs]'), was = row && chosen(row);
    if (!was || was.contains(e.target)) return;
    var box = was.getBoundingClientRect(), name = row.getAttribute('data-m-tabs'), left = innerWidth;
    requestAnimationFrame(function () {
      if (left !== innerWidth) return;
      if (!row.isConnected) row = name ? D.querySelector('[data-m-tabs="' + name + '"]') : null;
      var now = row && chosen(row);
      if (now && now !== was || now && !was.isConnected) glide(now, box);
    });
  }, true);

  /* 5. Skeleton handoff: done = WDNMotion.wait(box, 3); ...put the real thing in the box...; done().
     The last sweep of the shimmer uncovers the real content. Under 150 ms no bars are ever seen and nothing sweeps. */
  function bars(n) { var s = ''; for (var i = 0; i < (n || 3); i++) s += '<i></i>'; return '<div class="m-bars" aria-hidden="true">' + s + '</div>'; }
  function handoff(box, n) {
    if (!box || still() || !box.getBoundingClientRect().height) return;
    var o = D.createElement('div'), pos = getComputedStyle(box).position === 'static', was = box.style.position, kids = [].slice.call(box.children);
    o.innerHTML = bars(n); o = o.firstChild; o.classList.add('m-over');
    if (pos) box.style.position = 'relative';
    var sweep = function (el, a, b) {
      var g = 'linear-gradient(100deg,' + a + ' 44%,' + b + ' 56%)', to = { duration: 380, easing: 'cubic-bezier(.4,0,.4,1)' };
      var k = function (p) { return { maskImage: g, webkitMaskImage: g, maskSize: '300% 100%', webkitMaskSize: '300% 100%', maskRepeat: 'no-repeat', webkitMaskRepeat: 'no-repeat', maskPosition: p, webkitMaskPosition: p }; };
      return el.animate([k('100% 0'), k('0% 0')], to);
    };
    kids.forEach(function (k) { sweep(k, '#000', 'transparent'); });
    box.appendChild(o); sweep(o, 'transparent', '#000');
    setTimeout(function () { o.remove(); if (pos) box.style.position = was; }, 380);
  }
  function wait(box, n) {
    if (!box) return function () {};
    var at = performance.now();
    box.innerHTML = bars(n); box.setAttribute('aria-busy', 'true');
    return function () { box.removeAttribute('aria-busy'); if (performance.now() - at > 150) handoff(box, n); };
  }

  /* 6. Button to progress: p = WDNMotion.progress(btn); p.to(2 / 3); p.end('Sent'). Only with a real count.
     The button keeps its room on the page, so nothing around it jumps. */
  function progress(btn) {
    var none = { to: function () {}, end: function (w) { if (btn && w != null) btn.textContent = w; } };
    if (!btn) return none;
    var cs = getComputedStyle(btn), r = btn.getBoundingClientRect(), bar = D.createElement('span'), fill = D.createElement('i'), at = 0, over = false;
    var bg = /^(transparent|rgba\(0, 0, 0, 0\))$/.test(cs.backgroundColor) ? cs.color : cs.backgroundColor;
    var full = 'inset(0 0 0 0 round ' + cs.borderTopLeftRadius + ')', thin = 'inset(' + (r.height / 2 - 7) + 'px 0 ' + (r.height / 2 - 7) + 'px 0 round 7px)';
    var old = { minWidth: btn.style.minWidth, minHeight: btn.style.minHeight, position: btn.style.position, clipPath: btn.style.clipPath };
    btn.style.minWidth = r.width + 'px'; btn.style.minHeight = r.height + 'px';
    if (cs.position === 'static') btn.style.position = 'relative';
    bar.className = 'm-bar'; bar.setAttribute('role', 'progressbar'); bar.setAttribute('aria-valuenow', '0');
    bar.style.setProperty('--m-fill', bg); bar.style.setProperty('--m-track', 'color-mix(in srgb,' + bg + ' 28%,' + (light(bg) ? '#000' : '#fff') + ')');
    bar.appendChild(fill); btn.appendChild(bar);
    btn.style.clipPath = thin;
    if (!still()) btn.animate([{ clipPath: full }, { clipPath: thin }], { duration: 220, easing: EASE });
    return {
      to: function (part) {
        if (over) return;
        part = Math.max(0, Math.min(1, part || 0));
        fill.style.transform = 'scaleX(' + part + ')';
        if (!still()) fill.animate([{ transform: 'scaleX(' + at + ')' }, { transform: 'scaleX(' + part + ')' }], { duration: 260, easing: EASE });
        at = part; bar.setAttribute('aria-valuenow', String(Math.round(part * 100)));
      },
      end: function (words) {
        if (over) return; over = true;
        bar.remove();
        for (var k in old) btn.style[k] = old[k];
        if (words != null) btn.textContent = words;
        if (!still()) btn.animate([{ clipPath: thin }, { clipPath: full }], { duration: 220, easing: EASE });
      }
    };
  }
  function light(c) { var m = c.match(/[\d.]+/g) || [0, 0, 0]; return m[0] * 0.3 + m[1] * 0.59 + m[2] * 0.11 > 140; }

  /* 7. A menu or box that grows from the button that opened it. Call it once the box is on screen. */
  function from(box, btn) {
    var b = origin(btn);
    if (!box || !b || still()) return;
    var r = box.getBoundingClientRect(), t = getComputedStyle(box).transform, tx = 0, ty = 0;
    if (!r.width) return;
    if (t && t !== 'none' && window.DOMMatrix) { var m = new DOMMatrix(t); tx = m.e; ty = m.f; }
    var o = (b.left + b.width / 2 - (r.left - tx)) + 'px ' + (b.top + b.height / 2 - (r.top - ty)) + 'px';
    box.animate([{ scale: 0.25, opacity: 0, transformOrigin: o }, { scale: 1, opacity: 1, transformOrigin: o }], { duration: 240, easing: EASE });
  }

  /* 8. Search expand: the box unrolls out of the icon that was tapped; `aside` (a title) slides out of its way. */
  function unroll(box, btn, aside) {
    var b = origin(btn);
    if (!box || !b || still()) return;
    var r = box.getBoundingClientRect(), z = function (v) { return Math.max(0, v).toFixed(1) + 'px '; };
    var near = Math.max(0, Math.min(r.width - 44, b.left - r.left));
    box.animate([{ clipPath: 'inset(0 ' + z(r.width - near - 44) + '0 ' + z(near) + 'round 22px)' }, { clipPath: 'inset(0 0 0 0 round 0px)' }], { duration: 280, easing: EASE });
    if (aside) aside.animate([{ translate: '0 0', opacity: 1 }, { translate: '-32px 0', opacity: 0 }], { duration: 200, easing: EASE });
  }

  /* 9. Velocity tilt: <input type="range" data-m-bubble="#id-of-the-readout">. While it is dragged, a bubble with the
     same words follows the thumb and swings with the speed. The readout on the page stays put. */
  var bub = null, hand = null;
  D.addEventListener('pointerdown', function (e) { hand = up(e, 'input[type=range][data-m-bubble]'); }, true);
  function bubble(s) {
    if (hand !== s || still()) return;
    var r = s.getBoundingClientRect(), min = +s.min || 0, max = s.max === '' ? 100 : +s.max, x = r.left + 12 + (s.value - min) / ((max - min) || 1) * (r.width - 24), now = performance.now();
    if (!bub) { bub = { el: D.createElement('div'), x: x, at: now }; bub.el.className = 'm-note m-bubble'; bub.el.setAttribute('aria-hidden', 'true'); (s.closest('dialog[open]') || D.body).appendChild(bub.el); }
    var sel = s.getAttribute('data-m-bubble'), out = sel && D.querySelector(sel), el = bub.el;
    el.textContent = out ? out.textContent : s.value;
    var w = el.offsetWidth, tilt = Math.max(-22, Math.min(22, -(x - bub.x) / Math.max(8, now - bub.at) * 15));
    el.style.transition = 'none'; el.style.rotate = '0deg'; el.getAnimations().forEach(function (a) { a.cancel(); });
    place(el, Math.max(8, Math.min(innerWidth - w - 8, x - w / 2)), Math.max(8, r.top + r.height / 2 - 26 - el.offsetHeight));
    el.style.transition = 'rotate .12s'; el.style.rotate = tilt + 'deg';
    bub.x = x; bub.at = now; clearTimeout(bub.t);
    bub.t = setTimeout(function () { el.style.rotate = '0deg'; el.animate([{ rotate: tilt + 'deg' }, { rotate: -tilt * 0.4 + 'deg', offset: 0.45 }, { rotate: '0deg' }], { duration: 340, easing: 'ease-out' }); }, 50);
  }
  /* A turn later, so the page has already written the new readout. */
  D.addEventListener('input', function (e) { var s = e.target; if (s === hand) requestAnimationFrame(function () { bubble(s); }); });
  function drop() { hand = null; if (bub) { clearTimeout(bub.t); bub.el.remove(); bub = null; } }
  D.addEventListener('pointerup', drop, true); D.addEventListener('pointercancel', drop, true);

  /* 10. Liquid fill: data-m-fill on a favorite button that carries aria-pressed. When it turns on, its icon (an svg, or
     the element marked data-m-icon, or the button itself) fills like a glass, sloshes once and settles. */
  function icon(b) { return b.querySelector('[data-m-icon],svg') || b; }
  function fill(el, ghost) {
    if (!el || still()) return;
    var steps = 12, k = [];
    for (var i = 0; i <= steps; i++) {
      var t = i / steps, level = 104 - 112 * (1 - Math.pow(1 - t, 2)), amp = 13 * Math.sin(Math.PI * t), pts = [];
      for (var x = 0; x <= 8; x++) pts.push(x * 12.5 + '% ' + (level + amp * Math.sin(x / 8 * Math.PI * 1.6 + t * 9)).toFixed(1) + '%');
      k.push({ clipPath: 'polygon(' + pts.join(',') + ',100% 110%,0% 110%)' });
    }
    if (ghost) {
      var r = el.getBoundingClientRect(), g = ghost;
      g.removeAttribute('id'); g.setAttribute('aria-hidden', 'true');
      g.style.cssText += ';position:fixed;margin:0;pointer-events:none;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width + 'px;height:' + r.height + 'px';
      (el.closest('dialog[open]') || D.body).appendChild(g); setTimeout(function () { g.remove(); }, 385);
    }
    el.animate(k, { duration: 385 });
  }
  D.addEventListener('click', function (e) {
    var b = up(e, '[data-m-fill]');
    if (!b || still() || b.getAttribute('aria-pressed') === 'true') return;
    var i = icon(b), g = null, cs = getComputedStyle(i), name = b.getAttribute('data-m-fill');
    if (i !== b) { g = i.cloneNode(true); ['color', 'fill', 'stroke', 'strokeWidth', 'font', 'lineHeight', 'textAlign'].forEach(function (p) { g.style[p] = cs[p]; }); }
    requestAnimationFrame(function () {
      if (!b.isConnected) b = name ? D.querySelector('[data-m-fill="' + name + '"]') : null;
      if (b && b.getAttribute('aria-pressed') === 'true') fill(icon(b), g);
    });
  }, true);

  window.WDNMotion = { pulse: pulse, swap: swap, grow: grow, wipe: wipe, band: band, hold: true, glide: glide, bars: bars, wait: wait, handoff: handoff, progress: progress, from: from, unroll: unroll, fill: fill };
  var pics = me && me.getAttribute('data-wipe');
  if (pics) {
    var start = function () { wipe(document.querySelectorAll(pics)); };
    if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  }
})();
