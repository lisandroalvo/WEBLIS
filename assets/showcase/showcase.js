/* CaseStudyGallery controller: builds the page from projects.js, drives the horizontal track with
   eased wheel / trackpad / keyboard / drag input on desktop, and falls back to normal scrolling on phones. */
import { PROJECTS } from './projects.js';
import { createScene } from './scene.js';

const q = new URLSearchParams(location.search);
const P = PROJECTS[document.body.dataset.project];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches || q.has('reduced');
const $ = (s, r = document) => r.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- intro ----------
$('.sc-intro').innerHTML = `
  <div><div class="t" data-k=".2"><img class="sc-logo" src="${P.logo}" alt="${P.name} logo" width="228" height="78"><h1>${P.name}</h1></div>
  <div class="t" data-k=".13"><p>${P.intro}</p></div></div>
  <div class="sc-meta t" data-k=".06"><dl>${P.meta.map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join('')}</dl></div>`;
$('.sc-back').href = P.back;
$('.sc-next a').href = P.next.href;
$('.sc-next a').firstChild.textContent = P.next.name + ' ';

// ---------- scenes ----------
const heroCanvas = $('#hero-canvas');
let hero = null;
createScene(heroCanvas, P.scenes.hero, { reduced }).then((s) => { hero = s; window.__hero = s; });

// next scene, as a lightweight live preview (renders only while on screen)
const disc = $('#discovery-canvas');
if (disc && P.scenes.discovery) createScene(disc, P.scenes.discovery, { reduced: true });

// ---------- input ----------
const view = $('.sc-view'), track = $('.sc-track'), hint = $('.sc-hint');
const horizontal = () => innerWidth >= 900;
let x = 0, target = 0, max = 0, raf = 0;
const tParts = [...document.querySelectorAll('.sc-intro .t')];

function measure() { max = Math.max(0, track.scrollWidth - innerWidth); target = clamp(target, 0, max); x = clamp(x, 0, max); }
function heroProgress() {
  const f = $('.sc-scene.hero .sc-frame').getBoundingClientRect();
  if (horizontal()) { const c = f.left + f.width / 2 - innerWidth / 2; return clamp(-c / (f.width * 0.9), 0, 1); }
  const c = f.top + f.height / 2 - innerHeight / 2; return clamp(-c / (f.height * 1.1), 0, 1);
}
function step() {
  raf = 0;
  if (horizontal()) {
    x += (target - x) * (reduced ? 1 : 0.085);
    if (Math.abs(target - x) < 0.1) x = target;
    track.style.transform = `translate3d(${-x.toFixed(2)}px,0,0)`;
    for (const el of tParts) { el.style.transform = `translate3d(${(x * +el.dataset.k).toFixed(1)}px,0,0)`; el.style.opacity = clamp(1 - x / (innerWidth * 0.75), 0, 1).toFixed(3); }
  }
  hint.classList.toggle('gone', x > 40 || scrollY > 40);
  hero?.setProgress(heroProgress());
  if (horizontal() && x !== target) raf = requestAnimationFrame(step);
}
const go = () => { if (!raf) raf = requestAnimationFrame(step); };

addEventListener('wheel', (e) => {
  if (!horizontal()) return;
  e.preventDefault();
  const u = e.deltaMode === 1 ? 32 : e.deltaMode === 2 ? innerWidth : 1;
  target = clamp(target + (Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY) * u, 0, max);
  go();
}, { passive: false });
addEventListener('keydown', (e) => {
  if (!horizontal()) return;
  const page = innerWidth * 0.62;
  const map = { ArrowRight: page, ArrowDown: page, PageDown: page, ' ': page, ArrowLeft: -page, ArrowUp: -page, PageUp: -page };
  if (e.key in map) { target = clamp(target + map[e.key], 0, max); e.preventDefault(); go(); }
  if (e.key === 'Home') { target = 0; go(); } if (e.key === 'End') { target = max; go(); }
});
let drag = null;
view.addEventListener('pointerdown', (e) => { if (horizontal() && e.pointerType !== 'mouse') drag = { x: e.clientX, t: target }; });
addEventListener('pointermove', (e) => {
  if (drag) { target = clamp(drag.t - (e.clientX - drag.x) * 1.4, 0, max); go(); }
  const f = heroCanvas.getBoundingClientRect();
  hero?.setPointer(clamp((e.clientX - (f.left + f.width / 2)) / (f.width / 2), -1, 1), clamp((e.clientY - (f.top + f.height / 2)) / (f.height / 2), -1, 1));
});
addEventListener('pointerup', () => { drag = null; });
addEventListener('scroll', go, { passive: true });
addEventListener('resize', () => { measure(); go(); });
measure(); go();
window.__gallery = { center(sel) { const f = $(sel + ' .sc-frame'); const r = f.getBoundingClientRect(); this.to(x + r.left + r.width / 2 - innerWidth / 2); }, to: (v) => { target = clamp(v, 0, max); go(); }, get x() { return x; }, get max() { return max; } };
