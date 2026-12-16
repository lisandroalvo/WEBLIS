/* The journey: one scroll, one camera, one world.
   Native scrolling is the narrative control. The page is a tall track of chapters (where the camera rests and
   the words appear) and flights between them; scroll position becomes the journey's position j (0..1), the
   camera follows it on a spring, and the world (journey.js, world.js) turns j into a shot.
   Each chapter has its own touch:
     Surface  the regolith answers the cursor (furrow, berms, pebbles, dust); dragging the sky turns the view
     Work     the ten bodies are the work: hover names one, choose it and the camera comes close
     About    the pointer moves the light across the visor
     Reach    Trusted by, Reviews, Education and the Channel hang in open sky round the installation (reach.js)
     Lab      a sample pod hangs on a real spring; drag it, release it, tune it, copy it as CSS
     Contact  the dish follows the pointer; every channel transmits
   The nav jumps between chapters (a short flight for neighbours, a cut for anything further); "Skip flights"
   and reduced motion replace every flight with a cut. Without WebGL the same markup is a plain page. */
import { sound } from './audio.js?v=314';
import { music, mountMusic } from './music.js?v=314';
import { SEGMENTS, SEG, CHAPTERS, locate } from '../env/journey.js?v=314';
import { createReach } from './reach.js?v=314';
import { createDeepUI } from './deep-ui.js?v=314';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const q = new URLSearchParams(location.search);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const inOut = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
if ('scrollRestoration' in history) history.scrollRestoration = 'manual';

/* ------------------------------------------------------------ sound */
const sBtn = $('.l-sound');
// the preference (on/off) and the state (playing, or waiting for the browser's first-gesture permission) are separate
sound.onChange((on) => { root.classList.toggle('l-sound-on', on); root.classList.toggle('l-sound-wait', sound.waiting); sBtn.setAttribute('aria-pressed', on); sBtn.setAttribute('aria-label', !on ? 'Sound off' : sound.waiting ? 'Sound on: starts with your first click, tap or key' : 'Sound on'); });
sBtn.addEventListener('click', () => sound.toggle());
// the soundtrack: its own control beside the sound button; allowing the site's sound brings the music in too
mountMusic(sBtn, (n) => sound.play(n, { x: innerWidth * .9 }));
sound.onChange((on) => { if (on) music.consent(); });
sound.arm(); sound.wire(); sound.wireFocus();

/* ------------------------------------------------------------ projects */
const links = $$('.l-list a');
const projects = links.map((a) => ({ href: a.getAttribute('href'), plate: a.dataset.plate, shots: a.dataset.shots.split(','), field: a.dataset.field, name: $('.l-name', a).textContent, num: $('.l-num', a).textContent }));
/* each project's preview is art-directed to its medium: phones fan out, a desktop carries its phone, pages stack */
function plate(el, p) {
  el.className = el.className.replace(/\bis-\w+/g, '').trim();
  el.dataset.kind = p.plate;
  el.innerHTML = p.shots.map((s, i) => `<span class="l-shot l-shot-${i + 1}"><img src="${s}" alt="" decoding="async"></span>`).join('');
  return Promise.all(p.shots.map(loadImg)).then(() => el.classList.add('is-ready'));
}
links.forEach((a, i) => a.parentElement.style.setProperty('--i', i));

/* ------------------------------------------------------------ the world */
let world = null;
const canvas = $('.l-canvas');
const plainOn = (() => { try { return sessionStorage.getItem('bti:nogl') === '1'; } catch { return false; } })();
const webgl = (() => { try { return !q.has('nogl') && !plainOn && !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
// when the 3D cannot carry on (the GPU drops it, or it stays far too slow), the visit continues on the plain page
function goPlain(why) {
  try { sessionStorage.setItem('bti:nogl', '1'); } catch { /* storage off: the query alone */ }
  console.warn('[world] plain page:', why);
  const u = new URL(location.href); u.searchParams.set('nogl', '1'); location.replace(u.href);
}
if (webgl) {
  try {
    const { createWorld } = await import('../env/world.js?v=314');
    world = await createWorld(canvas, { capture: q.has('capture'), still: reduced });
  } catch (e) { console.warn('[world]', e); world = null; }
}
if (!world) root.classList.add('l-nogl');
else {
  let lostT = 0;
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); lostT = setTimeout(() => goPlain('context lost'), 2000); });
  canvas.addEventListener('webglcontextrestored', () => { clearTimeout(lostT); location.reload(); });
}
const reach = world ? createReach({ world, sound, root, fine, reduced }) : null;
const deepUI = world ? createDeepUI({ world, sound, fine, reduced }) : null;
setTimeout(() => root.classList.add('l-ready'), 60);
const st = world?.state;

/* a small tween engine; everything that moves goes through the frame loop */
const tweens = new Set();
function tween(obj, key, to, dur, ease = (t) => t) {
  for (const t of tweens) if (t.obj === obj && t.key === key) { tweens.delete(t); t.done(); }
  if (reduced || dur <= 0) { obj[key] = to; return Promise.resolve(); }
  return new Promise((done) => tweens.add({ obj, key, from: obj[key], to, dur, ease, t0: performance.now(), done }));
}

/* ------------------------------------------------------------ the track */
const ORDER = CHAPTERS.map((c) => c.chapter);                       // home, work, about, lab, contact
const ANCHOR = { home: 0, work: .3, about: .3, earth: .3, trusted: .3, reviews: .25, education: .12, channel: .3, lab: .3, contact: .25 };   // where in its stretch each chapter is "arrived"
const els = $$('.l-track [data-seg]');
let skip = reduced || localStorage.getItem('lunar:skip') === '1';
let tops = [], maxY = 0;
function layout() {
  if (!world) return;
  for (const el of els) { const s = SEG[el.dataset.seg]; el.style.height = `${skip && !s.dwell ? 22 : s.len}svh`; }
  measure();
}
function measure() {
  tops = els.map((el) => { const r = el.getBoundingClientRect(); return { s: SEG[el.dataset.seg], top: r.top + scrollY, h: r.height }; });
  maxY = Math.max(0, root.scrollHeight - innerHeight);
}
function jAt(y) {
  for (const t of tops) if (y < t.top + t.h) return t.s.j0 + (t.s.j1 - t.s.j0) * clamp((y - t.top) / t.h, 0, 1);
  return 1;
}
function yFor(ch) { const t = tops.find((x) => x.s.id === ch); return t ? Math.min(maxY, Math.round(t.top + ANCHOR[ch] * t.h)) : 0; }
const dwellAt = (j) => { const { seg } = locate(j); return seg.dwell ? seg : null; };
function nearestDwell(j) {
  let best = CHAPTERS[0], bd = 1e9;
  for (const s of CHAPTERS) { const d = j < s.j0 ? s.j0 - j : j > s.j1 ? j - s.j1 : 0; if (d < bd) { bd = d; best = s; } }
  return best;
}

/* what each place needs loaded before the camera can show it */
function need(j) {
  if (!world) return Promise.resolve();
  const p = [];
  if (j > SEG.beyond.j0 + (SEG.beyond.j1 - SEG.beyond.j0) * .3) p.push(world.ensure('astro'));
  if (j > SEG.beyond.j0 + (SEG.beyond.j1 - SEG.beyond.j0) * .3) p.push(world.ensure('station'), world.ensure('relay'));
  if (j > SEG.about.j1) p.push(world.earth.load());
  return Promise.race([Promise.all(p).catch((e) => console.warn('[place]', e)), wait(9000)]);
}
function prefetch(j) {
  if (!world) return;
  if (j > SEG.depart.j0 + .01) world.ensure('astro');
  if (j > SEG.work.j0) { world.ensure('station'); world.ensure('relay'); }
  if (j > SEG.approach.j0) world.earth.load();
}

