// Phones show four menu tabs; "More" opens every section as a sheet under the header bar
// (styles in css/theme.css, "Phones: four tabs"). Without JavaScript the link opens it through #site-nav.
const nav = document.getElementById('site-nav');
const more = nav && nav.querySelector('.site-nav-more');
if (nav && more) {
  const header = document.querySelector('header.site-bar');
  const setOpen = (open) => {
    if (open && header) nav.style.setProperty('--nav-top', `${Math.max(0, Math.round(header.getBoundingClientRect().bottom))}px`);
    nav.classList.toggle('is-open', open);
    document.documentElement.classList.toggle('menu-open', open);
    more.setAttribute('aria-expanded', String(open));
    if (!open && location.hash === '#site-nav') history.replaceState(null, '', location.pathname + location.search);
  };
  more.addEventListener('click', (e) => {
    e.preventDefault();
    setOpen(!nav.classList.contains('is-open'));
    if (nav.classList.contains('is-open')) nav.querySelector('a:not(.site-nav-more)')?.focus({ preventScroll: true });
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('is-open')) { setOpen(false); more.focus(); }
  });
  // Back from a section page, or a wider screen: the sheet starts closed.
  window.addEventListener('pageshow', () => setOpen(false));
  matchMedia('(min-width: 641px)').addEventListener('change', (m) => { if (m.matches) setOpen(false); });
}

// Long lists on phones show the first few and one button for the rest (UX review 2026-12-25). The rest stays
// in the page for search engines; the hiding is CSS, phones only, and only when this script runs.
const LONG = [['.tv .th-grid', 6], ['.tv .tv-facts', 8], ['.faces-wall', 9], ['.spot-facts dd', 6]];
const folds = [];
for (const [sel, max] of LONG) for (const list of document.querySelectorAll(sel)) {
  const n = list.children.length;
  if (n <= max + 2) continue;
  [...list.children].forEach((el, i) => { if (i >= max) el.classList.add('fold-rest'); });
  list.classList.add('is-folded');
  const wrap = document.createElement('p');
  wrap.className = 'fold-more';
  wrap.innerHTML = `<button type="button">Show all ${n}</button>`;
  list.after(wrap);
  const open = () => { list.classList.remove('is-folded'); wrap.remove(); };
  wrap.firstChild.addEventListener('click', () => {
    open();
    const next = list.children[max];
    const link = next.querySelector('a, button');
    if (link) link.focus({ preventScroll: true }); else { next.tabIndex = -1; next.focus({ preventScroll: true }); }
  });
  folds.push({ list, open });
}
// Home, phones: the trailers and the filming places are one button each until asked for (Doug 2026-12-25).
for (const [sel, words] of [['.media-watch', 'See the trailers'], ['.media-places', 'See the places']]) {
  const sec = document.querySelector(sel);
  if (!sec) continue;
  sec.classList.add('is-cut');
  const wrap = document.createElement('p');
  wrap.className = 'fold-more';
  wrap.innerHTML = `<button type="button">${words}</button>`;
  sec.append(wrap);
  wrap.firstChild.addEventListener('click', () => {
    sec.classList.remove('is-cut');
    wrap.remove();
    const h = sec.querySelector('h2');
    h.tabIndex = -1;
    h.focus({ preventScroll: true });
  });
}
// A link straight to one fact (site search, trivia answers) opens the list it sits in.
const openTarget = () => {
  const el = location.hash.length > 1 && document.getElementById(decodeURIComponent(location.hash.slice(1)));
  const f = el && folds.find((x) => x.list.contains(el) && x.list.classList.contains('is-folded'));
  if (f) { f.open(); el.scrollIntoView(); }
};
openTarget();
window.addEventListener('hashchange', openTarget);
