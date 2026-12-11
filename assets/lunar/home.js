/* The homepage.
   One environment, one way in: the index of work. Hovering a project sets its image inside
   the stone's void, eclipsing the sun; choosing it carries the camera through the void. */
import { sound } from './audio.js?v=30';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const q = new URLSearchParams(location.search);

/* ------------------------------------------------------------ sound toggle */
const sBtn = $('.l-sound');
sound.onChange((on) => { root.classList.toggle('l-sound-on', on); sBtn.setAttribute('aria-pressed', on); sBtn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); });
sBtn.addEventListener('click', () => sound.toggle());
sound.arm(); sound.wire();

/* ------------------------------------------------------------ the world */
let world = null;
const canvas = $('.l-canvas');
const webgl = (() => { try { return !q.has('nogl') && !!document.createElement('canvas').getContext('webgl2'); } catch { return false; } })();
if (webgl) {
  try {
    const { createWorld } = await import('../env/world.js?v=30');
    world = await createWorld(canvas, { comp: 'stele', capture: q.has('capture') });
  } catch (e) { console.warn('[world]', e); world = null; }
}
if (!world) root.classList.add('l-nogl');
setTimeout(() => root.classList.add('l-ready'), 60);

/* small tween engine; everything that moves goes through the frame loop */
const tweens = new Set();
function tween(obj, key, to, dur, ease = (t) => 1 - Math.pow(1 - t, 3)) {
  for (const t of tweens) if (t.obj === obj && t.key === key) tweens.delete(t);
  if (reduced || dur <= 0) { obj[key] = to; return Promise.resolve(); }
  return new Promise((done) => tweens.add({ obj, key, from: obj[key], to, dur, ease, t0: performance.now(), done }));
}
const U = world?.uniforms;
const st = { px: 0, py: 0, tx: 0, ty: 0, yaw: 0, vel: 0, push: 0 };
let drag = null, restT = 0;

function settle() { clearTimeout(restT); restT = setTimeout(() => world?.moving(false), 90); }
function loop(t) {
  requestAnimationFrame(loop);
  for (const w of tweens) {
    const k = Math.min(1, (t - w.t0) / (w.dur * 1000));
    w.obj[w.key] = w.from + (w.to - w.from) * w.ease(k);
    if (k >= 1) { tweens.delete(w); w.done(); }
  }
  if (!world || document.hidden) return;
  // pointer parallax and drag: the camera really moves, so near rocks slide against the stone
  let moved = false;
  if (Math.abs(st.tx - st.px) > 1e-4 || Math.abs(st.ty - st.py) > 1e-4) { st.px += (st.tx - st.px) * .055; st.py += (st.ty - st.py) * .055; moved = true; }
  if (!drag && Math.abs(st.vel) > 1e-5) { st.yaw += st.vel; st.vel *= .9; moved = true; }
  const LIM = .1, over = Math.abs(st.yaw) - LIM;
  if (!drag && over > 0) { st.yaw -= Math.sign(st.yaw) * Math.max(over * .2, Math.min(over, 1e-4)); st.vel *= .5; moved = true; }
  if (moved || drag || st.push > 0) { world.set({ px: st.px, py: st.py, yaw: st.yaw, push: st.push }); world.moving(true); settle(); }
  world.frame(t);
  placeCaption();
}
requestAnimationFrame(loop);
if (world) { root.classList.add('l-live'); }

if (world && !reduced) {
  if (fine) addEventListener('pointermove', (e) => { st.tx = (e.clientX / innerWidth - .5) * 2; st.ty = -(e.clientY / innerHeight - .5) * 2; }, { passive: true });
  const surface = $('.l-surface');
  surface.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    drag = { last: e.clientX }; surface.setPointerCapture(e.pointerId); root.classList.add('l-dragging');
  });
  surface.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.last; drag.last = e.clientX;
    let d = dx / innerWidth * .45; if (Math.abs(st.yaw + d) > .1) d *= .3;
    st.yaw += d; st.vel = d;
  });
  const up = () => { if (!drag) return; drag = null; root.classList.remove('l-dragging'); };
  surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
}
let rT = 0;
addEventListener('resize', () => { if (!world) return; clearTimeout(rT); rT = setTimeout(() => world.resize(), 120); });

