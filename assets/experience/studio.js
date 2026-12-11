/* ==========================================================================
   studio.js — the "Compile" experience layer.
   1. Hero: the name as a living glyph field that decompiles as you scroll.
   2. Continuity: one environment accent + a live section readout in the nav.
   3. Work: an index with a cursor-carried preview, or a stacked exhibition.
   4. Laboratory: brand compiler + spring tuner, built on the same engine.
   ========================================================================== */
import { env, Spring, tick, onReady } from './motion.js?v=2';
import { GlyphField } from './glyph-field.js?v=7';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const fontsReady = (faces) => Promise.race([
  Promise.all(faces.map((f) => document.fonts.load(f))).catch(() => {}),
  new Promise((r) => setTimeout(r, 1800)),
]);

/* ------------------------------------------------- 1. the world canvas */
// One persistent canvas behind the whole site. Each section is a scene the
// glyph field recompiles into; the hero is simply its first, loudest state.
const SCENE_WORDS = {
  hero: null, work: ['WORK'], lab: ['LAB'], winmill: ['CLIENTS'], 'global-work': ['REACH'], about: ['ABOUT'],
  skills: ['TOOLS'], education: ['STUDY'], recommendations: ['VOICES'], recognition: ['SHARE'], youtube: ['TEACH'],
  contact: ['HELLO'], footer: ['NEXT'],
};
const narrow = () => innerWidth < 700;
const heroScene = () => (narrow()
  ? { lines: ['LISANDRO', 'ALVO'], indent: [0, .3], span: [0, 1], top: .2, bottom: .66, stretch: 2.6, level: 1 }
  : { lines: ['LISANDRO', 'ALVO'], indent: [0, .44], span: [0, 1], top: .17, bottom: .84, stretch: 1.7, level: 1 });
const quietScene = (lines) => (narrow()
  ? { lines, indent: lines.map(() => 0), span: [0, 1], top: .56, bottom: .94, stretch: 2.2, level: .14 }
  : { lines, indent: lines.map((_, i) => i * .12), span: [.38, 1], top: .2, bottom: .9, stretch: 2.4, level: .17 });

let world = null;
export const worldScene = (key, lines) => {
  if (!world) return;
  world.scene(key === 'hero' ? heroScene() : quietScene(lines || SCENE_WORDS[key] || ['']));
  world.current = key;
};

async function hero() {
  if (window.__BTI) return;            // the 3D world replaces the glyph field
  if (!HTMLCanvasElement.prototype.getContext) return;
  await fontsReady(['800 100px "Bricolage Grotesque"', '500 12px "JetBrains Mono"']);
  const canvas = document.createElement('canvas');
  canvas.className = 'xs-world'; canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  try {
    world = new GlyphField(canvas, {
      host: document, ...heroScene(),
      cell: narrow() ? 7 : clamp(Math.round(innerWidth / 130), 9, 13),
      lens: narrow() ? 84 : clamp(innerWidth * .11, 110, 190),
    });
  } catch (e) { console.warn(e); canvas.hidden = true; return; }
  world.current = 'hero';
  root.classList.add('xs-live');
  window.xsField = world;
  let bp = narrow();
  addEventListener('resize', () => {
    const n = narrow(); if (n === bp) return; bp = n;
    world.set({ cell: n ? 7 : clamp(Math.round(innerWidth / 130), 9, 13), lens: n ? 84 : 150 });
    worldScene(world.current);
  }, { passive: true });
  addEventListener('pagehide', (e) => { if (!e.persisted) world.destroy(); });
}

/* ------------------------------------------------------- 2. continuity */
// Scroll drives the world: which scene is compiled, how far the hero name
// has decompiled, and a slow vertical drift that reads as camera depth.
function continuity() {
  const num = $('.xs-readout-num'), label = $('.xs-readout-label');
  const scenes = [...$$('section[id]'), $('.xp-footer')].filter(Boolean);
  const keyOf = (s) => (s.classList.contains('xp-footer') ? 'footer' : s.id);
  let current = null;
  const enter = (s) => {
    if (current === s) return; current = s;
    const key = keyOf(s), idx = $('.xp-index', s);
    if (key === 'hero') { num.textContent = '00'; label.textContent = 'Compile'; }
    else if (idx) { const [n, l] = $$('span', idx).map((x) => x.textContent); num.textContent = n.replace(/[()]/g, ''); label.textContent = l; }
    else if (key === 'footer') { num.textContent = '--'; label.textContent = 'Next step'; }
    root.style.setProperty('--env', s.dataset.env || '#ff4f1a');
    if (world && !(key === 'work' && $('#work.is-hovering'))) worldScene(key);
  };
  const io = new IntersectionObserver((entries) => entries.forEach((en) => en.isIntersecting && enter(en.target)), { rootMargin: '-45% 0px -50% 0px' });
  scenes.forEach((s) => io.observe(s));
  let raf = 0;
  const onScroll = () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      if (!world) return;
      const stage = $('.xs-stage');
      world.scroll = stage && world.current === 'hero' ? clamp(scrollY / (stage.offsetHeight * .9), 0, 1) : 0;
      if (current && world.current !== 'hero') {
        const r = current.getBoundingClientRect();
        const p = clamp((innerHeight - r.top) / (r.height + innerHeight), 0, 1);
        world.drift = (p - .5) * innerHeight * .35;
      } else world.drift = 0;
      world.dirty = true;
    });
  };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
}

