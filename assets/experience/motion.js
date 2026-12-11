/* ==========================================================================
   motion.js — the motion engine for lisandroalvo.com
   No dependencies. Native browser APIs first:
     · CSS (tokens.css)            timing, easing, springs via linear()
     · CSS scroll-driven animation  parallax + scroll-linked transforms
     · IntersectionObserver        reveals, lazy effects, pausing
     · View Transition API         card → case study shared-element morphs
     · one shared rAF ticker       springs that sleep when settled
   Every behaviour is opt-in with a data attribute and respects
   prefers-reduced-motion, pointer type and Save-Data.
   ========================================================================== */

const root = document.documentElement;
const mq = (q) => window.matchMedia(q);
const reduceQuery = mq('(prefers-reduced-motion: reduce)');
const fineQuery = mq('(hover: hover) and (pointer: fine)');

export const env = {
  get reduced() { return reduceQuery.matches; },
  get fine() { return fineQuery.matches; },
  lowPower: Boolean(navigator.connection?.saveData) ||
    (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4,
  scrollTimeline: CSS.supports('animation-timeline: view()'),
};

/** JS mirror of tokens.css — springs are (stiffness, damping) with mass 1. */
export const TOKENS = {
  dur: { micro: 140, component: 320, section: 760, cinematic: 1200 },
  stagger: 42,
  spring: {
    snappy: { k: 380, d: 30 },
    soft: { k: 170, d: 18 },
    lazy: { k: 90, d: 16 },
    cursor: { k: 520, d: 38 },
  },
  intensity: { magnetic: 0.32, magneticInner: 0.16, tilt: 6, nameWeight: [260, 880] },
  scroll: { velocityDamp: 0.12, maxSkew: 7 },
};

/* ------------------------------------------------------------------ ticker */
const tasks = new Set();
let rafId = 0;
let last = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - (last || now)) / 1000) || 1 / 60;
  last = now;
  for (const task of [...tasks]) {
    if (task(dt, now) === false) tasks.delete(task);
  }
  rafId = tasks.size && !document.hidden ? requestAnimationFrame(frame) : 0;
  if (!rafId) last = 0;
}
/** Run fn(dt) every frame until it returns false. The loop sleeps when idle. */
export function tick(fn) {
  tasks.add(fn);
  if (!rafId && !document.hidden) rafId = requestAnimationFrame(frame);
  return () => tasks.delete(fn);
}
document.addEventListener('visibilitychange', () => {
  if (!document.hidden && tasks.size && !rafId) rafId = requestAnimationFrame(frame);
});

/* ------------------------------------------------------------------ spring */
export class Spring {
  constructor(value = 0, { k, d } = TOKENS.spring.snappy) {
    this.value = value; this.target = value; this.v = 0; this.k = k; this.d = d;
  }
  step(dt) {
    // semi-implicit Euler in small sub-steps: stable for stiff springs
    const n = Math.ceil(dt / (1 / 240));
    const h = dt / n;
    for (let i = 0; i < n; i++) {
      const a = -this.k * (this.value - this.target) - this.d * this.v;
      this.v += a * h;
      this.value += this.v * h;
    }
    return this.settled;
  }
  get settled() { return Math.abs(this.v) < 0.001 && Math.abs(this.value - this.target) < 0.001; }
  snap(v) { this.value = this.target = v; this.v = 0; }
}

/* -------------------------------------------------------------- split text */
/**
 * Wraps every word in .xp-word > .xp-word-inner (keeping nested markup such as
 * <span>, <strong>, <br>) and numbers words by visual line (--line). Screen
 * readers get the original text through aria-label on the element.
 * mode 'chars' additionally wraps characters (.xp-char, --ci).
 */
