/* The homepage: a lunar plain you can touch, and a field of bodies in its sky, one per project.
   - On the plain: the cursor grazes the regolith (a furrow, berms, pebbles and dust that answer its speed);
     pressing digs in; dragging the sky turns the view.
   - The bodies are the work: hover one and it turns toward you, the camera leans in, its name and a
     preview are set beside it; choose it and the camera flies to it before the case study opens.
   - Work (or W) rises from the plain into the field; Esc, Back or "Surface" brings you down again.
   - "Selected work" opens a plain index of all ten projects, for anyone who prefers a list. */
import { sound } from './audio.js?v=51';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
const q = new URLSearchParams(location.search);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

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
    const { createWorld } = await import('../env/world.js?v=51');
    world = await createWorld(canvas, { capture: q.has('capture'), still: reduced });
  } catch (e) { console.warn('[world]', e); world = null; }
}
if (!world) root.classList.add('l-nogl');
setTimeout(() => root.classList.add('l-ready'), 60);
const st = world?.state;

/* a small tween engine; everything that moves goes through the frame loop */
const tweens = new Set();
const inOut = (t) => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
function tween(obj, key, to, dur, ease = (t) => t) {
  for (const t of tweens) if (t.obj === obj && t.key === key) { tweens.delete(t); t.done(); }
  if (reduced || dur <= 0) { obj[key] = to; return Promise.resolve(); }
  return new Promise((done) => tweens.add({ obj, key, from: obj[key], to, dur, ease, t0: performance.now(), done }));
}

/* ------------------------------------------------------------ pointer */
const P = { x: innerWidth / 2, y: innerHeight / 2, vx: 0, vy: 0, t: 0, in: false, down: false, kind: null, sx: 0, sy: 0, moved: 0, touch: false };
const look = { vy: 0, vp: 0 };            // camera turn velocities (inertia)
let ground = null, groundT = 0, holdT = 0;
let hover = -1, shown = -1, selecting = false, mode = 'surface', indexOpen = false, focusIdx = -1;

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
const ready = () => world && !selecting && !indexOpen;

if (world) {
  const surface = $('.l-surface');
  surface.addEventListener('pointermove', (e) => {
    const now = performance.now(), dt = Math.max(.008, (now - P.t) / 1000);
    P.vx = (e.clientX - P.x) / dt; P.vy = (e.clientY - P.y) / dt; P.x = e.clientX; P.y = e.clientY; P.t = now; P.in = true;
    if (P.down) {
      const dx = e.movementX || 0, dy = e.movementY || 0; P.moved += Math.abs(dx) + Math.abs(dy);
      if (P.kind === 'body' && P.moved > 8) P.kind = st.k > .5 ? 'orbit' : 'look';
      if (P.kind === 'look' || P.kind === 'orbit') {
        root.classList.add('l-dragging');
        const kx = (P.kind === 'orbit' ? 1.1 : .7) / innerWidth, ky = (P.kind === 'orbit' ? .5 : .25) / innerHeight;
        look.vy = -dx * kx; look.vp = dy * ky;
        if (P.kind === 'orbit') { st.oyaw += look.vy; st.opitch += look.vp; } else { st.syaw += look.vy; st.spitch += look.vp; }
      }
    }
    if (!ready()) return;
    if (st.k < .02 && (!P.down || P.kind === 'sand') && hover < 0) onGround(e.clientX, e.clientY, P.down);
  }, { passive: true });
  surface.addEventListener('pointerleave', () => { P.in = false; ground = null; });
  surface.addEventListener('pointerdown', (e) => {
    if (e.button || !world) return;
    if (indexOpen) { setIndex(false); return; }
    if (selecting) return;
    P.down = true; P.moved = 0; P.sx = e.clientX; P.sy = e.clientY; P.x = e.clientX; P.y = e.clientY; P.t = performance.now(); P.touch = e.pointerType !== 'mouse'; P.in = true;
    surface.setPointerCapture(e.pointerId);
    updateHover(true);
    look.vy = look.vp = 0;
    if (hover >= 0) P.kind = 'body';
    else if (st.k > .5) P.kind = 'orbit';
    else {
      ground = null; holdT = 0;
      const g = onGround(e.clientX, e.clientY, true);
      P.kind = g ? 'sand' : 'look';
      if (g) sound.play('crunch', { x: e.clientX });
    }
  });
  const up = () => {
    if (!P.down) return;
    P.down = false; root.classList.remove('l-dragging');
    if (P.kind === 'body' && P.moved <= 8) {
      // on touch, the first tap names a body; a second tap on the same body enters it
      if (P.touch && shown !== hover) showLabel(hover);
      else go(hover);
    }
    if (P.touch && P.kind !== 'body') P.in = false;
    P.kind = null; ground = null;
  };
  surface.addEventListener('pointerup', up); surface.addEventListener('pointercancel', up);
  surface.addEventListener('wheel', (e) => {
    if (st.k < .5 || selecting) return;
    e.preventDefault();
    st.odistT = clamp((st.odistT ?? st.odist) + e.deltaY * .0007, -.32, .42);
  }, { passive: false });
  addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea')) return;
    if ((e.key === 'w' || e.key === 'W') && !e.metaKey && !e.ctrlKey && mode === 'surface' && !indexOpen) enterWork();
    if (e.key === 'Escape') { if (indexOpen) setIndex(false); else if (mode === 'orbit') leaveWork(); }
  });
}

