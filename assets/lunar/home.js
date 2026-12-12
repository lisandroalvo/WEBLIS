/* The journey: one scroll, one camera, one world.
   Native scrolling is the narrative control. The page is a tall track of chapters (where the camera rests and
   the words appear) and flights between them; scroll position becomes the journey's position j (0..1), the
   camera follows it on a spring, and the world (journey.js, world.js) turns j into a shot.
   Each chapter has its own touch:
     Surface  the regolith answers the cursor (furrow, berms, pebbles, dust); dragging the sky turns the view
     Work     the ten bodies are the work: hover names one, choose it and the camera comes close
     About    the pointer moves the light across the visor
     Lab      a sample pod hangs on a real spring; drag it, release it, tune it, copy it as CSS
     Contact  the dish follows the pointer; every channel transmits
   The nav jumps between chapters (a short flight for neighbours, a cut for anything further); "Skip flights"
   and reduced motion replace every flight with a cut. Without WebGL the same markup is a plain page. */
import { sound } from './audio.js?v=69';
import { SEGMENTS, SEG, CHAPTERS, locate } from '../env/journey.js?v=69';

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
sound.onChange((on) => { root.classList.toggle('l-sound-on', on); sBtn.setAttribute('aria-pressed', on); sBtn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); });
sBtn.addEventListener('click', () => sound.toggle());
sound.arm(); sound.wire();

/* ------------------------------------------------------------ projects */
const links = $$('.l-list a');
const projects = links.map((a) => ({ href: a.getAttribute('href'), img: a.dataset.img, field: a.dataset.field, name: $('.l-name', a).textContent, num: $('.l-num', a).textContent }));
links.forEach((a, i) => a.parentElement.style.setProperty('--i', i));

/* ------------------------------------------------------------ the world */
let world = null;
const canvas = $('.l-canvas');
const webgl = (() => { try { return !q.has('nogl') && !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (webgl) {
  try {
    const { createWorld } = await import('../env/world.js?v=69');
    world = await createWorld(canvas, { capture: q.has('capture'), still: reduced });
  } catch (e) { console.warn('[world]', e); world = null; }
}
if (!world) root.classList.add('l-nogl');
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
const ANCHOR = { home: 0, work: .3, about: .3, lab: .3, contact: .25 };   // where in its stretch each chapter is "arrived"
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
  if (j > SEG.approach.j1) p.push(world.ensure('station'));
  if (j > SEG.lab.j0) p.push(world.ensure('relay'));
  return Promise.race([Promise.all(p).catch((e) => console.warn('[place]', e)), wait(9000)]);
}
function prefetch(j) {
  if (!world) return;
  if (j > SEG.depart.j0 + .01) world.ensure('astro');
  if (j > SEG.beyond.j0) world.ensure('station');
  if (j > SEG.approach.j1) world.ensure('relay');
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
    }
    if (seg.id === 'lab' && !P.down) root.classList.toggle('l-over-pod', nearPod(e.clientX, e.clientY));
    if (selecting || indexOpen) return;
    if (onPlain() && (!P.down || P.kind === 'sand')) onGround(e.clientX, e.clientY, P.down);
  }, { passive: true });
  surface.addEventListener('pointerleave', () => { P.in = false; ground = null; });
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
    } else if (seg.id === 'contact') P.kind = 'tx';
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
    if (P.touch && P.kind !== 'body') P.in = false;
    P.kind = null; ground = null;
  };
  surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea')) return;
    if (e.key === 'Escape') { if (indexOpen) setIndex(false); else if (chosen >= 0) unselect(); }
  });
}

