/* The reach: four chapters hung in open sky on a wide arc round the installation (world.js places the camera).
   Each is a composition of real points in space, drawn every frame from the camera's own projection, so it has
   true parallax as the camera arrives, drifts and leaves; the words live in the chapter's panel.
     Trusted by  a constellation per field; Winmill, the most recent work, at the centre
     Reviews     messages as signals: the older the message, the deeper in space its source
     Education   one path outward in time; scrolling carries a probe along it
     Channel     a transmitter and three broadcasts; each screen opens the video on YouTube
   Everything here is drawn from the panels' own markup, so the content has one source. */
import { SEGMENTS, SEG } from '../env/journey.js?v=293';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const STONE = '235, 230, 222', WARM = '217, 180, 138';

export function createReach({ world, sound, root, fine, reduced }) {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const layer = $('.l-reach'), cv = $('.l-reach-sky'), dom = $('.l-reach-dom'), g = cv.getContext('2d');
  const CH = ['trusted', 'reviews', 'education', 'channel'];
  // each chapter is seen from the last part of the flight in until the first part of the flight out
  const span = Object.fromEntries(CH.map((c) => { const i = SEGMENTS.indexOf(SEG[c]); return [c, { prev: SEGMENTS[i - 1], seg: SEG[c], next: SEGMENTS[i + 1] }]; }));
  const visOf = (c, j) => {
    const { prev, seg, next } = span[c];
    if (j < prev.j0 || j > next.j1) return 0;
    if (j < seg.j0) return sstep(.04, .72, (j - prev.j0) / (prev.j1 - prev.j0));
    if (j > seg.j1) return 1 - sstep(.25, .85, (j - next.j0) / (next.j1 - next.j0));
    return 1;
  };
  let W = 0, H = 0, dpr = 1;
  function resize() {
    dpr = Math.min(devicePixelRatio || 1, innerWidth < 760 ? 1.5 : 2);
    W = innerWidth; H = innerHeight; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  }
  resize(); addEventListener('resize', resize);

  /* a point of a chapter, on screen: x, y, its distance, and pixels per metre there */
  // projected here with the camera itself, into one reused vector: no allocation and no layout reads per point
  const cam = world.camera, TV = world.reachAt(CH[0], 0, 0, 0);
  let projH = 1;
  function at(c, x, y, z, out = {}) {
    world.reachAt(c, x, y, z, TV);
    const d = cam.position.distanceTo(TV); TV.project(cam);
    out.x = (TV.x * .5 + .5) * W; out.y = (-TV.y * .5 + .5) * H; out.d = d; out.ok = TV.z < 1 && d > 6;
    out.ppm = projH / Math.max(d, 1);
    return out;
  }
  // a slow turn of the whole composition about its own centre, so near and far points slide against each other
  const turn = (x, z, a) => [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)];
  function dot(x, y, r, a, col = STONE, halo = 5) {
    if (a <= .003) return;
    const h = r * halo, gr = g.createRadialGradient(x, y, 0, x, y, h);
    gr.addColorStop(0, `rgba(${col}, ${a * .5})`); gr.addColorStop(.25, `rgba(${col}, ${a * .12})`); gr.addColorStop(1, `rgba(${col}, 0)`);
    g.fillStyle = gr; g.beginPath(); g.arc(x, y, h, 0, 7); g.fill();
    g.fillStyle = `rgba(${col}, ${a})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
  }
  function line(a, b, alpha, col = STONE, w = 1, k = 1) {
    if (alpha <= .003 || !a.ok || !b.ok || k <= 0) return;
    g.strokeStyle = `rgba(${col}, ${alpha})`; g.lineWidth = w; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k); g.stroke();
  }
  let rnd = 7; const rand = () => ((rnd = (rnd * 16807) % 2147483647) / 2147483647);
  // faint near stars in each composition's volume, for depth
  const dust = Object.fromEntries(CH.map((c) => [c, Array.from({ length: 70 }, () => [rand() * 150 - 75, rand() * 80 - 40, rand() * 160 - 60, .3 + rand() * .5, rand() * 6.3])]));
  function drawDust(c, v, t) {
    const p = {};
    for (const [x, y, z, a, ph] of dust[c]) { at(c, x, y, z, p); if (!p.ok) continue; dot(p.x, p.y, clamp(p.ppm * .09, .4, 1.1), v * a * (.75 + .25 * Math.sin(t * .8 + ph)) * sstep(8, 40, p.d), STONE, 2.5); }
  }

  /* the pointer, wherever it is; hovering an active point shows the pointer as a hand */
  const ptr = { x: -1e4, y: -1e4, in: false, t: 0 };
  addEventListener('pointermove', (e) => { if (e.pointerType === 'touch') return; ptr.x = e.clientX; ptr.y = e.clientY; ptr.in = true; ptr.t = performance.now(); }, { passive: true });
  document.documentElement.addEventListener('pointerleave', () => { ptr.in = false; });

  /* ================================================================ trusted by */
  const T = (() => {
    const panel = $('.l-p-trusted');
    const lead = $('.l-tr-lead', panel);
    const sectors = $$('.l-sector', panel).map((li, i) => ({ i, li, btn: $('button', li), orgs: $$('[data-logo]', li).map((o) => ({ name: o.dataset.name, logo: o.dataset.logo, field: $('.l-tr-f', o).textContent })) }));
    // the layout of the sky: where each field's constellation hangs, and the shape of its stars
    const C = [[-25, 12, -10], [1, 19, 14], [27, 10, -8], [25, -13, 10], [-1, -19, -6], [-27, -9, 12]];
    const SHAPE = { 1: [[0, 0, 0]], 2: [[-5, -2, 0], [5, 2, 4]], 3: [[-7, 2, 0], [0, -3, 5], [7, 3, -3]] };
    sectors.forEach((s, i) => s.orgs.forEach((o, k) => { const sh = SHAPE[s.orgs.length][k]; o.p = [C[i][0] + sh[0], C[i][1] + sh[1], C[i][2] + sh[2]]; o.s = s; o.tw = rand() * 6.3; }));
    const hub = { name: 'Winmill', logo: lead.dataset.logo, p: [0, 0, -14], tw: 0 };
    const wrap = document.createElement('div'); wrap.className = 'l-rc l-rc-trusted'; dom.append(wrap);
    const mk = (o, cls) => { const el = document.createElement('span'); el.className = cls; el.innerHTML = `<img alt="" decoding="async" data-src="${o.logo}"><b>${o.name}</b>`; wrap.append(el); return el; };
    hub.el = mk(hub, 'l-star-l l-star-lead');
    const all = sectors.flatMap((s) => s.orgs);
    all.forEach((o) => { o.el = mk(o, 'l-star-l'); });
    const names = sectors.map((s) => { const el = document.createElement('span'); el.className = 'l-field-l'; el.textContent = $('.l-sector-n', s.li).textContent; wrap.append(el); return el; });
    let act = -1, hovS = -1, hovO = null, auto = 0, autoT = 0;
    sectors.forEach((s) => {
      s.btn.addEventListener('pointerenter', () => { hovS = s.i; });
      s.btn.addEventListener('pointerleave', () => { hovS = -1; });
      s.btn.addEventListener('focus', () => { hovS = s.i; });
      s.btn.addEventListener('blur', () => { hovS = -1; });
      s.btn.addEventListener('click', () => { hovS = hovS === s.i && act === s.i && !fine ? -1 : s.i; autoT = -1e9; });
      s.btn.dataset.sound = 'marker'; s.btn.dataset.i = s.i; s.btn.dataset.soundClick = 'none';
    });
    const P = {}, Q = {};
    function frame(v, t, dt, live) {
      const a = reduced ? 0 : Math.sin(t * .09) * .07;
      const pos = (o, out) => { const [x, z] = turn(o.p[0], o.p[2], a); return at('trusted', x, o.p[1], z, out); };
      // the star nearest the pointer, if it is close
      hovO = null;
      if (live && ptr.in && fine) { let bd = 30; for (const o of all) { pos(o, P); const d = Math.hypot(P.x - ptr.x, P.y - ptr.y); if (P.ok && d < bd) { bd = d; hovO = o; } } }
      // a star or a field pointed at is traced; otherwise the fields take turns, slowly, while the pointer rests
      const idle = performance.now() - Math.max(ptr.t, autoT) > 2600;
      let want = act;
      if (hovO) want = hovO.s.i;
      else if (hovS >= 0) want = hovS;
      else if (live && idle && !reduced) { auto += dt; if (auto > 4.5 || act < 0) { auto = 0; want = (act + 1) % sectors.length; } }
      if (want !== act) { act = want; auto = 0; if (hovO) sound.play('marker', { x: ptr.x, i: act }); }
      sectors.forEach((s) => s.li.classList.toggle('is-on', s.i === act));
      root.classList.toggle('l-over-reach', !!hovO);
      const draw = sstep(0, 1, v);
      // lines first: the hub's faint threads to each field, then each constellation
      pos(hub, Q);
      sectors.forEach((s) => {
        const on = s.i === act;
        pos(s.orgs[0], P); line(Q, P, v * (on ? .22 : .07), on ? WARM : STONE, 1, sstep(.2, 1, draw));
        for (let k = 1; k < s.orgs.length; k++) { const A = pos(s.orgs[k - 1], {}), B = pos(s.orgs[k], {}); line(A, B, v * (on ? .75 : .26), on ? WARM : STONE, on ? 1.2 : 1, sstep(.3 + k * .1, 1, draw)); }
      });
      // stars, their names, their logos
      const tw = (o) => .82 + .18 * Math.sin(t * 1.3 + o.tw);
      dot(Q.x, Q.y, 2.6, v * tw(hub), WARM, 6);
      place(hub.el, Q, v, true);
      for (const o of all) {
        const on = o.s.i === act, me = o === hovO;
        pos(o, P); if (!P.ok) { o.el.style.opacity = 0; continue; }
        dot(P.x, P.y, me ? 2.4 : on ? 2 : 1.5, v * (on ? 1 : .6) * tw(o), on ? WARM : STONE, me ? 7 : 5);
        place(o.el, P, v * (on ? (me || !hovO ? 1 : .55) : 0), false);
      }
      sectors.forEach((s, i) => {
        // each field is named beside its constellation, quietly, until it is chosen
        let x = 0, y = 0; s.orgs.forEach((o) => { pos(o, P); x += P.x; y += P.y; }); x /= s.orgs.length; y /= s.orgs.length;
        const el = names[i], below = C[i][1] < 0;
        el.style.transform = `translate3d(${(x).toFixed(1)}px, ${(y + (below ? 34 : -40)).toFixed(1)}px, 0)`;
        el.style.opacity = (v * (i === act ? 0 : .5)).toFixed(3);
      });
    }
    function place(el, p, a, lead) {
      el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`;
      el.style.opacity = a.toFixed(3);
      el.classList.toggle('is-lead', lead);
      el.classList.toggle('is-left', !lead && p.x > innerWidth * .66);       // near the right edge, the logo sits left of its star
    }
    return { frame, wrap, imgs: () => $$('img[data-src]', wrap) };
  })();

  /* ================================================================ reviews */
  const R = (() => {
    const panel = $('.l-p-reviews');
    const msgs = $$('.l-msg', panel), tunes = $$('[data-tune]', panel);
    const when = tunes.map((b) => Date.parse($('time', b).getAttribute('datetime')));
    const newest = Math.max(...when), oldest = Math.min(...when);
    // where each message comes from: depth by its age, spread across the view so each can be chosen
    const XY = [[-16, 8], [14, 15], [24, -7], [-6, -15], [-24, -4], [6, 3], [-2, 13]];
    const src = tunes.map((b, i) => {
      const age = (newest - when[i]) / (newest - oldest || 1), z = -24 + 250 * Math.pow(age, .8), s = 1 + (z + 24) / 160;
      return { i, p: [XY[i][0] * s, XY[i][1] * s, z], ph: rand() * 3, name: $('span', b).textContent, date: $('time', b).textContent };
    });
    const wrap = document.createElement('div'); wrap.className = 'l-rc l-rc-reviews'; dom.append(wrap);
    src.forEach((s) => {
      s.el = document.createElement('button'); s.el.type = 'button'; s.el.className = 'l-sig'; s.el.tabIndex = -1;
      s.el.innerHTML = `<i></i><span><b>${s.name}</b>${s.date}</span>`; s.el.dataset.sound = 'marker'; s.el.dataset.i = s.i; s.el.dataset.soundClick = 'none';
      s.el.addEventListener('click', () => tune(s.i));
      wrap.append(s.el);
    });
    let cur = -1, recv = 0;
    function tune(i, quiet) {
      if (i === cur) return;
      cur = i; recv = 0;
      msgs.forEach((m, k) => { m.classList.toggle('is-on', k === i); m.hidden = k !== i; });
      tunes.forEach((b, k) => b.setAttribute('aria-pressed', k === i));
      src.forEach((s) => s.el.classList.toggle('is-on', s.i === i));
      const box = $('.l-msgs', panel) || $('.l-rv-stage .l-msgs');    // on a wide screen it sits on its own stage
      if (box) box.scrollTop = 0;
      if (!quiet) { const r = src[i].el.getBoundingClientRect(); sound.play('transmit', { x: r.left || innerWidth * .6 }); }
    }
    tunes.forEach((b, i) => { b.addEventListener('click', () => tune(i)); b.dataset.soundClick = 'none'; });
    tune(0, true);
    const P = {}, M = {};
    function frame(v, t, dt, live) {
      recv = Math.min(1, recv + dt / (reduced ? .01 : 1.4));
      const a = reduced ? 0 : Math.sin(t * .07) * .05;
      const box = $('.l-msg.is-on', panel)?.getBoundingClientRect();
      for (const s of src) {
        const [x, z] = turn(s.p[0], s.p[2], a); at('reviews', x, s.p[1], z, P);
        if (!P.ok) { s.el.style.opacity = 0; continue; }
        const on = s.i === cur;
        // rings leave each source on its own beat, a little more often from the one being received
        const per = on ? 2.2 : 3.4 + s.ph * .3;
        for (let k = 0; k < 3; k++) {
          const age = ((t + s.ph + k * per / 3) % per) / per, r = (1.5 + age * (on ? 15 : 9)) * P.ppm;
          const al = v * (1 - age) * (on ? .32 : .1) * sstep(0, .08, age);
          if (al > .004 && r > 1) { g.strokeStyle = `rgba(${on ? WARM : STONE}, ${al})`; g.lineWidth = 1; g.beginPath(); g.arc(P.x, P.y, r, 0, 7); g.stroke(); }
        }
        dot(P.x, P.y, on ? 2.6 : 1.7, v * (on ? 1 : .7), on ? WARM : STONE, on ? 7 : 5);
        s.el.style.transform = `translate3d(${P.x.toFixed(1)}px, ${P.y.toFixed(1)}px, 0)`;
        s.el.style.opacity = v.toFixed(3);
        s.el.style.pointerEvents = live && v > .6 ? 'auto' : 'none';
        // the message being received: a thread from its source to the words, a pulse running down it
        if (on && box && box.width && !matchMedia('(max-width: 760px)').matches) {
          M.x = box.right + 18; M.y = box.top + 14; M.ok = true;
          const k = sstep(0, .7, recv);
          g.setLineDash([2, 5]); line(P, M, v * .3, WARM, 1, k); g.setLineDash([]);
          for (let n = 0; n < 2; n++) {
            const q = ((t * .35 + n * .5) % 1);
            const x2 = P.x + (M.x - P.x) * q, y2 = P.y + (M.y - P.y) * q;
            if (q < k) dot(x2, y2, 1.3, v * .6 * Math.sin(Math.PI * q), WARM, 4);
          }
        }
      }
    }
    return { frame, wrap };
  })();

  /* ================================================================ education */
  const E = (() => {
    const panel = $('.l-p-education');
    const items = $$('.l-edu li', panel);
    // a path that winds outward, tilted away from the camera; each course is a point on it, in date order
    const tilt = .78, TH = [1.1, 4.6, 6.9, 8.5], R0 = 4, K = 3.7, END = 9.2;
    const pt = (th) => { const r = R0 + K * th; return [Math.cos(th) * r - 2, Math.sin(th) * r * Math.sin(tilt) - 2, Math.sin(th) * r * Math.cos(tilt)]; };
    const nodes = items.map((li, i) => ({ i, li, th: TH[i], logo: li.dataset.logo, year: $('time', li).textContent }));
    const wrap = document.createElement('div'); wrap.className = 'l-rc l-rc-edu'; dom.append(wrap);
    nodes.forEach((n) => {
      n.el = document.createElement('button'); n.el.type = 'button'; n.el.className = 'l-node'; n.el.tabIndex = -1;
      n.el.innerHTML = `<i></i><span><time>${n.year}</time><img alt="" decoding="async" data-src="${n.logo}"></span>`;
      n.el.dataset.sound = 'none';
      n.el.addEventListener('pointerenter', () => { hov = n.i; }); n.el.addEventListener('pointerleave', () => { hov = -1; });
      n.el.addEventListener('click', () => { hov = n.i; held = n.i; });
      wrap.append(n.el);
      const b = $('button', n.li);
      b.addEventListener('pointerenter', () => { hov = n.i; }); b.addEventListener('pointerleave', () => { hov = -1; });
      b.addEventListener('focus', () => { hov = n.i; }); b.addEventListener('blur', () => { hov = -1; });
      b.addEventListener('click', () => { held = held === n.i ? -1 : n.i; });
      b.dataset.sound = 'none';
    });
    let th = 0, thv = 0, hov = -1, held = -1, reached = -1, lastU = -1;
    const P = {}, Q = {};
    function frame(v, t, dt, live, u) {
      // the probe follows the scroll through the chapter, or goes to the course being pointed at
      if (Math.abs(u - lastU) > .02) { held = -1; lastU = u; }
      const pick = hov >= 0 ? hov : held;
      const want = pick >= 0 ? TH[pick] : TH[0] + (TH[3] - TH[0]) * sstep(.08, .82, u);
      if (reduced) th = want; else { const w = 4.2; thv += (-w * w * (th - want) - 2 * w * thv) * dt; th += thv * dt; }
      // the path: travelled in light, ahead in dots
      const steps = 120, a = reduced ? 0 : Math.sin(t * .08) * .06;
      const proj = (q, out) => { const p = pt(q), [x, z] = turn(p[0], p[2], a); return at('education', x, p[1], z, out); };
      g.lineWidth = 1;
      let prev = null;
      for (let s = 0; s <= steps; s++) {
        const q = END * s / steps, p = proj(q, s % 2 ? P : Q);
        if (prev && prev.ok && p.ok) {
          const done = q <= th, fade = sstep(0, .5, q) * (1 - sstep(END - .5, END, q));
          if (done || s % 2) {
            g.lineWidth = done ? 1.4 : 1;
            g.strokeStyle = done ? `rgba(${WARM}, ${v * .9 * fade})` : `rgba(${STONE}, ${v * .32 * fade})`;
            g.beginPath(); g.moveTo(prev.x, prev.y); g.lineTo(p.x, p.y); g.stroke();
          }
        }
        prev = { x: p.x, y: p.y, ok: p.ok };
      }
      // where it began: a faint centre
      proj(0, P); dot(P.x, P.y, 1.2, v * .35, STONE, 4);
      // the courses
      let now = -1;
      nodes.forEach((n) => { if (th >= n.th - .05) now = n.i; });
      nodes.forEach((n) => {
        const done = n.i <= now;
        proj(n.th, P); if (!P.ok) { n.el.style.opacity = 0; return; }
        const on = n.i === pick || (pick < 0 && n.i === now);
        if (done) { g.strokeStyle = `rgba(${WARM}, ${v * (on ? .7 : .35)})`; g.beginPath(); g.arc(P.x, P.y, on ? 9 : 6, 0, 7); g.stroke(); }
        dot(P.x, P.y, done ? 2.2 : 1.6, v * (done ? 1 : .45), done ? WARM : STONE, 5);
        // the label sits outward from the path's centre, so it never crosses the line
        proj(0, Q); const dx = P.x - Q.x, dy = P.y - Q.y, L = Math.hypot(dx, dy) || 1;
        n.el.style.transform = `translate3d(${(P.x + dx / L * 6).toFixed(1)}px, ${(P.y + dy / L * 6).toFixed(1)}px, 0)`;
        n.el.classList.toggle('is-left', dx < 0); n.el.classList.toggle('is-up', dy < -4);
        n.el.style.opacity = (v * (done ? 1 : .4)).toFixed(3);
        n.el.classList.toggle('is-on', on);
        n.el.style.pointerEvents = live && v > .6 ? 'auto' : 'none';
        n.li.classList.toggle('is-on', on); n.li.classList.toggle('is-done', done);
      });
      if (now !== reached) { if (live && now > reached && now >= 0) { proj(TH[now], P); sound.play('note', { x: P.x, i: now * 2 }); } reached = now; }
      // the probe, with a short bright wake
      for (let k = 6; k >= 0; k--) { proj(Math.max(0, th - k * .045), P); dot(P.x, P.y, 1.8 - k * .15, v * (1 - k / 7) * .8, WARM, k ? 2 : 6); }
    }
    return { frame, wrap, imgs: () => $$('img[data-src]', wrap) };
  })();

  /* ================================================================ channel */
  const V = (() => {
    const panel = $('.l-p-channel');
    const links = $$('.l-vids a', panel);
    const TX = [0, -19, 4];
    const SP = [[-25, 4, 8], [0, 12, -12], [24, 1, 6]];
    const wrap = document.createElement('div'); wrap.className = 'l-rc l-rc-channel'; dom.append(wrap);
    const scr = links.map((a, i) => {
      const el = document.createElement('a'); el.className = 'l-screen'; el.href = a.href; el.target = '_blank'; el.rel = 'noopener'; el.tabIndex = -1;
      el.innerHTML = `<span class="l-screen-f"><img alt="" decoding="async" data-src="${a.dataset.thumb}"><i aria-hidden="true"></i></span>`;
      el.dataset.sound = 'tap'; wrap.append(el);
      const s = { i, el, a, p: SP[i], ph: i * .37 };
      const on = () => { hov = i; }, off = () => { if (hov === i) hov = -1; };
      el.addEventListener('pointerenter', on); el.addEventListener('pointerleave', off);
      a.addEventListener('pointerenter', on); a.addEventListener('pointerleave', off); a.addEventListener('focus', on); a.addEventListener('blur', off);
      return s;
    });
    let hov = -1;
    const P = {}, Q = {}, Z = {};
    function frame(v, t, dt, live) {
      const a = reduced ? 0 : Math.sin(t * .08) * .06;
      const pos = (p, out) => { const [x, z] = turn(p[0], p[2], a); return at('channel', x, p[1], z, out); };
      pos(TX, Q);
      // the broadcast: rings spreading level from the transmitter
      if (Q.ok) {
        for (let k = 0; k < 3; k++) {
          const age = ((t * .16 + k / 3) % 1), r = 3 + age * 42, al = v * (1 - age) * .16 * sstep(0, .1, age);
          if (al < .004) continue;
          g.strokeStyle = `rgba(${STONE}, ${al})`; g.beginPath();
          for (let s = 0; s <= 64; s++) { const q = s / 64 * Math.PI * 2; pos([TX[0] + Math.cos(q) * r, TX[1], TX[2] + Math.sin(q) * r], Z); if (s) g.lineTo(Z.x, Z.y); else g.moveTo(Z.x, Z.y); }
          g.stroke();
        }
        dot(Q.x, Q.y, 2.4, v, WARM, 7);
      }
      for (const s of scr) {
        const on = s.i === hov;
        pos(s.p, P); if (!P.ok) { s.el.style.opacity = 0; continue; }
        // the screen is 21 m wide in space; on the page that is its scale
        const w = 21 * P.ppm, sc = w / 240;
        const base = pos([s.p[0], s.p[1] - 6, s.p[2]], {});
        g.setLineDash([1.5, 5]); line(Q, base, v * (on ? .5 : .16), on ? WARM : STONE, 1); g.setLineDash([]);
        if (on || hov < 0) for (let n = 0; n < 2; n++) { const q = (t * .5 + n * .5 + s.ph) % 1; dot(Q.x + (base.x - Q.x) * q, Q.y + (base.y - Q.y) * q, 1.2, v * (on ? .8 : .3) * Math.sin(Math.PI * q), WARM, 4); }
        s.el.style.transform = `translate3d(${P.x.toFixed(1)}px, ${P.y.toFixed(1)}px, 0) scale(${sc.toFixed(4)})`;
        s.el.style.opacity = v.toFixed(3);
        s.el.style.pointerEvents = live && v > .6 ? 'auto' : 'none';
        s.el.classList.toggle('is-on', on);
        s.a.parentElement.classList.toggle('is-on', on);
      }
    }
    return { frame, wrap, imgs: () => $$('img[data-src]', wrap) };
  })();

  const parts = { trusted: T, reviews: R, education: E, channel: V };
  for (const P of Object.values(parts)) P.wrap.style.visibility = 'hidden';
  let loaded = false, drawn = false;
  /** load the images of the reach a while before it is reached */
  function prefetch(j) {
    if (loaded || j < SEG.earth.j0) return;
    loaded = true;
    for (const p of [T, E, V]) p.imgs().forEach((im) => { im.src = im.dataset.src; im.removeAttribute('data-src'); });
  }
  function frame(j, t, dt, seg) {
    prefetch(j);
    const vis = CH.map((c) => visOf(c, j));
    const any = vis.some((v) => v > .002);
    root.classList.toggle('l-reach-on', any);
    if (!any) {
      // nothing of the reach in view: clear it, and hide its elements so none of them can catch a click
      if (drawn) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); drawn = false; for (const P of Object.values(parts)) P.wrap.style.visibility = 'hidden'; }
      return;
    }
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); g.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawn = true; projH = (H / 2) / Math.tan(cam.fov * Math.PI / 360);
    CH.forEach((c, i) => {
      const v = vis[i], P = parts[c];
      P.wrap.style.visibility = v > .002 ? 'visible' : 'hidden';
      if (v <= .002) return;
      drawDust(c, v, t);
      const live = seg.id === c;
      const u = live ? clamp((j - SEG[c].j0) / (SEG[c].j1 - SEG[c].j0), 0, 1) : j < SEG[c].j0 ? 0 : 1;
      P.frame(v, t, dt, live, u);
    });
  }
  return { frame, prefetch, resize };
}