export function split(el, mode = 'lines') {
  if (el.dataset.split) return el;
  el.dataset.split = mode;
  const label = (el.innerText || el.textContent).replace(/\s+/g, ' ').trim();
  if (!el.hasAttribute('aria-label')) el.setAttribute('aria-label', label);
  let ci = 0;
  const walk = (node) => {
    for (const child of [...node.childNodes]) {
      if (child.nodeType === 3) {
        const parts = child.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        for (const part of parts) {
          if (!part) continue;
          if (/^\s+$/.test(part)) { frag.append(document.createTextNode(' ')); continue; }
          const word = document.createElement('span');
          word.className = 'xp-word';
          word.setAttribute('aria-hidden', 'true');
          const inner = document.createElement('span');
          inner.className = 'xp-word-inner';
          if (mode === 'chars') {
            for (const ch of part) {
              const c = document.createElement('span');
              c.className = 'xp-char';
              c.style.setProperty('--ci', ci++);
              c.textContent = ch;
              inner.append(c);
            }
          } else inner.textContent = part;
          word.append(inner);
          frag.append(word);
        }
        child.replaceWith(frag);
      } else if (child.nodeType === 1 && child.tagName !== 'BR' && child.tagName !== 'SVG' && child.tagName !== 'svg') {
        walk(child);
      }
    }
  };
  walk(el);
  numberLines(el);
  return el;
}
function numberLines(el) {
  let line = -1, top = null;
  for (const w of el.querySelectorAll('.xp-word')) {
    const t = Math.round(w.offsetTop);
    if (top === null || Math.abs(t - top) > 4) { line++; top = t; }
    w.style.setProperty('--line', line);
  }
  el.style.setProperty('--lines', line + 1);
}

/* ----------------------------------------------------------------- reveals */
const revealObserver = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (!e.isIntersecting) continue;
    e.target.classList.add('is-in');
    revealObserver.unobserve(e.target);
    e.target.dispatchEvent(new CustomEvent('xp:reveal'));
  }
}, { rootMargin: '0px 0px -10% 0px', threshold: 0.01 });

/** data-reveal="lines | chars | rise | mask | fade | stagger" */
export function reveal(el, type = el.dataset.reveal || 'rise') {
  el.dataset.reveal = type;
  if (type === 'lines' || type === 'chars') split(el, type);
  if (type === 'stagger') [...el.children].forEach((c, i) => c.style.setProperty('--si', i));
  revealObserver.observe(el);
}

/* --------------------------------------------------------------- count up */
export function countUp(el) {
  const raw = el.textContent.trim();
  const m = raw.match(/^([^\d]*)([\d,.]+)(.*)$/);
  if (!m) return;
  const [, pre, num, post] = m;
  const target = parseFloat(num.replace(/,/g, ''));
  const decimals = (num.split('.')[1] || '').length;
  const fmt = (v) => pre + v.toLocaleString('en-US', { minimumFractionDigits: decimals, maximumFractionDigits: decimals }) + post;
  el.setAttribute('aria-label', raw);
  if (env.reduced) return;
  el.textContent = fmt(0);
  const run = () => {
    const t0 = performance.now(), dur = 1500;
    tick((dt, now) => {
      const p = Math.min(1, (now - t0) / dur);
      const eased = 1 - Math.pow(2, -10 * p);
      el.textContent = fmt(p >= 1 ? target : target * eased);
      return p < 1;
    });
  };
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { io.disconnect(); run(); } }, { threshold: 0.6 });
  io.observe(el);
}

/* ------------------------------------------------------------ pointer state */
export const pointer = { x: innerWidth / 2, y: innerHeight / 2, active: false };
addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse') return;
  pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
}, { passive: true });
document.addEventListener('pointerleave', () => { pointer.active = false; });