/* the camera's position on the journey follows the scroll on a spring; jumps are cut behind a veil */
let jv = 0, cutting = false, scrollAnim = null;
async function cutTo(y, j = null) {
  if (cutting) return;
  cutting = true; scrollAnim = null;
  root.classList.add('l-veil-on');
  sound.play('breath-out');
  await wait(reduced ? 40 : 420);
  scrollTo(0, y);
  st.j = j ?? jAt(y); jv = 0;
  await need(st.j);
  await wait(140);
  root.classList.remove('l-veil-on');
  cutting = false;
}
function autoScroll(y) {
  const d = Math.abs(y - scrollY) / innerHeight;
  return new Promise((done) => { scrollAnim = { from: scrollY, to: y, t0: performance.now(), dur: clamp(d * 650, 1100, 4200), done }; });
}
const stopAuto = () => { if (scrollAnim) { const d = scrollAnim.done; scrollAnim = null; d(); } };
addEventListener('wheel', stopAuto, { passive: true });
addEventListener('touchstart', stopAuto, { passive: true });
addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) stopAuto(); });

let current = 'home';
function goTo(ch, { push = true, cut = false } = {}) {
  if (!world) { document.getElementById(ch)?.scrollIntoView(); return Promise.resolve(); }
  if (push) history.pushState({ ch }, '', ch === 'home' ? location.pathname + location.search : `#${ch}`);
  const y = yFor(ch), from = ORDER.indexOf(dwellAt(st.j)?.chapter ?? nearestDwell(st.j).chapter), to = ORDER.indexOf(ch);
  if (cut || skip || reduced || Math.abs(to - from) > 1) return cutTo(y);
  return autoScroll(y);
}
$$('[data-go]').forEach((a) => a.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  if (chosen >= 0) unselect(true);
  setIndex(false, { quiet: true });
  goTo(a.dataset.go, { cut: a.hasAttribute('data-jump') });
}));
addEventListener('popstate', () => {
  const ch = location.hash.slice(1);
  goTo(ORDER.includes(ch) ? ch : 'home', { push: false, cut: true });
});

/* skip flights */
const skipBtn = $('.l-skip');
skipBtn.setAttribute('aria-pressed', skip);
skipBtn.addEventListener('click', () => {
  if (reduced) return;
  const ch = current;
  skip = !skip; skipBtn.setAttribute('aria-pressed', skip);
  try { localStorage.setItem('lunar:skip', skip ? '1' : '0'); } catch { /* private mode */ }
  layout(); scrollTo(0, yFor(ch)); st.j = jAt(scrollY); jv = 0;
});

/* ------------------------------------------------------------ pointer */
const P = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, t: 0, in: false, down: false, kind: null, moved: 0, touch: false };
const look = { vy: 0, vp: 0 };            // camera turn velocities (inertia)
let ground = null, groundT = 0, holdT = 0;
let hover = -1, shown = -1, selecting = false, chosen = -1, indexOpen = false, focusIdx = -1, seg = SEGMENTS[0];

function stroke(a, b, v, pressed, x) {
  const s = sstep(.15, 7, v);
  const r = pressed ? .17 + .07 * s : .055 + .13 * s;
  const depth = pressed ? .045 + .025 * s : .008 + .032 * s;
  world.sand.stroke([a.x, a.z], [b.x, b.z], r, depth, pressed ? .8 : .65);
  world.pebbles.sweep([a.x, a.z], [b.x, b.z], r * 1.4, v);
  const dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz) || 1;
  if (v > 1 || (pressed && v > .4)) world.dust.kick(b.x, b.z, dx / l, dz / l, Math.min(1.3, .25 + v / 6), Math.round(Math.min(20, 1 + v * (pressed ? 2.2 : 1.5))));
  sound.sand(Math.min(1, v / 6) * (pressed ? 1.3 : 1), x, l);
  if (!root.classList.contains('l-touched')) root.classList.add('l-touched');
}
function onGround(x, y, pressed) {
  const now = performance.now();
  const g = world.groundAt(x, y, 45);
  root.classList.toggle('l-over-sky', !g);
  if (!g) { ground = null; return null; }
  if (ground && now - groundT < 140) {
    const d = Math.hypot(g.p.x - ground.x, g.p.z - ground.z), v = d / Math.max(.008, (now - groundT) / 1000);
    if (d > .003 && d < 3) stroke(ground, g.p, v, pressed, x);
  }
  ground = g.p; groundT = now;
  return g;
}
let gravK = 0, globeV = 0;
const onPlain = () => seg.id === 'home' && st.k < .02;
const inWork = () => seg.id === 'work';
function nearPod(x, y) {
  const w = world.podWorld(); if (!w) return false;
  const s = world.project(w);
  return !s.behind && Math.hypot(s.x - x, s.y - y) < Math.max(56, innerWidth * .045);
}

if (world) {
  const surface = $('.l-surface');
  surface.addEventListener('pointermove', (e) => {
    const now = performance.now(), dt = Math.max(.008, (now - P.t) / 1000);
    P.vx = (e.clientX - P.x) / dt; P.vy = (e.clientY - P.y) / dt; P.x = e.clientX; P.y = e.clientY; P.t = now; P.in = true;
    if (P.down) {
      const dx = e.movementX || 0, dy = e.movementY || 0; P.moved += Math.abs(dx) + Math.abs(dy);
      if (P.kind === 'body' && P.moved > 8) P.kind = 'orbit';
      if (P.kind === 'look' || P.kind === 'orbit') {
        root.classList.add('l-dragging');
        const kx = (P.kind === 'orbit' ? 1.1 : .7) / innerWidth, ky = (P.kind === 'orbit' ? .5 : .25) / innerHeight;
        look.vy = -dx * kx; look.vp = dy * ky;
        if (P.kind === 'orbit') { st.oyaw += look.vy; st.opitch += look.vp; } else { st.syaw += look.vy; st.spitch += look.vp; }
      }
      if (P.kind === 'pod') world.dragPod(e.clientX, e.clientY);
      if (P.kind === 'globe' && P.moved > 3) { root.classList.add('l-dragging'); const dl = -dx * .16; world.earth.nudge(dl, dy * .1); globeV = globeV * .6 + (dl / dt) * .4; }
    }
    if (seg.id === 'lab' && !P.down) root.classList.toggle('l-over-pod', nearPod(e.clientX, e.clientY));
    if (seg.id === 'about' && !P.down) astroHover(e.clientX, e.clientY);
    if (selecting || indexOpen) return;
    if (onPlain() && (!P.down || P.kind === 'sand')) onGround(e.clientX, e.clientY, P.down);
  }, { passive: true });
  surface.addEventListener('pointerleave', () => { P.in = false; ground = null; root.classList.remove('l-over-astro'); if (!dcHold) setDc(false); });
  surface.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    if (indexOpen) { setIndex(false); return; }
    if (selecting) return;
    P.down = true; P.moved = 0; P.x = e.clientX; P.y = e.clientY; P.t = performance.now(); P.touch = e.pointerType !== 'mouse'; P.in = true; P.kind = null;
    look.vy = look.vp = 0;
    if (inWork()) {
      if (chosen >= 0) { P.kind = 'unselect'; return; }
      updateHover(true);
      P.kind = hover >= 0 ? 'body' : 'orbit';
    } else if (onPlain()) {
      ground = null; holdT = 0;
      const g = onGround(e.clientX, e.clientY, true);
      P.kind = g ? 'sand' : 'look';
      if (g) sound.play('crunch', { x: e.clientX });
    } else if (seg.id === 'lab' && nearPod(e.clientX, e.clientY)) {
      P.kind = 'pod'; world.dragPod(e.clientX, e.clientY); root.classList.add('l-dragging');
      sound.play('press', { x: e.clientX });
    } else if (seg.id === 'earth' && !e.target.closest('.l-pin')) { P.kind = 'globe'; globeV = 0; }
    else if (seg.id === 'contact') P.kind = 'tx';
    else if (seg.id === 'about' && overAstro(e.clientX, e.clientY)) P.kind = 'astro';
    if (P.kind && P.kind !== 'tx' && !P.touch) surface.setPointerCapture(e.pointerId);
  });
  const up = (e) => {
    if (!P.down) return;
    P.down = false; root.classList.remove('l-dragging');
    if (P.kind === 'body' && P.moved <= 8) {
      // on touch, the first tap names a body; a second tap on the same body approaches it
      if (P.touch && shown !== hover) showLabel(hover);
      else go(hover);
    }
    if (P.kind === 'unselect' && P.moved <= 8 && e.type === 'pointerup') unselect();
    if (P.kind === 'pod') { world.releasePod(); sound.play('release', { x: P.x }); }
    if (P.kind === 'tx' && P.moved <= 8 && e.type === 'pointerup') transmit(P.x);
    if (P.kind === 'astro' && P.moved <= 8 && e.type === 'pointerup') astroTap();
    if (P.touch && P.kind !== 'body') P.in = false;
    P.kind = null; ground = null;
  };
  surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
  addEventListener('keydown', (e) => {
    if (e.target.closest?.('input, textarea')) return;
    if (e.key === 'Escape') { if (indexOpen) setIndex(false); else if (chosen >= 0) unselect(); else if (orgSel) chooseCity(null); else if (meet.open) setMeet(false); else if (dcOn) { dcHold = false; setDc(false); } else if (vizLock >= 0) { vizLock = vizHover = -1; vizApply(); } }
  });
}

