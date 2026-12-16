/* Sound for the lunar homepage. Synthesised live with Web Audio: no files.
   On by default; a visitor who turns it off stays off (localStorage 'bti:sound'). Browsers allow no sound before
   a gesture, so until then the preference is on and the sound is waiting, not off.

   Vocabulary, kept deliberately small and quiet:
   - tap:     hover. A tiny glassy tick: a high sine that drops a few cents as it dies, ~25 ms, barely there
   - focus:   the same tick, softer, for keyboard focus
   - press:   click or tap. A short damped "detent": a low knock with a faint high edge, like a good switch
   - chip:    hovering a skill. A small glass bell, one pitch per skill
   - toggle-on / toggle-off: choosing and releasing a skill. Two soft notes, rising or falling
   - reveal / conceal: a photograph unveiled or put away. A breath of air with a quiet chord inside it
   - marker:  a place on Earth. A soft pluck, pitched by the place
   - note:    a muted mallet on wood, one pitch per project, ~200 ms
   - breath:  air moving, for opening and closing the index
   - descend: a slow low swell for entering a project
   Ambient: a near-silent low tone with slow beating partials, and a faint
   room-like noise floor. The Moon has no wind, so there is none. */

const KEY = 'bti:sound', MIX = 'bti:mix';
export const SOUNDS = ['tap', 'focus', 'chip', 'toggle-on', 'toggle-off', 'reveal', 'conceal', 'marker', 'note', 'press', 'breath-in', 'breath-out', 'descend', 'ambient', 'sand', 'crunch', 'body', 'select', 'rise', 'fall', 'release', 'transmit', 'suit', 'station', 'comms'];
const readMix = () => { try { return JSON.parse(localStorage.getItem(MIX)) || {}; } catch { return {}; } };
const SCALE = [0, 3, 5, 7, 10];                    // minor pentatonic, soft and unresolved
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);

class Sound {
  constructor() {
    this.on = (() => { try { return localStorage.getItem(KEY) !== 'off'; } catch { return true; } })();
    this.ctx = null; this.last = new Map(); this.voices = 0; this.fns = new Set(); this.mix = readMix(); this.cur = 1;
    addEventListener('storage', (e) => { if (e.key === MIX) this.setMix(readMix(), false); });
  }
  /* levels: { master, tap, note, ... } as multipliers, 1 = as designed */
  level(name) { return (this.mix[name] ?? 1) * (this.mix.master ?? 1); }
  setMix(m, save = true) {
    this.mix = { ...m }; if (save) localStorage.setItem(MIX, JSON.stringify(this.mix));
    if (this.amb) this.amb.trim.gain.setTargetAtTime(this.level('ambient'), this.ctx.currentTime, .2);
  }
  get live() { return !!(this.on && this.ctx && this.ctx.state === 'running'); }
  /** on, but the browser has not allowed sound yet (no gesture so far) */
  get waiting() { return this.on && !this.live; }
  onChange(fn) { this.fns.add(fn); fn(this.on); return () => this.fns.delete(fn); }
  #emit() { this.fns.forEach((f) => f(this.on)); }

  #build() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC({ latencyHint: 'interactive' });
    c.addEventListener('statechange', () => { if (c.state === 'running' && this.on) this.#start(); this.#emit(); });
    this.master = c.createGain(); this.master.gain.value = 0;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 4; lim.attack.value = .003; lim.release.value = .25;
    this.master.connect(lim).connect(c.destination);
    // a small, dark room: short and damped, so taps stay close and dry
    this.verb = c.createConvolver(); this.verb.buffer = this.#impulse(1.8, 3.2);
    const vlp = c.createBiquadFilter(); vlp.type = 'lowpass'; vlp.frequency.value = 4200;
    this.verb.connect(vlp).connect(this.master);
    const bus = (v) => { const g = c.createGain(); g.gain.value = v; g.connect(this.master); return g; };
    this.bus = { ambient: bus(.11), ui: bus(.9), trans: bus(.3) };
    this.noise = this.#noise(3);
  }
  #impulse(sec, decay) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); let lp = 0; for (let i = 0; i < n; i++) { lp = lp * .7 + (Math.random() * 2 - 1) * .3; d[i] = lp * Math.pow(1 - i / n, decay); } }
    return b;
  }
  #noise(sec) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }

  enable() {
    this.#build(); if (!this.ctx) return;
    this.on = true; try { localStorage.setItem(KEY, 'on'); } catch { /* private mode */ }
    this.#emit();
    if (this.ctx.state === 'running') this.#start(); else this.ctx.resume().catch(() => {});   // starts on 'statechange'
  }
  #start() {
    if (this.started) return; this.started = true;
    const t = this.ctx.currentTime, g = this.master.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(1, t + .9);
    this.#ambient(); this.#emit();
    const p = this.placeName; this.placeName = undefined; if (p) this.place(p);
  }
  disable() {
    this.on = false; this.started = false; try { localStorage.setItem(KEY, 'off'); } catch { /* private mode */ } this.#emit();
    if (!this.ctx) return;
    const t = this.ctx.currentTime, g = this.master.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0, t + .3);
    setTimeout(() => { if (!this.on && this.ctx) this.ctx.suspend(); }, 400);
  }
  toggle() { return this.on && this.live ? this.disable() : this.enable(); }   // a waiting sound is started, not turned off
  /* for the audition page: a running context without changing the visitor's preference */
  async audition() {
    this.#build(); if (this.ctx.state !== 'running') await this.ctx.resume();
    const t = this.ctx.currentTime; this.master.gain.cancelScheduledValues(t); this.master.gain.setValueAtTime(1, t);
  }
  ambient(on) { if (on) { this.#ambient(); } else if (this.amb) { const t = this.ctx.currentTime; this.amb.out.gain.cancelScheduledValues(t); this.amb.out.gain.setTargetAtTime(0, t, .4); const a = this.amb; this.amb = null; setTimeout(() => a.out.disconnect(), 2500); } }
  /* the preference is on but browsers allow no sound before a gesture: start where already allowed, otherwise at the
     first valid one anywhere (click, tap, key; touchend for iOS, which does not count touchstart). Scrolling never counts. */
  arm() {
    if (!this.on) return;
    this.#build(); if (!this.ctx) return;
    if (this.ctx.state === 'running') { this.#start(); return; }
    if (this.armed) return; this.armed = true;
    const evs = ['pointerdown', 'pointerup', 'click', 'keydown', 'touchend'];
    const go = (e) => {
      if (e.target?.closest?.('.l-sound, .lc-sound')) return;            // the sound button decides for itself
      if (!this.on) return;
      this.ctx.resume().then(() => { if (this.ctx.state === 'running') { evs.forEach((n) => removeEventListener(n, go, true)); this.armed = false; } }).catch(() => {});
    };
    evs.forEach((n) => addEventListener(n, go, true));
  }

  #ambient() {
    if (this.amb) return;
    const c = this.ctx, t = c.currentTime, out = c.createGain(), trim = c.createGain();
    trim.gain.value = this.level('ambient');
    out.gain.setValueAtTime(0, t); out.gain.linearRampToValueAtTime(1, t + 6); out.connect(trim).connect(this.bus.ambient);
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 300; lp.Q.value = .3; lp.connect(out);
    const lfo = c.createOscillator(), lfoG = c.createGain(); lfo.frequency.value = 1 / 41; lfoG.gain.value = 110;
    lfo.connect(lfoG).connect(lp.frequency); lfo.start();
    // two pairs of slightly detuned low partials: the beating is the only movement
    [[33, .05], [33.12, .05], [40, .022], [40.07, .022]].forEach(([n, a]) => {
      const o = c.createOscillator(); o.frequency.value = midi(n); const g = c.createGain(); g.gain.value = a; o.connect(g).connect(lp); o.start();
    });
    // a very faint noise floor, like the inside of a helmet
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'lowpass'; bp.frequency.value = 900;
    const ng = c.createGain(); ng.gain.value = .006; s.connect(bp).connect(ng).connect(out); s.start();
    this.amb = { out, trim, lp };
  }

  /* the place sets the air: the bed opens a little among the bodies */
  scene(k) {
    if (!this.amb || !this.live || Math.abs(k - (this.k ?? -1)) < .02) return;
    this.k = k; this.amb.lp.frequency.setTargetAtTime(300 + 260 * k, this.ctx.currentTime, .6);
  }

  /* the air of each place, crossfaded as the journey moves: suit breathing at the encounter, the station's
     hum in the Lab, faint static at the relay. Each layer is built once, the first time it is needed. */
  place(name) {
    if (name === this.placeName) return;
    this.placeName = name;
    if (!this.live) return;
    this.layers ||= {};
    const t = this.ctx.currentTime;
    for (const [k, L] of Object.entries(this.layers)) L.g.gain.setTargetAtTime(k === name ? this.level(k) : 0, t, k === name ? 1.2 : .6);
    if (name && !this.layers[name] && ['suit', 'station', 'comms'].includes(name)) { this.layers[name] = this.#layer(name); this.layers[name].g.gain.setTargetAtTime(this.level(name), t, 1.2); }
  }
  #layer(name) {
    const c = this.ctx, g = c.createGain(); g.gain.value = 0; g.connect(this.bus.ambient);
    const noise = (type, f, q, a) => { const s = c.createBufferSource(), bf = c.createBiquadFilter(), ng = c.createGain(); s.buffer = this.noise; s.loop = true; bf.type = type; bf.frequency.value = f; bf.Q.value = q; ng.gain.value = a; s.connect(bf).connect(ng).connect(g); s.start(); return { bf, ng }; };
    if (name === 'suit') {
      // breathing inside a helmet: air in and out, about every five seconds, close and muffled
      const { bf, ng } = noise('bandpass', 700, .9, 0);
      const lfo = c.createOscillator(), lg = c.createGain(), off = c.createConstantSource();
      lfo.frequency.value = .19; lg.gain.value = .32; off.offset.value = .0;
      const sh = c.createWaveShaper(); sh.curve = new Float32Array(256).map((_, i) => { const x = i / 127.5 - 1; return Math.max(0, x) ** 2; });
      lfo.connect(sh).connect(lg).connect(ng.gain); lfo.start();
      const flfo = c.createGain(); flfo.gain.value = 260; lfo.connect(flfo).connect(bf.frequency);
      noise('lowpass', 160, .5, .25);                                   // the suit's fans, a low steady hush
    } else if (name === 'station') {
      // a pressurised module heard from outside, through the structure: mains hum and a fan
      [[50, .14], [100, .06], [150.4, .025]].forEach(([f, a]) => { const o = c.createOscillator(), og = c.createGain(); o.frequency.value = f; og.gain.value = a; o.connect(og).connect(g); o.start(); });
      noise('bandpass', 420, 2.5, .18);
    } else if (name === 'comms') {
      // a quiet carrier under faint static
      noise('highpass', 2600, .6, .05);
      const o = c.createOscillator(), og = c.createGain(); o.frequency.value = 1760; og.gain.value = .006; o.connect(og).connect(g); o.start();
    }
    return { g };
  }

  /* sand: granular. Grains are emitted at a rate that follows the speed of the touch; under them a faint
     sliding hiss follows the same speed and fades the moment the touch stops. intensity 0..1 */
  sand(intensity, x = innerWidth / 2, dist = .1) {
    if (!this.live || intensity <= .005) return;
    const c = this.ctx, t = c.currentTime, lv = this.level('sand');
    const pan = ((x / innerWidth) * 2 - 1) * .5;
    this.sandBudget = (this.sandBudget || 0) + Math.min(10, 1.5 + intensity * 22 * Math.min(1, dist * 8));
    const n = Math.min(7, Math.floor(this.sandBudget)); this.sandBudget -= n;
    for (let i = 0; i < n && this.voices < 24; i++) {
      const src = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner();
      const at = t + Math.random() * .03, d = .004 + Math.random() * .012;
      src.buffer = this.noise; bp.type = 'bandpass'; bp.frequency.value = rnd(1800, 3200 + 4800 * intensity); bp.Q.value = rnd(1.5, 5);
      p.pan.value = Math.max(-1, Math.min(1, pan + rnd(-.15, .15)));
      g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(rnd(.012, .03) * Math.pow(intensity, .6) * lv, at + .001); g.gain.exponentialRampToValueAtTime(.0001, at + d);
      src.connect(bp).connect(g).connect(p).connect(this.bus.ui); src.start(at, Math.random() * 2); src.stop(at + d + .01);
      this.voices++; setTimeout(() => this.voices--, 60);
    }
    if (!this.bed) {
      const s = c.createBufferSource(), bp = c.createBiquadFilter(), g = c.createGain(), pn = c.createStereoPanner();
      s.buffer = this.noise; s.loop = true; bp.type = 'bandpass'; bp.Q.value = .9; bp.frequency.value = 1400; g.gain.value = 0;
      s.connect(bp).connect(g).connect(pn).connect(this.bus.ui); s.start();
      this.bed = { g, bp, pn };
    }
    this.bed.g.gain.cancelScheduledValues(t);
    this.bed.g.gain.setTargetAtTime(.011 * intensity * lv, t, .03);
    this.bed.g.gain.setTargetAtTime(0, t + .07, .09);
    this.bed.bp.frequency.setTargetAtTime(900 + 2200 * intensity, t, .05);
    this.bed.pn.pan.setTargetAtTime(pan, t, .05);
  }

  #ok(name, cd) {
    if (!(this.ctx && this.ctx.state === 'running')) return false;
    const now = performance.now();
    if (now - (this.last.get(name) || 0) < cd || this.voices > 8) return false;
    this.last.set(name, now); return true;
  }
  #hold(sec) { this.voices++; setTimeout(() => this.voices--, sec * 1000 + 50); }
  #out(bus, pan, send) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner(), lv = c.createGain();
    lv.gain.value = this.cur; p.pan.value = Math.max(-1, Math.min(1, pan || 0)); g.connect(lv).connect(p).connect(this.bus[bus]);
    if (send) { const s = c.createGain(); s.gain.value = send; p.connect(s).connect(this.verb); }
    return g;
  }
  /* a filtered noise grain: the "touch" in every interface sound */
  #grain({ f = 3000, q = 4, dur = .03, gain = .03, pan = 0, send = .08, bus = 'ui', type = 'bandpass' }) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), bf = c.createBiquadFilter(), g = this.#out(bus, pan, send);
    s.buffer = this.noise; bf.type = type; bf.frequency.value = f; bf.Q.value = q;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(bf).connect(g); s.start(t, Math.random() * 2); s.stop(t + dur + .02); this.#hold(dur);
  }
  /* a muted wooden mallet: fundamental plus the inharmonic bar partial, quickly damped */
  #mallet(f, { gain = .03, dur = .2, pan = 0, send = .15, bus = 'ui' } = {}) {
    const c = this.ctx, t = c.currentTime, g = this.#out(bus, pan, send), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.setValueAtTime(f * 6, t); lp.frequency.exponentialRampToValueAtTime(f * 1.5, t + dur); lp.connect(g);
    [[1, 1], [3.93, .22], [9.4, .05]].forEach(([r, a]) => {
      const o = c.createOscillator(), og = c.createGain(); o.frequency.value = f * r;
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(gain * a, t + .003); og.gain.exponentialRampToValueAtTime(.0001, t + dur / (r > 1 ? r * .7 : 1));
      o.connect(og).connect(lp); o.start(t); o.stop(t + dur + .05);
    });
    this.#hold(dur);
  }

  /* a tiny damped sine knock: the body of a fingertip on a hard surface */
  #tock(f, { gain = .01, dur = .03, pan = 0, send = .06, bus = 'ui' } = {}) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = this.#out(bus, pan, send);
    o.type = 'sine'; o.frequency.setValueAtTime(f * 1.25, t); o.frequency.exponentialRampToValueAtTime(f, t + .012);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .0015); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); o.start(t); o.stop(t + dur + .02); this.#hold(dur);
  }
  /* a small glassy voice: sine with a short downward glide, an optional upper partial, soft attack */
  #bell(f, { gain = .02, dur = .25, pan = 0, send = .12, bus = 'ui', at = 0, attack = .004, partial = 2.76, pa = .12, glide = .985 } = {}) {
    const c = this.ctx, t = c.currentTime + at, g = this.#out(bus, pan, send), lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = Math.min(16000, f * 5); lp.Q.value = .2; lp.connect(g);
    [[1, 1, 1], [partial, pa, .45]].forEach(([r, a, dk]) => {
      if (a <= 0) return;
      const o = c.createOscillator(), og = c.createGain(); o.type = 'sine';
      o.frequency.setValueAtTime(f * r, t); o.frequency.exponentialRampToValueAtTime(f * r * glide, t + dur * .6);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(gain * a, t + attack); og.gain.exponentialRampToValueAtTime(.00008, t + dur * dk);
      o.connect(og).connect(lp); o.start(t); o.stop(t + dur + .05);
    });
    this.#hold(dur + at);
  }
  play(name, o = {}) {
    if (!this.ctx || (!this.on && !o.force)) return;
    this.cur = this.level(name === 'select' ? 'select' : name);
    const pan = o.x != null ? ((o.x / innerWidth) * 2 - 1) * .5 : 0;
    switch (name) {
      case 'tap': case 'focus': {
        if (!this.#ok('tap', 60)) break;
        const v = rnd(.9, 1.08), soft = name === 'focus' ? .65 : 1, f = rnd(2350, 2650);
        this.#bell(f, { gain: .0105 * v * soft, dur: .03, pan, send: .04, partial: 2.02, pa: .18, glide: .96, attack: .0012 });
        this.#grain({ f: rnd(6500, 8000), q: .9, dur: .006, gain: .006 * v * soft, pan, send: 0, type: 'highpass' });
        break;
      }
      case 'chip': {
        if (!this.#ok(name, 90)) break;
        const f = [1318.5, 1568, 1760][(o.i || 0) % 3];
        this.#bell(f, { gain: .014, dur: .3, pan, send: .16, partial: 3.01, pa: .08, glide: .995, attack: .003 });
        this.#grain({ f: 7000, q: .8, dur: .005, gain: .005, pan, send: 0, type: 'highpass' });
        break;
      }
      case 'toggle-on': case 'toggle-off': {
        if (!this.#ok('toggle', 120)) break;
        const base = [659.3, 784, 880][(o.i || 0) % 3], up = name === 'toggle-on';
        this.#tock(up ? 820 : 700, { gain: .02, dur: .03, pan, send: .03 });
        this.#bell(up ? base : base * 1.5, { gain: up ? .016 : .011, dur: .32, pan, send: .2, partial: 2, pa: .1, at: .012 });
        this.#bell(up ? base * 1.5 : base, { gain: up ? .013 : .009, dur: up ? .5 : .36, pan, send: .26, partial: 2, pa: .08, at: .085 });
        break;
      }
      case 'reveal': case 'conceal': {
        if (!this.#ok('reveal', 250)) break;
        const c = this.ctx, t = c.currentTime, open = name === 'reveal', d = open ? .7 : .42;
        const src = c.createBufferSource(), bf = c.createBiquadFilter(), g = this.#out('ui', pan, .35);
        src.buffer = this.noise; src.loop = true; bf.type = 'bandpass'; bf.Q.value = 1.1;
        bf.frequency.setValueAtTime(open ? 700 : 2600, t); bf.frequency.exponentialRampToValueAtTime(open ? 2600 : 700, t + d);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(open ? .012 : .008, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d);
        src.connect(bf).connect(g); src.start(t, Math.random() * 2); src.stop(t + d + .05);
        if (open) [523.25, 783.99, 1174.66].forEach((f, k) => this.#bell(f, { gain: .006, dur: 1.1, pan, send: .4, partial: 2, pa: .05, at: .06 + k * .05, attack: .09, glide: 1 }));
        this.#hold(d);
        break;
      }
      case 'marker': {
        if (!this.#ok(name, 80)) break;
        const i = o.i || 0, n = 81 + SCALE[i % 5] + (Math.floor(i / 5) % 2) * 12;
        this.#bell(midi(n), { gain: .012, dur: .38, pan, send: .22, partial: 4.1, pa: .05, attack: .002 });
        break;
      }
      case 'note': {
        if (!this.#ok(name, 50)) break;
        const i = o.i || 0, n = 57 + SCALE[i % 5] + 12 * Math.floor(i / 5) - 12;
        this.#mallet(midi(n), { gain: .055, dur: .26, pan, send: .2 });
        this.#grain({ f: 2200, q: 1.4, dur: .014, gain: .014, pan, type: 'highpass' });
        break;
      }
      case 'press':
        if (this.#ok(name, 80)) {
          // a detent: a short low knock with a soft felted body and a faint bright edge, no ring
          this.#tock(rnd(560, 620), { gain: .034, dur: .045, pan, send: .05 });
          this.#grain({ f: 1400, q: .9, dur: .022, gain: .03, pan, type: 'lowpass', send: .02 });
          this.#grain({ f: 5200, q: 1.2, dur: .006, gain: .008, pan, type: 'highpass', send: 0 });
        }
        break;
      case 'breath-in': case 'breath-out': {
        if (!this.#ok('breath', 200)) break;
        const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), bf = c.createBiquadFilter(), g = this.#out('ui', 0, .3);
        const up = name === 'breath-in', d = .55;
        s.buffer = this.noise; s.loop = true; bf.type = 'bandpass'; bf.Q.value = .8;
        bf.frequency.setValueAtTime(up ? 380 : 1300, t); bf.frequency.exponentialRampToValueAtTime(up ? 1300 : 380, t + d);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.03, t + d * .4); g.gain.linearRampToValueAtTime(0, t + d);
        s.connect(bf).connect(g); s.start(t); s.stop(t + d + .05); this.#hold(d);
        break;
      }
      case 'crunch': {                                                 // pressing into the regolith
        if (!this.#ok(name, 90)) break;
        this.#grain({ f: 420, q: .8, dur: .07, gain: .05, pan, type: 'lowpass', send: .04 });
        for (let k = 0; k < 6; k++) setTimeout(() => this.live && this.#grain({ f: rnd(1500, 4200), q: 3, dur: rnd(.005, .012), gain: rnd(.012, .022), pan: pan + rnd(-.1, .1), send: .02 }), k * rnd(6, 14));
        break;
      }
      case 'body': {                                                   // a body under the cursor: stone, distant, placed in space
        if (!this.#ok(name, 120)) break;
        const size = o.size || 40, far = Math.min(1, (o.dist || 400) / 900);
        const f = 150 - Math.min(60, size * .8) + ((o.i || 0) % 5) * 6;
        const c = this.ctx, t = c.currentTime, g = this.#out('ui', pan * 1.4, .25 + far * .35), osc = c.createOscillator(), lp = c.createBiquadFilter();
        osc.type = 'sine'; osc.frequency.setValueAtTime(f * 1.6, t); osc.frequency.exponentialRampToValueAtTime(f, t + .05);
        lp.type = 'lowpass'; lp.frequency.value = 900;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.07 * (1 - far * .4), t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .5);
        osc.connect(lp).connect(g); osc.start(t); osc.stop(t + .55); this.#hold(.5);
        this.#grain({ f: rnd(2600, 3400), q: 2.5, dur: .012, gain: .018 * (1 - far * .5), pan: pan * 1.4, send: .2 });
        break;
      }
      case 'select': {
        if (!this.#ok(name, 600)) break;
        this.#mallet(midi(45), { gain: .05, dur: .5, pan, send: .35 });
        this.play('descend', { ...o, force: o.force });
        break;
      }
      case 'rise': case 'fall': {                                     // moving between the plain and the field
        if (!this.#ok('travel', 900)) break;
        const c = this.ctx, t = c.currentTime, d = name === 'rise' ? 3.2 : 2.6, upward = name === 'rise';
        const s = c.createBufferSource(), bf = c.createBiquadFilter(), g = this.#out('trans', 0, .5);
        s.buffer = this.noise; s.loop = true; bf.type = 'bandpass'; bf.Q.value = 1.2;
        bf.frequency.setValueAtTime(upward ? 220 : 1500, t); bf.frequency.exponentialRampToValueAtTime(upward ? 1500 : 220, t + d);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + d * .45); g.gain.linearRampToValueAtTime(0, t + d);
        s.connect(bf).connect(g); s.start(t); s.stop(t + d + .05);
        const o1 = c.createOscillator(), og = this.#out('trans', 0, .4);
        o1.frequency.setValueAtTime(midi(upward ? 31 : 38), t); o1.frequency.exponentialRampToValueAtTime(midi(upward ? 38 : 31), t + d);
        og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(.07, t + d * .5); og.gain.linearRampToValueAtTime(0, t + d);
        o1.connect(og); o1.start(t); o1.stop(t + d + .05); this.#hold(d);
        break;
      }
      case 'release': {                                                // the pod let go: a spring's metallic ring, settling
        if (!this.#ok(name, 250)) break;
        const c = this.ctx, t = c.currentTime;
        [[1, .05, 1.1], [2.76, .022, .7], [5.4, .01, .4]].forEach(([m, a, d]) => {
          const o = c.createOscillator(), g = this.#out('ui', pan, .3), vib = c.createOscillator(), vg = c.createGain();
          o.frequency.value = 220 * m; vib.frequency.value = 7; vg.gain.setValueAtTime(14 * m, t); vg.gain.exponentialRampToValueAtTime(.01, t + d);
          vib.connect(vg).connect(o.frequency);
          g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + d);
          o.connect(g); o.start(t); vib.start(t); o.stop(t + d + .05); vib.stop(t + d + .05);
        });
        this.#hold(1.1);
        break;
      }
      case 'transmit': {                                               // a channel opens: two short tones and a breath of static
        if (!this.#ok(name, 400)) break;
        const c = this.ctx, t = c.currentTime;
        [[1320, 0], [1760, .09]].forEach(([f, dt]) => {
          const o = c.createOscillator(), g = this.#out('ui', pan, .25); o.type = 'sine'; o.frequency.value = f;
          g.gain.setValueAtTime(0, t + dt); g.gain.linearRampToValueAtTime(.022, t + dt + .005); g.gain.setValueAtTime(.022, t + dt + .05); g.gain.linearRampToValueAtTime(0, t + dt + .06);
          o.connect(g); o.start(t + dt); o.stop(t + dt + .08);
        });
        this.#grain({ f: 3200, q: .7, dur: .16, gain: .012, pan, type: 'highpass', send: .1 });
        this.#hold(.3);
        break;
      }
      case 'voyage': {                                                // a flight between the deep chapters, each with its own voice
        if (!this.#ok('travel', 1200)) break;
        const V = { toTrusted: [180, 2600, 26, 33, 'bandpass', 3.6], toReviews: [900, 5200, 45, 52, 'highpass', 3.4], toEducation: [1800, 240, 36, 29, 'lowpass', 3.2], toChannel: [320, 1900, 31, 43, 'bandpass', 3.4], toLab: [2200, 300, 38, 31, 'lowpass', 3.6] }[o.k];
        if (!V) break;
        const back = !!o.back, [f0, f1, m0, m1, type, d] = back ? [V[1], V[0], V[3], V[2], V[4], V[5] * .8] : V;
        const c = this.ctx, t = c.currentTime;
        const s = c.createBufferSource(), bf = c.createBiquadFilter(), g = this.#out('trans', 0, .55);
        s.buffer = this.noise; s.loop = true; bf.type = type; bf.Q.value = type === 'bandpass' ? 1.1 : .4;
        bf.frequency.setValueAtTime(f0, t); bf.frequency.exponentialRampToValueAtTime(f1, t + d);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + d * .5); g.gain.linearRampToValueAtTime(0, t + d);
        s.connect(bf).connect(g); s.start(t); s.stop(t + d + .05);
        // a low voice under it, and for the galaxy and the nebula a second, a fifth above, detuned a little
        const voices = o.k === 'toReviews' || o.k === 'toChannel' ? [[0, 0], [7, 4]] : [[0, 0]];
        for (const [iv, det] of voices) {
          const o1 = c.createOscillator(), og = this.#out('trans', 0, .45); o1.detune.value = det;
          o1.frequency.setValueAtTime(midi(m0 + iv), t); o1.frequency.exponentialRampToValueAtTime(midi(m1 + iv), t + d);
          og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(iv ? .025 : .06, t + d * .55); og.gain.linearRampToValueAtTime(0, t + d);
          o1.connect(og); o1.start(t); o1.stop(t + d + .05);
        }
        // arriving home: one soft chime as the station comes out of the light
        if (o.k === 'toLab' && !back) this.#bell(1318.5, { gain: .012, dur: 1.6, send: .4, bus: 'trans', at: d * .8, partial: 2.01, pa: .1, glide: 1 });
        this.#hold(d);
        break;
      }
      case 'descend': {
        if (!this.#ok(name, 800)) break;
        const c = this.ctx, t = c.currentTime, d = 1.8, g = this.#out('trans', 0, .4);
        const o1 = c.createOscillator(); o1.frequency.setValueAtTime(midi(33), t); o1.frequency.exponentialRampToValueAtTime(midi(28), t + d);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + d * .6); g.gain.linearRampToValueAtTime(0, t + d);
        o1.connect(g); o1.start(t); o1.stop(t + d + .05);
        const s = c.createBufferSource(), bf = c.createBiquadFilter(), ng = this.#out('trans', 0, .5);
        s.buffer = this.noise; s.loop = true; bf.type = 'lowpass'; bf.frequency.setValueAtTime(200, t); bf.frequency.exponentialRampToValueAtTime(1600, t + d);
        ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(.03, t + d * .8); ng.gain.linearRampToValueAtTime(0, t + d);
        s.connect(bf).connect(ng); s.start(t); s.stop(t + d + .05); this.#hold(d);
        break;
      }
    }
  }

  /* taps on entering any interactive element; presses on click */
  wire(root = document) {
    const SEL = 'a[href], button, [data-sound]';
    root.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const el = e.target.closest(SEL); if (!el || el.contains(e.relatedTarget)) return;
      const k = el.dataset.sound || 'tap';
      if (k !== 'none') this.play(k, { x: e.clientX, i: +el.dataset.i || 0 });
    }, true);
    root.addEventListener('click', (e) => {
      const el = e.target.closest(SEL); if (!el || el.dataset.soundClick === 'none') return;
      this.play('press', { x: e.clientX });
    }, true);
  }
  /* keyboard focus speaks the same language as hover, a little softer */
  wireFocus(root = document) {
    root.addEventListener('focusin', (e) => {
      const el = e.target.closest?.('a[href], button, [data-sound], [tabindex]');
      if (!el || !el.matches(':focus-visible') || el.dataset.sound === 'none') return;
      const r = el.getBoundingClientRect(), k = el.dataset.sound;
      this.play(k === 'chip' || k === 'marker' ? k : 'focus', { x: r.left + r.width / 2, i: +el.dataset.i || 0 });
    }, true);
  }
  destroy() { this.ctx?.close(); this.ctx = null; this.amb = null; }
}

export const sound = window.__lunarSound ||= new Sound();
