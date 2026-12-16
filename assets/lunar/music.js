/* The original soundtrack. One player for the whole site, separate from the interface sounds (audio.js).

   - On by default. Where the browser already allows sound it starts at once; otherwise at the visitor's first click,
     tap or key anywhere (until then it is waiting, not off, and nothing is downloaded). A visitor who turns the
     music off is never overridden.
   - The choice and the volume persist (localStorage 'bti:music', 'bti:music-vol'); the place in the track carries
     over between the homepage and the case studies (sessionStorage 'bti:music-pos').
   - Streamed from one AAC file; the loop is a 4 s crossfade between two players, all fades in Web Audio (the only
     volume iOS honours). Browsers that block sound until a gesture get it at the visitor's next click, tap or key. */
const KEY = 'bti:music', VOL = 'bti:music-vol', POS = 'bti:music-pos';
const SRC = new URL('./music/soundtrack.m4a?v=1', import.meta.url).href;
const LOOP_AT = 393.5, XF = 4, FADE_IN = 2.5, FADE_OUT = 1.2;
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch { /* private mode */ } return null; };

let ctx = null, master = null, players = [], cur = 0, playing = false, xfading = false, tick = 0, armed = false;
let vol = Math.min(1, Math.max(0, parseFloat(store(VOL) ?? '0.5') || 0));
const listeners = new Set();
const level = () => vol * vol * .56;              // a perceptual curve; 50% sits about 17 dB under the track's own level

function build() {
  if (ctx) return true;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return false;
  ctx = new AC(); master = ctx.createGain(); master.gain.value = 0; master.connect(ctx.destination);
  players = [0, 1].map(() => {
    const el = new Audio(); el.preload = 'none'; el.crossOrigin = 'anonymous'; el.src = SRC; el.setAttribute('playsinline', '');
    const g = ctx.createGain(); g.gain.value = 0; ctx.createMediaElementSource(el).connect(g).connect(master);
    return { el, g };
  });
  addEventListener('pagehide', save); document.addEventListener('visibilitychange', () => { if (document.hidden) save(); });
  return true;
}
function save() { if (!players.length) return; try { sessionStorage.setItem(POS, JSON.stringify({ t: players[cur].el.currentTime, at: Date.now(), on: playing })); } catch { /* none */ } }
function resumeAt() { try { const p = JSON.parse(sessionStorage.getItem(POS) || 'null'); if (p && Date.now() - p.at < 30 * 60e3 && p.t < LOOP_AT) return p.t; } catch { /* none */ } return 0; }

async function start() {
  if (playing || !build()) return;
  playing = true; emit();
  try {
    // a resume the browser does not allow yet can stay pending: give it a moment, then wait for a gesture instead
    if (ctx.state !== 'running') await Promise.race([ctx.resume(), new Promise((r) => setTimeout(r, 400))]);
    if (ctx.state !== 'running') throw new Error('not allowed yet');
    const P = players[cur], t = ctx.currentTime;
    if (P.el.paused) {
      if (!P.el.currentTime) { const r = resumeAt(); if (r) { if (P.el.readyState >= 1) P.el.currentTime = r; else P.el.addEventListener('loadedmetadata', () => { P.el.currentTime = r; }, { once: true }); } }
      P.g.gain.cancelScheduledValues(t); P.g.gain.setValueAtTime(1, t); await P.el.play();
    }
    master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(level(), t + FADE_IN);
    clearInterval(tick); tick = setInterval(loop, 250);
  } catch { playing = false; emit(); arm(); }          // blocked until a gesture: try again at the next one
}
function stop() {
  if (!playing) return;
  playing = false; emit(); save();
  const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + FADE_OUT);
  setTimeout(() => { if (!playing) { players.forEach((p) => p.el.pause()); clearInterval(tick); } }, FADE_OUT * 1000 + 100);
}
// the seamless loop: near the end the other player starts from the top and the two cross over
function loop() {
  const A = players[cur], B = players[1 - cur];
  if (!playing || xfading || A.el.currentTime < LOOP_AT) return;
  xfading = true;
  const t = ctx.currentTime;
  B.el.currentTime = 0; B.g.gain.cancelScheduledValues(t); B.g.gain.setValueAtTime(0, t); B.g.gain.linearRampToValueAtTime(1, t + XF);
  A.g.gain.cancelScheduledValues(t); A.g.gain.setValueAtTime(1, t); A.g.gain.linearRampToValueAtTime(0, t + XF);
  B.el.play().catch(() => {});
  setTimeout(() => { A.el.pause(); A.el.currentTime = 0; cur = 1 - cur; xfading = false; }, XF * 1000 + 200);
}
// waiting for permission: the first valid gesture anywhere starts it (touchend for iOS; scrolling never counts)
const GESTURES = ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend'];
function arm() {
  if (armed) return; armed = true; emit();
  const go = (e) => {
    if (e?.target?.closest?.('.l-mu')) return;           // a press on the music control itself decides for itself
    if (store(KEY) === 'off') { disarm(); return; }
    if (!playing) start().then(() => { if (playing) disarm(); });
  };
  const disarm = () => { GESTURES.forEach((n) => removeEventListener(n, go, true)); armed = false; emit(); };
  GESTURES.forEach((n) => addEventListener(n, go, true));
}
function setVol(v) {
  vol = Math.min(1, Math.max(0, v)); store(VOL, String(vol));
  if (ctx && playing) { const t = ctx.currentTime; master.gain.cancelScheduledValues(t); master.gain.setTargetAtTime(level(), t, .08); }
}
const wanted = () => store(KEY) !== 'off';
function emit() { const w = !playing && wanted(); listeners.forEach((f) => f(playing, w)); }