/* ------------------------------------------------------------ work: hover and labels */
const label = $('.l-label'), lfig = $('.l-label-img'), status = $('.l-status');
const imgCache = new Map();
const loadImg = (src) => { if (!imgCache.has(src)) imgCache.set(src, new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(true); im.onerror = () => res(false); im.src = src; })); return imgCache.get(src); };
function showLabel(i) {
  if (i === shown) return;
  shown = i;
  root.classList.toggle('l-labelled', i >= 0 && !!world);
  if (i < 0 || !world) { label.classList.remove('is-on'); return; }
  const p = projects[i];
  $('.l-label-num', label).textContent = p.num;
  $('.l-label-name', label).textContent = p.name;
  $('.l-label-field', label).textContent = p.field;
  $('.l-label-cta', label).textContent = P.touch ? 'Tap again to approach' : 'Select to approach';
  label.classList.remove('is-on'); void label.offsetWidth;
  plate(lfig, p).then(() => { if (shown === i) label.classList.add('is-on'); });
  setTimeout(() => { if (shown === i) label.classList.add('is-on'); }, 260);
  const s = world.bodyScreen(i);
  sound.play('body', { x: s.x, i, size: world.field.bodies[i].size, dist: s.z });
  status.textContent = `${p.num} ${p.name}, ${p.field}`;
  placeLabel();
}
const narrowQ = matchMedia('(max-width: 760px)');
function placeLabel() {
  if (shown < 0 || !world || narrowQ.matches) return;
  const s = world.bodyScreen(shown), w = label.offsetWidth, h = label.offsetHeight;
  const left = s.x + s.r + 40 + w > innerWidth - 24;
  label.classList.toggle('is-left', left);
  const x = left ? s.x - s.r - 34 - w : s.x + s.r + 34;
  const y = clamp(s.y - 46, 90, innerHeight - h - 90);
  label.style.setProperty('--lx', `${Math.round(clamp(x, 16, innerWidth - w - 16))}px`);
  label.style.setProperty('--ly', `${Math.round(y)}px`);
}
function updateHover(force) {
  if (!world || selecting || indexOpen) return;
  if (!inWork() || chosen >= 0 || !P.in || (P.down && P.kind !== 'body' && !force)) { setHover(-1); return; }
  const hits = world.bodiesAt(P.x, P.y);
  const h = hits.find((b) => b.d < Math.max(4, b.r * .05) && b.r > 9);
  setHover(h ? h.i : -1);
}
function setHover(i) {
  if (i === hover) return;
  hover = i;
  root.classList.toggle('l-over-body', i >= 0);
  if (i >= 0) { showLabel(i); ground = null; }
  else if (!P.touch) showLabel(focusIdx);
}

