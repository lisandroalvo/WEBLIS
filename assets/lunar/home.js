/* The lunar homepage.
   One environment, one way in: the index of work. Hovering a project shows it
   inside the ring; choosing it flies the camera through the aperture. */
import { Scene, glOK } from './scene.js?v=1';
import { sound } from './audio.js?v=1';

const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

/* ------------------------------------------------------------------ sound */
const tog = $('.l-sound');
sound.onChange((on) => {
  tog.setAttribute('aria-pressed', String(on));
  $('.l-sound-state', tog).textContent = on ? 'On' : 'Off';
  root.classList.toggle('l-sound-on', on);
});
tog.addEventListener('click', () => sound.toggle());
sound.wire(); sound.arm();

/* ------------------------------------------------------------------ scene */
const stage = $('.l-stage');
const layers = { base: $('.l-base'), lit: [$('.l-lit-a'), $('.l-lit-b')] };
let scene = null, litIdx = 0, litFor = -1;
const S = { cx: 0, cy: 0, yaw: 0, push: 0, img: 0 };

function blit(to) {
  const c = to.getContext('2d'), src = scene.cv;
  if (to.width !== src.width || to.height !== src.height) { to.width = src.width; to.height = src.height; }
  c.drawImage(src, 0, 0);
}
function renderBase(q = 1) { scene.draw({ ...S, img: 0 }, q); blit(layers.base); }

if (glOK()) {
  try {
    const src = await (await fetch('assets/lunar/scene.glsl?v=6')).text();
    const cv = document.createElement('canvas');
    scene = new Scene(cv, src);
    // the offscreen canvas needs a size to read from
    cv.style.cssText = 'position:fixed;left:0;top:0;width:100vw;height:100vh;visibility:hidden;pointer-events:none';
    document.body.append(cv);
    requestAnimationFrame(() => { renderBase(1); root.classList.add('l-ready'); });
  } catch (err) { console.warn(err); scene = null; }
}
if (!scene) root.classList.add('l-nogl');

/* pointer parallax: a transform on the finished frame, so it stays crisp */
let px = 0, py = 0, tx = 0, ty = 0, praf = 0;
if (fine && !reduced) {
  addEventListener('pointermove', (e) => {
    tx = (e.clientX / innerWidth - .5) * -14; ty = (e.clientY / innerHeight - .5) * -8;
    if (!praf) praf = requestAnimationFrame(parallax);
  });
}
function parallax() {
  px += (tx - px) * .06; py += (ty - py) * .06;
  stage.style.transform = `translate3d(${px.toFixed(2)}px, ${py.toFixed(2)}px, 0) scale(1.03)`;
  praf = Math.abs(tx - px) + Math.abs(ty - py) > .05 ? requestAnimationFrame(parallax) : 0;
}

/* drag: turn your head. Live render while moving, a full-quality frame on rest */
let drag = null, vel = 0, yawRaf = 0, hqT = 0;
const YAW = .17;
function settle() { clearTimeout(hqT); hqT = setTimeout(() => { renderBase(1); litFor = -1; }, 120); }
function yawLoop() {
  if (!drag) {
    vel *= .9; S.yaw += vel;
    const over = Math.abs(S.yaw) - YAW;                       // ease back inside the limit
    if (over > 0) { S.yaw -= Math.sign(S.yaw) * over * .22; vel *= .5; if (over < .002) S.yaw = Math.sign(S.yaw) * YAW; }
  }
  renderBase(0); layers.lit.forEach((l) => l.classList.remove('is-on'));
  if (drag || Math.abs(vel) > 2e-4 || Math.abs(S.yaw) > YAW) yawRaf = requestAnimationFrame(yawLoop);
  else { vel = 0; yawRaf = 0; settle(); }
}
if (scene && !reduced) {
  const surface = $('.l-surface');
  surface.addEventListener('pointerdown', (e) => {
    if (root.classList.contains('l-index-open') || e.button) return;
    drag = { x: e.clientX, last: e.clientX }; surface.setPointerCapture(e.pointerId); root.classList.add('l-dragging');
    if (!yawRaf) yawRaf = requestAnimationFrame(yawLoop);
  });
  surface.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.last; drag.last = e.clientX;
    // grab the world: drag left and it moves left. Past the limit it resists.
    let d = dx / innerWidth * .6; if (Math.abs(S.yaw + d) > YAW) d *= .3;
    S.yaw += d; vel = d;
  });
  const up = () => { if (!drag) return; drag = null; root.classList.remove('l-dragging'); };
  surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
}
let rT = 0;
addEventListener('resize', () => { if (!scene) return; clearTimeout(rT); rT = setTimeout(() => { renderBase(1); litFor = -1; }, 180); });

