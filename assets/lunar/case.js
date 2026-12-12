/* The case studies, inside the same world.
   Loaded last on every case-study page. It does not replace a project's content: it gives each page the
   homepage's top bar, sound, type and palette, and opens it with an arrival built from the project's own
   art-directed screens, the same composition the visitor saw beside its asteroid. Where the browser supports
   cross-document view transitions, that composition and the project's name carry across from the homepage.
   Images then reveal through masks as they are reached, with a little depth between layers. No 3D here: the
   world is unloaded while reading and rebuilt, at the same asteroid, on the way back. */
import { sound } from './audio.js?v=115';

import { PROJECTS, topHTML, heroHTML } from './case-hero.js?v=115';
const root = document.documentElement;
const slug = location.pathname.split('/').pop().replace('-case-study.html', '');
const P = PROJECTS[slug];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
root.classList.add('lc');
// arriving through the asteroid: the opening is already composed on screen, so it appears in place, not again
let dived = false;
try { dived = sessionStorage.getItem('lunar:dive') === slug; sessionStorage.removeItem('lunar:dive'); } catch { /* storage unavailable */ }
if (dived) root.classList.add('lc-dived', 'lc-ready');

/* ---------------- the top bar: the same as the homepage, with one consistent way back */
const order = Object.keys(PROJECTS).sort((a, b) => PROJECTS[a].i - PROJECTS[b].i);
const next = order[(order.indexOf(slug) + 1) % order.length];
const top = document.createElement('div');
top.className = 'lc-top';
top.innerHTML = topHTML();
document.body.prepend(top);
$$('body > header').forEach((h) => h.classList.add('lc-old-header'));
const sBtn = $('.lc-sound', top);
sound.onChange((on) => { root.classList.toggle('lc-sound-on', on); sBtn.setAttribute('aria-pressed', on); sBtn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); });
sBtn.addEventListener('click', () => sound.toggle());
sound.arm(); sound.wire(); sound.wireFocus();

/* leaving: back to the exact asteroid. If the visitor came from the field, history keeps their place; otherwise
   the homepage is told which body to return to. */
function exit(e) {
  if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button)) return;
  e?.preventDefault();
  try { if (P) sessionStorage.setItem('lunar:return', JSON.stringify({ i: P.i })); } catch { /* storage unavailable */ }
  sound.play('breath-out');
  let fromHome = false;
  try { const r = new URL(document.referrer); fromHome = r.origin === location.origin && /(^\/$|index\.html$)/.test(r.pathname); } catch { /* none */ }
  root.classList.add('lc-leaving');
  setTimeout(() => { if (fromHome && history.length > 1) history.back(); else location.href = 'index.html#work'; }, reduced ? 0 : 380);
}
$('[data-exit]', top).addEventListener('click', exit);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) exit(); });
addEventListener('pageshow', (e) => { if (e.persisted) root.classList.remove('lc-leaving'); });

/* ---------------- the arrival: name, field and the project's own screens */
if (P) {
  const main = $('main') || document.body;
  const h = document.createElement('section');
  h.className = 'lc-arrive'; h.dataset.kind = P.kind;
  h.setAttribute('aria-label', `${P.name}, ${P.field}`);
  h.innerHTML = heroHTML(P);
  main.prepend(h);
  const anchor = document.createElement('span'); anchor.id = 'lc-read'; anchor.className = 'lc-anchor';
  h.after(anchor);
  Promise.all($$('img', h).map((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = im.onerror = r; }))))
    .then(() => requestAnimationFrame(() => root.classList.add('lc-ready')));
  setTimeout(() => root.classList.add('lc-ready'), 2200);                 // never leave the arrival hidden
  $('.lc-begin', h).addEventListener('click', (e) => { e.preventDefault(); anchor.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); });

  /* depth: as the arrival scrolls away the screens separate a little, nearer ones faster */
  if (!reduced) {
    const shots = $$('.lc-shot', h), name = $('.lc-arrive-text', h);
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = scrollY, hh = h.offsetHeight;
        if (y > hh * 1.2) return;
        shots.forEach((s) => { s.style.translate = `0 ${(-y * +s.style.getPropertyValue('--depth')).toFixed(1)}px`; });
        name.style.translate = `0 ${(y * .18).toFixed(1)}px`; name.style.opacity = String(Math.max(0, 1 - y / (hh * .7)));
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
  }
}

/* ---------------- the cursor, as everywhere else in the world: the project's screens lean toward it, each by its
   own depth, and the project's light in the air follows; nothing moves that the visitor is trying to read */
if (P && !reduced && matchMedia('(pointer: fine)').matches) {
  const h = $('.lc-arrive');
  let mx = 0, my = 0, raf = 0;
  h.addEventListener('pointermove', (e) => {
    mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1;
    if (!raf) raf = requestAnimationFrame(() => { raf = 0; h.style.setProperty('--mx', mx.toFixed(3)); h.style.setProperty('--my', my.toFixed(3)); });
  }, { passive: true });
  h.addEventListener('pointerleave', () => { h.style.setProperty('--mx', 0); h.style.setProperty('--my', 0); });
}

/* ---------------- reading: images reveal through masks as they are reached */
const figs = $$('main figure, main .screen, main .walk-preview, main picture').filter((el) => !el.closest('.lc-arrive') && !el.closest('figure figure'));
const uniq = figs.filter((el) => !figs.some((o) => o !== el && o.contains(el)));
if ('IntersectionObserver' in window && !reduced) {
  uniq.forEach((el) => el.classList.add('lc-mask'));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('lc-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px', threshold: .08 });
  uniq.forEach((el) => io.observe(el));
  // headings settle in, line by line
  $$('main h2').forEach((el) => el.classList.add('lc-rise'));
  const io2 = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('lc-in'); io2.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.lc-rise').forEach((el) => io2.observe(el));
}

/* ---------------- the next project, as a quiet invitation at the end */
if (P && PROJECTS[next]) {
  const N = PROJECTS[next];
  const end = document.createElement('section');
  end.className = 'lc-next';
  end.innerHTML = `<a href="${next}-case-study.html"><span class="lc-k"><span>${N.num}</span> · Next · ${N.field}</span><span class="lc-next-name">${N.name}</span><span class="lc-next-img" aria-hidden="true"><img src="${N.shots[0]}" alt="" loading="lazy" decoding="async"></span></a>
    <a class="lc-next-back" href="index.html#work" data-exit>Back to the field</a>`;
  ($('main') || document.body).append(end);
  $('[data-exit]', end).addEventListener('click', exit);
}