/* the plain index */
const idx = $('.l-index'), selBtn = $('.l-selected');
function setIndex(open, { quiet = false } = {}) {
  if (!world || open === indexOpen) return;
  indexOpen = open; root.classList.toggle('l-index-open', open); selBtn.setAttribute('aria-expanded', open);
  idx.inert = !open;
  if (!quiet) sound.play(open ? 'breath-in' : 'breath-out');
  if (open) { setHover(-1); setTimeout(() => links[0].focus({ preventScroll: true }), 300); }
  else { focusIdx = -1; if (hover < 0) showLabel(-1); }
}
if (world) idx.inert = true;
selBtn.addEventListener('click', () => setIndex(!indexOpen));
$('.l-index-close').addEventListener('click', () => setIndex(false));
$('.l-skiplink').addEventListener('click', (e) => { if (!world) return; e.preventDefault(); setIndex(true); });
links.forEach((a, i) => {
  const on = () => { if (!world || !inWork()) return; focusIdx = i; showLabel(i); };
  a.addEventListener('pointerenter', on); a.addEventListener('focus', on);
  a.addEventListener('pointerleave', () => { focusIdx = -1; });
  a.addEventListener('click', async (e) => {
    if (!world || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    setIndex(false, { quiet: true });
    if (!inWork()) await goTo('work', { cut: true });
    go(i);
  });
});

/* choosing a project: the camera comes close, the others make way, and the case study is one clear step away */
const arrive = $('.l-arrive'), aFig = $('.l-arrive-img'), aOpen = $('.l-arrive .l-btn-main');
const RET = 'lunar:return';
async function go(i) {
  if (selecting || i < 0) return;
  const p = projects[i];
  if (!world) { location.href = p.href; return; }
  selecting = true;
  showLabel(-1); setHover(-1);
  st.sel = i; look.vy = look.vp = 0;
  $('.l-arrive-num').textContent = p.num; $('#l-arrive-name').textContent = p.name; $('.l-arrive-field').textContent = p.field;
  aOpen.href = p.href; aFig.setAttribute('aria-label', `${p.name}: interface preview`);
  plate(aFig, p);
  sound.play('select', { x: world.bodyScreen(i).x });
  arrive.hidden = false;
  setTimeout(() => { if (st.sel === i) root.classList.add('l-arrived'); }, reduced ? 0 : 1100);
  await tween(st, 'approach', 1, 2.1, inOut);
  chosen = i; selecting = false;
  status.textContent = `${p.name}. Open case study, or go back to the field.`;
  aOpen.focus({ preventScroll: true });
}
function unselect(quick = false) {
  if (chosen < 0 && !selecting) return;
  const i = chosen >= 0 ? chosen : st.sel;
  chosen = -1; selecting = false;
  root.classList.remove('l-arrived');
  setTimeout(() => { if (chosen < 0) arrive.hidden = true; }, 600);
  sound.play('breath-out');
  tween(st, 'approach', 0, quick ? .9 : 1.7, inOut).then(() => { if (chosen < 0) st.sel = -1; });
  focusIdx = i; setTimeout(() => { if (focusIdx === i) { focusIdx = -1; if (hover < 0) showLabel(-1); } }, 1600);
}
$('[data-unselect]').addEventListener('click', () => unselect());
/* the dive: the case study is entered through the asteroid itself */
let heroMod = null, diveEl = null, diveRock = null;
// the light inside the rock, eased from where it is to where it is going
const rockLight = (to, dur) => new Promise((res) => {
  if (!diveRock) return res();
  const from = diveRock.light, t0 = performance.now();
  const f = (now) => { const k = Math.min(1, (now - t0) / (dur * 1000)); diveRock.set({ light: from + (to - from) * k * k * (3 - 2 * k) }); if (k < 1) requestAnimationFrame(f); else res(); };
  requestAnimationFrame(f);
});
const loadHero = () => heroMod || (heroMod = Promise.all([
  import('./case-hero.js?v=314'), import('./strata.js?v=314'),
  new Promise((res) => {
    if ($('link[data-case-css]')) return res();
    const l = Object.assign(document.createElement('link'), { rel: 'stylesheet', href: 'assets/lunar/case.css?v=314' });
    l.dataset.caseCss = ''; l.onload = l.onerror = res; document.head.append(l);
  }),
]).then(([m, S]) => ({ ...m, S })));
async function prepareDive(i) {
  const M = await loadHero(), slug = M.slugOf(projects[i].href), P = M.PROJECTS[slug];
  if (!P) return null;
  if (!diveEl) { diveEl = document.createElement('div'); diveEl.className = 'l-dive'; diveEl.setAttribute('aria-hidden', 'true'); document.body.append(diveEl); }
  if (diveEl.dataset.slug !== slug) {
    diveEl.dataset.slug = slug;
    diveEl.innerHTML = `<canvas class="l-dive-rock"></canvas><div class="l-dive-in"><div class="lc-top">${M.topHTML()}</div><section class="lc-arrive" data-kind="${P.kind}">${M.heroHTML(P)}</section></div>`;
    diveEl.querySelectorAll('a, button').forEach((el) => { el.tabIndex = -1; });
    diveRock = M.S.createStrata(diveEl.querySelector('.l-dive-rock'), { acc: M.ACC[slug] || '#d9b48a', seed: M.S.seedOf(slug) });
    diveRock?.set({ z: 0, now: true, light: 0 });
  }
  const acc = M.ACC[slug] || '#d9b48a';
  diveEl.style.setProperty('--acc', acc); diveEl.style.setProperty('--dacc', acc);
  world?.accent(i, acc);
  if (!$(`link[rel=prefetch][href="${projects[i].href}"]`)) document.head.append(Object.assign(document.createElement('link'), { rel: 'prefetch', href: projects[i].href }));
  return slug;
}
aOpen.addEventListener('click', async (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  if (root.classList.contains('l-diving')) return;
  const i = chosen >= 0 ? chosen : st.sel;
  try { sessionStorage.setItem(RET, JSON.stringify({ i })); } catch { /* storage unavailable */ }
  if (reduced || !world) { root.classList.add('l-leaving', 'l-veil-on'); setTimeout(() => { location.href = aOpen.href; }, 300); return; }
  const slug = await prepareDive(i);
  if (!slug) { location.href = aOpen.href; return; }
  try { sessionStorage.setItem('lunar:dive', slug); } catch { /* storage unavailable */ }
  root.classList.add('l-diving');
  sound.play('descend');
  tween(st, 'dive', 1, 1.8, (t) => t);
  // into the rock, through its shell, into the dark; there the space inside takes over, its light comes up and the
  // project's opening emerges in it
  setTimeout(() => { diveRock?.set({ light: 0 }); diveRock?.start(); root.classList.add('l-dive-open'); }, 1650);
  setTimeout(() => { sound.play('reveal'); rockLight(1, 1.1); }, 2000);
  setTimeout(() => diveEl.querySelector('.lc-arrive').classList.add('is-ready'), 2150);
  setTimeout(() => { location.href = aOpen.href; }, 3550);
});
/* and back out: from inside the rock, the opening closes into it and the view withdraws to where it was */
async function surface(i) {
  if (!world || reduced) return false;
  const slug = await prepareDive(i);
  if (!slug) return false;
  // back the way the visitor came: the space inside dims to dark, and from the dark the view withdraws through
  // the rock and out of its surface to where it was
  st.sel = i; st.approach = 1; st.dive = 1;
  diveEl.querySelector('.lc-arrive').classList.add('is-ready');
  diveRock?.set({ light: 1 }); diveRock?.start();
  diveEl.classList.add('is-cut'); root.classList.add('l-diving', 'l-dive-open');
  requestAnimationFrame(() => requestAnimationFrame(async () => {
    diveEl.classList.remove('is-cut');
    diveEl.querySelector('.lc-arrive').classList.remove('is-ready');
    await rockLight(0, .7);
    root.classList.remove('l-dive-open');
    setTimeout(() => diveRock?.stop(), 400);
    setTimeout(() => root.classList.remove('l-diving'), 1200);
    tween(st, 'dive', 0, 2, inOut);
  }));
  return true;
}
addEventListener('pageshow', (e) => {
  if (!e.persisted || !root.classList.contains('l-diving')) return;
  const i = st.sel;
  root.classList.remove('l-diving', 'l-dive-open');
  if (i >= 0) surface(i);
});

/* ------------------------------------------------------------ lab: the spring */
const kIn = $('#l-k'), dIn = $('#l-d'), sOut = $('.l-spring-out');
let springApplied = false;
function applySpring() {
  $('output[for="l-k"]').textContent = kIn.value; $('output[for="l-d"]').textContent = dIn.value;
  $$('.l-spring-presets button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.k === kIn.value && b.dataset.d === dIn.value));
  const S = world?.places.station; if (!S) return;
  S.spring.k = +kIn.value; S.spring.d = +dIn.value; springApplied = true;
}
kIn.addEventListener('input', applySpring); dIn.addEventListener('input', applySpring);
$$('.l-spring-presets button').forEach((b) => b.addEventListener('click', () => { kIn.value = b.dataset.k; dIn.value = b.dataset.d; applySpring(); release(); }));
function release() {
  const S = world?.places.station; if (!S) return;
  S.spring.held = false; S.spring.vel.set(0, 0, 0);
  S.spring.pos.set(S.rest.x + 1.5, S.rest.y + 1.7, S.rest.z + .7);
  sound.play('release', { x: innerWidth * .6 });
}
$('[data-drop]').addEventListener('click', release);
/* the same spring, sampled as a CSS linear() easing (unit mass, from rest to target) */
function easing(k, d) {
  const dt = 1 / 600, xs = [];
  let x = 0, v = 0, t = 0;
  while (t < 4) { v += (k * (1 - x) - d * v) * dt; x += v * dt; t += dt; xs.push(x); if (t > .15 && Math.abs(1 - x) < .002 && Math.abs(v) < .02) break; }
  const n = 48, pts = [];
  for (let i = 0; i <= n; i++) pts.push(+xs[Math.min(xs.length - 1, Math.round(i / n * (xs.length - 1)))].toFixed(3));
  pts[0] = 0; pts[n] = 1;
  return { css: `linear(${pts.join(', ')})`, ms: Math.round(t * 1000) };
}
$('[data-copy-easing]').addEventListener('click', async () => {
  const e = easing(+kIn.value, +dIn.value), text = `transition-timing-function: ${e.css};\ntransition-duration: ${e.ms}ms;`;
  let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch { /* no clipboard */ }
  sOut.textContent = `${ok ? 'Copied' : 'Your easing'} · ${e.ms} ms · ${e.css.slice(0, 64)}…`;
  sound.play('tap');
});


/* ------------------------------------------------------------ lab: tabs, and the tools behind the work */
const tabs = $$('.l-tabs [role="tab"]');
function showTab(t, focus = false) {
  tabs.forEach((b) => { const on = b === t; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; $(`#${b.getAttribute('aria-controls')}`).hidden = !on; });
  if (focus) t.focus();
  $('.l-p-lab').scrollTop = 0;
  sound.play('press', { x: innerWidth * .25 });
}
tabs.forEach((t, i) => {
  t.addEventListener('click', () => showTab(t));
  t.addEventListener('keydown', (e) => {
    const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (!d) return;
    e.preventDefault(); showTab(tabs[(i + d + tabs.length) % tabs.length], true);
  });
});
const say = $('.l-tool-say'), sayK = $('.l-tool-k', say), sayD = $('.l-tool-d', say), sayO = $('.l-tool-o', say);
const sayDefault = [sayK.textContent, sayD.textContent];
let toolHeld = null;
const TOOL_GROUPS = ['Design and prototyping', 'Artificial intelligence', 'Engineering and development'];
function sayTool(b) {
  const t = b || toolHeld;
  say.classList.toggle('is-tool', !!t);
  if (!t) { sayK.textContent = sayDefault[0]; sayD.textContent = sayDefault[1]; sayO.textContent = ''; return; }
  sayK.textContent = `${$('.l-tool-n', t).textContent} · ${t.dataset.group}`;
  if (b) { const gi = TOOL_GROUPS.indexOf(t.dataset.group); world?.places.station?.signal(gi < 0 ? 3 : gi); }
  sayD.textContent = t.dataset.desc || '';
  sayO.textContent = t.dataset.out || '';
}
$$('[data-tool]').forEach((b) => {
  b.addEventListener('pointerenter', () => { sayTool(b); sound.play('tap', { x: b.getBoundingClientRect().left }); });
  b.addEventListener('pointerleave', () => sayTool(null));
  b.addEventListener('focus', () => sayTool(b)); b.addEventListener('blur', () => sayTool(null));
  b.addEventListener('click', () => {
    toolHeld = toolHeld === b ? null : b;
    $$('[data-tool]').forEach((x) => x.setAttribute('aria-pressed', x === toolHeld));
    sayTool(toolHeld); sound.play('press', { x: b.getBoundingClientRect().left });
  });
});

/* ------------------------------------------------------------ contact */
function transmit(x = innerWidth * .3) { world?.places.relay?.transmit(); sound.play('transmit', { x }); }
$$('[data-tx]').forEach((a) => { a.addEventListener('pointerenter', () => transmit()); a.addEventListener('focus', () => transmit()); });
$$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = 'Select it'; }
  transmit(); setTimeout(() => { b.textContent = 'Copy'; }, 1800);
}));


