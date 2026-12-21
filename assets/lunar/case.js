/* The case studies, inside the same world.
   Loaded last on every case-study page. It does not replace a project's content: it gives each page the
   homepage's top bar, sound, type and palette, and opens it with an arrival built from the project's own
   art-directed screens, the same composition the visitor saw beside its asteroid. Where the browser supports
   cross-document view transitions, that composition and the project's name carry across from the homepage.
   Images then reveal through masks as they are reached, with a little depth between layers. No 3D here: the
   world is unloaded while reading and rebuilt, at the same asteroid, on the way back. */
import { sound } from './audio.js?v=341';
import { music, mountMusic } from './music.js?v=341';

import { PROJECTS, ACC, topHTML, heroHTML } from './case-hero.js?v=341';
const root = document.documentElement;
const slug = location.pathname.split('/').pop().replace('-case-study.html', '');
const P = PROJECTS[slug];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
root.classList.add('lc');
if (P) root.style.setProperty('--lc-acc', ACC[slug] || '#d9b48a');
// arriving through the asteroid: the opening is already composed on screen, so it appears in place, not again
let dived = false;
try { dived = sessionStorage.getItem('lunar:dive') === slug; sessionStorage.removeItem('lunar:dive'); } catch { /* storage unavailable */ }
if (dived) root.classList.add('lc-dived', 'lc-ready');

/* ---------------- the space: inside the asteroid the visitor flew into. On arrival through the rock the light is
   already up, as it was at the end of the dive; arriving any other way, it rises out of the dark. Scrolling carries
   the lamp deeper along the passage, the cursor turns it. */
let rock = null;
if (P) {
  const cv = document.createElement('canvas');
  cv.className = 'lc-strata'; cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  import('./strata.js?v=341').then(({ createStrata, seedOf }) => {
    rock = createStrata(cv, { acc: ACC[slug] || '#d9b48a', seed: seedOf(slug) });
    if (!rock) { cv.remove(); return; }
    root.classList.add('lc-rock');
    const depth = () => scrollY / innerHeight * 1.7;
    const read = () => 1 - .3 * Math.min(1, Math.max(0, scrollY / innerHeight - .4));      // a little dimmer for reading
    rock.set({ z: depth(), now: true, light: dived || reduced ? read() : 0 });
    rock.start();
    if (!dived && !reduced) {
      const t0 = performance.now();
      const rise = (now) => { const k = Math.min(1, (now - t0) / 1600); rock.set({ light: read() * k * k * (3 - 2 * k) }); if (k < 1) requestAnimationFrame(rise); };
      requestAnimationFrame(rise);
    }
    addEventListener('scroll', () => rock.set({ z: depth(), light: Math.min(rock.light, read()) > 0 ? read() : rock.light }), { passive: true });
    if (!reduced && matchMedia('(pointer: fine)').matches) {
      addEventListener('pointermove', (e) => rock.set({ lx: e.clientX / innerWidth * 2 - 1, ly: -(e.clientY / innerHeight * 2 - 1) }), { passive: true });
    }
  });
}

/* ---------------- the top bar: the same as the homepage, with one consistent way back */
const order = Object.keys(PROJECTS).sort((a, b) => PROJECTS[a].i - PROJECTS[b].i);
const next = order[(order.indexOf(slug) + 1) % order.length];
const top = document.createElement('div');
top.className = 'lc-top';
top.innerHTML = topHTML();
document.body.prepend(top);
$$('body > header').forEach((h) => h.classList.add('lc-old-header'));
const sBtn = $('.lc-sound', top);
// the preference (on/off) and the state (playing, or waiting for the browser's first-gesture permission) are separate
sound.onChange((on) => { root.classList.toggle('lc-sound-on', on); root.classList.toggle('lc-sound-wait', sound.waiting); sBtn.setAttribute('aria-pressed', on); sBtn.setAttribute('aria-label', !on ? 'Sound off' : sound.waiting ? 'Sound on: starts with your first click, tap or key' : 'Sound on'); });
sBtn.addEventListener('click', () => sound.toggle());
// the soundtrack: its own control beside the sound button; allowing the site's sound brings the music in too
mountMusic(sBtn, (n) => sound.play(n, { x: innerWidth * .9 }));
sound.onChange((on) => { if (on) music.consent(); });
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
  // the page fades to dark; the homepage is told whether the visitor left from the opening (which it then brings
  // up out of the dark and closes into the rock) or from further down (where it begins in the dark)
  try { sessionStorage.setItem('lunar:from', scrollY < innerHeight * .4 ? 'opening' : 'deep'); } catch { /* storage unavailable */ }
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

