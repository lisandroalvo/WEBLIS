/* CaseStudyGallery v3 (Travelers Version 3 pilot). Gallery v2 (gallery.js) is kept unchanged.
   Desktop (>= 900 px): horizontal track.
   - ScrollController: wheel (vertical converted to horizontal), native trackpad X, arrow keys, Page Up/Down,
     Home/End and touch drag set a target; the track follows with frame-rate-independent exponential smoothing
     (x += (target - x) * (1 - e^(-12 dt))). Wheel input is clamped per event so a flick cannot jump slides.
   - MediaGL: one shared WebGL canvas draws every video slide as a subdivided plane at its DOM position.
     Scroll velocity (smoothed) bends the planes with a soft curve; it decays to zero when the track rests,
     so media are pixel-exact and undistorted at rest. Rounded corners are masked in the shader.
   - SceneTransition: each media slide enters over ~1 s (scale .6 -> 1, opacity, strong ease-out) when it comes
     into view and resets once fully off screen, so reverse scrolling replays it coherently.
   - The intro text moves at its own speeds and fades over the first quarter of a viewport of travel.
   - Video: loads when near, plays muted inline while at least half visible (the most visible one on phones),
     keeps playing while the track rests, pauses (keeping its time) when it leaves. Play/pause + replay buttons.
   Phones (< 900 px): native vertical scrolling, DOM video, CSS entrances, no WebGL.
   prefers-reduced-motion (or ?reduced): no distortion, no entrance motion, no autoplay, instant movement.
   Shared engine (docs/portfolio/gallery-system.md): a page may set its motion personality with
   <script type="application/json" id="sc-motion">{...}</script> (built from tools/showcase/presets/motion.json);
   missing keys keep the Travelers values below. Slides: figure.sc-scene.video (video) or .image (img, optional
   data-src for lazy loading; .tall for the full-height format); [data-skew] elements get the CSS velocity skew. */
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('reduced');
document.documentElement.classList.toggle('reduced', reduced);
const view = $('.sc-view'), track = $('.sc-track'), hint = $('.sc-hint');
const parts = [...document.querySelectorAll('.sc-intro .t')];
const slides = [...document.querySelectorAll('.sc-scene')];
const horizontal = () => innerWidth >= 900;
const skews = [...document.querySelectorAll('.pd-stagewrap,[data-skew]')];
const M = Object.assign({ smooth: 12, wheelMax: 160, enterSeconds: 1, enterFrom: .6, enterPower: 4, bend: .06, bendVelocity: 2600,
  radius: 18, introFade: .25, skewDeg: 2.2, keyPage: .6 }, (() => { try { return JSON.parse($('#sc-motion')?.textContent || '{}'); } catch (_) { return {}; } })());
const SMOOTH = M.smooth, WHEEL_MAX = M.wheelMax;
let x = 0, target = 0, max = 0, vel = 0, svel = 0, last = performance.now(), raf = 0;

function measure() {
  const l = track.lastElementChild.getBoundingClientRect(), pad = parseFloat(getComputedStyle(track).paddingRight) || 0;
  max = Math.max(0, track.scrollWidth - innerWidth, l.right + x + pad - innerWidth);
  target = clamp(target, 0, max); x = clamp(x, 0, max);
}

/* ---------------- MediaGL ---------------- */
const VS = `attribute vec2 p; uniform vec4 r; uniform vec2 vp; uniform float bend, sc; varying vec2 uv;
void main(){ uv = p; vec2 c = r.xy + r.zw * .5; vec2 q = r.xy + p * r.zw;
  q = c + (q - c) * sc;
  float k = sin(p.y * 3.14159265);                     // 0 at top and bottom edges, 1 across the middle
  q.x -= bend * k * r.w * BEND;                         // the slide bows against the direction of travel
  q.y += abs(bend) * (p.y - .5) * r.w * -.018;           // and draws in a touch vertically, like a sheet in air
  vec2 n = q / vp * 2. - 1.; gl_Position = vec4(n.x, -n.y, 0., 1.); }`;