/* ------------------------------------------------------------ earth: the organizations, where they are */
// from the original portfolio's verified company list (assets/company-locations.js): place, industry, the basis
// for the location, and the case study where one exists. Nothing here is inferred.
const LOC = window.portfolioLocations;
const caseFor = (name) => projects.find((p) => p.name.toLowerCase() === name.toLowerCase());
const cities = [];
if (LOC) for (const c of LOC.companies) {
  const C = LOC.cities[c.city]; if (!C) continue;
  let g = cities.find((x) => x.id === c.city);
  if (!g) { g = { id: c.city, name: C[0], country: C[1], lon: C[2], lat: C[3], prec: C[4] || 'city', orgs: [] }; cities.push(g); }
  g.orgs.push({ ...c, work: caseFor(c.name) });
}
const pinsEl = $('.l-pins'), orgCard = $('.l-org'), orgList = $('.l-orgs');
const esc = (t) => String(t).replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));
const logoSrc = (o) => encodeURI(o.logo);
let orgSel = null, orgHover = null;
if (LOC) {
  $('[data-earth-count]').textContent = LOC.companies.length;
  $('[data-earth-countries]').textContent = new Set(cities.map((c) => c.country)).size;
  for (const g of cities) {
    g.pin = document.createElement('button');
    g.pin.type = 'button'; g.pin.className = 'l-pin'; g.pin.tabIndex = -1; g.pin.dataset.sound = 'marker'; g.pin.dataset.i = cities.indexOf(g); g.pin.dataset.soundClick = 'none';
    g.pin.innerHTML = `<i></i><span>${esc(g.name)}</span>`;
    g.pin.addEventListener('pointerenter', () => hoverCity(g));
    g.pin.addEventListener('pointerleave', () => hoverCity(null));
    g.pin.addEventListener('click', () => chooseCity(orgSel === g ? null : g));
    pinsEl.append(g.pin);
  }
  for (const c of LOC.companies) {
    const g = cities.find((x) => x.id === c.city); if (!g) continue;
    const li = document.createElement('li'), b = document.createElement('button');
    b.type = 'button'; b.innerHTML = `<span>${esc(c.name)}</span><small>${esc(g.name)}</small>`;
    b.addEventListener('click', () => chooseCity(orgSel === g ? null : g, c.name));
    b.addEventListener('pointerenter', () => hoverCity(g)); b.addEventListener('pointerleave', () => hoverCity(null));
    b.addEventListener('focus', () => hoverCity(g)); b.addEventListener('blur', () => hoverCity(null));
    li.append(b); orgList.append(li); (g.items ||= []).push(b);
  }
}
function showCity(g, lead) {
  if (!g) { orgCard.classList.remove('is-on'); orgCard.dataset.city = ''; return; }
  if (orgCard.dataset.city !== g.id + (lead || '')) {
    orgCard.dataset.city = g.id + (lead || '');
    const where = g.prec === 'city' ? 'city' : g.prec;
    const orgs = lead ? [...g.orgs].sort((a, b) => (b.name === lead) - (a.name === lead)) : g.orgs;
    orgCard.innerHTML = `<p class="l-org-place">${esc(g.name === g.country ? g.country : `${g.name} · ${g.country}`)}</p>` + orgs.map((o) => `
      <div class="l-org-one">
        <figure class="l-org-logo"><img src="${logoSrc(o)}" alt="${esc(o.name)} logo" decoding="async"></figure>
        <h3 class="l-org-name">${esc(o.name)}</h3>
        <p class="l-org-field">${esc(o.industry)}</p>
        <p class="l-org-basis">${esc(o.basis)} · approximate ${esc(where)} location${o.source ? ` · <a href="${esc(o.source)}" target="_blank" rel="noopener">source</a>` : ''}</p>
        ${o.work ? `<a class="l-org-work" href="${esc(o.work.href)}">Case study · ${esc(o.work.name)} <span aria-hidden="true">→</span></a>` : ''}
      </div>`).join('');
  }
  orgCard.hidden = false; void orgCard.offsetWidth; orgCard.classList.add('is-on');
  orgCard.classList.toggle('is-held', orgSel === g);
}
function hoverCity(g) {
  if (g === orgHover) return;
  orgHover = g;
  cities.forEach((c) => c.pin?.classList.toggle('is-hover', c === g));
  if (g && g !== orgSel) sound.play('marker', { x: g.sx ?? innerWidth / 2, i: cities.indexOf(g) });
  const lit = g || orgSel; world?.earth.light(lit ? lit.lat : null, lit?.lon);
  showCity(g || orgSel, g ? null : orgSel?.lead);
}
function chooseCity(g, lead = null) {
  orgSel = g; if (g) g.lead = lead;
  cities.forEach((c) => { c.pin?.classList.toggle('is-on', c === g); c.items?.forEach((b) => b.setAttribute('aria-pressed', c === g)); });
  root.classList.toggle('l-org-held', !!g);
  if (g) { world?.earth.focus(g.lat, g.lon); sound.play('toggle-on', { x: g.sx ?? innerWidth * .6, i: cities.indexOf(g) % 3 }); status.textContent = `${g.name}: ${g.orgs.map((o) => o.name).join(', ')}`; }
  else { world?.earth.focus(null); sound.play('toggle-off', { x: innerWidth * .6 }); }
  const lit = g || orgHover; world?.earth.light(lit ? lit.lat : null, lit?.lon);
  showCity(g || orgHover, lead);
}
const earthQ = matchMedia('(max-width: 760px)');
function placePins() {
  if (!world || !cities.length) return;
  const vis = sstep(.75, 1, span01('toEarth')) * (1 - sstep(0, .18, span01('toTrusted')));
  root.classList.toggle('l-pins-on', vis > .02);
  if (vis <= .02) { if (orgCard.classList.contains('is-on') && !orgSel) showCity(null); return; }
  for (const g of cities) {
    const s = world.earth.screen(g.lat, g.lon);
    g.sx = s.x; g.sy = s.y;
    const a = s.behind ? 0 : sstep(.05, .3, s.facing) * vis;
    g.pin.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0)`;
    g.pin.style.opacity = a.toFixed(3);
    g.pin.style.pointerEvents = a > .3 ? 'auto' : 'none';
  }
  const g = orgHover || orgSel;
  if (g && !earthQ.matches) {
    const w = orgCard.offsetWidth, h = orgCard.offsetHeight, left = g.sx + 30 + w > innerWidth - 24;
    orgCard.style.setProperty('--ox', `${Math.round(clamp(left ? g.sx - 30 - w : g.sx + 30, 16, innerWidth - w - 16))}px`);
    orgCard.style.setProperty('--oy', `${Math.round(clamp(g.sy - 36, 90, innerHeight - h - 40))}px`);
  }
}
const span01 = (id) => clamp((st.j - SEG[id].j0) / (SEG[id].j1 - SEG[id].j0), 0, 1);

/* ------------------------------------------------------------ the frame loop */
const panels = Object.fromEntries(ORDER.map((c) => [c, $(`.l-p-${c}`)]));
const hints = Object.fromEntries(ORDER.map((c) => [c, $(`.l-hints[data-for="${c}"]`)]));
const navLinks = $$('.l-nav [data-go]'), railItems = $$('.l-rail li'), railBar = $('.l-rail');
let shownCh = null;
function setChapter(ch) {
  if (ch === shownCh) return;
  if (!ch) sound.place(null);
  if (shownCh) { panels[shownCh]?.classList.remove('is-on'); hints[shownCh]?.classList.remove('is-on'); root.classList.remove(`l-on-${shownCh}`); }
  shownCh = ch;
  if (ch) {
    panels[ch]?.classList.add('is-on'); if (fine || ch === 'home') hints[ch]?.classList.add('is-on'); root.classList.add(`l-on-${ch}`);
    current = ch;
    sound.place({ about: 'suit', earth: 'suit', reviews: 'comms', channel: 'comms', lab: 'station', contact: 'comms' }[ch] || null);
    navLinks.forEach((a) => (a.dataset.go === ch ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    railItems.forEach((li) => li.classList.toggle('is-on', li.dataset.ch === ch));
    const want = ch === 'home' ? '' : `#${ch}`;
    if (location.hash !== want && !cutting) history.replaceState(history.state, '', want || location.pathname + location.search);
  }
}

