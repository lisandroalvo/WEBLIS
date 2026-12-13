/* The deep chapters' in-world layer: what is attached to places in the four worlds of deep.js, drawn in the DOM at
   the place's projection each frame, so it moves with the camera.
     Trusted by  the sixteen organizations as plaques on three orbits round the Sun; Winmill, the most recent work,
                 alone on the nearest orbit, at its apex. Hover or focus one: it comes forward, its orbit lights,
                 the Sun answers with a small flare, and a card gives its field and sector
     Reviews     each reviewer's star is named; the chosen one is joined to the message by a thin filament
     Education   each landmark below carries its school's logo, the year and the course
     Channel     the three projected screens open their videos on YouTube
   The content comes from the chapters' panels, so it has one source, and the panels stay the accessible overview. */
import * as THREE from 'three';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createDeepUI({ world, sound, fine, reduced }) {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.createElement('div'); root.className = 'l-deep'; root.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'l-deep-svg');
  root.append(svg);
  // above the interactive surface, like the reach layer; the shade that keeps a panel readable goes beneath it
  const reachLayer = document.querySelector('.l-reach'); if (reachLayer) reachLayer.after(root); else document.body.append(root);
  const shade = document.createElement('div'); shade.className = 'l-deep-shade'; shade.setAttribute('aria-hidden', 'true');
  const surface = document.querySelector('.l-surface'); if (surface) surface.before(shade); else document.body.prepend(shade);
  const cam = world.camera, V = new THREE.Vector3(), V2 = new THREE.Vector3();
  let W = innerWidth, H = innerHeight;
  addEventListener('resize', () => { W = innerWidth; H = innerHeight; });
  const proj = (P, out = {}) => { V.copy(P).project(cam); out.x = (V.x * .5 + .5) * W; out.y = (-V.y * .5 + .5) * H; out.ok = V.z < 1; return out; };
  const panelR = () => (W / H < .9 ? 0 : Math.min(Math.max(.071 * W, 22), 120) + Math.min(.32 * W, 460));
  const deepWorld = (k) => world.places?.deep?.worlds?.[k];
  const play = (name, x, i = 0) => { try { sound?.play?.(name, { x, i }); } catch (e) { /* sound is optional */ } };

  /* ------------------------------------------------------------ trusted by: the Sun */
  const T = (() => {
    const panel = $('.l-p-trusted'); if (!panel) return null;
    const lead = $('.l-tr-lead', panel);
    const sectors = $$('.l-sector', panel).map((li, i) => ({ i, li, name: $('.l-sector-n', li).textContent, orgs: $$('[data-logo]', li).map((o) => ({ name: o.dataset.name, logo: o.dataset.logo, field: $('.l-tr-f', o).textContent, sector: i })) }));
    const win = { name: 'Winmill', logo: lead.dataset.logo, field: $('.l-tr-f', lead).textContent, sector: -1, lead: true };
    const S = (i) => sectors[i]?.orgs || [];
    // three orbits: Winmill and the other technology work nearest the Sun; then two fields to an orbit
    const rings = [[...S(1).slice(0, 1), win, ...S(1).slice(1), ...S(5)], [...S(0), ...S(2)], [...S(3), ...S(4)]];
    const box = document.createElement('div'); box.className = 'l-deep-w l-deep-sun'; root.append(box);
    const items = [];
    rings.forEach((list, r) => list.forEach((o, k) => {
      const el = document.createElement('div'); el.className = 'l-orb' + (o.lead ? ' is-lead' : '');
      el.innerHTML = `<span class="l-orb-p"><img alt="" decoding="async" src="${o.logo}"></span>${o.lead ? '<span class="l-orb-k">Most recent work</span>' : ''}`;
      box.append(el);
      items.push({ o, r, k, n: list.length, el, th: 0, p: {}, hov: 0 });
    }));
    const card = document.createElement('div'); card.className = 'l-orb-card'; box.append(card);
    let lay = '', hover = null, sectorOn = -1;
    // the visible arc of each orbit, from where the Sun sits on screen: plaques spread evenly along it
    function arrange(L) {
      const key = `${W}x${H}:${items.reduce((a, it) => a + it.el.offsetWidth, 0)}`; if (lay === key) return; lay = key;
      const pr = panelR() + 40, top = 100, right = W - 24;
      rings.forEach((list, r) => {
        const rad = L.rS * L.rings[r];
        let a0 = null, a1 = null;
        for (let th = Math.PI; th >= 0; th -= .002) {
          const x = L.centre.x + rad * Math.cos(th), y = L.centre.y - rad * Math.sin(th);
          const ok = x > pr && x < right && y > top && y < H - 60;
          if (ok) { if (a0 === null) a0 = th; a1 = th; }
        }
        if (a0 === null) return;
        // spread by the plaques' own widths, with equal space between them
        const its = items.filter((it) => it.r === r), lead = its.findIndex((it) => it.o.lead);
        const w = (it) => it.el.offsetWidth || 120;
        const spread = (list, s0, s1) => {               // arc lengths in px, s0 < s1, measured from a0 toward a1
          const sum = list.reduce((a, it) => a + w(it), 0), gap = Math.max(10, (s1 - s0 - sum) / (list.length + 1));
          let s = s0 + gap;
          for (const it of list) { it.th = a0 - (s + w(it) / 2) / rad; s += w(it) + gap; }
        };
        const len = (a0 - a1) * rad;
        if (lead >= 0) {
          // Winmill at the apex, the others either side of it
          const apex = (a0 - Math.PI / 2) * rad, half = w(its[lead]) / 2 + 12;
          its[lead].th = Math.PI / 2;
          spread(its.slice(0, lead), 0, apex - half); spread(its.slice(lead + 1), apex + half, len);
        } else spread(its, 0, len);
      });
    }
    function show(it) {
      hover = it;
      const sec = it.o.sector >= 0 ? sectors[it.o.sector].name : 'Technology services';
      card.innerHTML = `<b>${it.o.name}</b><span>${it.o.field}</span><i>${it.o.lead ? 'Most recent work' : sec}</i>`;
      play('marker', it.p.x || W * .6, Math.max(0, it.o.sector));
      const sun = deepWorld('sun'); sun?.flare?.(.35);
    }
    for (const it of items) {
      it.el.addEventListener('pointerenter', () => show(it));
      it.el.addEventListener('pointerleave', () => { if (hover === it) hover = null; });
    }
    // the panel's fields light their orbit plaques
    sectors.forEach((s) => { const b = $('button', s.li); b?.addEventListener('pointerenter', () => { sectorOn = s.i; }); b?.addEventListener('pointerleave', () => { sectorOn = -1; }); b?.addEventListener('focus', () => { sectorOn = s.i; }); b?.addEventListener('blur', () => { sectorOn = -1; }); });
    return {
      box,
      frame(dt) {
        const sun = deepWorld('sun'); if (!sun) return;
        const L = sun.layout({ W, H, fov: W / H < 1 ? 40 * (1 + .75 * (1 - W / H)) : 40 }); arrange(L);
        for (const it of items) {
          sun.slot(it.r, it.th, V2); proj(V2, it.p);
          const want = hover === it ? 1 : 0; it.hov += (want - it.hov) * Math.min(1, dt * 10);
          const dim = (hover && hover !== it) || (sectorOn >= 0 && it.o.sector !== sectorOn && !it.o.lead) ? .45 : 1;
          const lit = sectorOn >= 0 && it.o.sector === sectorOn ? 1 : 0;
          it.el.style.transform = `translate3d(${it.p.x.toFixed(1)}px, ${it.p.y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${(1 + .18 * it.hov).toFixed(3)})`;
          it.el.style.opacity = it.p.ok ? dim : 0;
          it.el.classList.toggle('is-on', it.hov > .5 || lit > 0);
        }
        if (hover) {
          // the card hangs just below the plaque, kept on screen
          const p = hover.p, cw = card.offsetWidth || 220, x = clamp(p.x, panelR() + cw / 2 + 12, W - cw / 2 - 12);
          card.style.transform = `translate3d(${x.toFixed(1)}px, ${(p.y + hover.el.offsetHeight / 2 * 1.18 + 12).toFixed(1)}px, 0) translate(-50%, 0)`;
          card.classList.add('is-on');
          sun.highlight(hover.th, hover.r, 1);
        } else { card.classList.remove('is-on'); sun.highlight(0, 0, 0); }
      },
    };
  })();

  /* ------------------------------------------------------------ reviews: the Milky Way */
  const R = (() => {
    const panel = $('.l-p-reviews'); if (!panel) return null;
    const tunes = $$('[data-tune]', panel);
    const box = document.createElement('div'); box.className = 'l-deep-w l-deep-gal'; root.append(box);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('class', 'l-fil'); svg.append(path);
    const labels = tunes.map((b, i) => {
      const el = document.createElement('button'); el.type = 'button'; el.tabIndex = -1; el.className = 'l-src';
      el.innerHTML = `<span>${$('span', b).textContent}</span><time>${$('time', b).textContent}</time>`;
      el.addEventListener('click', () => b.click());
      el.addEventListener('pointerenter', () => deepWorld('galaxy')?.hover(i));
      el.addEventListener('pointerleave', () => deepWorld('galaxy')?.hover(-1));
      box.append(el); return { el, p: {} };
    });
    let sel = 0;
    const cur = () => { const i = tunes.findIndex((b) => b.getAttribute('aria-pressed') === 'true' || b.classList.contains('is-on') || b.closest('li')?.classList.contains('is-on')); return i < 0 ? sel : i; };
    return {
      box,
      frame(dt, t) {
        const g = deepWorld('galaxy'); if (!g) return;
        const s = cur(); if (s !== sel) { sel = s; g.select(s, t); } else if (g.state.sel !== s) g.select(s, t);
        labels.forEach((l, i) => {
          proj(g.sources[i], l.p);
          const flip = l.p.x > W - 190;
          l.el.style.transform = `translate3d(${l.p.x.toFixed(1)}px, ${l.p.y.toFixed(1)}px, 0) translate(${flip ? 'calc(-100% - 16px)' : '16px'}, -50%)`; l.el.style.textAlign = flip ? 'right' : 'left';
          l.el.style.opacity = l.p.ok ? 1 : 0; l.el.classList.toggle('is-on', i === sel);
        });
        // the filament: from the chosen star to the message it sent, which the panel shows
        const msg = $(`#l-msg-${sel}`) || $('.l-msg.is-on', panel), p = labels[sel]?.p;
        if (msg && p?.ok) {
          const r = (msg.querySelector('article') || msg).getBoundingClientRect();
          if (r.width > 0) {
            const x1 = r.right + 14, y1 = r.top + Math.min(r.height * .3, 60);
            const mx = (p.x + x1) / 2, d = `M${p.x.toFixed(1)},${p.y.toFixed(1)} C${mx.toFixed(1)},${(p.y - 40).toFixed(1)} ${(mx - 40).toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
            path.setAttribute('d', d); path.style.opacity = 1;
            return;
          }
        }
        path.style.opacity = 0;
      },
      hide() { path.style.opacity = 0; },
    };
  })();

  /* ------------------------------------------------------------ education: low lunar orbit */
  const E = (() => {
    const panel = $('.l-p-education'); if (!panel) return null;
    const items = $$('[data-logo]', panel);
    const box = document.createElement('div'); box.className = 'l-deep-w l-deep-orb'; root.append(box);
    const marks = items.map((li, i) => {
      const el = document.createElement('div'); el.className = 'l-lm';
      el.innerHTML = `<i></i><span><img alt="" decoding="async" src="${li.dataset.logo}"><time>${$('time', li).textContent}</time><b>${$('.l-edu-c', li).textContent}</b></span>`;
      const b = $('button', li);
      b?.addEventListener('pointerenter', () => deepWorld('orbit')?.focus(i)); b?.addEventListener('pointerleave', () => deepWorld('orbit')?.focus(-1));
      b?.addEventListener('focus', () => deepWorld('orbit')?.focus(i)); b?.addEventListener('blur', () => deepWorld('orbit')?.focus(-1));
      box.append(el); return { el, p: {}, g: {} };
    });
    return {
      box,
      frame() {
        const o = deepWorld('orbit'); if (!o) return;
        marks.forEach((m, i) => {
          o.anchor(i, V2); proj(V2, m.g);
          const on = o.state.on[i];
          const lift = 70 + 30 * on;
          m.el.style.transform = `translate3d(${m.g.x.toFixed(1)}px, ${m.g.y.toFixed(1)}px, 0)`;
          m.el.style.setProperty('--lift', `${lift.toFixed(0)}px`);
          m.el.style.opacity = m.g.ok && m.g.y > 200 && m.g.y < H + 40 ? (.35 + .65 * on).toFixed(3) : 0;
          m.el.classList.toggle('is-on', on > .5);
        });
      },
    };
  })();

  /* ------------------------------------------------------------ channel: the nebula */
  const C = (() => {
    const panel = $('.l-p-channel'); if (!panel) return null;
    const links = $$('.l-vids a', panel);
    const box = document.createElement('div'); box.className = 'l-deep-w l-deep-neb'; root.append(box);
    const corners = [[-8, -4.5], [8, -4.5], [8, 4.5], [-8, 4.5]].map(([x, y]) => new THREE.Vector3(x, y, 0));
    const scr = links.slice(0, 3).map((a, i) => {
      const el = document.createElement('a'); el.className = 'l-scr'; el.href = a.href; el.target = '_blank'; el.rel = 'noopener'; el.tabIndex = -1;
      el.innerHTML = `<span><b>${$('.l-vid-n', a)?.textContent || a.textContent}</b><em>${$('.l-vid-m', a)?.textContent || 'YouTube ↗'}</em></span>`;
      el.addEventListener('pointerenter', () => { deepWorld('nebula')?.hover(i); play('marker', W * .6, i); });
      el.addEventListener('pointerleave', () => deepWorld('nebula')?.hover(-1));
      a.addEventListener('pointerenter', () => deepWorld('nebula')?.hover(i)); a.addEventListener('pointerleave', () => deepWorld('nebula')?.hover(-1));
      box.append(el); return { el, q: corners.map(() => ({})) };
    });
    return {
      box,
      frame() {
        const n = deepWorld('nebula'); if (!n) return;
        scr.forEach((s, i) => {
          const m = n.screens[i].mesh; m.updateMatrixWorld();
          let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, ok = true;
          corners.forEach((c, k) => { proj(V2.copy(c).applyMatrix4(m.matrixWorld), s.q[k]); ok &&= s.q[k].ok; x0 = Math.min(x0, s.q[k].x); y0 = Math.min(y0, s.q[k].y); x1 = Math.max(x1, s.q[k].x); y1 = Math.max(y1, s.q[k].y); });
          Object.assign(s.el.style, { transform: `translate3d(${x0.toFixed(1)}px, ${y0.toFixed(1)}px, 0)`, width: `${(x1 - x0).toFixed(1)}px`, height: `${(y1 - y0).toFixed(1)}px`, opacity: ok ? 1 : 0 });
          s.el.classList.toggle('is-on', n.state.hov === i);
        });
      },
    };
  })();

  const CH = { sun: T, galaxy: R, orbit: E, nebula: C };
  let on = null, last = performance.now();
  return {
    frame(t) {
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
      const w = world.deepView?.() || null;
      if (w !== on) { on = w; shade.dataset.w = w || ''; for (const [k, c] of Object.entries(CH)) c?.box.classList.toggle('is-on', k === w); root.classList.toggle('is-on', !!w); if (w !== 'galaxy') R?.hide(); }
      if (w && CH[w]) CH[w].frame(dt, t);
    },
  };
}