/* ------------------------------------------------------------ hover and labels */
const label = $('.l-label'), limg = $('.l-label-img img'), lfig = $('.l-label-img'), status = $('.l-status');
const imgCache = new Map();
function showLabel(i) {
  if (i === shown) return;
  shown = i;
  root.classList.toggle('l-labelled', i >= 0 && !!world);
  if (i < 0 || !world) { label.classList.remove('is-on'); status.textContent = ''; return; }
  const p = projects[i];
  $('.l-label-num', label).textContent = p.num;
  $('.l-label-name', label).textContent = p.name;
  $('.l-label-field', label).textContent = p.field;
  $('.l-label-cta', label).textContent = P.touch ? 'Tap again to enter' : 'Enter project';
  lfig.classList.remove('has-img');
  label.classList.remove('is-on'); void label.offsetWidth; label.classList.add('is-on');
  if (!imgCache.has(p.img)) imgCache.set(p.img, new Promise((res) => { const im = new Image(); im.decoding = 'async'; im.onload = () => res(true); im.onerror = () => res(false); im.src = p.img; }));
  imgCache.get(p.img).then((ok) => { if (shown === i && ok) { limg.src = p.img; lfig.classList.add('has-img'); } });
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
  if (!world || selecting) return;
  if (indexOpen) return;
  if (!P.in || (P.down && P.kind !== 'body' && !force)) { setHover(-1); return; }
  if (st.k > .02 && st.k < .98) { setHover(-1); return; }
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

/* ------------------------------------------------------------ the frame loop */
let lastT = 0, qT = 0;
function loop(now) {
  requestAnimationFrame(loop);
  for (const w of tweens) {
    const k = Math.min(1, (now - w.t0) / (w.dur * 1000));
    w.obj[w.key] = w.from + (w.to - w.from) * w.ease(k);
    if (k >= 1) { tweens.delete(w); w.done(); }
  }
  if (!world || document.hidden) return;
  const dt = Math.min(.05, (now - (lastT || now)) / 1000); lastT = now;
  // parallax: the camera itself moves with the pointer, so near rocks slide against far ones
  const tx = fine && P.in ? (P.x / innerWidth - .5) * 2 : 0, ty = fine && P.in ? -(P.y / innerHeight - .5) * 2 : 0;
  const pk = 1 - Math.exp(-dt / .45);
  st.sx += (tx - st.sx) * pk; st.sy += (ty - st.sy) * pk; st.ox += (tx - st.ox) * pk; st.oy += (ty - st.oy) * pk;
  // released drags keep their momentum, then settle; soft limits pull the view back
  if (!P.down || (P.kind !== 'look' && P.kind !== 'orbit')) {
    const decay = Math.exp(-dt * 3.2);
    if (st.k > .5) { st.oyaw += look.vy * dt * 60; st.opitch += look.vp * dt * 60; } else { st.syaw += look.vy * dt * 60; st.spitch += look.vp * dt * 60; }
    look.vy *= decay; look.vp *= decay;
    const soft = (v, lim) => (Math.abs(v) > lim ? v - (v - Math.sign(v) * lim) * (1 - Math.exp(-dt * 4)) : v);
    st.syaw = soft(st.syaw, .32); st.spitch = soft(st.spitch, .07);
    st.oyaw = soft(st.oyaw, .55); st.opitch = soft(st.opitch, .2);
  }
  if (st.odistT != null) st.odist += (st.odistT - st.odist) * (1 - Math.exp(-dt / .35));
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
    if (i === att && st.sel < 0) B.push.set(0, 0, B.size * .35);                               // drifts a little toward the viewer
    if (st.sel >= 0 && i !== st.sel) B.push.subVectors(B.pos, bodies[st.sel].pos).setLength(60 * st.approach);   // others make way
  });
  if (att >= 0) st.look = att;
  st.lookK += ((att >= 0 ? 1 : 0) - st.lookK) * (1 - Math.exp(-dt / .6));
  let touch = null;
  if (hover >= 0 && !P.down && P.in && (Math.abs(P.vx) + Math.abs(P.vy) > 20) && now - P.t < 60) touch = { i: hover, omega: world.torqueFor(hover, P.vx, P.vy) };
  world.frame(now / 1000, { touch });
  placeLabel();
  sound.scene(st.k);
  // adaptive quality, from measured GPU time where the browser reports it
  qT += dt;
  if (qT > 2 && world.timing.gpu) {
    const g = world.timing.gpu, qv = world.quality;
    if (g > 15 && qv > .62) world.setQuality(Math.round((qv - .1) * 100) / 100);
    else if (g < 7 && qv < 1) world.setQuality(Math.min(1, Math.round((qv + .1) * 100) / 100));
    qT = 0;
  }
}
requestAnimationFrame(loop);
if (world) root.classList.add('l-live');
let rT = 0;
addEventListener('resize', () => { if (!world) return; clearTimeout(rT); rT = setTimeout(() => world.resize(), 120); });