const FS = `precision mediump float; uniform sampler2D t; uniform vec2 sz, tex; uniform float rad, a; varying vec2 uv;
void main(){ vec2 px = uv * sz; vec2 d = abs(px - sz * .5) - (sz * .5 - rad);
  float m = 1. - smoothstep(-.75, .75, length(max(d, 0.)) - rad);
  float s = sz.x / sz.y, ts = tex.x / tex.y; vec2 u = uv;                 // object-fit: cover
  if (ts > s) u.x = .5 + (u.x - .5) * s / ts; else u.y = .5 + (u.y - .5) * ts / s;
  gl_FragColor = texture2D(t, u) * m * a; }`;
let gl = null, prog, loc = {}, quad;
const media = slides.filter((s) => s.matches('.video,.image')).map((s) => ({ s, frame: s.querySelector('.sc-frame'), v: s.querySelector('video'), img: s.querySelector('.sc-frame>img'), tex: null, p: 0, on: false, cap: s.querySelector('figcaption') }));
function initGL() {
  if (reduced || !horizontal() || gl) return;
  const c = document.createElement('canvas'); c.className = 'gl-media'; c.setAttribute('aria-hidden', 'true');
  view.prepend(c);
  gl = c.getContext('webgl', { premultipliedAlpha: true, antialias: true, alpha: true });
  if (!gl) { c.remove(); return; }
  const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); return o; };
  prog = gl.createProgram(); gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS.replace('BEND', (+M.bend).toFixed(4)))); gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { gl = null; c.remove(); return; }
  gl.useProgram(prog);
  for (const k of ['r', 'vp', 'bend', 'sc', 'sz', 'tex', 'rad', 'a', 't']) loc[k] = gl.getUniformLocation(prog, k);
  const N = 24, v = [];                                   // subdivided plane: the bend needs vertices to bow
  for (let j = 0; j < N; j++) for (let i = 0; i <= N; i++) { v.push(i / N, j / N, i / N, (j + 1) / N); }
  quad = { buf: gl.createBuffer(), n: v.length / 2, N };
  gl.bindBuffer(gl.ARRAY_BUFFER, quad.buf); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW);
  const ap = gl.getAttribLocation(prog, 'p'); gl.enableVertexAttribArray(ap); gl.vertexAttribPointer(ap, 2, gl.FLOAT, false, 0, 0);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  for (const m of media) {
    m.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, m.tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 255]));
    m.poster = m.v ? Object.assign(new Image(), { src: m.v.getAttribute('poster') }) : m.img; m.hasFrame = false;
  }
  document.documentElement.classList.add('gl-on');
  resizeGL();
}
function resizeGL() {
  if (!gl) return; const c = gl.canvas, d = Math.min(devicePixelRatio || 1, 2);
  c.width = Math.round(innerWidth * d); c.height = Math.round(innerHeight * d); gl.viewport(0, 0, c.width, c.height);
}
function drawGL() {
  if (!gl) return false;
  gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
  const d = gl.canvas.width / innerWidth; let busy = false;
  gl.uniform2f(loc.vp, gl.canvas.width, gl.canvas.height);
  for (const m of media) {
    const r = m.frame.getBoundingClientRect();
    const vis = r.right > -40 && r.left < innerWidth + 40;
    // SceneTransition: ~1 s strong ease-out in; reset when fully off screen so it replays both ways
    if (r.left < innerWidth * .92 && r.right > innerWidth * .08) m.on = true;
    if (!vis) { m.on = false; m.p = 0; }
    const was = m.p; m.p = m.on ? Math.min(1, m.p + dtNow / M.enterSeconds) : m.p; if (m.p !== was && m.p < 1) busy = true;
    const e = 1 - Math.pow(1 - m.p, M.enterPower);
    m.frame.style.setProperty('--in', e.toFixed(3));
    if (!vis) continue;
    const src = m.v && m.v.readyState >= 2 ? m.v : (m.poster && m.poster.complete && m.poster.naturalWidth ? m.poster : null);
    gl.bindTexture(gl.TEXTURE_2D, m.tex);
    if (src && (src === m.v ? (!m.v.paused || !m.hasFrame || m.v.seeking || m.lastT !== m.v.currentTime) : m.hasFrame !== src.currentSrc)) {
      gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
      try { gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src); m.hasFrame = src === m.v ? true : src.currentSrc; m.tw = src.videoWidth || src.naturalWidth; m.th = src.videoHeight || src.naturalHeight; m.lastT = m.v && m.v.currentTime; } catch (_) {}
    }
    if (m.v && !m.v.paused) busy = true;
    if (!src && m.img && !m.img.complete) busy = true;                 // keep drawing until a lazy image arrives
    gl.uniform4f(loc.r, r.left * d, r.top * d, r.width * d, r.height * d);
    gl.uniform1f(loc.bend, clamp(svel / M.bendVelocity, -1, 1)); gl.uniform1f(loc.sc, M.enterFrom + (1 - M.enterFrom) * e);
    gl.uniform2f(loc.sz, r.width * d, r.height * d); gl.uniform2f(loc.tex, m.tw || 16, m.th || 9);
    gl.uniform1f(loc.rad, M.radius * d); gl.uniform1f(loc.a, e); gl.uniform1i(loc.t, 0);
    for (let j = 0; j < quad.N; j++) gl.drawArrays(gl.TRIANGLE_STRIP, j * (quad.N + 1) * 2, (quad.N + 1) * 2);
  }
  return busy;
}