/* ------------------------------------------------------------ work: hover and labels */
const label = $('.l-label'), limg = $('.l-label-img img'), lfig = $('.l-label-img'), status = $('.l-status');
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
  lfig.classList.remove('has-img');
  label.classList.remove('is-on'); void label.offsetWidth; label.classList.add('is-on');
  loadImg(p.img).then((ok) => { if (shown === i && ok) { limg.src = p.img; lfig.classList.add('has-img'); } });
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
const arrive = $('.l-arrive'), aImg = $('.l-arrive-img img'), aOpen = $('.l-arrive .l-btn-main');
const RET = 'lunar:return';
async function go(i) {
  if (selecting || i < 0) return;
  const p = projects[i];
  if (!world) { location.href = p.href; return; }
  selecting = true;
  showLabel(-1); setHover(-1);
  st.sel = i; look.vy = look.vp = 0;
  $('.l-arrive-num').textContent = p.num; $('#l-arrive-name').textContent = p.name; $('.l-arrive-field').textContent = p.field;
  aOpen.href = p.href; aImg.alt = `${p.name}: preview`;
  loadImg(p.img).then((ok) => { if (ok) aImg.src = p.img; });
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
aOpen.addEventListener('click', (e) => {
  if (e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  try { sessionStorage.setItem(RET, JSON.stringify({ i: chosen })); } catch { /* storage unavailable */ }
  root.classList.add('l-leaving', 'l-veil-on');
  setTimeout(() => { location.href = aOpen.href; }, 480);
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

/* ------------------------------------------------------------ contact */
function transmit(x = innerWidth * .3) { world?.places.relay?.transmit(); sound.play('transmit', { x }); }
$$('[data-tx]').forEach((a) => { a.addEventListener('pointerenter', () => transmit()); a.addEventListener('focus', () => transmit()); });
$$('[data-copy]').forEach((b) => b.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(b.dataset.copy); b.textContent = 'Copied'; } catch { b.textContent = 'Select it'; }
  transmit(); setTimeout(() => { b.textContent = 'Copy'; }, 1800);
}));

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
    sound.place({ about: 'suit', lab: 'station', contact: 'comms' }[ch] || null);
    navLinks.forEach((a) => (a.dataset.go === ch ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')));
    railItems.forEach((li) => li.classList.toggle('is-on', li.dataset.ch === ch));
    const want = ch === 'home' ? '' : `#${ch}`;
    if (location.hash !== want && !cutting) history.replaceState(history.state, '', want || location.pathname + location.search);
  }
}

let lastT = 0, qT = 0, lastSeg = 'home';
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
      const w = 5.2, x = st.j - jt;
      jv += (-w * w * x - 2 * w * jv) * dt; st.j += jv * dt;
      if (Math.abs(x) < 2e-6 && Math.abs(jv) < 1e-5) { st.j = jt; jv = 0; }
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
    if (lastSeg === 'work' && chosen >= 0) unselect(true);
    if (lastSeg === 'work' && shown >= 0) showLabel(-1);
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
  if (seg.id === 'contact' || seg.id === 'toContact') world.places.relay?.aimAt(st.look2.x, st.look2.y);
  world.frame(now / 1000, { touch });
  placeLabel();
  sound.scene(clamp(st.k, 0, 1));
  // adaptive quality, from measured GPU time where the browser reports it
  qT += dt;
  if (qT > 2 && world.timing.gpu) {
    const g = world.timing.gpu, qv = world.quality;
    if (g > 15 && qv > .62) world.setQuality(Math.round((qv - .1) * 100) / 100);
    else if (g < 7 && qv < 1) world.setQuality(Math.min(1, Math.round((qv + .1) * 100) / 100));
    qT = 0;
  }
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
    tween(st, 'approach', 0, 2, inOut).then(() => { st.sel = -1; setTimeout(() => { if (focusIdx === ret.i) { focusIdx = -1; if (hover < 0) showLabel(-1); } }, 1800); });
    setTimeout(() => showLabel(ret.i), 900);
  }
  // the encounter is the heaviest place: fetch it once the surface is calm
  (window.requestIdleCallback || ((f) => setTimeout(f, 3000)))(() => world.ensure('astro'), { timeout: 6000 });
} else requestAnimationFrame(loop);
addEventListener('pageshow', (e) => { if (e.persisted) root.classList.remove('l-veil-on', 'l-leaving'); });

window.__home = { world, st, P, go, unselect, goTo, setIndex, showLabel, projects, jAt, yFor, get seg() { return seg; } };