/* ------------------------------------------------------------ places */
const SEEN = 'lunar:seen';
function enterWork({ fromHistory = false, instant = false } = {}) {
  if (!world) { setIndex(true); return; }
  if (mode === 'orbit') return;
  mode = 'orbit'; root.classList.add('l-orbit'); setIndex(false, { quiet: true });
  if (!fromHistory) history.pushState({ work: 1 }, '', '#work');
  const fast = sessionStorage.getItem(SEEN);
  sessionStorage.setItem(SEEN, '1');
  if (!instant) sound.play('rise');
  look.vy = look.vp = 0;
  tween(st, 'k', 1, instant ? 0 : fast ? 2.4 : 3.6);
}
function leaveWork({ fromHistory = false } = {}) {
  if (mode === 'surface' || !world) return;
  mode = 'surface'; root.classList.remove('l-orbit'); showLabel(-1); focusIdx = -1;
  if (!fromHistory) { if (history.state?.work) history.back(); else history.replaceState(null, '', location.pathname + location.search); }
  sound.play('fall');
  look.vy = look.vp = 0; st.odistT = 0;
  tween(st, 'k', 0, 2.8);
}
$$('[data-enter-work]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); enterWork(); }));
$$('[data-leave-work]').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); leaveWork(); }));
addEventListener('popstate', () => { if (location.hash === '#work') enterWork({ fromHistory: true }); else leaveWork({ fromHistory: true }); });