/* ---------------- ScrollController + loop ---------------- */
let dtNow = 0;
function step(now) {
  raf = 0; const dt = Math.min(.05, Math.max(.001, (now - last) / 1000)); last = now; dtNow = dt;
  let moving = false;
  if (horizontal()) {
    const px = x;
    x = reduced ? target : x + (target - x) * (1 - Math.exp(-SMOOTH * dt));
    if (Math.abs(target - x) < .05) x = target;
    vel = (x - px) / dt; svel += (vel - svel) * (1 - Math.exp(-8 * dt));
    if (Math.abs(svel) < 2 && x === target) svel = 0;
    track.style.transform = `translate3d(${-x.toFixed(2)}px,0,0)`;
    const fade = clamp(1 - x / (innerWidth * M.introFade), 0, 1);
    for (const el of parts) { el.style.transform = `translate3d(${(x * +el.dataset.k).toFixed(1)}px,0,0)`; el.style.opacity = fade.toFixed(3); }
    // the interactive slide cannot be drawn by WebGL; it gets the same velocity response as a light CSS skew
    for (const el of skews) el.style.transform = reduced ? '' : `skewX(${clamp(-svel / M.bendVelocity, -1, 1) * M.skewDeg}deg)`;
    moving = x !== target || svel !== 0;
  }
  hint?.classList.toggle('gone', x > 40 || scrollY > 40);
  videos();
  const busy = drawGL();
  if (moving || busy) raf = requestAnimationFrame(step);
}
const go = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
addEventListener('wheel', (e) => {
  if (!horizontal() || e.ctrlKey) return;
  e.preventDefault();
  const u = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerWidth : 1;
  const d = (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * u;
  target = clamp(target + clamp(d, -WHEEL_MAX, WHEEL_MAX), 0, max); go();
}, { passive: false });
addEventListener('keydown', (e) => {
  if (!horizontal() || e.target.closest('input,textarea,select,[role=tablist]')) return;
  const page = innerWidth * M.keyPage;
  const m = { ArrowRight: page, ArrowDown: page, PageDown: page, ArrowLeft: -page, ArrowUp: -page, PageUp: -page };
  if (e.key in m) { target = clamp(target + m[e.key], 0, max); e.preventDefault(); go(); }
  if (e.key === 'Home') { target = 0; go(); } if (e.key === 'End') { target = max; go(); }
});
let drag = null;
view.addEventListener('pointerdown', (e) => { if (horizontal() && e.pointerType !== 'mouse' && !e.target.closest('.pd-stagewrap,.pd-tabs,[data-nodrag]')) drag = { x: e.clientX, t: target }; });
addEventListener('pointermove', (e) => { if (drag) { target = clamp(drag.t - (e.clientX - drag.x) * 1.4, 0, max); go(); } });
addEventListener('pointerup', () => { drag = null; });
addEventListener('scroll', go, { passive: true });
addEventListener('resize', () => { measure(); if (horizontal()) initGL(); resizeGL(); go(); });
track.addEventListener('focusin', (e) => {
  if (!horizontal()) return;
  const s = e.target.closest('.sc-scene'); if (!s) return;
  const r = s.getBoundingClientRect(); target = clamp(x + r.left + r.width / 2 - innerWidth / 2, 0, max); go();
});

/* ---------------- video lifecycle ---------------- */
const near = new IntersectionObserver((es) => {
  for (const e of es) {
    const v = e.target.querySelector('video'), im = e.target.querySelector('.sc-frame>img[data-src]');
    if (e.isIntersecting && im) { im.src = im.dataset.src; im.removeAttribute('data-src'); im.addEventListener('load', go, { once: true }); }
    if (e.isIntersecting && v && v.preload === 'none') { v.preload = 'auto'; for (const s of v.querySelectorAll('source[data-src]')) { s.src = s.dataset.src; s.removeAttribute('data-src'); } v.load(); }
  }
}, { rootMargin: '0px 60% 0px 60%' });
const seen = new IntersectionObserver((es) => { for (const e of es) if (e.intersectionRatio > .2) e.target.classList.add('in'); videos(); }, { threshold: [0, .2, .5] });
function ratio(el) {
  const r = el.getBoundingClientRect(), w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)), h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
  return (w * h) / Math.max(1, r.width * r.height);
}
function videos() {
  const list = slides.map((s) => ({ s, v: s.querySelector('video') })).filter((o) => o.v);
  let best = null;
  if (!horizontal()) for (const o of list) { const q = ratio(o.s.querySelector('.sc-frame')); if (q >= .5 && (!best || q > best.q)) best = { ...o, q }; }
  for (const { s, v } of list) {
    const vis = ratio(s.querySelector('.sc-frame'));
    const want = (horizontal() ? vis >= .5 : best && best.s === s) && !s.dataset.paused && (!reduced || s.dataset.user === '1');
    if (want && v.paused && v.readyState >= 2) v.play().then(go).catch((e) => { if (e && e.name === 'NotAllowedError') s.classList.add('needs-play'); });
    if (!want && !v.paused) v.pause();
  }
}
for (const s of slides) {
  near.observe(s); seen.observe(s);
  const v = s.querySelector('video'), b = s.querySelector('.sc-play'), rb = s.querySelector('.sc-replay');
  if (!v || !b) continue;
  const sync = () => { const on = !v.paused; b.setAttribute('aria-pressed', String(on)); b.querySelector('span').textContent = on ? 'Pause' : 'Play'; s.classList.toggle('playing', on); };
  v.addEventListener('play', () => { sync(); go(); }); v.addEventListener('pause', sync);
  v.addEventListener('canplay', () => { videos(); go(); }); v.addEventListener('seeked', go);
  b.addEventListener('click', () => { if (v.paused) { delete s.dataset.paused; s.dataset.user = '1'; v.play().catch(() => {}); } else { s.dataset.paused = '1'; delete s.dataset.user; v.pause(); } go(); });
  rb?.addEventListener('click', () => { v.currentTime = 0; delete s.dataset.paused; s.dataset.user = '1'; v.play().catch(() => {}); go(); });
  sync();
}
initGL(); measure(); go();
new ResizeObserver(() => { measure(); go(); }).observe(track);
addEventListener('load', () => { measure(); go(); });
requestAnimationFrame(() => document.body.classList.add('entered'));
window.__gallery = {
  to: (v) => { target = clamp(v, 0, max); go(); },
  center(sel) { const r = $(sel).getBoundingClientRect(); this.to(x + r.left + r.width / 2 - innerWidth / 2); },
  get x() { return x; }, get max() { return max; }, get vel() { return svel; }, get gl() { return !!gl; }, motion: M,
};