/* ------------------------------------------------------------ the work */
const rows = $$('.l-row a'), index = $('.l-index'), cap = $('.l-caption');
const images = new Map();
function image(a) {
  if (!images.has(a.href)) images.set(a.href, new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(im); im.onerror = () => res(null); im.src = a.dataset.img; }));
  return images.get(a.href);
}
let active = -1, want = -1;
async function show(i) {
  want = i;
  rows.forEach((a, k) => a.parentElement.classList.toggle('is-active', k === i));
  index.classList.toggle('has-active', i >= 0);
  if (i < 0) { if (U) tween(U.uImgOn, 'value', 0, .9); cap.classList.remove('is-on'); active = -1; return; }
  const a = rows[i];
  $('.l-cap-num', cap).textContent = String(i + 1).padStart(2, '0');
  $('.l-cap-name', cap).textContent = $('.l-name', a).textContent;
  $('.l-cap-field', cap).textContent = a.dataset.field;
  cap.classList.add('is-on');
  if (!world) return;
  const im = await image(a);
  if (want !== i || !im || active === i) return;
  active = i;
  world.setImage(im);
  U.uImgMix.value = U.uImgOn.value < .05 ? 1 : 0;
  tween(U.uImgMix, 'value', 1, .55);
  tween(U.uImgOn, 'value', 1, .8);
}
function placeCaption() {
  if (!world || !cap.classList.contains('is-on')) return;
  const p = world.toScreen(21.5, 47, 3.4);
  cap.style.setProperty('--cx', `${Math.round(p.x)}px`); cap.style.setProperty('--cy', `${Math.round(p.y)}px`);
}

rows.forEach((a, i) => {
  a.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') show(i); });
  a.addEventListener('focus', () => { if (a.matches(':focus-visible')) show(i); });
  a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(i); });
});
index.addEventListener('pointerleave', () => { if (!root.classList.contains('l-leaving')) show(-1); });

/* opening the index swaps the headline for the list, in place */
function setIndex(open, { focus = false, fromHistory = false } = {}) {
  if (open === root.classList.contains('l-index-open')) return;
  root.classList.toggle('l-index-open', open);
  $('.l-toggle').setAttribute('aria-expanded', open);
  index.inert = !open;
  sound.play(open ? 'breath-in' : 'breath-out');
  if (!open) show(-1);
  if (!fromHistory) {
    if (open) history.pushState({ index: 1 }, '', '#work');
    else if (history.state?.index) history.back();
    else history.replaceState(null, '', location.pathname + location.search);
  }
  if (open && focus) setTimeout(() => rows[0].focus(), 350);
}
index.inert = true;
$$('[data-open-index]').forEach((b) => b.addEventListener('click', (e) => {
  e.preventDefault();
  setIndex(!root.classList.contains('l-index-open') || !b.classList.contains('l-toggle') ? true : false, { focus: e.detail === 0 });
}));
addEventListener('popstate', () => setIndex(location.hash === '#work', { fromHistory: true }));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('l-index-open')) setIndex(false); });
if (location.hash === '#work') setIndex(true, { fromHistory: true });

/* choosing a project: the image fills the void, then the camera passes through it */
let leaving = false;
async function go(i) {
  if (leaving) return; leaving = true;
  const href = rows[i].href;
  await show(i);
  root.classList.add('l-leaving');
  sound.play('descend');
  if (!world || reduced) { location.href = href; return; }
  tween(U.uImgOn, 'value', 1, .3);
  await tween(st, 'push', 1, 2.1, (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  root.classList.add('l-veil');
  setTimeout(() => { location.href = href; }, 380);
}
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  leaving = false; st.push = 0; root.classList.remove('l-leaving', 'l-veil');
  if (world) { world.set({ push: 0 }); world.moving(false); }
  show(-1);
});
addEventListener('visibilitychange', () => { if (!document.hidden && world) world.moving(false); });

window.__home = { world, st, show, setIndex };
