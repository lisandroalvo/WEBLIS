/* Slide 02 (Version C): interactive product discovery.
   The phone body is a Blender render with a see-through display. The live interface sits behind it, mapped
   onto the display's four corners as the same camera sees them (pose.json): an exact plane-to-plane
   projective transform (matrix3d), computed here so every engine draws it identically and the original
   screens are never stretched. Lifted parts and pins are rectangles of the screen raised along its real
   normal and projected the same way, frame by frame.
   Every screen and cut-out is the owner's own export (assets/showcase/travelers/c). */
const reduced = document.documentElement.classList.contains('reduced') || matchMedia('(prefers-reduced-motion: reduce)').matches;
const root = document.querySelector('.pd');
if (root) init(root);

async function init(el) {
  const base = el.dataset.assets;
  const [pose, cuts] = await Promise.all([fetch(base + 'pose.json').then((r) => r.json()), fetch(base + 'cuts.json').then((r) => r.json())]);
  const stage = el.querySelector('.pd-stage'), wrap = el.querySelector('.pd-stagewrap');
  const M = pose.matrix, D = pose.perspective, [CX, CY] = [pose.stage[0] / 2, pose.stage[1] / 2];
  const proj = (x, y, z) => {                       // screen point (390 x 844 pt, z towards the viewer) -> stage px
    const X = x - 195, Y = y - 422;
    const vx = M[0] * X + M[4] * Y + M[8] * z + M[12], vy = M[1] * X + M[5] * Y + M[9] * z + M[13], vz = M[2] * X + M[6] * Y + M[10] * z + M[14];
    const k = D / (D - vz); return [CX + vx * k, CY + vy * k];
  };
  const quad = (x, y, w, h, z) => {                 // homography from a w x h element onto its projected corners
    const [[x0, y0], [x1, y1], [x2, y2], [x3, y3]] = [proj(x, y, z), proj(x + w, y, z), proj(x + w, y + h, z), proj(x, y + h, z)];
    const dx1 = x1 - x2, dx2 = x3 - x2, dy1 = y1 - y2, dy2 = y3 - y2, sx = x0 - x1 + x2 - x3, sy = y0 - y1 + y2 - y3;
    const den = dx1 * dy2 - dx2 * dy1, g = (sx * dy2 - dx2 * sy) / den, hh = (dx1 * sy - sx * dy1) / den;
    const a = x1 - x0 + g * x1, b = x3 - x0 + hh * x3, d = y1 - y0 + g * y1, e = y3 - y0 + hh * y3;
    return `matrix3d(${[a / w, d / w, 0, g / w, b / h, e / h, 0, hh / h, 0, 0, 1, 0, x0, y0, 0, 1].map((v) => +v.toFixed(8)).join(',')})`;
  };
  for (const p of el.querySelectorAll('.pd-screen')) p.style.transform = quad(0, 0, 390, 844, 0);
  const fit = () => stage.style.setProperty('--s', (wrap.clientHeight / pose.stage[1]).toFixed(4));
  new ResizeObserver(fit).observe(wrap); fit();

  const ui = el.querySelector('.pd-ui'), over = el.querySelector('.pd-over .pd-screen'), under = el.querySelector('.pd-under .pd-screen');
  const space = el.querySelector('.pd-over');       // raised parts live here, each with its own projection
  // ---- raised layers: z animated in JS so the projection stays exact at every frame ----
  const moving = new Set(); let raf = 0;
  const outQ = (t) => 1 - (1 - t) ** 4;
  const setZ = (o, z) => { o.z = z; o.el.style.transform = quad(o.x, o.y, o.w, o.h, z); };
  const tick = (now) => {
    for (const o of moving) { const t = Math.min(1, (now - o.t0) / o.dur); setZ(o, o.from + (o.to - o.from) * o.fn(t)); if (t >= 1) { moving.delete(o); o.done?.(); } }
    raf = moving.size ? requestAnimationFrame(tick) : 0;
  };
  const animZ = (o, to, dur, fn = outQ, done) => {
    moving.delete(o);
    if (reduced || !dur) { setZ(o, to); done?.(); return; }
    Object.assign(o, { from: o.z, to, t0: performance.now(), dur, fn, done }); moving.add(o); if (!raf) raf = requestAnimationFrame(tick);
  };
  const layer = (elm, b) => { const [x0, y0, x1, y1] = b.map((v) => v / 2); Object.assign(elm.style, { width: x1 - x0 + 'px', height: y1 - y0 + 'px' }); const o = { el: elm, x: x0, y: y0, w: x1 - x0, h: y1 - y0, z: 0 }; setZ(o, 0); return o; };
  const S = {};                                     // screens by name
  for (const n of ['app-1', 'app-2', 'app-3', 'app-4', 'app-5', 'app-6', 'app-7', 'app-8', 'app-10', 'app-12', 'app-13', 'app-14', 'app-15']) {
    const i = new Image(); i.src = `${base}${n}.webp`; i.alt = ''; i.className = 'pd-s'; i.decoding = 'async'; i.draggable = false;
    ui.appendChild(i); S[n] = i;
  }
  const px = (b) => b.map((v) => v / 2);           // 780-px export coordinates -> 390-pt design coordinates
  const box = (e, b) => { const [x0, y0, x1, y1] = px(b); Object.assign(e.style, { left: x0 + 'px', top: y0 + 'px', width: x1 - x0 + 'px', height: y1 - y0 + 'px' }); return e; };
  const L = {};                                     // lifted components + their shadows on the glass
  for (const [k, z] of [['post', 46], ['stories', 30], ['place', 44], ['placepost', 26]]) {
    const slot = box(document.createElement('i'), cuts[k]); slot.className = 'pd-slot'; under.appendChild(slot);   // the empty place it lifted out of
    const sh = box(document.createElement('i'), cuts[k]); sh.className = 'pd-sh'; under.appendChild(sh);
    const d = document.createElement('div'); d.className = 'pd-lift';
    d.style.backgroundImage = `url(${base}cut-${k}.webp)`; space.appendChild(d);
    L[k] = { d, sh, slot, o: layer(d, cuts[k]), z, up: false };
  }
  const GO = 4;                                     // the pin this case study opens (see docs/showcase/travelers-production.md)
  const pins = cuts.pins.map((b, i) => {
    const p = document.createElement('button'); p.className = 'pd-pin'; p.tabIndex = -1;
    p.style.backgroundImage = `url(${base}pin-${i}.png)`; p.setAttribute('aria-hidden', 'true');
    const [x0, , x1, y1] = px(b); const s = document.createElement('i'); s.className = 'pd-pinsh';
    Object.assign(s.style, { left: (x0 + x1) / 2 - 13 + 'px', top: y1 - 7 + 'px' }); under.appendChild(s);
    space.appendChild(p); const o = layer(p, b); setZ(o, 140); return { p, s, o };
  });
  pins[GO].p.setAttribute('aria-label', 'Open this place'); pins[GO].p.removeAttribute('aria-hidden');
  pins[GO].p.addEventListener('click', () => select('places', 'pin'));
  const tap = document.createElement('i'); tap.className = 'pd-tap'; over.appendChild(tap);
  const hit = el.querySelector('.pd-hit');

  // ---------- helpers ----------
  let token = 0, cur = null, storyIdx = 0;
  const wait = (ms, t) => new Promise((res, rej) => setTimeout(() => (t === token ? res() : rej('cancel')), reduced ? 0 : ms));
  function show(name, how = 'fade', from) {
    const n = S[name];
    for (const [k, i] of Object.entries(S)) if (k !== name && i.classList.contains('on')) {
      if (how === 'push' && !reduced) { i.style.transform = 'translateX(-28%)'; setTimeout(() => { i.classList.remove('on'); i.style.transform = ''; }, 600); }
      else if (how === 'expand' && !reduced) setTimeout(() => i.classList.remove('on'), 700);
      else i.classList.remove('on');
    }
    n.style.zIndex = ++z;
    if (reduced || how === 'instant') { n.style.transition = 'none'; n.style.transform = ''; n.style.clipPath = ''; n.classList.add('on'); n.offsetWidth; n.style.transition = ''; return; }
    if (how === 'push') { n.style.transition = 'none'; n.style.transform = 'translateX(100%)'; n.classList.add('on'); n.offsetWidth; n.style.transition = ''; n.style.transform = 'translateX(0)'; }
    else if (how === 'expand') {
      const [x0, y0, x1, y1] = from; n.style.transition = 'none'; n.style.clipPath = `inset(${y0}px ${390 - x1}px ${844 - y1}px ${x0}px round 12px)`;
      n.classList.add('on'); n.offsetWidth; n.style.transition = ''; n.style.clipPath = 'inset(0px 0px 0px 0px round 0px)';
    } else n.classList.add('on');
  }
  let z = 1;
  function lift(keys) {
    for (const [k, o] of Object.entries(L)) {
      const on = keys.includes(k); if (on === o.up) continue; o.up = on;
      o.sh.classList.toggle('up', on); o.slot.classList.toggle('up', on);
      if (on) { o.d.classList.add('up'); animZ(o.o, o.z, 1000); }
      else animZ(o.o, 0, 650, outQ, () => { if (!o.up) o.d.classList.remove('up'); });
    }
  }
  const pinIn = (i, on) => { const { p, s, o } = pins[i]; p.classList.toggle('in', on); s.classList.toggle('in', on); if (on) animZ(o, 9, 800, (t) => 1 - (1 - t) ** 3); else { animZ(o, 140, 0); p.classList.remove('go'); } };
  function pinsIn(on) { for (let i = 0; i < pins.length; i++) pinIn(i, on); pins[GO].p.tabIndex = -1; }
  async function tapAt(x, y, t) { tap.style.left = x + 'px'; tap.style.top = y + 'px'; tap.classList.remove('go'); tap.offsetWidth; if (!reduced) tap.classList.add('go'); await wait(260, t); }
  const hint = el.querySelector('.pd-hint'); const say = (s) => { hint.textContent = s || ''; hint.classList.toggle('on', !!s); };

  // ---------- the four features, built only from the exported screens ----------
  const F = {
    discover: { light: [70, 55, .30, .08], cam: [0, 0, 1], async run(t) {
      lift([]); pinsIn(false); show('app-1'); await wait(700, t); lift(['post']);
    } },
    stories: { light: [62, 40, .38, .05], cam: [-14, 18, 1.035], async run(t) {
      lift([]); pinsIn(false); show('app-1'); await wait(400, t); lift(['stories']); await wait(900, t);
      await tapAt(265, 180, t); lift([]);
      const order = ['app-4', 'app-5', 'app-6', 'app-2', 'app-3'];
      storyIdx = 0; show(order[0], 'expand', [222, 116, 308, 243]);
      hit.classList.add('go'); hit.setAttribute('aria-label', 'Next story'); hit.tabIndex = 0;
      hit.onclick = () => { storyIdx = (storyIdx + 1) % order.length; show(order[storyIdx]); };
      if (reduced) return;
      for (;;) { await wait(2800, t); storyIdx = (storyIdx + 1) % order.length; show(order[storyIdx]); }
    } },
    places: { light: [78, 62, .26, .14], cam: [12, -8, 1.03], async run(t, via) {
      pinsIn(via === 'pin'); lift([]);
      if (via !== 'pin') { show('app-14', 'instant'); await wait(450, t); }
      else { await tapAt(305, 395, t); }
      pinsIn(false); show('app-15', 'push'); await wait(900, t); lift(['place']); await wait(350, t); lift(['place', 'placepost']);
    } },
    map: { light: [74, 70, .22, .2], cam: [0, 12, 1.015], async run(t) {
      lift([]); pinsIn(false); show('app-7'); await wait(900, t);
      await tapAt(195, 717, t); show('app-8', 'instant'); await wait(650, t);
      show('app-10', 'instant'); await wait(800, t); show('app-12', 'instant'); await wait(900, t);
      await tapAt(180, 500, t); show('app-13'); await wait(700, t);
      for (let i = 0; i < pins.length; i++) { pinIn(i, true); await wait(110, t); }
      await wait(500, t); pins[GO].p.classList.add('go'); pins[GO].p.tabIndex = 0; say('Tap the pulsing pin to open that place.');
    } },
  };
  const NAMES = Object.keys(F);
  const copy = Object.fromEntries([...el.querySelector('template').content.querySelectorAll('[data-desc]')].map((d) => [d.dataset.desc, d.innerHTML]));
  const tabs = [...el.querySelectorAll('.pd-tab')], desc = el.querySelector('.pd-desc'), prog = el.querySelector('.pd-progress');

  function select(name, via) {
    const t = ++token; cur = name; say('');
    hit.classList.remove('go'); hit.onclick = null; hit.tabIndex = -1; hit.removeAttribute('aria-label');
    tabs.forEach((b) => { const on = b.dataset.f === name; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; });
    el.querySelector('.pd-panel').setAttribute('aria-labelledby', 'pd-t-' + name);
    desc.innerHTML = copy[name]; desc.classList.remove('swap'); desc.offsetWidth; desc.classList.add('swap');
    const i = NAMES.indexOf(name); prog.style.setProperty('--p', (i + 1) / NAMES.length); prog.querySelector('span').textContent = `0${i + 1} / 0${NAMES.length}`;
    const [gx, gy, ga, cool] = F[name].light; el.style.setProperty('--gx', gx + '%'); el.style.setProperty('--gy', gy + '%'); el.style.setProperty('--ga', ga); el.style.setProperty('--cool', cool);
    const [cx, cy, cz] = F[name].cam; const cam = el.querySelector('.pd-cam');
    cam.style.setProperty('--cx', cx + 'px'); cam.style.setProperty('--cy', cy + 'px'); cam.style.setProperty('--cz', cz);
    F[name].run(t, via).catch(() => {});
  }
  tabs.forEach((b) => b.addEventListener('click', () => select(b.dataset.f)));
  el.querySelector('.pd-tabs').addEventListener('keydown', (e) => {
    const i = NAMES.indexOf(cur), m = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 };
    let n = null;
    if (e.key in m) n = (i + m[e.key] + NAMES.length) % NAMES.length; else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = NAMES.length - 1;
    if (n === null) return;
    e.preventDefault(); e.stopPropagation();           // the gallery keeps its own arrow keys everywhere else
    select(NAMES[n]); tabs[n].focus();
  });
  // subtle pointer parallax (the whole stage moves as one, nothing is warped)
  if (!reduced) el.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return; const r = el.getBoundingClientRect();
    const par = el.querySelector('.pd-par');
    par.style.setProperty('--px', ((e.clientX - r.left) / r.width - .5) * -10 + 'px'); par.style.setProperty('--py', ((e.clientY - r.top) / r.height - .5) * -8 + 'px');
  });
  // run only while visible; restart the current feature when the visitor comes back
  let visible = false;
  new IntersectionObserver(([e]) => {
    const v = e.intersectionRatio > .35;
    if (v && !visible) select(cur || 'discover'); else if (!v && visible) token++;
    visible = v;
  }, { threshold: [0, .35, .6] }).observe(el);
  select('discover');
  window.__slide02 = { select, get current() { return cur; } };
  // review links: travelers-c.html#discovery opens the gallery at this slide
  if (location.hash && innerWidth >= 900) setTimeout(() => { try { window.__gallery?.center(location.hash); } catch {} }, 400);
}
