/* Beyond the Interface: the home page.
   Owns the entrance gate, the world's place in the page, the monolith labels,
   the link between the work index and the monoliths, and the fly-in transition. */
import { World, webglOK } from './world.js?v=7';
import { audio } from './audio.js?v=1';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ------------------------------------------------------------ projects */
const rows = $$('#work .xw-link[href]');
const projects = rows.map((a, i) => ({
  i, href: a.getAttribute('href'), acc: a.dataset.acc, kind: a.dataset.kind,
  img: (a.dataset.imgs || '').split('|')[0], name: $('.xw-name', a)?.textContent.trim() || '',
  field: $('.xw-field', a)?.textContent.trim() || '', num: $('.xw-num', a)?.textContent.trim() || String(i + 1).padStart(2, '0'),
}));

/* ------------------------------------------------------------ sound UI */
function soundToggle() {
  const b = document.createElement('button');
  b.className = 'bt-sound'; b.type = 'button'; b.dataset.sound = 'none';
  b.innerHTML = '<span class="bt-sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="bt-sound-label">Sound</span>';
  const sync = (on) => { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on'); b.classList.toggle('is-on', on); };
  sync(audio.on); audio.onChange(sync);
  b.addEventListener('click', () => audio.toggle());
  const cta = document.querySelector('.xp-nav .xp-nav-cta');
  if (cta) { b.classList.add('bt-sound--nav'); cta.before(b); } else document.body.append(b);
}

/* -------------------------------------------------------- the entrance */
function gate(world) {
  const deep = location.hash && location.hash.length > 1 && location.hash !== '#hero';
  const seen = sessionStorage.getItem('bti:entered');
  if (deep || seen) { root.classList.add('bt-entered'); world?.setPose?.(poseFor()); audio.arm(); return Promise.resolve(); }

  const g = document.createElement('div');
  g.className = 'bt-gate'; g.setAttribute('role', 'dialog'); g.setAttribute('aria-modal', 'true'); g.setAttribute('aria-labelledby', 'bt-gate-name');
  g.innerHTML = `
    <p class="bt-gate-kicker">Beyond the interface</p>
    <h2 class="bt-gate-name" id="bt-gate-name"><span>Lisandro</span> <span>Alvo</span></h2>
    <p class="bt-gate-role">Product designer &amp; developer. Ten shipped products, one world to walk through.</p>
    <div class="bt-gate-load" aria-hidden="true"><i></i></div>
    <div class="bt-gate-actions">
      <button type="button" class="bt-gate-btn" data-sound="none" data-enter="sound"><span>Enter with sound</span></button>
      <button type="button" class="bt-gate-btn bt-gate-btn--quiet" data-sound="none" data-enter="silent"><span>Enter silently</span></button>
    </div>
    <p class="bt-gate-note">Headphones recommended. You can change this any time.</p>`;
  document.body.append(g);
  root.classList.add('bt-gated');
  world?.setPose?.('gate');
  const first = $('[data-enter="sound"]', g); first.focus({ preventScroll: true });
  // keep focus inside the gate
  g.addEventListener('keydown', (e) => {
    if (e.key !== 'Tab') return;
    const f = $$('button', g), i = f.indexOf(document.activeElement);
    e.preventDefault(); f[(i + (e.shiftKey ? -1 : 1) + f.length) % f.length].focus();
  });
  const bar = $('.bt-gate-load i', g);
  if (world) world.addEventListener('ready', () => { bar.style.transform = 'scaleX(1)'; g.classList.add('is-ready'); }, { once: true });
  else { bar.style.transform = 'scaleX(1)'; g.classList.add('is-ready'); }

  return new Promise((res) => {
    g.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-enter]'); if (!b) return;
      if (b.dataset.enter === 'sound') { await audio.enable(); audio.play('enter'); } else audio.disable();
      sessionStorage.setItem('bti:entered', '1');
      g.classList.add('is-leaving'); root.classList.remove('bt-gated'); root.classList.add('bt-entered');
      world?.intro?.();
      setTimeout(() => g.remove(), reduced ? 0 : 1400);
      $('.xs-name')?.setAttribute('tabindex', '-1'); $('.xs-name')?.focus({ preventScroll: true });
      res();
    });
  });
}

/* ------------------------------------------- chapters: places in the world */
const POSE = { hero: 'home', work: 'work', lab: 'lab', winmill: 'clients', 'global-work': 'reach', about: 'about', skills: 'skills',
  education: 'study', recommendations: 'voices', recognition: 'share', youtube: 'teach', contact: 'hello', footer: 'next' };
const DIM = { hero: 0, work: .12 };
const AREA = { hero: 'hero', work: 'work', lab: 'lab', winmill: 'clients', 'global-work': 'reach', about: 'about', skills: 'skills',
  education: 'study', recommendations: 'voices', recognition: 'share', youtube: 'teach', contact: 'hello', footer: 'next' };
let current = 'hero';
function poseFor() { return POSE[current] || 'home'; }

function chapters(world) {
  const targets = [...$$('main section[id], body > section[id]'), $('.xp-footer')].filter(Boolean);
  const io = new IntersectionObserver((es) => {
    for (const e of es) {
      if (!e.isIntersecting) continue;
      const key = e.target.id || 'footer'; if (key === current) continue;
      current = key;
      if (!world.focusSlabActive) world.setPose(POSE[key] || 'home');
      world.dimTarget = DIM[key] ?? .52;
      world.interactive = key === 'hero';
      audio.setArea(AREA[key] || 'hero');
      root.classList.toggle('bt-in-hero', key === 'hero');
    }
  }, { rootMargin: '-45% 0px -50% 0px' });
  targets.forEach((t) => io.observe(t));
}

