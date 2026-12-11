/* ==========================================================================
   glyph-field.js — the "Compile" world engine.
   One grid of code glyphs whose density is sampled from a text mask. A lens
   (cursor, touch, or an idle autopilot) compiles glyphs into solid blocks:
   the idea becoming a product. Scenes recompile the mask into a new word:
   the old word decompiles into scattered glyphs, the new one assembles.
   Canvas 2D + a pre-rendered glyph atlas: no GPU dependency, redraws only
   when something changes, pauses offscreen or in hidden tabs, coarsens its
   grid on slow devices. Used for the persistent world and the Lab.
   ========================================================================== */
import { Spring, env } from './motion.js?v=2';

const RAMP = ' .·:-=+*#%@';
const CODE = '{}<>/;()[]=+*_';
const TONES = [1, .62, .34, .16, .08]; // bone alpha rows; accent is the last atlas row

const hash = (i) => { let x = Math.imul(i ^ 0x9e3779b9, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return (x >>> 0) / 4294967296; };
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

export class GlyphField {
  constructor(canvas, o = {}) {
    this.c = canvas;
    this.ctx = canvas.getContext('2d', { alpha: false });
    this.o = Object.assign({
      lines: ['LISANDRO', 'ALVO'],
      indent: [0, .38],
      span: [0, 1],          // horizontal band (fractions of width) the word occupies
      top: .16, bottom: .74, // vertical band
      stretch: 1.7,
      level: 1,              // 1 = hero intensity, lower = quiet background scene
      font: '"Bricolage Grotesque", "Inter", system-ui, sans-serif',
      weight: 800,
      cell: 12,
      lens: 150,
      ink: '#0d0d0c', bone: '#efece4', accent: '#ff4f1a',
      ambient: true, autopilot: true,
      host: canvas.parentElement,
    }, o);
    this.lx = new Spring(-999, { k: 140, d: 20 });
    this.ly = new Spring(-999, { k: 140, d: 20 });
    this.lr = new Spring(0, { k: 160, d: 22 });
    this.lv = new Spring(this.o.level, { k: 60, d: 16 });
    this.ripples = [];
    this.t = 0; this.scroll = 0; this.drift = 0; this.tr = 1;
    this.visible = true; this.dirty = true;
    this.lastInput = -1e9; this.frameMs = []; this.alive = true;
    this.#bind();
    this.resize();
    this.loop = this.#loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  set(opts) {
    const atlas = opts.cell || opts.bone || opts.accent;
    Object.assign(this.o, opts);
    if (atlas) this.resize(); else if (opts.lines || opts.indent || opts.span || opts.top || opts.bottom || opts.stretch) this.mask = this.#mask();
    if (opts.level !== undefined) this.lv.target = opts.level;
    this.dirty = true;
  }

  /** Recompile into a new word: decompile the old mask, assemble the new one. */
  scene(opts) {
    Object.assign(this.o, opts);
    if (opts.level !== undefined) this.lv.target = opts.level;
    if (!this.cols) return;
    const next = this.#mask();
    if (env.reduced) { this.mask = next; this.prev = null; this.tr = 1; this.dirty = true; return; }
    this.prev = this.tr < .5 && this.prev ? this.prev : this.mask;
    this.mask = next; this.tr = 0; this.dirty = true;
  }

  resize() {
    const r = this.c.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    this.w = r.width; this.h = r.height; this.dpr = dpr;
    this.c.width = Math.round(r.width * dpr); this.c.height = Math.round(r.height * dpr);
    this.cs = this.o.cell;
    this.cols = Math.ceil(r.width / this.cs); this.rows = Math.ceil(r.height / this.cs);
    this.#atlas(); this.mask = this.#mask(); this.prev = null; this.tr = 1; this.dirty = true;
  }

  #atlas() {
    const cs = Math.round(this.cs * this.dpr), chars = [...new Set((RAMP + CODE).replace(/\s/g, ''))];
    this.chars = chars; this.idx = Object.fromEntries(chars.map((ch, i) => [ch, i]));
    const a = this.atlas || (this.atlas = document.createElement('canvas'));
    a.width = cs * chars.length; a.height = cs * (TONES.length + 1);
    const g = a.getContext('2d');
    g.clearRect(0, 0, a.width, a.height);
    g.font = `500 ${Math.round(cs * .86)}px "JetBrains Mono", ui-monospace, monospace`;
    g.textAlign = 'center'; g.textBaseline = 'middle';
    [...TONES, -1].forEach((tone, row) => {
      g.fillStyle = tone < 0 ? this.o.accent : this.o.bone;
      g.globalAlpha = tone < 0 ? 1 : tone;
      chars.forEach((ch, i) => g.fillText(ch, i * cs + cs / 2, row * cs + cs / 2 + cs * .04));
    });
    this.acs = cs; this.accRow = TONES.length;
  }

  #mask() {
    const { cols, rows } = this, m = document.createElement('canvas');
    m.width = cols; m.height = rows;
    const g = m.getContext('2d', { willReadFrequently: true });
    const lines = this.o.lines, indent = this.o.indent || [];
    const x0 = cols * this.o.span[0], x1 = cols * this.o.span[1];
    const margin = (x1 - x0) * .035, width = x1 - x0 - margin * 2;
    const band = rows * (this.o.bottom - this.o.top);
    // Variable fonts with an optical-size axis change width with px size, so
    // measure at the size we actually draw (converges in a few rounds).
    let size = 100;
    for (let k = 0; k < 4; k++) {
      g.font = `${this.o.weight} ${size}px ${this.o.font}`;
      const need = Math.max(...lines.map((l, i) => g.measureText(l).width / (1 - (indent[i] || 0))));
      size *= width / need;
    }
    size *= .98;
    g.font = `${this.o.weight} ${size}px ${this.o.font}`;
    // Stretch vertically so the word fills its band like a poster.
    const capH = size * .74, gap = size * .08;
    const natural = capH * lines.length + gap * (lines.length - 1);
    const sy = Math.min(this.o.stretch, Math.max(1, band / natural));
    const y0 = rows * this.o.top + (band - natural * sy) / 2;
    g.fillStyle = '#fff'; g.textBaseline = 'alphabetic';
    lines.forEach((l, i) => {
      const x = x0 + margin + width * (indent[i] || 0);
      const base = y0 + ((capH + gap) * i + capH) * sy;
      g.setTransform(1, 0, 0, sy, x, base);
      g.fillText(l, 0, 0);
    });
    g.setTransform(1, 0, 0, 1, 0, 0);
    const d = g.getImageData(0, 0, cols, rows).data;
    const mask = new Float32Array(cols * rows);
    for (let i = 0; i < mask.length; i++) mask[i] = d[i * 4 + 3] / 255;
    return mask;
  }

  ripple(x, y) { if (!env.reduced) { this.ripples.push({ x, y, t: this.t }); this.dirty = true; } }

  #bind() {
    const host = this.o.host;
    const local = (e) => { const r = this.c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
    this.onMove = (e) => {
      const [x, y] = local(e);
      if (x < -40 || y < -40 || x > this.w + 40 || y > this.h + 40) return;
      this.lx.target = x; this.ly.target = y; this.lr.target = this.o.lens * (.45 + .55 * this.lv.target);
      if (this.lx.value < -500) { this.lx.snap(x); this.ly.snap(y); }
      this.lastInput = this.t; this.dirty = true;
    };
    this.onDown = (e) => {
      if (e.target.closest?.('a, button, input, textarea, select, label, iframe, [role="button"]')) return;
      this.onMove(e); const [x, y] = local(e); this.ripple(x, y);
    };
    this.onLeave = (e) => { if (!e.relatedTarget) { this.lr.target = 0; this.lastInput = this.t - 1.5; } };
    host.addEventListener('pointermove', this.onMove, { passive: true });
    host.addEventListener('pointerdown', this.onDown, { passive: true });
    host.addEventListener('pointerout', this.onLeave);
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(this.c);
    this.io = new IntersectionObserver(([en]) => { this.visible = en.isIntersecting; if (this.visible) this.dirty = true; });
    this.io.observe(this.c);
  }

  #loop(now) {
    if (!this.alive) return;
    this.raf = requestAnimationFrame(this.loop);
    if (!this.visible || document.hidden) { this.prevT = now; return; }
    const dt = Math.min(.05, ((now - (this.prevT ?? now)) / 1000) || 0);
    this.prevT = now;
    this.t += dt;

    // idle autopilot (hero only): the lens drifts across the name
    if (this.o.autopilot && !env.reduced && this.lv.target > .8 && this.t - this.lastInput > 3) {
      const a = this.t * .32;
      this.lx.target = this.w * (.5 + .4 * Math.sin(a));
      this.ly.target = this.h * (this.o.top + (this.o.bottom - this.o.top) * (.5 + .38 * Math.sin(a * 1.7 + 1)));
      this.lr.target = this.o.lens * .8;
      if (this.lx.value < -500) { this.lx.snap(this.lx.target); this.ly.snap(this.ly.target); }
    } else if (this.lv.target <= .8 && this.t - this.lastInput > 3) this.lr.target = 0;
    this.lx.step(dt); this.ly.step(dt); this.lr.step(dt); this.lv.step(dt);
    this.ripples = this.ripples.filter((r) => this.t - r.t < 1.6);
    if (this.tr < 1) this.tr = Math.min(1, this.tr + dt / 1.15);

    const moving = !(this.lx.settled && this.ly.settled && this.lr.settled && this.lv.settled) || this.ripples.length || this.tr < 1;
    this.acc = (this.acc || 0) + dt;
    const ambientDue = this.o.ambient && !env.reduced && this.acc > 1 / 24;
    if (!(this.dirty || moving || ambientDue)) return;
    this.acc = 0; this.dirty = false;
    const t0 = performance.now();
    this.draw();
    this.#watchdog(performance.now() - t0);
  }

  #watchdog(ms) {
    this.frameMs.push(ms);
    if (this.frameMs.length < 60) return;
    const avg = this.frameMs.reduce((a, b) => a + b) / this.frameMs.length; this.frameMs = [];
    if (avg > 9 && this.o.cell < 22) this.set({ cell: this.o.cell + 2 }); // coarser grid on slow devices
  }

  draw() {
    const { ctx, cols, rows, acs, cs, dpr } = this, o = this.o;
    const t = env.reduced ? 0 : this.t;
    const level = Math.max(0, this.lv.value);
    // Transition: first half decompiles the previous word, second half assembles the next.
    let mask = this.mask, s = env.reduced ? 0 : this.scroll;
    if (this.tr < 1 && this.prev) {
      const p = ease(this.tr);
      if (p < .5) { mask = this.prev; s = Math.max(s, p * 2); } else s = Math.max(s, (1 - p) * 2);
    }
    const drift = Math.round(this.drift / cs);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = o.ink; ctx.fillRect(0, 0, this.c.width, this.c.height);
    const lx = this.lx.value, ly = this.ly.value, lr = Math.max(1, this.lr.value), lr2 = lr * lr * 1.2;
    const pc = cs * dpr, accRow = this.accRow * acs;
    const fade = (1 - s * (level < .6 ? .85 : .55)) * level;
    for (let y = 0; y < rows; y++) {
      const py = y * cs;
      for (let x = 0; x < cols; x++) {
        const i = y * cols + x, hsh = hash(i);
        let sx = x, sy = y + drift;
        if (s > 0) { sx = Math.round(x + (hsh - .5) * s * 26 + s * s * 14); sy = Math.round(sy + (hash(i + 7) - .5) * s * 18 - s * 6); }
        const m = sx >= 0 && sy >= 0 && sx < cols && sy < rows ? mask[sy * cols + sx] : 0;
        const px = x * cs;
        const dx = px + cs / 2 - lx, dy = py + cs / 2 - ly, d2 = dx * dx + dy * dy;
        let L = d2 < lr2 ? smooth(lr, lr * .35, Math.sqrt(d2)) : 0;
        for (const r of this.ripples) {
          const age = this.t - r.t, rad = age * 520, w = 46, dd = Math.hypot(px - r.x, py - r.y);
          if (Math.abs(dd - rad) < w) L = Math.max(L, (1 - Math.abs(dd - rad) / w) * (1 - age / 1.6) * Math.max(.4, level));
        }
        const wave = .5 + .5 * Math.sin(x * .19 + t * 1.3 + Math.sin(y * .23 - t * .7) * 2.2);
        if (L > .04) {
          if (m > .18) { // compiled: solid block
            const k = Math.min(1, m * 1.25) * (.55 + L * .45) * cs;
            ctx.fillStyle = L > .9 || m < .5 || level < .6 ? o.accent : o.bone;
            ctx.globalAlpha = Math.max(.35, fade) * (level < .6 ? .75 : 1);
            ctx.fillRect((px + (cs - k) / 2) * dpr, (py + (cs - k) / 2) * dpr, k * dpr, k * dpr);
            ctx.globalAlpha = 1;
          } else if (hsh < .5) { // blueprint dots in the lens
            ctx.fillStyle = o.accent; ctx.globalAlpha = .3 * L;
            ctx.fillRect((px + cs / 2 - .75) * dpr, (py + cs / 2 - .75) * dpr, 1.5 * dpr, 1.5 * dpr);
            ctx.globalAlpha = 1;
          }
          continue;
        }
        let ch, row;
        if (m > .06) {
          const v = Math.min(.999, .35 + m * .6 + wave * .08);
          ch = hsh < .07 ? CODE[(hsh * 1e3 + Math.floor(t * 2)) % CODE.length | 0] : RAMP[1 + Math.floor(v * (RAMP.length - 1))] || '@';
          const a = m * fade;
          row = a > .7 ? 0 : a > .4 ? 1 : a > .2 ? 2 : a > .09 ? 3 : 4;
        } else {
          if (hsh > .03 + s * .05) continue; // sparse background code
          const flick = (hsh * 997 + Math.floor(t * .8 + hsh * 9)) % CODE.length | 0;
          ch = hsh < .006 ? CODE[flick] : '·'; row = level > .5 ? 3 : 4;
        }
        const ci = this.idx[ch]; if (ci === undefined) continue;
        ctx.drawImage(this.atlas, ci * acs, row * acs, acs, acs, px * dpr, py * dpr, pc, pc);
      }
    }
    if (lr > 4) {
      ctx.strokeStyle = o.accent; ctx.globalAlpha = .55 * Math.max(.4, level); ctx.lineWidth = dpr;
      ctx.beginPath(); ctx.arc(lx * dpr, ly * dpr, lr * .98 * dpr, 0, Math.PI * 2); ctx.stroke(); ctx.globalAlpha = 1;
    }
    void accRow;
  }

  destroy() {
    this.alive = false; cancelAnimationFrame(this.raf);
    const h = this.o.host;
    h.removeEventListener('pointermove', this.onMove); h.removeEventListener('pointerdown', this.onDown); h.removeEventListener('pointerout', this.onLeave);
    this.ro.disconnect(); this.io.disconnect();
  }
}