let lastT = 0, qT = 0, lastSeg = 'home', qMs = 0, qUp = -1e9, qCap = 1, qBad = 0;
function loop(now) {
  requestAnimationFrame(loop);
  for (const w of tweens) {
    const k = Math.min(1, (now - w.t0) / (w.dur * 1000));
    w.obj[w.key] = w.from + (w.to - w.from) * w.ease(k);
    if (k >= 1) { tweens.delete(w); w.done(); }
  }
  if (!world || document.hidden) return;
  const dt = Math.min(.05, (now - (lastT || now)) / 1000); lastT = now;

  // the nav's short flights drive the scroll itself, so the scrollbar and the camera never disagree
  if (scrollAnim) {
    const k = Math.min(1, (now - scrollAnim.t0) / scrollAnim.dur);
    scrollTo(0, scrollAnim.from + (scrollAnim.to - scrollAnim.from) * inOut(k));
    if (k >= 1) stopAuto();
  }
  // scroll → journey position
  if (!cutting) {
    const jt = jAt(scrollY);
    if (skip) {
      const s = nearestDwell(jt), jj = clamp(jt, s.j0, s.j1 - 1e-6);
      if (dwellAt(st.j)?.id !== s.id) cutTo(scrollY, jj);
      else st.j = jj;
    } else if (Math.abs(jt - st.j) > .22) cutTo(scrollY);           // a jump across half the journey is a cut, not a blur
    else {
      const w = 9, x = st.j - jt;
      jv += (-w * w * x - 2 * w * jv) * dt; st.j += jv * dt;
      // it settles all the way before it rests: over the longest flights even a millionth of the journey is a visible step
      if (Math.abs(x) < 1e-8 && Math.abs(jv) < 5e-8) { st.j = jt; jv = 0; }
    }
  }
  st.j = clamp(st.j, 0, 1);
  seg = locate(st.j).seg;
  prefetch(st.j);
  setChapter(seg.dwell ? seg.chapter : null);
  root.classList.toggle('l-at-start', scrollY < 30);
  railBar.style.setProperty('--p', st.j.toFixed(4));
  // the sound of moving between places
  if (seg.id !== lastSeg) {
    if (seg.id === 'depart' && lastSeg === 'home') sound.play('rise');
    if (seg.id === 'home' && lastSeg === 'depart') sound.play('fall');
    // the deep chapters: each flight has its own voice, forward or back
    const VOY = ['toTrusted', 'toReviews', 'toEducation', 'toChannel', 'toLab'];
    if (VOY.includes(seg.id) && !reduced) sound.play('voyage', { k: seg.id, back: SEGMENTS.findIndex((s) => s.id === lastSeg) > SEGMENTS.findIndex((s) => s.id === seg.id) });
    if (lastSeg === 'work' && chosen >= 0) unselect(true);
    if (lastSeg === 'work' && shown >= 0) showLabel(-1);
    if (lastSeg === 'earth' && orgSel && seg.id !== 'earth') chooseCity(null);
    if (lastSeg === 'home' && meet.open) setMeet(false);
    lastSeg = seg.id;
  }

  // parallax: the camera itself moves with the pointer, so near things slide against far ones
  const tx = fine && P.in ? (P.x / innerWidth - .5) * 2 : 0, ty = fine && P.in ? -(P.y / innerHeight - .5) * 2 : 0;
  const pk = 1 - Math.exp(-dt / .45);
  st.sx += (tx - st.sx) * pk; st.sy += (ty - st.sy) * pk; st.ox += (tx - st.ox) * pk; st.oy += (ty - st.oy) * pk;
  const lk = 1 - Math.exp(-dt / .8);
  st.look2.x += (tx - st.look2.x) * lk; st.look2.y += (ty - st.look2.y) * lk;
  // released drags keep their momentum, then settle; soft limits pull the view back
  if (!P.down || (P.kind !== 'look' && P.kind !== 'orbit')) {
    const decay = Math.exp(-dt * 3.2);
    if (inWork()) { st.oyaw += look.vy * dt * 60; st.opitch += look.vp * dt * 60; } else { st.syaw += look.vy * dt * 60; st.spitch += look.vp * dt * 60; }
    look.vy *= decay; look.vp *= decay;
    const soft = (v, lim) => (Math.abs(v) > lim ? v - (v - Math.sign(v) * lim) * (1 - Math.exp(-dt * 4)) : v);
    st.syaw = soft(st.syaw, .32); st.spitch = soft(st.spitch, .07);
    st.oyaw = soft(st.oyaw, .55); st.opitch = soft(st.opitch, .2);
  }
  if (!onPlain() && Math.abs(st.syaw) + Math.abs(st.spitch) > 1e-4) { st.syaw *= Math.exp(-dt * 2); st.spitch *= Math.exp(-dt * 2); }
  // pressing and holding sinks further into the ground
  if (P.down && P.kind === 'sand' && ground) { holdT += dt; if (holdT > .12) world.sand.stroke([ground.x, ground.z], [ground.x, ground.z], .19 + Math.min(.05, holdT * .02), Math.min(.085, .045 + holdT * .015), .85); }
  // attention: the hovered body turns toward the visitor and is lit; the camera leans toward it
  updateHover();
  const att = hover >= 0 ? hover : focusIdx;
  const bodies = world.field.bodies;
  bodies.forEach((B, i) => {
    const want = i === att || i === st.sel ? 1 : 0;
    B.focus += (want - B.focus) * (1 - Math.exp(-dt / .4));
    B.push.set(0, 0, 0);
    if (i === att && st.sel < 0) B.push.set(0, 0, B.size * .35);
    if (st.sel >= 0 && i !== st.sel) B.push.subVectors(B.pos, bodies[st.sel].pos).setLength(60 * st.approach);
  });
  if (att >= 0) st.look = att;
  st.lookK += ((att >= 0 ? 1 : 0) - st.lookK) * (1 - Math.exp(-dt / .6));
  let touch = null;
  if (hover >= 0 && !P.down && P.in && (Math.abs(P.vx) + Math.abs(P.vy) > 20) && now - P.t < 60) touch = { i: hover, omega: world.torqueFor(hover, P.vx, P.vy) };
  // the places' own touches
  if (!springApplied && world.places.station) applySpring();
  if (seg.id === 'lab' && world.places.station) {
    const pw = world.podWorld(), ps = pw && world.project(pw);
    const near = ps && P.in && fine ? clamp(1 - (Math.hypot(ps.x - P.x, ps.y - P.y) - 40) / (innerWidth * .18), 0, 1) : 0;
    world.places.station.setInput(st.look2, near);
  }
  if (seg.id === 'contact' || seg.id === 'toContact') world.places.relay?.aimAt(st.look2.x, st.look2.y);
  // the asteroid field feels the cursor as a faint gravity well, only while it is simply being looked at
  const wantG = inWork() && fine && P.in && !P.down && chosen < 0 && !indexOpen && !selecting ? 1 : 0;
  gravK += (wantG - gravK) * (1 - Math.exp(-dt / .5));
  // a flung globe keeps turning, then settles back to its own slow spin
  if (!(P.down && P.kind === 'globe') && Math.abs(globeV) > .05) { world.earth.nudge(globeV * dt, 0); globeV *= Math.exp(-dt * 2.2); }
  world.frame(now / 1000, { touch, cursor: gravK > .01 ? { x: P.x, y: P.y, k: gravK } : null, pointer: P.in ? { x: P.x, y: P.y, k: 1 } : null });
  placeLabel(); placePins(); placeAstro();
  if (!world.deepView()) reach?.frame(st.j, now / 1000, dt, seg); else reach?.frame(-1, now / 1000, dt, seg);
  deepUI?.frame(now / 1000);
  sound.scene(clamp(st.k, 0, 1));
  // adaptive quality, from measured GPU time where the browser reports it
  qT += dt;
  if (dt > 0 && dt < .25) qMs = qMs ? qMs * .94 + dt * 60 : dt * 1000;       // smoothed frame interval, hitches and background tabs left out
  // still under ~15 fps at the lowest quality step for 8 s (not while loading): the plain page instead
  if (qMs > 66 && world.quality <= .63 && performance.now() > 12000 && !document.hidden) { qBad += dt; if (qBad > 8) { qBad = -1e9; goPlain('too slow'); } }
  else if (qBad > 0) qBad = Math.max(0, qBad - dt);
  if (qT > 2 && world.timing.gpu) {
    const g = world.timing.gpu, qv = world.quality;
    if (g > 15 && qv > .62) world.setQuality(Math.round((qv - .1) * 100) / 100);
    else if (g < 7 && qv < 1) world.setQuality(Math.min(1, Math.round((qv + .1) * 100) / 100));
    qT = 0;
  } else if (qT > 2 && qMs) {
    // no GPU timer (Safari, Firefox): judge by the frame interval itself. Below ~38 fps the image steps down;
    // with headroom it steps back up, and a step up that does not hold is not tried again
    const qv = world.quality, now2 = performance.now();
    if (qMs > 26 && qv > .55) { if (now2 - qUp < 6000) qCap = qv - .1; world.setQuality(Math.round((qv - .1) * 100) / 100); }
    else if (qMs < 18 && qv < qCap - .005) { world.setQuality(Math.min(qCap, Math.round((qv + .1) * 100) / 100)); qUp = now2; }
    qT = 0;
  }
}


