/* The deep chapters' in-world layer: what is attached to places in the four worlds of deep.js, drawn in the DOM at
   the place's projection each frame, so it moves with the camera.
     Trusted by  the sixteen organizations' own logos, lit by the Sun, on three orbits round it; they rise out of the
                 limb as the flight arrives. Winmill, the most recent work, at the apex of the nearest orbit. Hover
                 one: it comes forward, the others recede, its orbit gathers light, the Sun raises a loop of plasma
                 beneath it, and its field and sector appear on the dark side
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
  const cam = world.camera, V = new THREE.Vector3(), V2 = new THREE.Vector3(), sunP = {};
  let W = innerWidth, H = innerHeight;
  addEventListener('resize', () => { W = innerWidth; H = innerHeight; });
  const proj = (P, out = {}) => { V.copy(P).project(cam); out.x = (V.x * .5 + .5) * W; out.y = (-V.y * .5 + .5) * H; out.ok = V.z < 1; return out; };
  const panelR = () => (W / H < .9 ? 0 : Math.min(Math.max(.071 * W, 22), 120) + Math.min(.32 * W, 460));
  const deepWorld = (k) => world.places?.deep?.worlds?.[k];
  // how far a chapter has arrived: 0 in flight, rising to 1 as its flight ends, falling as the next one leaves
  const presence = (here, arrive, leave, a0 = .7) => {
    if (reduced) return 1;
    const ph = world.phase?.() || {}, u = ph.u || 0;
    return ph.id === here ? 1 : ph.id === arrive ? clamp((u - a0) / (1 - a0), 0, 1) : ph.id === leave ? 1 - clamp(u / .3, 0, 1) : 0;
  };
  const play = (name, x, i = 0) => { try { sound?.play?.(name, { x, i }); } catch (e) { /* sound is optional */ } };

  /* ------------------------------------------------------------ trusted by: the Sun */
  const T = (() => {
    const panel = $('.l-p-trusted'); if (!panel) return null;
    const lead = $('.l-tr-lead', panel);
    const sectors = $$('.l-sector', panel).map((li, i) => ({ i, li, name: $('.l-sector-n', li).textContent, orgs: $$('[data-logo]', li).map((o) => ({ name: o.dataset.name, logo: o.dataset.logo, field: $('.l-tr-f', o).textContent, url: $('a.l-tr-n', o)?.href || '', sector: i, src: o })) }));
    const win = { name: 'Winmill', logo: lead.dataset.logo, field: $('.l-tr-f', lead).textContent, sector: -1, lead: true, src: lead };
    const S = (i) => sectors[i]?.orgs || [];
    // three orbits: Winmill and the other technology work nearest the Sun; then two fields to an orbit
    const rings = [[...S(1).slice(0, 1), win, ...S(1).slice(1), ...S(5)], [...S(0), ...S(2)], [...S(3), ...S(4)]];
    const box = document.createElement('div'); box.className = 'l-deep-w l-deep-sun'; root.append(box);
    /* the glow round each mark is drawn once, not filtered every frame. A CSS drop-shadow chain over sixteen marks
       is re-run on every frame the canvas behind them changes, and when the marks rise or scale it re-rasterises
       them as well (frames of 250 ms). Here each chain is replayed into a canvas: the mark's silhouette, with its
       pool of shade and its label, is shadowed by each step in turn, each step taking in the shadows before it,
       exactly as the filter does (a drop-shadow's blur radius is two standard deviations). Rest and lit are two
       canvases that cross-fade, as the filter used to transition. */
    const CHAINS = {
      rest: [[1, 0, 0, 0, .6], [16, 255, 150, 70, .12]],
      on: [[1, 0, 0, 0, .5], [18, 255, 160, 80, .55], [3, 255, 220, 180, .5]],
      leadRest: [[1, 0, 0, 0, .6], [22, 255, 150, 70, .3]],
      leadOn: [[1, 0, 0, 0, .5], [26, 255, 160, 80, .6], [3, 255, 220, 180, .5]],
    };
    const PAD = 72;
    function bakeGlow(el, img, w, h, lead) {
      el.querySelectorAll('.l-orb-g').forEach((c) => c.remove());
      const bw = w + 12, bh = h + 20, cw = Math.ceil(bw + PAD * 2), ch = Math.ceil(bh + PAD * 2);
      // the silhouette: the pool of shade (the ::before), the mark, and for the lead its label
      const sil = document.createElement('canvas'); sil.width = cw; sil.height = ch;
      const g = sil.getContext('2d');
      const pw = bw * 1.36, ph = bh * 1.8, cx = PAD + bw / 2, cy = PAD + bh / 2;
      g.save(); g.translate(cx, cy); g.scale(pw / 2, ph / 2);
      const rg = g.createRadialGradient(0, 0, 0, 0, 0, 1); rg.addColorStop(0, 'rgba(0,0,0,.5)'); rg.addColorStop(.6, 'rgba(0,0,0,.22)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(-1, -1, 2, 2); g.restore();
      const m = document.createElement('canvas'); m.width = cw; m.height = ch; const mg = m.getContext('2d');
      mg.globalAlpha = lead ? 1 : .9; mg.drawImage(img, PAD + 6, PAD + 10, w, h);
      if (lead) {
        mg.globalAlpha = .85; mg.font = `300 9.5px ${getComputedStyle(document.body).fontFamily}`; mg.textAlign = 'center'; mg.textBaseline = 'top';
        try { mg.letterSpacing = '2.47px'; } catch { /* older canvas */ }
        mg.fillText('MOST RECENT WORK', cx + 1.2, PAD + bh + 4 + 1);
      }
      mg.globalCompositeOperation = 'source-in'; mg.globalAlpha = 1; mg.fillStyle = '#000'; mg.fillRect(0, 0, cw, ch);
      g.drawImage(m, 0, 0);
      const make = (chain, cls) => {
        const alpha = document.createElement('canvas'); alpha.width = cw; alpha.height = ch; const ag = alpha.getContext('2d'); ag.drawImage(sil, 0, 0);
        const out = document.createElement('canvas'); out.width = cw; out.height = ch; out.className = 'l-orb-g ' + cls; const og = out.getContext('2d');
        const tmp = document.createElement('canvas'); tmp.width = cw; tmp.height = ch; const tg = tmp.getContext('2d');
        for (const [r, R, G, B, A] of chain) {
          tg.clearRect(0, 0, cw, ch); tg.globalCompositeOperation = 'source-over'; tg.filter = r > 0 ? `blur(${r / 2}px)` : 'none';
          tg.drawImage(alpha, 0, 0); tg.filter = 'none';
          tg.globalCompositeOperation = 'source-in'; tg.fillStyle = `rgba(${R},${G},${B},${A})`; tg.fillRect(0, 0, cw, ch);
          og.globalCompositeOperation = 'destination-over'; og.drawImage(tmp, 0, 0);       // each new shadow goes beneath
          ag.drawImage(tmp, 0, 0);                                                          // and is shadowed by the next
        }
        out.style.cssText = `left:${-PAD}px;top:${-PAD}px;width:${cw}px;height:${ch}px`;
        return out;
      };
      el.prepend(make(lead ? CHAINS.leadOn : CHAINS.on, 'is-lit'), make(lead ? CHAINS.leadRest : CHAINS.rest, 'is-rest'));
    }
    const items = [];
    const ringScale = [1, .93, .87];
    rings.forEach((list, r) => list.forEach((o, k) => {
      // each mark is the organization's own logo, lit by the Sun: warm on the side that faces it, cooler away from it
      const el = document.createElement('div'); el.className = 'l-orb' + (o.lead ? ' is-lead' : '');
      el.innerHTML = `<span class="l-orb-m" style="--logo: url('${new URL(o.logo, location.href).href}')"></span>${o.lead ? '<span class="l-orb-k">Most recent work</span>' : ''}`;
      const m = el.firstChild, img = new Image();
      img.onload = () => {
        const ar = img.naturalWidth / img.naturalHeight;
        // optically even: a square mark stands taller than a long wordmark
        const h = (o.lead ? 50 : 33 * clamp(Math.sqrt(3.2 / ar), .82, 1.7)) * ringScale[r] * (innerWidth < 600 ? .56 : 1);
        m.style.height = `${h.toFixed(1)}px`; m.style.width = `${(h * ar).toFixed(1)}px`; lay = '';
        try { bakeGlow(el, img, h * ar, h, !!o.lead); } catch { el.classList.add('is-filtered'); }   // the CSS filter stays as a fallback
      };
      img.src = o.logo;
      box.append(el);
      items.push({ o, r, k, el, m, th: Math.PI / 2, p: {}, hov: 0, em: 0, order: 0, ang: -1 });
    }));
    // the order they come out of the Sun: from the apex outward, the nearest orbit first
    items.forEach((it) => { it.order = it.r * .22 + Math.abs(it.th - Math.PI / 2) * .5; });
    const card = document.createElement('div'); card.className = 'l-orb-card'; box.append(card);
    let lay = '', hover = null, sectorOn = -1, picked = -1, secShown = -2, cardFor = null;
    // the visible arc of each orbit, from where the Sun sits on screen: the marks spread evenly along it
    let orbT = 0;
    function arrange(L) {
      const key = `${W}x${H}:${items.reduce((a, it) => a + it.m.offsetWidth, 0)}`; if (lay === key) return; lay = key;
      const portrait = W / H < .9, pr = portrait ? 46 : panelR() + 40, top = portrait ? 70 : 104, right = W - (portrait ? 46 : 28);
      const bottom = portrait ? Math.min(H - 60, (panel.getBoundingClientRect().top || H * .55) - 30) : H - 60;
      rings.forEach((list, r) => {
        const rad = L.rS * L.rings[r];
        // the longest run of this orbit that lies in the open part of the screen
        let best = null, run = null;
        for (let k = 0; k <= 1440; k++) {
          const th = k / 1440 * Math.PI * 2, x = L.centre.x + rad * Math.cos(th), y = L.centre.y - rad * Math.sin(th);
          if (x > pr && x < right && y > top && y < bottom) { run ||= [th, th]; run[1] = th; if (!best || run[1] - run[0] > best[1] - best[0]) best = [...run]; } else run = null;
        }
        if (!best) return;
        const [s0, s1] = best, len = (s1 - s0) * rad, apex = portrait ? 1.5 * Math.PI : Math.PI / 2;
        const its = items.filter((it) => it.r === r), li = its.findIndex((it) => it.o.lead);
        const w = (it) => (it.m.offsetWidth || 110) + 8;
        // along the arc from its far end (left on screen), with equal space between the marks
        const spread = (list, a, b) => {
          const sum = list.reduce((x, it) => x + w(it), 0), gap = Math.max(10, (b - a - sum) / (list.length + 1));
          let d = a + gap;
          for (const it of list) { it.th = (portrait ? s0 + (d + w(it) / 2) / rad : s1 - (d + w(it) / 2) / rad); d += w(it) + gap; }
        };
        if (li >= 0) {
          const ap = Math.max(s0, Math.min(s1, apex)), at = (portrait ? ap - s0 : s1 - ap) * rad, half = w(its[li]) / 2 + 16;
          its[li].th = ap;
          spread(its.slice(0, li), 0, at - half); spread(its.slice(li + 1), at + half, len);
        } else spread(its, 0, len);
      });
      items.forEach((it) => { it.order = it.r * .22 + Math.abs(it.th - (W / H < .9 ? 1.5 * Math.PI : Math.PI / 2)) * .5; });
    }
    function show(it) {
      hover = it;
      if (cardFor !== it) {
        cardFor = it;
        const sec = it.o.sector >= 0 ? sectors[it.o.sector].name : 'Technology services';
        card.innerHTML = `<b>${it.o.name}</b><span>${it.o.field}</span><i>${sec}</i>${it.o.url ? `<em>${new URL(it.o.url).host.replace('www.', '')} ↗</em>` : ''}`;
      }
      play('marker', it.p.x || W * .6, Math.max(0, it.o.sector));
    }
    for (const it of items) {
      it.el.addEventListener('pointerenter', () => show(it));
      it.el.addEventListener('pointerleave', () => { if (hover === it) hover = null; });
      // each company named in the panel can be reached on its own: by keyboard, by touch, or by pointing at the name,
      // it lights its mark in the Sun's light and opens the same card as pointing at the mark does
      // an organization with a site of its own opens it, from its mark or from its name
      if (it.o.url) { it.el.classList.add('is-link'); it.el.addEventListener('click', () => window.open(it.o.url, '_blank', 'noopener')); }
      const src = it.o.url ? $('a.l-tr-n', it.o.src) : it.o.src; if (!src) continue;
      if (!it.o.url) src.tabIndex = 0;
      src.addEventListener('focus', () => { show(it); it.el.classList.add('is-kb'); });
      src.addEventListener('blur', () => { it.el.classList.remove('is-kb'); if (hover === it) hover = null; });
      src.addEventListener('pointerenter', () => show(it));
      src.addEventListener('pointerleave', () => { if (hover === it && document.activeElement !== src) hover = null; });
    }
    // the panel's fields light their marks
    sectors.forEach((s) => { const b = $('button', s.li); b?.addEventListener('pointerenter', () => { sectorOn = s.i; }); b?.addEventListener('pointerleave', () => { sectorOn = -1; }); b?.addEventListener('focus', () => { sectorOn = s.i; }); b?.addEventListener('blur', () => { sectorOn = -1; });
      // a tap or a press opens the field (on a phone its companies are listed only then); again, it closes
      b?.addEventListener('click', () => { picked = picked === s.i ? -1 : s.i; }); });
    // the field in hand: the one pointed at or focused, else the one opened
    const secNow = () => (sectorOn >= 0 ? sectorOn : picked);
    const ease = (k) => 1 - Math.pow(1 - k, 3);
    return {
      box,
      frame(dt) {
        const sun = deepWorld('sun'); if (!sun) return;
        const L = sun.layout({ W, H, fov: W / H < 1 ? 40 * (1 + .75 * (1 - W / H)) : 40 }); arrange(L);
        // how far the chapter has arrived: the marks rise out of the Sun as the flight ends, and sink back as it leaves
        const pres = presence('trusted', 'toTrusted', 'toReviews');
        sun.state.show = clamp(pres * 1.4, 0, 1);
        // the Sun's centre on screen, for the light on each mark
        proj(sun.C, sunP);
        let anyHov = 0;
        const sec = secNow();
        if (sec !== secShown) { secShown = sec; sectors.forEach((x) => x.li.classList.toggle('is-on', x.i === sec)); }
        // the orbits turn, slowly and each at its own pace, and hold still while one is being read
        orbT += dt * (reduced ? 0 : 1 - Math.min(1, items.reduce((m, it) => Math.max(m, it.hov), 0) * 1.5));
        for (const it of items) {
          sun.slot(it.r, it.th + .011 * Math.sin(orbT * (.07 - it.r * .012) + it.r * 1.9) * (W / H < .9 ? .5 : 1), V2); proj(V2, it.p);
          const em = reduced ? pres : ease(clamp((pres - it.order * .55) / .45, 0, 1)); it.em = em;
          const want = hover === it ? 1 : 0; it.hov += (want - it.hov) * Math.min(1, dt * 9); anyHov = Math.max(anyHov, it.hov);
          // rising out of the limb along the line from the Sun's centre
          const dx = it.p.x - sunP.x, dy = it.p.y - sunP.y, d = Math.hypot(dx, dy) || 1, rise = (1 - em) * (d - L.rS);
          const x = it.p.x - dx / d * rise, y = it.p.y - dy / d * rise;
          const others = (hover && hover !== it) || (sec >= 0 && it.o.sector !== sec && !it.o.lead);
          const lit = it.hov > .5 || (sec >= 0 && it.o.sector === sec);
          it.el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${((.55 + .45 * em) * (1 + .22 * it.hov) * (others ? .97 : 1)).toFixed(3)})`;
          it.el.style.opacity = it.p.ok ? (em * (others ? .4 : 1)).toFixed(3) : 0;
          const bl = ((1 - em) * 6 + (others && hover ? 1.2 : 0)).toFixed(1);
          if (bl !== it.bl) { it.bl = bl; it.el.style.setProperty('--blur', `${bl}px`); if (!it.el.classList.contains('is-filtered')) it.el.style.filter = +bl > 0 ? `blur(${bl}px)` : 'none'; }
          // the light comes from the Sun: the gradient runs away from it
          const ang = Math.round(Math.atan2(dx, -dy) * 180 / Math.PI);
          if (ang !== it.ang) { it.ang = ang; it.m.style.setProperty('--sun', `${ang}deg`); }
          it.el.classList.toggle('is-on', lit);
          it.el.style.pointerEvents = em > .9 ? 'auto' : 'none';
        }
        if (hover) {
          // the card hangs outward from the mark, away from the Sun, on the dark side
          const p = hover.p, dx = p.x - sunP.x, dy = p.y - sunP.y, d = Math.hypot(dx, dy) || 1;
          const half = hover.m.offsetHeight * .5 * 1.22, cw = card.offsetWidth || 220, chh = card.offsetHeight || 70;
          let cx = p.x + dx / d * 20, cy = W / H < .9 ? p.y + half + 14 : p.y - half - 14 - chh;
          if (cy < 84) cy = p.y + half + (hover.o.lead ? 30 : 14);
          cx = clamp(cx, panelR() + cw / 2 + 12, W - cw / 2 - 12);
          card.style.transform = `translate3d(${cx.toFixed(1)}px, ${cy.toFixed(1)}px, 0) translate(-50%, 0)`;
          card.classList.add('is-on');
          sun.highlight(hover.th, hover.r, 1);
        } else { card.classList.remove('is-on'); sun.highlight(0, 0, 0); }
      },
    };
  })();

  /* ------------------------------------------------------------ reviews: the Milky Way */
  const R = (() => {
    const panel = $('.l-p-reviews'); if (!panel) return null;
    // a short recommendation is set large, a long one at reading size, so each fills its place the same way
    panel.querySelectorAll('.l-msg blockquote').forEach((q) => { const n = q.textContent.trim().length; q.classList.add(n < 200 ? 'l-q-s' : n < 480 ? 'l-q-m' : 'l-q-l'); });
    const tunes = $$('[data-tune]', panel);
    // on a wide screen the message received has a stage of its own, between the panel and the stars, so it can be set
    // large and read whole; on a narrow one it stays in the panel, under the list
    const msgs = $('.l-msgs', panel), home = msgs?.parentElement, after = msgs?.nextElementSibling;
    const stage = document.createElement('div'); stage.className = 'l-rv-stage';
    panel.after(stage);
    const wide = () => innerWidth >= 1100 && innerWidth / innerHeight >= 1.2;
    let staged = null;
    const place = () => {
      const w = wide(); if (!msgs || w === staged) return; staged = w;
      if (w) stage.append(msgs); else home.insertBefore(msgs, after);
      document.documentElement.classList.toggle('l-rv-wide', w);
    };
    const box = document.createElement('div'); box.className = 'l-deep-w l-deep-gal'; root.append(box);
    const path = document.createElementNS('http://www.w3.org/2000/svg', 'path'); path.setAttribute('class', 'l-fil is-off'); svg.append(path);
    // the marching dots only run while the filament shows: a running SVG animation, even at opacity 0, has Safari
    // repaint the whole full-screen layer every frame (Education and Channel dropped to ~18 fps there)
    let filShown = false;
    const fil = (v) => { if (v === filShown) return; filShown = v; path.style.opacity = v ? 1 : 0; path.classList.toggle('is-off', !v); };
    const labels = tunes.map((b, i) => {
      const el = document.createElement('button'); el.type = 'button'; el.tabIndex = -1; el.className = 'l-src';
      el.innerHTML = `<span>${$('span', b).textContent}</span><time>${$('time', b).textContent}</time>`;
      el.addEventListener('click', () => b.click());
      el.addEventListener('pointerenter', () => deepWorld('galaxy')?.hover(i));
      el.addEventListener('pointerleave', () => deepWorld('galaxy')?.hover(-1));
      box.append(el); return { el, p: {} };
    });
    let sel = 0; const msgBox = { k: '', r: null };
    const cur = () => { const i = tunes.findIndex((b) => b.getAttribute('aria-pressed') === 'true' || b.classList.contains('is-on') || b.closest('li')?.classList.contains('is-on')); return i < 0 ? sel : i; };
    return {
      box,
      frame(dt, t) {
        const g = deepWorld('galaxy'); if (!g) return;
        const pres = presence('reviews', 'toReviews', 'toEducation', .75); box.style.opacity = pres.toFixed(3); box.style.visibility = pres > .01 ? '' : 'hidden';
        place();
        if (staged) {
          const pr = Math.min(Math.max(.071 * W, 22), 120) + Math.min(.32 * W, 460);
          stage.style.left = `${(pr + 56).toFixed(0)}px`; stage.style.width = `${Math.min(560, (W - pr) * .5).toFixed(0)}px`;
          stage.classList.toggle('is-on', panel.classList.contains('is-on') && pres > .5);
        }
        if (pres < .98) { fil(false); }
        const s = cur(); if (s !== sel) { sel = s; g.select(s, t); } else if (g.state.sel !== s) g.select(s, t);
        // names never sit on one another: a label that would touch one already placed (newest first) goes to the
        // other side of its star, or a little above or below it
        const placed = [];
        // the message on its stage is in the way too: no name is printed over it
        if (staged && stage.classList.contains('is-on')) {
          const k = `${sel}|${stage.style.left}|${stage.style.width}|${H}`;     // measured again only when something moved it
          if (k !== msgBox.k) { const m = $('.l-msg:not([hidden])', stage)?.getBoundingClientRect(); msgBox.k = k; msgBox.r = m?.width ? { x0: m.left - 8, x1: m.right + 8, y0: m.top - 8, y1: m.bottom + 8 } : null; }
          if (msgBox.r) placed.push(msgBox.r);
        }
        labels.forEach((l, i) => {
          proj(g.sources[i], l.p);
          const w = (l.w ||= l.el.offsetWidth) || 130, h = (l.h ||= l.el.offsetHeight) || 40;
          const box = (f, d) => ({ x0: f ? l.p.x - 16 - w : l.p.x + 16, x1: f ? l.p.x - 16 : l.p.x + 16 + w, y0: l.p.y - h / 2 + d, y1: l.p.y + h / 2 + d });
          const over = (b) => placed.reduce((s, q) => s + Math.max(0, Math.min(b.x1, q.x1) - Math.max(b.x0, q.x0)) * Math.max(0, Math.min(b.y1, q.y1) - Math.max(b.y0, q.y0)), 0);
          const hits = (b) => over(b) > 0;
          const fits = (b) => b.x0 > 6 && b.x1 < W - 6;
          let flip = l.p.x > W - 190, dy = 0, b = box(flip, 0);
          if (hits(b)) {
            const alt = box(!flip, 0);
            if (fits(alt) && !hits(alt)) { flip = !flip; b = alt; }
            else {
              // the nearest free place; if there is none, the one that covers the others least
              const tries = [.6, -.6, 1.15, -1.15, 1.7, -1.7, 2.3, -2.3].flatMap((k) => [[flip, k * h], [!flip, k * h]]).filter(([f, d]) => fits(box(f, d)));
              const ok = tries.find(([f, d]) => !hits(box(f, d))) || tries.reduce((m, t) => (!m || over(box(...t)) < over(box(...m)) ? t : m), null);
              if (ok && over(box(...ok)) < over(b)) { [flip, dy] = ok; b = box(flip, dy); }
            }
          }
          if (l.p.ok) placed.push(b);
          l.el.style.transform = `translate3d(${l.p.x.toFixed(1)}px, ${(l.p.y + dy).toFixed(1)}px, 0) translate(${flip ? 'calc(-100% - 16px)' : '16px'}, -50%)`; l.el.style.textAlign = flip ? 'right' : 'left';
          l.el.style.opacity = l.p.ok ? 1 : 0; l.el.classList.toggle('is-on', i === sel);
        });
        // the filament: from the chosen star to the message it sent, which the panel shows
        const msg = $(`#l-msg-${sel}`) || $('.l-msg.is-on', panel), p = labels[sel]?.p;
        if (msg && p?.ok && pres >= .98) {
          const r = (msg.querySelector('article') || msg).getBoundingClientRect();
          if (r.width > 0) {
            const x1 = r.right + 14, y1 = r.top + Math.min(r.height * .3, 60);
            const mx = (p.x + x1) / 2, d = `M${p.x.toFixed(1)},${p.y.toFixed(1)} C${mx.toFixed(1)},${(p.y - 40).toFixed(1)} ${(mx - 40).toFixed(1)},${y1.toFixed(1)} ${x1.toFixed(1)},${y1.toFixed(1)}`;
            path.setAttribute('d', d); fil(true);
            return;
          }
        }
        fil(false);
      },
      hide() { fil(false); stage.classList.remove('is-on'); },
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
        const pres = presence('education', 'toEducation', 'toChannel', .8); box.style.opacity = pres.toFixed(3); box.style.visibility = pres > .01 ? '' : 'hidden';
        marks.forEach((m, i) => {
          o.anchor(i, V2); proj(V2, m.g);
          const on = o.state.on[i];
          const lift = 70 + 30 * on;
          m.el.style.transform = `translate3d(${m.g.x.toFixed(1)}px, ${m.g.y.toFixed(1)}px, 0)`;
          m.el.style.setProperty('--lift', `${lift.toFixed(0)}px`);
          // on a phone only the landmark being passed is labelled; the others would crowd the sky
          const port = W / H < .9, vis = m.g.ok && m.g.y > (port ? 250 : 200) && m.g.y < H + 40;
          m.el.style.opacity = vis ? (port ? Math.max(0, on * 1.4 - .4) : .35 + .65 * on).toFixed(3) : 0;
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
        const pres = presence('channel', 'toChannel', 'toLab', .75); box.style.opacity = pres.toFixed(3); box.style.visibility = pres > .01 ? '' : 'hidden';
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
