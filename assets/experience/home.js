/* ==========================================================================
   home.js — choreography for the home page.
   Declares *what* moves; motion.js decides *how*.
   ========================================================================== */
import {
  env, reveal, countUp, magnetic, directionalFill,
  cursor, marquee, progress, linkTransitions, onReady, idle,
} from './motion.js?v=2';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];

/* ------------------------------------------------------------- 1. hero */
// The name itself is drawn by the glyph field (studio.js); here only the
// statement copy is choreographed.
function heroIntro() {
  const title = $('.xp-hero .hero-title');
  if (title) reveal(title, 'lines');
  requestAnimationFrame(() => requestAnimationFrame(() => document.documentElement.classList.add('xp-in')));
}

/* ------------------------------------------------------- 2. navigation */
function navigation() {
  const nav = $('[data-xp-nav]');
  if (!nav) return;
  // Hide on the way down, return on the way up. Never while focused.
  let lastY = scrollY;
  addEventListener('scroll', () => {
    const y = scrollY;
    const down = y > lastY + 4, up = y < lastY - 4;
    if (down && y > 220 && !nav.contains(document.activeElement)) nav.classList.add('is-hidden');
    if (up || y < 220) nav.classList.remove('is-hidden');
    nav.classList.toggle('is-scrolled', y > 24);
    lastY = y;
  }, { passive: true });

  // Active section indicator that glides between links (shared-layout feel).
  const links = $$('.xp-nav-links a', nav);
  const indicator = $('.xp-nav-indicator', nav);
  const byId = new Map(links.map((a) => [a.hash.slice(1), a]));
  const setActive = (a) => {
    links.forEach((l) => l.removeAttribute('aria-current'));
    if (!a) { indicator.style.opacity = 0; return; }
    a.setAttribute('aria-current', 'location');
    indicator.style.opacity = 1;
    indicator.style.translate = `${a.offsetLeft}px 0`;
    indicator.style.width = `${a.offsetWidth}px`;
  };
  const visible = new Map();
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => visible.set(e.target.id, e.intersectionRatio));
    let best = null, ratio = 0;
    visible.forEach((r, id) => { if (r > ratio && byId.has(id)) { ratio = r; best = id; } });
    setActive(best ? byId.get(best) : null);
  }, { threshold: [0, 0.15, 0.3, 0.5, 0.75] });
  byId.forEach((_, id) => { const sec = document.getElementById(id); if (sec) io.observe(sec); });

  // Mobile menu: full-screen, staggered, focus-contained, Escape to close.
  const btn = $('.xp-menu-btn', nav), menu = $('#xp-menu');
  const label = $('.xp-menu-btn-label', btn);
  const open = (state) => {
    btn.setAttribute('aria-expanded', String(state));
    label.textContent = state ? 'Close' : 'Menu';
    document.documentElement.classList.toggle('xp-menu-open', state);
    if (state) {
      menu.hidden = false;
      requestAnimationFrame(() => menu.classList.add('is-open'));
      $('a', menu)?.focus({ preventScroll: true });
    } else {
      menu.classList.remove('is-open');
      setTimeout(() => { if (btn.getAttribute('aria-expanded') === 'false') menu.hidden = true; }, 520);
    }
  };
  btn.addEventListener('click', () => open(btn.getAttribute('aria-expanded') !== 'true'));
  menu.addEventListener('click', (e) => { if (e.target.closest('a')) open(false); });
  addEventListener('keydown', (e) => {
    if (btn.getAttribute('aria-expanded') !== 'true') return;
    if (e.key === 'Escape') { open(false); btn.focus(); }
    if (e.key === 'Tab') {
      const f = [btn, ...$$('a', menu)];
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
    }
  });
}

/* --------------------------------------------------- 3. section system */
const SECTIONS = [
  ['#work', 'Index of work', '#work-title'],
  ['#lab', 'Laboratory', '#lab-title'],
  ['#winmill', 'Clients', '.trust-title'],
  ['#global-work', 'Reach', '#global-work-title'],
  ['#about', 'About', '#about-heading'],
  ['#skills', 'Capabilities', '#skills-title'],
  ['#education', 'Education', '#education > .section-title'],
  ['#recommendations', 'Voices', '#recommendations-title'],
  ['#recognition', 'Community', '#recognition > .section-title'],
  ['#youtube', 'Teaching', '.youtube-title'],
  ['#contact', 'Contact', '#contact > .section-title'],
];

function sections() {
  // Number sections in the order they appear, not the order declared.
  const ordered = SECTIONS.filter(([s]) => $(s)).sort(([a], [b]) => ($(a).compareDocumentPosition($(b)) & 4 ? -1 : 1));
  ordered.forEach(([sel, label, headSel], i) => {
    const sec = $(sel), head = headSel && $(headSel);
    if (!sec || !head) return;
    sec.classList.add('xp-section');
    const tag = document.createElement('p');
    tag.className = 'xp-index';
    tag.setAttribute('aria-hidden', 'true');
    tag.innerHTML = `<span>(${String(i + 1).padStart(2, '0')})</span><span>${label}</span>`;
    head.before(tag);
    reveal(tag, 'rise');
    head.classList.add('xp-heading');
    reveal(head, 'lines');
  });

  // Supporting copy rises, groups stagger, imagery unmasks.
  const rise = [
    '.trust-featured', '.global-intro', '.global-eyebrow', '.global-panel', '.about-kicker', '.about-copy > p', '.about-focus', '.about-links',
    '#skills .skills-heading > p', '.skills-filters', '.skills-workspace', '.recommendations-heading > p',
    '#recognition .section-subtitle', '.youtube-description', '.youtube-button', '.contact-subtitle', '.contact-container',
    '.xp-more > *', '.xp-footer .xp-label',
  ];
  rise.forEach((s) => $$(s).forEach((el) => !el.dataset.reveal && reveal(el, 'rise')));
  // Work cards reveal one by one as each enters, offset by column.
  $$('.projects-grid > *').forEach((card, i) => { card.style.setProperty('--si', i % 2); reveal(card, 'rise'); });
  ['.trust-groups', '.education-grid', '.recommendations-grid', '.recognition-grid', '.youtube-videos-grid', '.contact-social']
    .forEach((s) => $$(s).forEach((el) => reveal(el, 'stagger')));
  ['.about-portrait'].forEach((s) => $$(s).forEach((el) => reveal(el, 'mask')));
  $$('.xp-more-title, .xp-footer-call').forEach((el) => reveal(el, 'lines'));

  // Parallax hosts (CSS scroll timeline; JS fallback writes --xp-p).
  const par = $$('.about-portrait, .xp-portrait, #work .work-tile, .xp-footer');
  par.forEach((el) => el.setAttribute('data-progress', ''));
  progress(par);

  $$('.stat-number, .recognition-stats .stat-value').forEach(countUp);
  const y = $('[data-year]'); if (y) y.textContent = new Date().getFullYear();
}

/* ------------------------------------------------------------ 4. work */
/* --------------------------------------------------------- 5. bootstrap */
onReady(() => {
  document.documentElement.classList.add('xp-ready');
  heroIntro();
  navigation();
  sections();
  $$('[data-magnetic]').forEach(magnetic);
  $$('[data-fill]').forEach(directionalFill);
  $$('.xp-marquee').forEach(marquee);
  cursor();
  linkTransitions();
});