/* ------------------------------------------------- labels on the monoliths */
function labels(world) {
  const box = document.createElement('div'); box.className = 'bt-labels'; box.setAttribute('aria-hidden', 'true');
  const els = projects.map((p) => {
    const l = document.createElement('div'); l.className = 'bt-label'; l.style.setProperty('--acc', p.acc);
    l.innerHTML = `<span class="bt-label-num">${p.num}</span><span class="bt-label-name">${p.name}</span><span class="bt-label-field">${p.field}</span>`;
    box.append(l); return l;
  });
  document.body.append(box);
  world.addEventListener('frame', () => {
    const show = root.classList.contains('bt-in-hero') && !world.flight;
    box.classList.toggle('is-off', !show);
    if (!show) return;
    els.forEach((l, i) => {
      const s = world.screenOf(i, -(world.slabs[i].userData.k.h / 2) + .6); if (!s) return;
      const vis = s.z < 1 && s.x > -200 && s.x < innerWidth + 200;
      l.style.transform = `translate3d(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px, 0)`;
      l.style.opacity = vis ? (.35 + s.on * .65).toFixed(3) : 0;
      l.classList.toggle('is-on', s.on > .5);
    });
  });
}

/* ------------------------------------------------- the cinematic transition */
async function go(world, i, href) {
  if (root.classList.contains('bt-leaving')) return;
  root.classList.add('bt-leaving');
  audio.play('select');
  sessionStorage.setItem('bti:return', JSON.stringify({ i, yaw: world.yaw, y: scrollY, from: current }));
  sessionStorage.setItem('xp:from', href);
  world.interactive = false; world.dimTarget = 0;
  if (current !== 'hero' && current !== 'work') { location.href = href; return; }
  world.setHover(i);
  await world.flyTo(i, reduced ? 10 : 1500);
  root.classList.add('bt-veil');
  setTimeout(() => { location.href = href; }, reduced ? 0 : 260);
}

/* ---------------------------------------- the work index drives the camera */
function workLink(world) {
  rows.forEach((a, i) => {
    a.dataset.sound = 'none';
    a.addEventListener('pointerenter', () => { if (fine) world.focusSlab(i); });
    a.addEventListener('focus', () => world.focusSlab(i));
    a.addEventListener('click', (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.button === 1) return;
      e.preventDefault(); e.stopImmediatePropagation(); go(world, i, a.getAttribute('href'));
    }, true);
  });
  $('#work .xw-list')?.addEventListener('pointerleave', () => world.focusSlab(-1));
}

/* ----------------------------------------------- returning from a project */
function restore(world) {
  const nav = performance.getEntriesByType('navigation')[0];
  const raw = sessionStorage.getItem('bti:return'); if (!raw) return;
  const st = JSON.parse(raw);
  const back = nav?.type === 'back_forward' || /case-study\.html/.test(document.referrer);
  if (!back) return;
  world.yaw = st.yaw || 0;
  if (st.from === 'hero' || st.from === 'work') world.startAt(st.i);       // begin at the monolith, then pull back
  audio.play('back');
}
addEventListener('pageshow', (e) => {
  if (!e.persisted || !window.__btiWorld) return;
  const w = window.__btiWorld; root.classList.remove('bt-leaving', 'bt-veil');
  w.flight = null; w.interactive = current === 'hero'; w.dimTarget = DIM[current] ?? .52; w.setPose(poseFor());
  audio.play('back');
});

/* ------------------------------------------------------------------ boot */
async function boot() {
  root.classList.add('bti');
  soundToggle();
  audio.wire();
  // menu open / close
  let menuOpen = false;
  new MutationObserver(() => {
    const o = root.classList.contains('xp-menu-open'); if (o === menuOpen) return;
    menuOpen = o; audio.play(o ? 'menu-open' : 'menu-close');
  }).observe(root, { attributes: true, attributeFilter: ['class'] });
  $$('.xw-mode').forEach((b) => b.addEventListener('click', () => audio.play('filter')));

  if (!webglOK()) { root.classList.add('bt-nogl'); await gate(null); return; }
  const canvas = document.createElement('canvas');
  canvas.className = 'bt-world'; canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  let world;
  try { world = new World(canvas, { mode: 'home' }); }
  catch (err) { canvas.remove(); root.classList.add('bt-nogl'); console.warn('World unavailable', err); await gate(null); return; }
  window.__btiWorld = world;
  world.setProjects(projects);
  world.dimTarget = 0; world.interactive = true;
  const frame = () => { const wide = innerWidth > 900; world.focusShift = wide ? 6 : 0; world.focusDistance = wide ? 15 : 17; };
  frame(); addEventListener('resize', frame);
  root.classList.add('bt-live', 'bt-in-hero');

  world.addEventListener('hover', (e) => {
    const i = e.detail; canvas.classList.toggle('is-hot', i >= 0);
    if (i >= 0) { const s = world.screenOf(i, 0); audio.play('project', { i, x: s?.x }); }
  });
  world.addEventListener('select', (e) => go(world, e.detail, projects[e.detail].href));
  world.addEventListener('pulse', (e) => audio.play('pulse', { x: (e.detail.x * .5 + .5) * innerWidth, dist: e.detail.dist }));
  world.addEventListener('grab', (e) => canvas.classList.toggle('is-grabbing', e.detail));

  labels(world); workLink(world); chapters(world); restore(world);
  addEventListener('pagehide', (e) => { if (!e.persisted) world.destroy(); });
  await gate(world);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true }); else boot();