/* --------------------------------------------------------- project images */
const cache = new Map();
function load(src) {
  if (!cache.has(src)) cache.set(src, new Promise((res, rej) => { const i = new Image(); i.decoding = 'async'; i.onload = () => res(i); i.onerror = rej; i.src = src; }));
  return cache.get(src);
}
let showT = 0, want = -1;
function show(i) {
  want = i; clearTimeout(showT);
  if (!scene) return;
  if (i < 0) { layers.lit.forEach((l) => l.classList.remove('is-on')); return; }
  if (i === litFor) { layers.lit[litIdx].classList.add('is-on'); return; }
  // wait for the pointer to rest on a row before paying for a render
  showT = setTimeout(async () => {
    const link = rows[i]; const img = await load(link.dataset.img).catch(() => null);
    if (!img || want !== i || yawRaf) return;
    scene.setImage(img);
    scene.draw({ ...S, img: 1 }, 1);
    const next = 1 - litIdx; blit(layers.lit[next]);
    layers.lit[next].classList.add('is-on'); layers.lit[litIdx].classList.remove('is-on');
    litIdx = next; litFor = i;
  }, 70);
}

/* -------------------------------------------------------------- the index */
const index = $('#work');
const rows = $$('.l-row a', index);
let pushed = false;
function setIndex(open, { focus = true, fromHistory = false } = {}) {
  if (open === root.classList.contains('l-index-open')) return;
  root.classList.toggle('l-index-open', open);
  index.inert = !open; $('.l-intro').inert = open;
  sound.play(open ? 'breath-in' : 'breath-out');
  if (open) {
    if (!fromHistory && location.hash !== '#work') { history.pushState({ index: 1 }, '', '#work'); pushed = true; }
    if (focus) setTimeout(() => rows[0]?.focus({ preventScroll: true }), reduced ? 0 : 450);
  } else {
    show(-1); setActive(-1);
    if (!fromHistory) { if (pushed) { pushed = false; history.back(); } else history.replaceState(null, '', location.pathname + location.search); }
    if (focus) $('[data-open-index]')?.focus({ preventScroll: true });
  }
}
$$('[data-open-index]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); setIndex(true, { focus: e.detail === 0 }); }));
$$('[data-close-index]').forEach((b) => b.addEventListener('click', (e) => { e.preventDefault(); setIndex(false); }));
addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('l-index-open')) setIndex(false); });
addEventListener('popstate', () => setIndex(location.hash === '#work', { fromHistory: true, focus: false }));
index.inert = true;
if (location.hash === '#work') setIndex(true, { fromHistory: true, focus: false });

function setActive(i) { rows.forEach((r, k) => r.closest('.l-row').classList.toggle('is-active', k === i)); index.classList.toggle('has-active', i >= 0); }
rows.forEach((a, i) => {
  const on = () => { setActive(i); show(i); };
  a.addEventListener('pointerenter', (e) => { if (e.pointerType !== 'touch') on(); });
  a.addEventListener('focus', () => { if (a.matches(':focus-visible')) on(); });
  a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(i); });
});
$('.l-list', index).addEventListener('pointerleave', () => { setActive(-1); show(-1); });

/* ------------------------------------------------------ into a project */
let going = false;
async function go(i) {
  if (going) return; going = true;
  const href = rows[i].getAttribute('href');
  setActive(i); root.classList.add('l-leaving');
  root.classList.remove('l-index-open');         // lift the reading veil: the flight is the view
  sound.play('descend');
  if (!scene || reduced) { root.classList.add('l-veil'); setTimeout(() => { location.href = href; }, reduced ? 120 : 500); return; }
  const img = await load(rows[i].dataset.img).catch(() => null);
  if (img) scene.setImage(img);
  layers.lit.forEach((l) => l.classList.remove('is-on'));
  const t0 = performance.now(), D = 1700;
  const step = (now) => {
    const k = Math.min(1, (now - t0) / D);
    S.push = k; S.img = img ? 1 : 0;
    scene.draw(S, 0); blit(layers.base);
    if (k > .72) root.classList.add('l-veil');
    if (k < 1) requestAnimationFrame(step); else location.href = href;
  };
  requestAnimationFrame(step);
}
// returning with the back button restores the still frame
addEventListener('pageshow', (e) => {
  if (!e.persisted) return;
  going = false; S.push = 0; S.img = 0; root.classList.remove('l-leaving', 'l-veil');
  if (scene) renderBase(1);
  setIndex(location.hash === '#work', { fromHistory: true, focus: false });
});
document.addEventListener('visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(yawRaf); yawRaf = 0; } });
window.__lunar = { scene, S, renderBase };