/* the plain index */
const idx = $('.l-index'), selBtn = $('.l-selected');
function setIndex(open, { quiet = false } = {}) {
  if (open === indexOpen) return;
  indexOpen = open; root.classList.toggle('l-index-open', open); selBtn.setAttribute('aria-expanded', open);
  if (world) idx.inert = !open;
  if (!quiet) sound.play(open ? 'breath-in' : 'breath-out');
  if (open) { setHover(-1); setTimeout(() => links[0].focus({ preventScroll: true }), 300); }
  else { focusIdx = -1; if (hover < 0) showLabel(-1); }
}
if (world) idx.inert = true; else { indexOpen = true; root.classList.add('l-index-open'); }
selBtn.addEventListener('click', () => setIndex(!indexOpen));
$('.l-index-close').addEventListener('click', () => setIndex(false));
links.forEach((a, i) => {
  const on = () => { if (!world) return; focusIdx = i; showLabel(i); };
  a.addEventListener('pointerenter', on); a.addEventListener('focus', on);
  a.addEventListener('pointerleave', () => { focusIdx = -1; });
  a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return; e.preventDefault(); go(i); });
});

/* ------------------------------------------------------------ choosing a project */
const RET = 'lunar:return';
async function go(i) {
  if (selecting || i < 0) return;
  const p = projects[i];
  if (!world || reduced) { location.href = p.href; return; }
  selecting = true; if (indexOpen) setIndex(false, { quiet: true });
  sessionStorage.setItem(RET, JSON.stringify({ i, k: st.k }));
  $('.l-arrive-num').textContent = p.num; $('.l-arrive-name span').textContent = p.name; $('.l-arrive-field').textContent = p.field;
  showLabel(-1); setHover(-1);
  st.sel = i; look.vy = look.vp = 0;
  sound.play('select', { x: world.bodyScreen(i).x });
  setTimeout(() => root.classList.add('l-arriving'), 900);
  await tween(st, 'approach', 1, 2.3, inOut);
  root.classList.add('l-veil');
  setTimeout(() => { location.href = p.href; }, 520);
}
/* coming back from a case study: start at the project, then draw back to where the visitor was */
function returnFrom(r) {
  if (!world || !r) return;
  st.k = r.k > .5 ? 1 : 0; st.sel = r.i; st.approach = 1;
  if (st.k === 1) { mode = 'orbit'; root.classList.add('l-orbit'); if (location.hash !== '#work') history.replaceState({ work: 1 }, '', '#work'); }
  root.classList.remove('l-veil', 'l-arriving'); selecting = false;
  focusIdx = r.i;
  tween(st, 'approach', 0, 2, inOut).then(() => { st.sel = -1; setTimeout(() => { if (focusIdx === r.i) { focusIdx = -1; if (hover < 0) showLabel(-1); } }, 1800); });
  setTimeout(() => showLabel(r.i), 900);
}
const nav = performance.getEntriesByType('navigation')[0];
try {
  const r = JSON.parse(sessionStorage.getItem(RET) || 'null');
  if (r && (nav?.type === 'back_forward' || /case-study/.test(document.referrer))) returnFrom(r);
  else if (location.hash === '#work') enterWork({ fromHistory: true, instant: !!sessionStorage.getItem(SEEN) });
  sessionStorage.removeItem(RET);
} catch { /* storage unavailable */ }
addEventListener('pageshow', (e) => {
  if (!e.persisted || !world) return;
  const r = st.sel >= 0 ? { i: st.sel, k: st.k } : null;
  selecting = false; root.classList.remove('l-veil', 'l-arriving');
  if (r) returnFrom(r);
});
addEventListener('visibilitychange', () => { lastT = 0; });

window.__home = { world, st, P, go, enterWork, leaveWork, setIndex, showLabel, projects };