/* ------------------------------------------------------------ Meet Lisandro: a personal record in the headline's place */
const meet = $('.l-meet'), meetSum = $('.l-meet summary');
let meetPinned = false, meetT = 0;
meetSum.dataset.soundClick = 'none';
function setMeet(on, pinned = meetPinned) {
  meetPinned = on && pinned;
  if (on === meet.open && on === root.classList.contains('l-meeting')) return;
  meet.open = on;
}
// the portrait arrives as a projection where the browser can draw one; otherwise the photograph opens as before
let holo = null, holoP = null;
const holoGet = () => holoP || (holoP = (webgl ? import('./holo.js?v=314').then((m) => {
  holo = m.createHolo($('.l-meet-photo'), $('.l-meet-photo img'));
  if (holo) root.classList.add('l-holo');
  return holo;
}).catch(() => null) : Promise.resolve(null)));
if (fine) addEventListener('pointermove', (e) => {
  if (!meet.open) return;
  const f = $('.l-meet-photo').getBoundingClientRect();
  const x = Math.max(-1, Math.min(1, (e.clientX - f.left - f.width / 2) / 500)), y = Math.max(-1, Math.min(1, (e.clientY - f.top - f.height / 2) / 400));
  meet.style.setProperty('--hx', `${(x * 9).toFixed(2)}deg`); meet.style.setProperty('--hy', `${(-y * 6).toFixed(2)}deg`);
  holo?.tilt(x, -y);
}, { passive: true });
meet.addEventListener('toggle', () => {
  const on = meet.open;
  holoGet().then((h) => { if (h) (meet.open ? h.show() : h.hide()); });
  root.classList.toggle('l-meeting', on);
  if (on) requestAnimationFrame(() => requestAnimationFrame(() => meet.classList.add('is-in')));
  else { meet.classList.remove('is-in'); meetPinned = false; }
  sound.play(on ? 'reveal' : 'conceal', { x: innerWidth * .2 });
  if (st) tween(st, 'meet', on ? 1 : 0, on ? 1.8 : 1.2, inOut);
});
// a click keeps it open; a hover with intent previews it, and leaving lets it go
meetSum.addEventListener('click', (e) => { e.preventDefault(); if (meet.open && !meetPinned) { meetPinned = true; return; } setMeet(!meet.open, true); });
if (fine) {
  meet.addEventListener('pointerenter', () => { clearTimeout(meetT); if (!meet.open) meetT = setTimeout(() => setMeet(true, false), 260); });
  meet.addEventListener('pointerleave', () => { clearTimeout(meetT); if (meet.open && !meetPinned) meetT = setTimeout(() => setMeet(false), 420); });
}