/* ------------------------------------------------------------- 3. work */
function work() {
  const sec = $('#work'); if (!sec) return;
  const list = $('.xw-list', sec), exhibit = $('.xw-exhibit', sec), preview = $('.xw-preview', sec);
  const inner = $('.xw-preview-inner', preview), plabel = $('.xw-preview-label', preview);
  const links = $$('a.xw-link', sec);

  const shots = (a) => a.dataset.imgs.split('|').map((src) => `<img src="${src}" alt="" decoding="async">`).join('');

  // Preview carried by the cursor: position, scale and velocity tilt on springs.
  const side = new Spring(innerWidth * .6, { k: 180, d: 24 }), px = new Spring(0, { k: 210, d: 26 }), py = new Spring(0, { k: 210, d: 26 }), ps = new Spring(0, { k: 260, d: 24 });
  let active = null, running = false, mx = 0, my = 0, sceneTimer = 0;
  const loop = (dt) => {
    px.target = mx; py.target = my;
    px.step(dt); py.step(dt); ps.step(dt);
    const rot = clamp(px.v * .012, -9, 9);
    // dock beside the cursor (never over the name), flip near the right edge
    const pw = preview.offsetWidth, ph = preview.offsetHeight;
    // pinned in a right-hand column; it glides vertically with the cursor and
    // leans with horizontal motion, so names are never covered
    side.target = innerWidth - pw - Math.max(24, innerWidth * .09); side.step(dt);
    const y = clamp(py.value - ph * .5, 72, innerHeight - ph - 16);
    preview.style.transform = `translate3d(${side.value}px, ${y}px, 0) rotate(${rot * .5}deg) scale(${ps.value})`;
    if (!active && ps.settled && ps.value < .01) { running = false; preview.classList.remove('is-on'); return false; }
  };
  const run = () => { if (!running) { running = true; tick(loop); } };
  const show = (a, x, y, snap) => {
    if (active !== a) {
      active = a;
      inner.dataset.kind = a.dataset.kind;
      inner.innerHTML = shots(a);
      inner.classList.remove('is-swap'); void inner.offsetWidth; inner.classList.add('is-swap');
      plabel.textContent = $('.xw-name', a).textContent;
      preview.style.setProperty('--acc', a.dataset.acc);
      root.style.setProperty('--env', a.dataset.acc);
      sec.style.setProperty('--acc', a.dataset.acc);
      sec.classList.add('is-hovering');
      clearTimeout(sceneTimer);
      const words = $('.xw-name', a).textContent.toUpperCase().split(' ');
      const lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : words.join(' ').length > 9 ? words : [words.join(' ')];
      sceneTimer = setTimeout(() => { if (world) { world.o.accent = a.dataset.acc; worldScene('project', lines); } }, 90);
      $$('.xw-row', sec).forEach((r) => r.classList.toggle('is-active', r.contains(a)));
    }
    mx = x; my = y;
    if (snap) { px.snap(x); py.snap(y); }
    ps.target = 1; preview.classList.add('is-on'); run();
  };
  const hide = () => {
    active = null; ps.target = 0; run();
    sec.classList.remove('is-hovering');
    clearTimeout(sceneTimer);
    if (world && world.current === 'project') { world.o.accent = '#ff4f1a'; sceneTimer = setTimeout(() => worldScene('work'), 160); }
    $$('.xw-row', sec).forEach((r) => r.classList.remove('is-active'));
    root.style.setProperty('--env', '#ff4f1a');
  };

  if (env.fine && !env.reduced) {
    links.forEach((a) => {
      a.addEventListener('pointerenter', (e) => show(a, e.clientX, e.clientY, !active));
      a.addEventListener('pointermove', (e) => { mx = e.clientX; my = e.clientY; }, { passive: true });
    });
    list.addEventListener('pointerleave', hide);
    addEventListener('scroll', () => { if (active && !list.matches(':hover')) hide(); }, { passive: true });
  }
  // Keyboard: the preview docks beside the focused row.
  links.forEach((a) => {
    a.addEventListener('focus', () => {
      if (!a.matches(':focus-visible') || !matchMedia('(min-width: 901px)').matches) return;
      const r = a.getBoundingClientRect();
      show(a, r.left + r.width * .72, r.top + r.height / 2, true);
    });
    a.addEventListener('blur', () => { if (!list.matches(':hover')) hide(); });
  });

  // Shared element: the visible image of this project becomes the case-study hero.
  sec.addEventListener('click', (e) => {
    const a = e.target.closest('a[href$="-case-study.html"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    $$('[style*="view-transition-name"]', sec).forEach((el) => el.style.removeProperty('view-transition-name'));
    const candidates = [$('img', inner), ...$$('img', a)].filter((img) => img && img.checkVisibility?.() && img.getBoundingClientRect().width > 20);
    if (candidates[0] && (preview.classList.contains('is-on') || candidates[0] !== $('img', inner))) candidates[0].style.viewTransitionName = 'xp-hero';
    const name = $('.xw-name, .xe-name', a); if (name) name.style.viewTransitionName = 'xp-title';
    try { sessionStorage.setItem('xp:from', a.getAttribute('href')); } catch { /* storage off */ }
  }, true);

  // Modes: index (default) or a stacked full-screen exhibition.
  const build = () => {
    if (exhibit.childElementCount) return;
    exhibit.innerHTML = links.map((a, i) => `
      <a class="xe-panel" href="${a.getAttribute('href')}" style="--acc:${a.dataset.acc}" data-kind="${a.dataset.kind}">
        <span class="xe-num">${String(i + 1).padStart(2, '0')} / ${String(links.length).padStart(2, '0')}</span>
        <span class="xe-field">${$('.xw-field', a).textContent} · ${$('.xw-disc', a).textContent}</span>
        <span class="xe-name">${$('.xw-name', a).textContent}</span>
        <span class="xe-line">${$('.xw-line', a).textContent}</span>
        <span class="xe-shots">${a.dataset.imgs.split('|').map((s) => `<img src="${s}" alt="" loading="lazy" decoding="async">`).join('')}</span>
        <span class="xe-open">Open case study <span aria-hidden="true">&#8599;</span></span>
      </a>`).join('');
  };
  const setMode = (mode, focus) => {
    const ex = mode === 'exhibit';
    if (ex) build();
    exhibit.hidden = !ex; list.hidden = ex; $('.xw-cols', sec).hidden = ex;
    sec.dataset.mode = mode;
    $$('.xw-mode', sec).forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    try { sessionStorage.setItem('xw:mode', mode); } catch { /* */ }
    if (focus) (ex ? $('.xe-panel', exhibit) : $('.xw-link', list))?.focus({ preventScroll: true });
    hide();
  };
  $$('.xw-mode', sec).forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
  let saved = null; try { saved = sessionStorage.getItem('xw:mode'); } catch { /* */ }
  if (saved === 'exhibit') setMode('exhibit');
}

/* -------------------------------------------------------- 4. laboratory */
const hashStr = (s) => { let h = 2166136261; for (const c of s) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const hsl = (h, s, l) => `hsl(${Math.round(((h % 360) + 360) % 360)} ${Math.round(s)}% ${Math.round(l)}%)`;
const TONES = {
  calm: { sat: 38, ratio: 1.2, font: "'Inter', sans-serif", weight: 300, fieldWeight: 500, shift: 32, radius: 14 },
  bold: { sat: 82, ratio: 1.333, font: "'Bricolage Grotesque', sans-serif", weight: 800, fieldWeight: 800, shift: 165, radius: 0 },
  tech: { sat: 62, ratio: 1.25, font: "'JetBrains Mono', monospace", weight: 600, fieldWeight: 700, shift: 90, radius: 3 },
};

function brandLab() {
  const box = $('.xl-brand'); if (!box) return;
  const input = $('#xl-word', box), canvas = $('.xl-brand-mark canvas', box);
  const sw = $('.xl-swatches', box), spec = $('.xl-specimen', box), ui = $('.xl-ui', box), code = $('.xl-code', box), named = $('.xl-brand-name', box);
  let tone = 'bold', field;

  const compile = () => {
    const word = (input.value.trim() || 'Brand').slice(0, 12), T = TONES[tone], h0 = hashStr(word.toLowerCase());
    const hue = h0 % 360, hue2 = hue + T.shift;
    const pal = [
      ['primary', hsl(hue, T.sat, 56)], ['secondary', hsl(hue2, T.sat * .8, 62)],
      ['ink', hsl(hue, 14, 9)], ['surface', hsl(hue, 18, 93)], ['muted', hsl(hue, 10, 55)],
    ];
    const P = Object.fromEntries(pal);
    const steps = [-1, 0, 1, 2, 3, 4].map((n) => +(16 * T.ratio ** n).toFixed(1));
    box.style.cssText = `--b-primary:${P.primary};--b-secondary:${P.secondary};--b-ink:${P.ink};--b-surface:${P.surface};--b-muted:${P.muted};--b-font:${T.font};--b-weight:${T.weight};--b-radius:${T.radius}px`;
    sw.innerHTML = pal.map(([n, c]) => `<li style="--c:${c}"><span>${n}</span><code>${c}</code></li>`).join('');
    spec.innerHTML = `<p class="xl-spec-aa">Aa</p><ol>${steps.slice().reverse().map((px, i) => `<li><span>${px}px</span><span style="font-size:${Math.min(px, 44)}px">${word}</span></li>`).slice(0, 4).join('')}</ol>`;
    named.textContent = `${word}: ${tone} system, ratio ${T.ratio}, primary ${P.primary}.`;
    code.textContent = `:root {\n${pal.map(([n, c]) => `  --brand-${n}: ${c};`).join('\n')}\n  --brand-font: ${T.font};\n  --brand-weight: ${T.weight};\n  --brand-radius: ${T.radius}px;\n${steps.map((px, i) => `  --step-${i - 1}: ${(px / 16).toFixed(3)}rem;`).join('\n')}\n}`;
    const opts = { lines: [word.toUpperCase()], ink: P.ink, bone: P.surface, accent: P.primary, weight: T.fieldWeight, font: T.font.replace(/'/g, '"'), indent: [0] };
    if (field) field.set(opts);
    else field = new GlyphField(canvas, { ...opts, cell: innerWidth < 700 ? 6 : 8, lens: innerWidth < 700 ? 60 : 90, top: .14, bottom: .86, scrollScatter: false, host: canvas.parentElement });
    void ui;
  };
  let tmr; input.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(compile, 140); });
  $$('[data-tone]', box).forEach((b) => b.addEventListener('click', () => {
    tone = b.dataset.tone;
    $$('[data-tone]', box).forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    compile();
  }));
  fontsReady(['300 16px Inter', '800 40px "Bricolage Grotesque"', '600 16px "JetBrains Mono"']).then(compile);
}

function springLab() {
  const box = $('.xl-spring'); if (!box) return;
  const k = $('#xl-k', box), d = $('#xl-d', box), ko = $('#xl-k-out', box), dout = $('#xl-d-out', box);
  const canvas = $('canvas', box), g = canvas.getContext('2d'), code = $('.xl-spring-code', box);
  let curve = [], dur = 0, anim = null;

  const simulate = () => {
    const s = new Spring(0, { k: +k.value, d: +d.value }); s.target = 1;
    const pts = [0]; const dt = 1 / 120; let t = 0, still = 0;
    while (t < 4) { s.step(dt); t += dt; pts.push(s.value); if (Math.abs(s.value - 1) < .001 && Math.abs(s.v) < .01) { if (++still > 6) break; } else still = 0; }
    curve = pts; dur = Math.round(t * 1000);
    const n = 40, sample = Array.from({ length: n + 1 }, (_, i) => +pts[Math.round(i / n * (pts.length - 1))].toFixed(3));
    sample[n] = 1;
    code.textContent = `/* stiffness ${k.value}, damping ${d.value} */\ntransition: translate ${dur}ms linear(${sample.join(', ')});`;
    ko.value = ko.textContent = k.value; dout.value = dout.textContent = d.value;
  };

  const draw = (p = null) => {
    const r = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(r.width * dpr)) { canvas.width = Math.round(r.width * dpr); canvas.height = Math.round(r.height * dpr); }
    const W = r.width, H = r.height, cs = getComputedStyle(box);
    const bone = cs.getPropertyValue('--xp-bone').trim() || '#efece4', sig = cs.getPropertyValue('--xp-signal').trim() || '#ff4f1a', line = 'rgba(239,236,228,.14)';
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const pad = 28, top = 34, gh = H * .62, y = (v) => top + gh - v * gh * .8;
    g.strokeStyle = line; g.lineWidth = 1;
    [0, 1].forEach((v) => { g.beginPath(); g.moveTo(pad, y(v)); g.lineTo(W - pad, y(v)); g.stroke(); });
    g.fillStyle = 'rgba(239,236,228,.45)'; g.font = '500 10px "JetBrains Mono", monospace';
    g.fillText('REST', pad, y(0) + 14); g.fillText('TARGET', pad, y(1) - 6); g.fillText(`${dur} ms`, W - pad - 48, y(0) + 14);
    const peak = Math.max(...curve);
    if (peak > 1.005) g.fillText(`overshoot ${((peak - 1) * 100).toFixed(1)}%`, W - pad - 120, y(peak) - 8);
    g.strokeStyle = bone; g.lineWidth = 1.5; g.beginPath();
    curve.forEach((v, i) => { const x = pad + (i / (curve.length - 1)) * (W - pad * 2); i ? g.lineTo(x, y(v)) : g.moveTo(x, y(v)); });
    g.stroke();
    // weight on a rail
    const railY = H - 30; g.strokeStyle = line; g.beginPath(); g.moveTo(pad, railY); g.lineTo(W - pad, railY); g.stroke();
    const v = p === null ? 1 : curve[Math.min(curve.length - 1, p)];
    const bx = pad + v * (W - pad * 2 - 22) * .92;
    g.fillStyle = sig; g.fillRect(bx, railY - 22, 22, 22);
    if (p !== null) { const x = pad + (p / (curve.length - 1)) * (W - pad * 2); g.fillStyle = sig; g.beginPath(); g.arc(x, y(curve[p]), 4, 0, 7); g.fill(); }
  };

  const drop = () => {
    cancelAnimationFrame(anim);
    if (env.reduced) { draw(); return; }
    const t0 = performance.now();
    const step = (now) => {
      const p = Math.round(((now - t0) / 1000) * 120);
      if (p >= curve.length) { draw(); return; }
      draw(p); anim = requestAnimationFrame(step);
    };
    anim = requestAnimationFrame(step);
  };
  const update = () => { simulate(); drop(); };
  [k, d].forEach((el) => el.addEventListener('input', update));
  $$('[data-k]', box).forEach((b) => b.addEventListener('click', () => { k.value = b.dataset.k; d.value = b.dataset.d; update(); }));
  $('.xl-drop', box).addEventListener('click', drop);
  new ResizeObserver(() => draw()).observe(canvas);
  simulate(); draw();
  new IntersectionObserver(([en], o) => { if (en.isIntersecting) { drop(); o.disconnect(); } }, { threshold: .5 }).observe(canvas);
}

function copyButtons() {
  $$('.xl-copy').forEach((b) => b.addEventListener('click', async () => {
    const text = b.previousElementSibling.textContent, was = b.textContent;
    try { await navigator.clipboard.writeText(text); b.textContent = 'Copied'; }
    catch { const r = document.createRange(); r.selectNodeContents(b.previousElementSibling); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, press copy'; }
    setTimeout(() => { b.textContent = was; }, 1600);
  }));
}

function lab() {
  const sec = $('#lab'); if (!sec) return;
  const io = new IntersectionObserver(([en], o) => { if (!en.isIntersecting) return; o.disconnect(); brandLab(); springLab(); copyButtons(); }, { rootMargin: '400px 0px' });
  io.observe(sec);
}

/* Deep links (#work etc.) land precisely even though fonts and the world
   settle after first paint. Back/forward keeps the browser's own restore. */
function anchor() {
  const nav = performance.getEntriesByType('navigation')[0];
  if (!location.hash || location.hash.length < 2 || nav?.type === 'back_forward') return;
  let target; try { target = document.querySelector(location.hash); } catch { return; }
  if (!target) return;
  let user = false;
  const stop = () => { user = true; };
  ['wheel', 'touchstart', 'keydown'].forEach((ev) => addEventListener(ev, stop, { once: true, passive: true }));
  const go = () => { if (!user) target.scrollIntoView({ behavior: 'instant', block: 'start' }); };
  go(); document.fonts.ready.then(go); addEventListener('load', () => { go(); setTimeout(go, 400); }, { once: true });
}

onReady(() => {
  root.classList.add('xs');
  anchor();
  hero();
  continuity();
  work();
  lab();
});