/* ---------------------------------------------------------------- magnetic */
/** data-magnetic: the element leans toward the cursor; its label leans further. */
export function magnetic(el) {
  if (!env.fine || env.reduced) return;
  const sx = new Spring(0, TOKENS.spring.snappy), sy = new Spring(0, TOKENS.spring.snappy);
  const inner = el.querySelector('.xp-mag-inner');
  let running = false;
  const loop = (dt) => {
    const a = sx.step(dt), b = sy.step(dt);
    el.style.translate = `${sx.value.toFixed(2)}px ${sy.value.toFixed(2)}px`;
    if (inner) inner.style.translate = `${(sx.value * 0.5).toFixed(2)}px ${(sy.value * 0.5).toFixed(2)}px`;
    if (a && b) { running = false; return false; }
  };
  const go = () => { if (!running) { running = true; tick(loop); } };
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    sx.target = (e.clientX - (r.left + r.width / 2)) * TOKENS.intensity.magnetic;
    sy.target = (e.clientY - (r.top + r.height / 2)) * TOKENS.intensity.magnetic;
    go();
  });
  el.addEventListener('pointerleave', () => { sx.target = 0; sy.target = 0; go(); });
}

/* ------------------------------------------------- direction-aware fill */
/** data-fill: a fill sweeps in from the edge the pointer entered through. */
export function directionalFill(el) {
  const set = (e) => {
    const r = el.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5;
    const y = (e.clientY - r.top) / r.height - 0.5;
    const horizontal = Math.abs(x) * r.height > Math.abs(y) * r.width;
    el.style.setProperty('--fx', horizontal ? (x > 0 ? '101%' : '-101%') : '0%');
    el.style.setProperty('--fy', horizontal ? '0%' : (y > 0 ? '101%' : '-101%'));
  };
  el.addEventListener('pointerenter', set);
  el.addEventListener('pointerleave', set);
}

/* -------------------------------------------------------------------- tilt */
/** data-tilt: a card turns toward the cursor in 3D, with a light that follows. */
export function tilt(el) {
  if (!env.fine || env.reduced) return;
  const rx = new Spring(0, TOKENS.spring.soft), ry = new Spring(0, TOKENS.spring.soft);
  let running = false;
  const max = Number(el.dataset.tilt) || TOKENS.intensity.tilt;
  const loop = (dt) => {
    const a = rx.step(dt), b = ry.step(dt);
    el.style.setProperty('--rx', `${rx.value.toFixed(3)}deg`);
    el.style.setProperty('--ry', `${ry.value.toFixed(3)}deg`);
    if (a && b) { running = false; return false; }
  };
  const go = () => { if (!running) { running = true; tick(loop); } };
  el.addEventListener('pointermove', (e) => {
    const r = el.getBoundingClientRect();
    const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
    ry.target = (px - 0.5) * max * 2;
    rx.target = (0.5 - py) * max * 2;
    el.style.setProperty('--lx', `${(px * 100).toFixed(1)}%`);
    el.style.setProperty('--ly', `${(py * 100).toFixed(1)}%`);
    go();
  });
  el.addEventListener('pointerleave', () => { rx.target = 0; ry.target = 0; go(); });
}

/* ------------------------------------------------------ contextual cursor */
/** A follower ring (the native cursor stays). data-cursor="Label" grows it into a label. */
export function cursor() {
  if (!env.fine || env.reduced) return;
  const ring = document.createElement('div');
  ring.className = 'xp-cursor';
  ring.setAttribute('aria-hidden', 'true');
  ring.innerHTML = '<span class="xp-cursor-label"></span>';
  document.body.append(ring);
  const label = ring.firstChild;
  const x = new Spring(pointer.x, TOKENS.spring.cursor), y = new Spring(pointer.y, TOKENS.spring.cursor);
  let running = false;
  const loop = (dt) => {
    x.target = pointer.x; y.target = pointer.y;
    const a = x.step(dt), b = y.step(dt);
    ring.style.translate = `${x.value.toFixed(1)}px ${y.value.toFixed(1)}px`;
    if (a && b) { running = false; return false; }
  };
  addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    ring.classList.add('is-on');
    if (!running) { running = true; tick(loop); }
    const target = e.target.closest?.('[data-cursor], a, button, [role="tab"], input, textarea, select, label');
    const text = target?.dataset?.cursor || '';
    ring.dataset.mode = text ? 'label' : target ? (target.matches('input, textarea, select') ? 'text' : 'link') : '';
    if (label.textContent !== text) label.textContent = text;
  }, { passive: true });
  document.addEventListener('pointerleave', () => ring.classList.remove('is-on'));
  addEventListener('pointerdown', () => ring.classList.add('is-down'));
  addEventListener('pointerup', () => ring.classList.remove('is-down'));
}