/* ------------------------------------------------------------ About: the visor and the photograph */
/* the three skills show themselves in the visor: hovering or focusing previews one, pressing keeps it */
const vizBtns = $$('.l-tag'), vizOff = $('.l-viz-off'), vizSay = $('.l-viz-say');
const VIZ_SAY = ['In the visor: wireframes, components, tokens and how they connect.', 'In the visor: product screens in layers, from desktop to phone.', 'In the visor: a network of nodes, with signals moving between them.'];
let vizLock = -1, vizHover = -1;
function vizApply() {
  const m = vizHover >= 0 ? vizHover : vizLock;
  if (world) world.ensure('astro').then((a) => a.setMode(m));
  vizBtns.forEach((b, i) => b.setAttribute('aria-pressed', String(i === vizLock)));
  vizOff.hidden = vizLock < 0;
  vizSay.textContent = m >= 0 ? VIZ_SAY[m] : '';
  vizHold();
}
// some captions take two lines, and the panel grows upward: a caption changing under a hovering pointer would move
// the chips out from under it and back again, over and over. While the pointer is among the chips the caption keeps
// the tallest height it has had; it lets go only once the pointer is well clear, so at rest the layout is unchanged.
const vizRow = $('.l-viz');
let vizHeld = 0;
function vizHold() {
  if (!vizRow.matches(':hover')) return;
  vizSay.style.minHeight = '';
  vizHeld = Math.max(vizHeld, vizSay.offsetHeight);
  vizSay.style.minHeight = vizHeld + 'px';
}
addEventListener('pointermove', (e) => {
  if (!vizHeld) return;
  const r = vizRow.getBoundingClientRect(), m = 32;
  if (e.clientX < r.left - m || e.clientX > r.right + m || e.clientY < r.top - m || e.clientY > r.bottom + m) { vizHeld = 0; vizSay.style.minHeight = ''; }
}, { passive: true });
vizBtns.forEach((b, i) => {
  b.dataset.sound = 'chip'; b.dataset.i = i; b.dataset.soundClick = 'none';
  b.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { vizHover = i; vizApply(); } });
  b.addEventListener('pointerleave', () => { if (vizHover === i) { vizHover = -1; vizApply(); } });
  b.addEventListener('focus', () => { if (b.matches(':focus-visible')) { vizHover = i; vizApply(); } });
  b.addEventListener('blur', () => { if (vizHover === i) { vizHover = -1; vizApply(); } });
  b.addEventListener('click', (e) => {
    const on = vizLock !== i; vizLock = on ? i : -1;
    if (e.pointerType && e.pointerType !== 'mouse') vizHover = -1;           // a tap chooses; there is no hover to fall back to
    sound.play(on ? 'toggle-on' : 'toggle-off', { x: e.clientX || innerWidth * .3, i });
    vizApply();
  });
});
vizOff.dataset.soundClick = 'none';
vizOff.addEventListener('click', (e) => { vizLock = -1; vizHover = -1; sound.play('toggle-off', { x: e.clientX || innerWidth * .3 }); vizApply(); vizBtns[0].focus({ preventScroll: true }); });

/* Washington, DC: hidden until the visitor reaches for the astronaut; a click or tap keeps it */
const aHit = $('.l-astro-hit'), dc = $('.l-dc');
let dcOn = false, dcHold = false, aBox = null;
function setDc(on) {
  if (on === dcOn) return;
  dcOn = on; root.classList.toggle('l-dc-on', on);
  aHit.setAttribute('aria-expanded', String(on)); dc.setAttribute('aria-hidden', String(!on));
  sound.play(on ? 'reveal' : 'conceal', { x: aBox ? aBox.x + aBox.w / 2 : innerWidth * .7 });
}
const overAstro = (x, y) => !!aBox && x > aBox.x && x < aBox.x + aBox.w && y > aBox.y && y < aBox.y + aBox.h;
function astroHover(x, y) {
  const over = seg.id === 'about' && overAstro(x, y);
  root.classList.toggle('l-over-astro', over);
  if (!dcHold) setDc(over);
}
function astroTap() { dcHold = !dcOn || !dcHold; setDc(dcHold); }
aHit.addEventListener('click', () => { dcHold = !dcHold; setDc(dcHold); });
aHit.addEventListener('focus', () => { if (aHit.matches(':focus-visible')) setDc(true); });
aHit.addEventListener('blur', () => { if (!dcHold) setDc(false); });
function placeAstro() {
  const a = seg.id === 'about' && world?.astroScreen ? world.astroScreen() : null;
  if (!a || a.behind) {
    aBox = null; aHit.style.setProperty('--ax', '-999px');
    if (seg.id !== 'about') { if (dcOn) { dcHold = false; setDc(false); } if (vizLock >= 0 || vizHover >= 0) { vizLock = vizHover = -1; vizApply(); } }
    return;
  }
  // the suit's silhouette, roughly: from above the helmet to the waist, shoulder to shoulder
  const s = a.s, x0 = Math.min(a.hx, a.cx) - .42 * s, x1 = Math.max(a.hx, a.cx) + .42 * s, y0 = a.hy - .26 * s, y1 = Math.min(innerHeight, a.cy + .45 * s);
  aBox = { x: Math.max(0, x0), y: Math.max(0, y0), w: Math.min(innerWidth, x1) - Math.max(0, x0), h: y1 - Math.max(0, y0) };
  aHit.style.setProperty('--ax', aBox.x.toFixed(1) + 'px'); aHit.style.setProperty('--ay', aBox.y.toFixed(1) + 'px');
  aHit.style.setProperty('--aw', aBox.w.toFixed(1) + 'px'); aHit.style.setProperty('--ah', aBox.h.toFixed(1) + 'px');
  // the photograph goes beside the suit, on whichever side has room, never over the words
  const pad = Math.max(16, innerWidth * .03);
  if (innerWidth < 720) {
    const w = Math.min(150, innerWidth * .38);
    dc.style.setProperty('--dw', w + 'px'); dc.style.setProperty('--dx', (innerWidth - pad - w).toFixed(1) + 'px'); dc.style.setProperty('--dy', '112px');
    return;
  }
  const w = clamp(innerWidth * .14, 170, 250), hgt = w * 1013 / 760 + 26, gap = Math.max(28, s * .12);
  const textR = ($('.l-p-about')?.getBoundingClientRect().right || 0) + 24;
  let x = aBox.x + aBox.w + gap;
  if (x + w > innerWidth - pad) x = Math.max(textR, aBox.x - gap - w);
  const y = clamp(a.hy - .1 * s, 96, innerHeight - hgt - pad);
  dc.style.setProperty('--dw', w.toFixed(1) + 'px'); dc.style.setProperty('--dx', x.toFixed(1) + 'px'); dc.style.setProperty('--dy', y.toFixed(1) + 'px');
}

/* ------------------------------------------------------------ start */
layout();
let rT = 0;
addEventListener('resize', () => {
  if (!world) return;
  clearTimeout(rT);
  rT = setTimeout(() => { const ch = current, inCh = !!dwellAt(st.j); world.resize(); measure(); if (inCh) { scrollTo(0, yFor(ch)); st.j = jAt(scrollY); jv = 0; } }, 140);
});
addEventListener('visibilitychange', () => { lastT = 0; });
if (world) {
  // where to begin: back from a case study, a chapter named in the address, or the surface
  let ret = null;
  try {
    const nav = performance.getEntriesByType('navigation')[0];
    const r = JSON.parse(sessionStorage.getItem(RET) || 'null');
    if (r && r.i >= 0 && (nav?.type === 'back_forward' || /case-study/.test(document.referrer))) ret = r;
    sessionStorage.removeItem(RET);
  } catch { /* storage unavailable */ }
  const ch = ret ? 'work' : ORDER.includes(location.hash.slice(1)) ? location.hash.slice(1) : 'home';
  if (location.hash === '#l-index') setIndex(true);
  if (ch !== 'home') root.classList.add('l-veil-on');
  scrollTo(0, yFor(ch)); st.j = jAt(scrollY);
  if (ret) { st.sel = ret.i; st.approach = 1; focusIdx = ret.i; }
  requestAnimationFrame(loop);
  root.classList.add('l-live');
  await need(st.j);
  root.classList.remove('l-veil-on');
  if (ret) {
    // back from the case study: out through the rock, to the same asteroid, as it was when it was chosen
    if (await surface(ret.i)) setTimeout(() => go(ret.i), 300);
    else {
      tween(st, 'approach', 0, 2, inOut).then(() => { st.sel = -1; setTimeout(() => { if (focusIdx === ret.i) { focusIdx = -1; if (hover < 0) showLabel(-1); } }, 1800); });
      setTimeout(() => showLabel(ret.i), 900);
    }
  }
  // the encounter is the heaviest place: fetch it once the surface is calm
  (window.requestIdleCallback || ((f) => setTimeout(f, 3000)))(() => world.ensure('astro'), { timeout: 6000 });
} else requestAnimationFrame(loop);
addEventListener('pageshow', (e) => { if (e.persisted) root.classList.remove('l-veil-on', 'l-leaving'); });

window.__home = { get holo() { return holo; }, world, st, P, go, cities, chooseCity, unselect, goTo, setIndex, showLabel, projects, jAt, yFor, get seg() { return seg; } };