export const music = {
  get on() { return playing; },
  /** the visitor turns the music on or off; remembered */
  set(on) { store(KEY, on ? 'on' : 'off'); if (on) start(); else { stop(); emit(); } },
  /** playing → off; off → on; waiting for permission → start now (the press is the gesture) */
  toggle() { this.set(!playing); },
  get waiting() { return !playing && wanted(); },
  /** the site's sound was allowed: the music comes with it, unless the visitor has turned the music off */
  consent() { if (store(KEY) !== 'off') { store(KEY, 'on'); start(); } },
  onChange(f) { listeners.add(f); f(playing, !playing && wanted()); },
};
// on by default: the music begins with the visitor's first click, tap or key, unless they have turned it off
if (wanted()) {
  // already allowed (a returning visitor's browser, or one that permits sound): begin; otherwise wait for a gesture
  const allowed = navigator.getAutoplayPolicy?.('mediaelement') === 'allowed' || navigator.userActivation?.hasBeenActive;
  if (allowed || (build() && ctx.state === 'running')) start(); else arm();   // start() falls back to waiting if the element is still refused
}
// read-only, for checking
Object.defineProperty(window, '__music', { value: { get state() { return { playing, cur, xfading, gain: master?.gain.value ?? 0, ctx: ctx?.state, t: players.map((p) => +p.el.currentTime.toFixed(2)), paused: players.map((p) => p.el.paused), vol }; }, seek(x) { if (players[cur]) players[cur].el.currentTime = x; } } });