/* ----------------------------------------------------- velocity marquee */
/** .xp-marquee: drifts on its own, speeds up and leans with scroll velocity. */
export function marquee(el) {
  const track = el.querySelector('.xp-marquee-track');
  if (!track || env.reduced) return;
  const anim = track.getAnimations()[0];
  let lastY = scrollY, vel = 0, visible = false, running = false;
  const skew = new Spring(0, TOKENS.spring.soft);
  const loop = (dt) => {
    const y = scrollY;
    const raw = (y - lastY) / Math.max(dt, 0.001);
    lastY = y;
    vel += (raw - vel) * TOKENS.scroll.velocityDamp;
    const dir = vel < -40 ? -1 : 1;
    if (anim) anim.playbackRate = dir * (1 + Math.min(Math.abs(vel) / 380, 5));
    skew.target = Math.max(-TOKENS.scroll.maxSkew, Math.min(TOKENS.scroll.maxSkew, -vel / 260));
    skew.step(dt);
    track.style.setProperty('--skew', `${skew.value.toFixed(2)}deg`);
    if (!visible && skew.settled && Math.abs(vel) < 1) { running = false; return false; }
  };
  const start = () => { if (!running) { running = true; lastY = scrollY; tick(loop); } };
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    anim && (visible ? anim.play() : anim.pause());
    if (visible) start();
  }).observe(el);
  addEventListener('scroll', () => visible && start(), { passive: true });
}

/* ------------------------------------------------ scroll progress fallback */
/**
 * Elements with data-progress get --xp-p (0 → 1) as they cross the viewport.
 * Browsers with scroll-driven animations do this in CSS instead (no JS work).
 */
export function progress(els) {
  if (env.scrollTimeline || !els.length) return;
  const live = new Set();
  const io = new IntersectionObserver((entries) => entries.forEach((e) => (e.isIntersecting ? live.add(e.target) : live.delete(e.target))));
  els.forEach((el) => io.observe(el));
  let queued = false;
  const update = () => {
    queued = false;
    const vh = innerHeight;
    for (const el of live) {
      const r = el.getBoundingClientRect();
      const p = (vh - r.top) / (vh + r.height);
      el.style.setProperty('--xp-p', Math.max(0, Math.min(1, p)).toFixed(4));
    }
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(update); } }, { passive: true });
  update();
}

/* ------------------------------------------------------ page transitions */
/**
 * Cross-document View Transitions (same origin). The element that is about to
 * travel gets view-transition-name: xp-hero on click, so the card preview
 * morphs into the case study hero. pagereveal names the matching element on
 * arrival; a plain crossfade remains wherever names don't match.
 */
export function linkTransitions(selector = 'a[href$="-case-study.html"]') {
  document.addEventListener('click', (e) => {
    const a = e.target.closest(selector);
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    document.querySelectorAll('[style*="xp-hero"]').forEach((n) => n.style.removeProperty('view-transition-name'));
    const shot = a.querySelector('.work-screen, img');
    if (shot) shot.style.viewTransitionName = 'xp-hero';
    const title = a.querySelector('h3');
    if (title) title.style.viewTransitionName = 'xp-title';
    try { sessionStorage.setItem('xp:from', a.getAttribute('href')); } catch { /* private mode */ }
  });
}

/* --------------------------------------------------------------- utilities */
export const onReady = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn, { once: true }) : fn());
export const idle = (fn, timeout = 1200) => ('requestIdleCallback' in window ? requestIdleCallback(fn, { timeout }) : setTimeout(fn, 200));
