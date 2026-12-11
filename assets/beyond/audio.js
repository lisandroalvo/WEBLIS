/* Beyond the Interface: the sound.
   Everything is synthesised in the browser with the Web Audio API, so there are
   no audio files to license or download. Nothing makes a sound until the visitor
   chooses "Enter with sound" or presses the sound toggle; that choice persists.

   Buses: ambient (wind + drone + rare bells), ui (hover/click/menu),
   env (sand pulses, monolith tones, spatialised), trans (camera moves).
   All buses share one reverb so every sound sits in the same space. */

const KEY = 'bti:sound';
const PENTA = [0, 2, 4, 7, 9];                       // a major pentatonic
const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
const rnd = (a, b) => a + Math.random() * (b - a);

// each place in the world has its own chord; the drone glides between them
const AREAS = {
  hero: [45, 52, 57, 64], work: [45, 52, 57, 61], lab: [50, 57, 62, 66], clients: [47, 54, 59, 62],
  reach: [43, 50, 55, 59], about: [42, 49, 54, 57], skills: [50, 57, 62, 64], study: [47, 54, 59, 64],
  voices: [45, 52, 57, 64], share: [43, 50, 57, 62], teach: [48, 55, 60, 64], hello: [45, 52, 57, 66],
  next: [45, 52, 59, 64], project: [45, 52, 57, 61],
};

