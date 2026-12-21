/* CaseStudyGallery v2: video and image slides on one horizontal track (desktop), vertical on phones.
   - Wheel, trackpad, arrow keys, Page Up/Down, Home/End and touch drag move the track with a short ease.
   - Videos load only when near the viewport, play muted inline while at least half visible, pause otherwise.
   - prefers-reduced-motion: no autoplay (poster + play button), no eased movement, no entrance motion. */
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || new URLSearchParams(location.search).has('reduced');
document.documentElement.classList.toggle('reduced', reduced);

const view = $('.sc-view'), track = $('.sc-track'), hint = $('.sc-hint');
const parts = [...document.querySelectorAll('.sc-intro .t')];
const horizontal = () => innerWidth >= 900;
let x = 0, target = 0, max = 0, raf = 0;

function measure() {
  // measured from the last item: WebKit under-reports scrollWidth for flex items sized by aspect-ratio
  const last = track.lastElementChild.getBoundingClientRect(), pad = parseFloat(getComputedStyle(track).paddingRight) || 0;
  max = Math.max(0, track.scrollWidth - innerWidth, last.right + x + pad - innerWidth);
  target = clamp(target, 0, max); x = clamp(x, 0, max);
}
function step() {
  raf = 0;
  if (horizontal()) {
    x += (target - x) * (reduced ? 1 : 0.09);
    if (Math.abs(target - x) < 0.1) x = target;
    track.style.transform = `translate3d(${-x.toFixed(2)}px,0,0)`;
    for (const el of parts) { el.style.transform = `translate3d(${(x * +el.dataset.k).toFixed(1)}px,0,0)`; el.style.opacity = clamp(1 - x / (innerWidth * .7), 0, 1).toFixed(3); }
    if (x !== target) raf = requestAnimationFrame(step);
  }
  hint?.classList.toggle('gone', x > 40 || scrollY > 40);
  if (typeof videos === 'function') videos();
}
const go = () => { if (!raf) raf = requestAnimationFrame(step); };
addEventListener('wheel', (e) => {
  if (!horizontal() || e.ctrlKey) return;
  e.preventDefault();
  const u = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerWidth : 1;
  target = clamp(target + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * u, 0, max); go();
}, { passive: false });
addEventListener('keydown', (e) => {
  if (!horizontal() || e.target.closest('input,textarea,select')) return;
  const page = innerWidth * .6;
  const m = { ArrowRight: page, ArrowDown: page, PageDown: page, ArrowLeft: -page, ArrowUp: -page, PageUp: -page };
  if (e.key in m) { target = clamp(target + m[e.key], 0, max); e.preventDefault(); go(); }
  if (e.key === 'Home') { target = 0; go(); } if (e.key === 'End') { target = max; go(); }
});
let drag = null;
view.addEventListener('pointerdown', (e) => { if (horizontal() && e.pointerType !== 'mouse') drag = { x: e.clientX, t: target }; });
addEventListener('pointermove', (e) => { if (drag) { target = clamp(drag.t - (e.clientX - drag.x) * 1.4, 0, max); go(); } });
addEventListener('pointerup', () => { drag = null; });
addEventListener('scroll', go, { passive: true });
addEventListener('resize', () => { measure(); go(); });
// keyboard focus inside the track brings that slide into view
track.addEventListener('focusin', (e) => {
  if (!horizontal()) return;
  const s = e.target.closest('.sc-scene'); if (!s) return;
  const r = s.getBoundingClientRect(); target = clamp(x + r.left + r.width / 2 - innerWidth / 2, 0, max); go();
});

// ---------- slides: entrance + video lifecycle ----------
const slides = [...document.querySelectorAll('.sc-scene')];
const near = new IntersectionObserver((es) => {
  for (const e of es) {
    const v = e.target.querySelector('video');
    if (e.isIntersecting && v && v.preload === 'none') { v.preload = 'auto'; for (const s of v.querySelectorAll('source[data-src]')) { s.src = s.dataset.src; s.removeAttribute('data-src'); } v.load(); }
  }
}, { rootMargin: '0px 60% 0px 60%' });
const seen = new IntersectionObserver((es) => {
  for (const e of es) {
    const s = e.target, v = s.querySelector('video');
    if (e.intersectionRatio > .2) s.classList.add('in');
  }
  videos();
}, { threshold: [0, .2, .5, .8] });
// play a film only while at least half of it is on screen; checked from geometry on every track move,
// so it works the same in every engine and whether the track is moved by transform or by page scroll
function ratio(el) {
  const r = el.getBoundingClientRect(), w = Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)), h = Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0));
  return (w * h) / Math.max(1, r.width * r.height);
}
function videos() {
  for (const s of slides) {
    const v = s.querySelector('video'); if (!v) continue;
    const want = ratio(s.querySelector('.sc-frame')) >= .5 && !s.dataset.paused && (!reduced || s.dataset.user === '1');
    if (want && v.paused && v.readyState >= 2) v.play().catch(() => s.classList.add('needs-play'));
    if (!want && !v.paused) v.pause();
  }
}
for (const s of slides) {
  near.observe(s); seen.observe(s);
  const v = s.querySelector('video'), b = s.querySelector('.sc-play');
  if (!v || !b) continue;
  const sync = () => { const on = !v.paused; b.setAttribute('aria-pressed', String(on)); b.querySelector('span').textContent = on ? 'Pause' : 'Play'; s.classList.toggle('playing', on); };
  v.addEventListener('play', sync); v.addEventListener('pause', sync);
  v.addEventListener('canplay', videos);
  b.addEventListener('click', () => { if (v.paused) { delete s.dataset.paused; s.dataset.user = '1'; v.play(); } else { s.dataset.paused = '1'; delete s.dataset.user; v.pause(); } });
  sync();
}
measure(); go();
new ResizeObserver(() => { measure(); go(); }).observe(track);
addEventListener('load', () => { measure(); go(); });
requestAnimationFrame(() => document.body.classList.add('entered'));
window.__gallery = { to: (v) => { target = clamp(v, 0, max); go(); }, center(sel) { const r = $(sel).getBoundingClientRect(); this.to(x + r.left + r.width / 2 - innerWidth / 2); }, get x() { return x; }, get max() { return max; } };
