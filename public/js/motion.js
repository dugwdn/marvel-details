/* Shared motion, level "B Crisp" (Doug, 2026-12-22). Source: dugwdn/wdn-website tools/site-standard/motion/.
   Copy this file to a site; never edit the copy. Rules and how to use it: README.md beside the source.
   <script src="/motion.js" defer data-wipe="main figure img"></script>
   Every move ends inside 400 ms and nothing moves when the visitor asked for less motion. */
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

  window.WDNMotion = { pulse: pulse, swap: swap, grow: grow, wipe: wipe, band: band };
  var pics = me && me.getAttribute('data-wipe');
  if (pics) {
    var start = function () { wipe(document.querySelectorAll(pics)); };
    if (document.readyState === 'complete') start(); else addEventListener('load', start, { once: true });
  }
})();