class AudioManager {
  constructor() {
    this.on = localStorage.getItem(KEY) === 'on';
    this.ctx = null; this.last = new Map(); this.voices = 0; this.listeners = new Set();
  }
  get enabled() { return this.on && this.ctx && this.ctx.state === 'running'; }
  onChange(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  #emit() { this.listeners.forEach((f) => f(this.on)); }

  /* must run inside a user gesture */
  #build() {
    if (this.ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    const c = this.ctx = new AC({ latencyHint: 'interactive' });
    this.master = c.createGain(); this.master.gain.value = 0;
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -18; comp.ratio.value = 3; comp.attack.value = .01; comp.release.value = .3;
    this.master.connect(comp).connect(c.destination);
    this.verb = c.createConvolver(); this.verb.buffer = this.#impulse(3.4, 2.6);
    this.verbOut = c.createGain(); this.verbOut.gain.value = .55; this.verb.connect(this.verbOut).connect(this.master);
    const bus = (v) => { const g = c.createGain(); g.gain.value = v; g.connect(this.master); return g; };
    this.bus = { ambient: bus(.9), ui: bus(.8), env: bus(.9), trans: bus(.85) };
    this.noise = this.#noiseBuffer(4);
  }

  #impulse(sec, decay) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(2, n, c.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = b.getChannelData(ch); let lp = 0;
      for (let i = 0; i < n; i++) { lp = lp * .6 + (Math.random() * 2 - 1) * .4; d[i] = lp * Math.pow(1 - i / n, decay); }
    }
    return b;
  }
  #noiseBuffer(sec) {
    const c = this.ctx, n = Math.floor(c.sampleRate * sec), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;                       // soft pink-ish noise
    for (let i = 0; i < n; i++) {
      const w = Math.random() * 2 - 1;
      b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0526;
      d[i] = (b0 + b1 + b2 + w * .1848) * .2;
    }
    return b;
  }

  /* -------------------------------------------------- consent and toggle */
  async enable() {
    this.#build(); if (!this.ctx) return;
    this.on = true; localStorage.setItem(KEY, 'on');
    if (this.ctx.state !== 'running') await this.ctx.resume();
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t); this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(1, t + 1.2);
    this.#ambient(); this.#emit();
  }
  disable() {
    this.on = false; localStorage.setItem(KEY, 'off'); this.#emit();
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t); this.master.gain.setValueAtTime(this.master.gain.value, t);
    this.master.gain.linearRampToValueAtTime(0, t + .35);
    clearTimeout(this.bellT);
    setTimeout(() => { if (!this.on) this.ctx.suspend(); }, 450);
  }
  toggle() { return this.on ? this.disable() : this.enable(); }

  /* the preference survives navigation, but browsers need a gesture to start audio */
  arm() {
    if (!this.on) return;
    const go = () => { ['pointerdown', 'keydown', 'touchstart'].forEach((e) => removeEventListener(e, go, true)); this.enable(); };
    ['pointerdown', 'keydown', 'touchstart'].forEach((e) => addEventListener(e, go, { capture: true, once: true }));
  }

  /* ------------------------------------------------------- ambient bed */
  #ambient() {
    if (this.amb) return;
    const c = this.ctx, t = c.currentTime, out = c.createGain();
    out.gain.value = 0; out.gain.linearRampToValueAtTime(1, t + 6); out.connect(this.bus.ambient);
    const send = c.createGain(); send.gain.value = .5; out.connect(send).connect(this.verb);

    // wind: filtered noise whose colour drifts
    const wind = c.createBufferSource(); wind.buffer = this.noise; wind.loop = true;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = .7;
    const wg = c.createGain(); wg.gain.value = .22;
    const lfo = c.createOscillator(); lfo.frequency.value = .045; const lfoG = c.createGain(); lfoG.gain.value = 240;
    lfo.connect(lfoG).connect(bp.frequency);
    const lfo2 = c.createOscillator(); lfo2.frequency.value = .07; const lfo2G = c.createGain(); lfo2G.gain.value = .09;
    lfo2.connect(lfo2G).connect(wg.gain);
    wind.connect(bp).connect(wg).connect(out);
    // a thin high air layer
    const air = c.createBufferSource(); air.buffer = this.noise; air.loop = true; air.playbackRate.value = 1.7;
    const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 3200;
    const ag = c.createGain(); ag.gain.value = .02; air.connect(hp).connect(ag).connect(out);

    // drone: four slow, slightly detuned partials under a breathing low-pass
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 520; lp.Q.value = .4;
    const dg = c.createGain(); dg.gain.value = .085; lp.connect(dg).connect(out);
    const lfo3 = c.createOscillator(); lfo3.frequency.value = .025; const lfo3G = c.createGain(); lfo3G.gain.value = 260;
    lfo3.connect(lfo3G).connect(lp.frequency);
    const oscs = AREAS.hero.map((n, i) => {
      const o = c.createOscillator(); o.type = i === 1 ? 'triangle' : 'sine';
      o.frequency.value = midi(n); o.detune.value = rnd(-6, 6);
      const g = c.createGain(); g.gain.value = [.5, .22, .28, .12][i];
      const v = c.createOscillator(); v.frequency.value = rnd(.03, .09); const vg = c.createGain(); vg.gain.value = g.gain.value * .45;
      v.connect(vg).connect(g.gain); v.start();
      o.connect(g).connect(lp); o.start(); return o;
    });
    [wind, air, lfo, lfo2, lfo3].forEach((n) => n.start());
    this.amb = { out, oscs, wg };
    this.#bells();
  }
  #bells() {
    const next = () => {
      this.bellT = setTimeout(() => {
        if (this.enabled) this.#bell(midi(69 + PENTA[Math.floor(Math.random() * 5)] + (Math.random() < .4 ? 12 : 0)), { gain: .016, pan: rnd(-.7, .7), send: .9, decay: 4, bus: 'ambient' });
        next();
      }, rnd(9000, 19000));
    };
    next();
  }
  setArea(key) {
    const ch = AREAS[key]; if (!ch || !this.amb || !this.ctx) return;
    const t = this.ctx.currentTime;
    this.amb.oscs.forEach((o, i) => o.frequency.setTargetAtTime(midi(ch[i]), t, 1.6));
  }

  /* -------------------------------------------------------- one-shots */
  #gate(name, cd) {
    if (!this.enabled) return false;
    const now = performance.now(), l = this.last.get(name) || 0;
    if (now - l < cd || this.voices > 10) return false;
    this.last.set(name, now); return true;
  }
  #voice(dur) { this.voices++; setTimeout(() => this.voices--, dur * 1000 + 60); }
  #out(bus, pan = 0, send = .25) {
    const c = this.ctx, g = c.createGain(), p = c.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan));
    g.connect(p); p.connect(this.bus[bus]);
    if (send) { const s = c.createGain(); s.gain.value = send; p.connect(s).connect(this.verb); }
    return g;
  }
  #tone(f, { type = 'sine', gain = .05, a = .004, d = .12, pan = 0, send = .2, bus = 'ui', glide = 0 } = {}) {
    const c = this.ctx, t = c.currentTime, o = c.createOscillator(), g = this.#out(bus, pan, send);
    o.type = type; o.frequency.setValueAtTime(f, t); if (glide) o.frequency.exponentialRampToValueAtTime(f * glide, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d);
    o.connect(g); o.start(t); o.stop(t + a + d + .05); this.#voice(a + d);
  }
  #bell(f, { gain = .04, pan = 0, send = .5, decay = 1.2, bus = 'env' } = {}) {
    // two-operator FM: a glassy strike that softens as it rings
    const c = this.ctx, t = c.currentTime, car = c.createOscillator(), mod = c.createOscillator(), mg = c.createGain(), g = this.#out(bus, pan, send);
    car.frequency.value = f; mod.frequency.value = f * 2.0; mg.gain.setValueAtTime(f * 1.2, t); mg.gain.exponentialRampToValueAtTime(f * .02, t + decay * .6);
    mod.connect(mg).connect(car.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + decay);
    car.connect(g); car.start(t); mod.start(t); car.stop(t + decay + .1); mod.stop(t + decay + .1); this.#voice(decay);
  }
  #noise({ f0 = 400, f1 = 2400, q = 1.2, dur = 1, gain = .08, bus = 'trans', pan = 0, send = .4, type = 'bandpass' } = {}) {
    const c = this.ctx, t = c.currentTime, s = c.createBufferSource(), bf = c.createBiquadFilter(), g = this.#out(bus, pan, send);
    s.buffer = this.noise; s.loop = true; bf.type = type; bf.Q.value = q;
    bf.frequency.setValueAtTime(f0, t); bf.frequency.exponentialRampToValueAtTime(f1, t + dur * .55); bf.frequency.exponentialRampToValueAtTime(Math.max(80, f0 * .8), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + dur * .45); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(bf).connect(g); s.start(t, Math.random() * 3); s.stop(t + dur + .05); this.#voice(dur);
  }

  /* the vocabulary the rest of the site uses */
  play(name, o = {}) {
    if (!this.on || !this.ctx) return;
    const pan = o.x != null ? (o.x / innerWidth) * 2 - 1 : 0;
    switch (name) {
      case 'hover': if (this.#gate(name, 70)) this.#tone(rnd(1480, 1560), { gain: .028, d: .09, pan: pan * .5 }); break;
      case 'nav': if (this.#gate(name, 70)) this.#tone(rnd(980, 1020), { gain: .03, d: .1, pan: pan * .5, type: 'triangle' }); break;
      case 'click': if (this.#gate(name, 60)) { this.#tone(640, { gain: .05, d: .14, glide: .78, pan: pan * .5 }); this.#noise({ f0: 2600, f1: 3400, q: 3, dur: .05, gain: .03, bus: 'ui', send: .1 }); } break;
      case 'menu-open': if (this.#gate(name, 200)) { this.#noise({ f0: 300, f1: 1800, q: .9, dur: .42, gain: .05, bus: 'ui' }); this.#tone(220, { gain: .03, d: .4, glide: 1.5 }); } break;
      case 'menu-close': if (this.#gate(name, 200)) { this.#noise({ f0: 1600, f1: 300, q: .9, dur: .34, gain: .045, bus: 'ui' }); this.#tone(330, { gain: .025, d: .3, glide: .66 }); } break;
      case 'filter': if (this.#gate(name, 80)) { this.#tone(1240, { gain: .03, d: .06 }); setTimeout(() => this.#tone(1660, { gain: .025, d: .08 }), 55); } break;
      case 'project': {                                    // every monolith has its own note
        if (!this.#gate(name, 120)) break;
        const i = o.i || 0, n = 57 + PENTA[i % 5] + 12 * Math.floor(i / 5);
        this.#bell(midi(n), { gain: .036, pan: pan * .8, send: .55, decay: 1.6 }); break;
      }
      case 'select': if (this.#gate(name, 400)) {
        this.#noise({ f0: 260, f1: 2600, q: 1.1, dur: 1.5, gain: .08 });
        this.#tone(110, { gain: .07, a: .3, d: 1.4, glide: .5, bus: 'trans', send: .5 });
        this.#bell(midi(69), { gain: .03, decay: 2.2, send: .8, bus: 'trans' });
      } break;
      case 'back': if (this.#gate(name, 300)) this.#noise({ f0: 2000, f1: 500, q: 1, dur: .8, gain: .05 }); break;
      case 'pulse': if (this.#gate(name, 120)) {
        const near = Math.max(.25, 1 - (o.dist || 10) / 60);
        this.#tone(68, { gain: .22 * near, a: .005, d: .55, glide: .55, bus: 'env', pan, send: .5 });
        this.#noise({ f0: 160, f1: 420, q: .8, dur: 1.3, gain: .07 * near, bus: 'env', pan, send: .6, type: 'lowpass' });
      } break;
      case 'enter': {
        if (!this.ctx) break;
        this.#noise({ f0: 200, f1: 1400, q: .8, dur: 2.6, gain: .06 });
        [57, 64, 69, 76].forEach((n, i) => setTimeout(() => this.#bell(midi(n), { gain: .022, decay: 3.2, send: .9, bus: 'trans', pan: (i - 1.5) * .3 }), i * 180));
      } break;
      case 'whoosh': if (this.#gate(name, 250)) this.#noise({ f0: 350, f1: 1900, q: 1, dur: .9, gain: .045 }); break;
    }
  }

  /* hover + click sounds for the whole interface, wired once */
  wire(root = document) {
    const SEL = 'a[href], button, [role="button"], input[type="range"], .xw-link, [data-sound]';
    root.addEventListener('pointerover', (e) => {
      if (e.pointerType === 'touch') return;
      const t = e.target.closest(SEL); if (!t || t.contains(e.relatedTarget)) return;
      const kind = t.dataset.sound || (t.closest('nav, .xp-menu, header') ? 'nav' : 'hover');
      if (kind !== 'none') this.play(kind === 'project' ? 'hover' : kind, { x: e.clientX });
    }, true);
    root.addEventListener('click', (e) => {
      const t = e.target.closest(SEL); if (!t || t.dataset.sound === 'none' || t.dataset.soundClick === 'none') return;
      this.play('click', { x: e.clientX });
    }, true);
  }

  destroy() { clearTimeout(this.bellT); this.ctx?.close(); this.ctx = null; this.amb = null; }
}

export const audio = window.__btiAudio ||= new AudioManager();