/* ---------------- reading, all the way down: the exhibition continues past the opening.
   Every image is hung in the space: it comes forward out of the rock's depth as it is reached, settles flat while it
   is read, and leans back a little as it goes; the cursor turns it and lays a sheen across it. Every section heading
   is introduced by a hairline of the project's light. Pages that build their content late are picked up as it
   arrives. Text is never moved while it can be read. */
const deep = !reduced && CSS.supports?.('animation-timeline: view()');
const fine = matchMedia('(pointer: fine)').matches;
const io = 'IntersectionObserver' in window && !reduced
  ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('lc-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0 })
  : null;
const seen = new WeakSet();
function hang() {
  const figs = $$('main figure, main .screen, main .walk-preview, main picture, main > section img, main .card img, main [class*="gallery"] img, main [class*="mock"] img, body > section img')
    .filter((el) => !el.closest('.lc-arrive, .lc-next, .lc-top, .lc-mask, #product-show, #project-lab, dialog') && !seen.has(el));   // the walkthrough positions its own images
  const uniq = figs.filter((el) => !figs.some((o) => o !== el && o.contains(el)));
  uniq.forEach((el) => {
    seen.add(el);
    const r = el.getBoundingClientRect();
    if (r.width && r.width < 160) return;                                    // icons and logos stay as they are
    el.classList.add('lc-mask');
    if (deep) el.classList.add('lc-hung');
    if (io) io.observe(el); else el.classList.add('lc-in');
  });
  $$('main h2, body > section h2').filter((el) => !el.closest('.lc-arrive, .lc-next') && !seen.has(el)).forEach((el) => {
    seen.add(el);
    el.classList.add('lc-rise');
    if (!el.previousElementSibling?.classList.contains('lc-thread')) el.insertAdjacentHTML('beforebegin', '<span class="lc-thread" aria-hidden="true"></span>');
    if (io) { io.observe(el); io.observe(el.previousElementSibling); } else el.classList.add('lc-in');
  });
}
hang();
addEventListener('load', hang);
setTimeout(hang, 1500);
new MutationObserver(() => { clearTimeout(hang.t); hang.t = setTimeout(hang, 200); }).observe(document.body, { childList: true, subtree: true });

// the cursor over a hung image: it turns toward the pointer and the light slides across it
if (!reduced && fine) {
  let cur = null, raf = 0, ex = 0, ey = 0;
  const apply = () => { raf = 0; if (cur) { const r = cur.getBoundingClientRect();
    cur.style.setProperty('--tx', ((ex - r.left) / r.width * 2 - 1).toFixed(3)); cur.style.setProperty('--ty', ((ey - r.top) / r.height * 2 - 1).toFixed(3)); } };
  addEventListener('pointermove', (e) => {
    ex = e.clientX; ey = e.clientY;
    const t = e.target.closest?.('.lc-mask');
    if (t !== cur) { cur?.classList.toggle('lc-near', false); cur = t && t.getBoundingClientRect().width > 240 ? t : null; cur?.classList.toggle('lc-near', true); }
    if (cur && !raf) raf = requestAnimationFrame(apply);
  }, { passive: true });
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