/* ---------------------------------------------------------------- the control: beside the sound button */
const CSS = `
.l-mu{position:relative;display:inline-flex;align-items:center;gap:2px;margin-right:14px;color:inherit;font:inherit}
.l-mu button{all:unset;cursor:pointer;display:inline-flex;align-items:center;gap:8px;height:24px;color:inherit;opacity:.82;transition:opacity .3s}
.l-mu button:hover,.l-mu button:focus-visible{opacity:1}
.l-mu button:focus-visible{outline:1px solid currentColor;outline-offset:4px}
.l-mu-eq{position:relative;display:inline-flex;align-items:flex-end;gap:2px;height:12px;width:15px}
.l-mu-eq i{width:1.5px;height:100%;background:currentColor;transform-origin:bottom;transform:scaleY(.12);transition:transform .5s}
.l-mu.is-on .l-mu-eq i{animation:l-mu-b 1.1s ease-in-out infinite alternate}
.l-mu.is-on .l-mu-eq i:nth-child(2){animation-duration:.8s;animation-delay:-.3s}.l-mu.is-on .l-mu-eq i:nth-child(3){animation-duration:1.4s;animation-delay:-.7s}.l-mu.is-on .l-mu-eq i:nth-child(4){animation-duration:.95s;animation-delay:-.2s}
@keyframes l-mu-b{0%{transform:scaleY(.25)}100%{transform:scaleY(1)}}
.l-mu:not(.is-on):not(.is-wait) .l-mu-eq::after{content:'';position:absolute;left:-2px;right:-2px;top:50%;height:1px;background:currentColor;transform:rotate(-38deg);opacity:.9}
.l-mu-t{font-size:9.5px;letter-spacing:.22em;text-transform:uppercase}
.l-mu-more{width:16px;justify-content:center;font-size:12px;line-height:1}
.l-mu-pop{position:absolute;right:-6px;top:calc(100% + 12px);z-index:60;width:248px;padding:16px 18px 14px;background:rgba(8,8,10,.82);-webkit-backdrop-filter:blur(14px);backdrop-filter:blur(14px);border:1px solid rgba(235,230,222,.12);color:#ece6dd;text-align:left;opacity:0;visibility:hidden;transform:translateY(-4px);transition:opacity .35s,transform .35s,visibility 0s linear .35s}
.l-mu.is-open .l-mu-pop,.l-mu:hover .l-mu-pop,.l-mu:focus-within .l-mu-pop{opacity:1;visibility:visible;transform:none;transition:opacity .35s,transform .35s,visibility 0s}
.l-mu-pop::before{content:'';position:absolute;left:0;right:0;top:-14px;height:14px}
.l-mu-k{margin:0 0 7px;font-size:9px;letter-spacing:.32em;text-transform:uppercase;color:rgba(236,230,221,.55)}
.l-mu-c{margin:0;font-size:15px;font-weight:300;letter-spacing:.02em}
.l-mu-s{margin:6px 0 0;font-size:11.5px;line-height:1.5;color:rgba(236,230,221,.62)}
.l-mu-v{display:flex;align-items:center;gap:12px;margin-top:14px;padding-top:12px;border-top:1px solid rgba(235,230,222,.1);font-size:9px;letter-spacing:.26em;text-transform:uppercase;color:rgba(236,230,221,.55)}
.l-mu-v input{flex:1;height:18px;margin:0;background:transparent;-webkit-appearance:none;appearance:none;cursor:pointer}
.l-mu-v input::-webkit-slider-runnable-track{height:1px;background:rgba(236,230,221,.35)}
.l-mu-v input::-moz-range-track{height:1px;background:rgba(236,230,221,.35)}
.l-mu-v input::-webkit-slider-thumb{-webkit-appearance:none;width:11px;height:11px;margin-top:-5px;border-radius:50%;background:#ece6dd}
.l-mu-v input::-moz-range-thumb{width:11px;height:11px;border:0;border-radius:50%;background:#ece6dd}
.l-mu-v input:focus-visible{outline:1px solid #ece6dd;outline-offset:3px}
@media (max-width:760px){.l-mu{margin-right:8px}.l-mu-t{display:none}.l-mu-pop{position:fixed;right:12px;left:auto;top:92px;width:min(270px,calc(100vw - 24px))}}
@media (max-width:760px),(hover:none){.l-mu:not(.is-open) .l-mu-pop{opacity:0;visibility:hidden;transition:opacity .35s,transform .35s,visibility 0s linear .35s}}
@media (prefers-reduced-motion:reduce){.l-mu.is-on .l-mu-eq i{animation:none;transform:scaleY(.7)}.l-mu.is-on .l-mu-eq i:nth-child(2n){transform:scaleY(.45)}}
`;
let n = 0;
/** place the control before the given element (the sound button); `play` makes the interface sounds */
export function mountMusic(before, play = () => {}) {
  if (!before) return;
  if (!document.getElementById('l-mu-css')) document.head.append(Object.assign(document.createElement('style'), { id: 'l-mu-css', textContent: CSS }));
  const id = `l-mu-pop-${++n}`, w = document.createElement('div'); w.className = 'l-mu';
  w.innerHTML = `<button type="button" class="l-mu-btn" aria-pressed="false" data-sound-click="none"><span class="l-mu-eq" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="l-mu-t">Music</span></button>`
    + `<button type="button" class="l-mu-more" aria-expanded="false" aria-controls="${id}" aria-label="Soundtrack credit and volume" data-sound-click="none"><span aria-hidden="true">+</span></button>`
    + `<div class="l-mu-pop" id="${id}" role="group" aria-label="Soundtrack"><p class="l-mu-k">Original soundtrack</p><p class="l-mu-c">by Lisandro Alvo</p>`
    + `<p class="l-mu-s">Created exclusively for this immersive experience.</p>`
    + `<label class="l-mu-v">Volume <input type="range" min="0" max="100" step="1" aria-label="Music volume"></label></div>`;
  before.before(w);
  const btn = w.querySelector('.l-mu-btn'), more = w.querySelector('.l-mu-more'), range = w.querySelector('input'), t = w.querySelector('.l-mu-t');
  range.value = Math.round(vol * 100);
  music.onChange((on, waiting) => {
    w.classList.toggle('is-on', on); w.classList.toggle('is-wait', !!waiting); btn.setAttribute('aria-pressed', String(on || !!waiting));
    btn.setAttribute('aria-label', on ? 'Music on: original soundtrack by Lisandro Alvo' : waiting ? 'Music on: starts with your first click, tap or key' : 'Music off');
    t.textContent = on || waiting ? 'Music' : 'Music off';
  });
  btn.addEventListener('click', () => { const on = !music.on; play(on ? 'toggle-on' : 'toggle-off'); music.set(on); });
  const pop = w.querySelector('.l-mu-pop');
  // on a phone the panel is pinned under the bar, clear of the buttons that open and close it
  const open = (o) => { if (o && matchMedia('(max-width: 760px)').matches) pop.style.top = `${Math.round(w.getBoundingClientRect().bottom + 12)}px`; w.classList.toggle('is-open', o); more.setAttribute('aria-expanded', String(o)); more.firstChild.textContent = o ? '−' : '+'; };
  more.addEventListener('click', (e) => { e.stopPropagation(); open(!w.classList.contains('is-open')); play('tap'); });
  range.addEventListener('input', () => setVol(range.value / 100));
  document.addEventListener('click', (e) => { if (!w.contains(e.target)) open(false); });
  w.addEventListener('keydown', (e) => { if (e.key === 'Escape' && w.classList.contains('is-open')) { e.stopPropagation(); open(false); more.focus(); } });
}
