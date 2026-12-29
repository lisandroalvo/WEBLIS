// Riddara slides: (02) the RD6's seven paints; a swatch sends the site's slanted blade across the showroom in the new
// colour and the still underneath changes behind it; (04) the desktop page mapped onto the display from the films
// (anim_rd.py PLATE -> plate.json) with a perspective-correct matrix3d; it scrolls on the screen, and a section
// button scrolls it there.
const RIDDARA_PLATE = {"size": [1600, 900], "quad": [[262.29, 204.45], [1088.29, 219.07], [1100.56, 662.71], [276.95, 723.68]], "tex": [2560, 1440], "bar": 61};   // anim_rd.py PLATE -> plate.json (Cycles final)
const NAMES = ['White', 'Black', 'Blue', 'Green', 'Grey', 'Silver', 'Yellow'];
const SECTIONS = ['Arrival', 'News', 'Colour', 'Features', 'Services', 'Enquiry'];
const ALT = (n) => `The Riddara RD6 section in ${n.toLowerCase()} on a slim display on a concrete plinth, the slanted wall of light behind it in the same colour`;

function homography(w, h, q) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]], M = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = q[i];
    M.push([x, y, 1, 0, 0, 0, -x * u, -y * u]); b.push(u);
    M.push([0, 0, 0, x, y, 1, -x * v, -y * v]); b.push(v);
  }
  for (let c = 0; c < 8; c++) {
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 8; k++) M[r][k] -= f * M[c][k]; b[r] -= f * b[c]; }
  }
  const [a, bb, c, d, e, f, g, hh] = b.map((v, i) => v / M[i][i]);
  return `matrix3d(${a},${d},0,${g},${bb},${e},0,${hh},0,0,1,0,${c},${f},0,1)`;
}
const keepScroll = (el) => {
  el.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  el.addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) e.stopPropagation(); });
  el.addEventListener('touchmove', (e) => e.stopPropagation(), { passive: true });
};

// ---- 02 colour
const rc = document.querySelector('.rc');
if (rc) {
  const sws = [...rc.querySelectorAll('.rc-sw')], img = rc.querySelector('.rc-img'), blade = rc.querySelector('.rc-blade'), status = rc.querySelector('.rc-status');
  const src = (i) => `assets/showcase/riddara/colour/col_${i}.webp`;
  let cur = 3, t = 0;
  function say(i) { status.innerHTML = ''; const b = document.createElement('b'); b.textContent = NAMES[i]; status.append('Paint: ', b); }
  function select(i, focus) {
    sws.forEach((s, j) => { s.setAttribute('aria-checked', i === j); s.tabIndex = i === j ? 0 : -1; if (i === j && focus) s.focus(); });
    say(i); if (i === cur) return; cur = i;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const swap = () => { img.src = src(i); img.alt = ALT(NAMES[i]); };
    clearTimeout(t);
    if (reduce) { swap(); return; }
    blade.style.setProperty('--c', sws[i].dataset.c); blade.classList.remove('go'); void blade.offsetWidth; blade.classList.add('go');
    t = setTimeout(swap, 380);                               // the new still is in place by the time the blade has passed
  }
  sws.forEach((s, i) => {
    s.addEventListener('click', () => select(i));
    s.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
      e.preventDefault(); e.stopPropagation(); select((i + k + sws.length) % sws.length, true);
    });
  });
  select(3);
  new IntersectionObserver((es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    for (let i = 0; i < 7; i++) { const im = new Image(); im.src = src(i); }
  }, { rootMargin: '0px 60% 0px 60%' }).observe(rc);
}

// ---- 02 RD6: the specification sequence plays from the start each time its slide comes into view (and on 'Play again')
const rs = document.querySelector('.rs');
if (rs) {
  const fr = rs.querySelector('.rs-frame'), say = (m) => fr.contentWindow && fr.contentWindow.postMessage(m, '*');
  let seen = false;
  new IntersectionObserver((es) => { const on = es.some((e) => e.intersectionRatio > .6); if (on && !seen) say('riddara:play'); seen = on; }, { threshold: [0, .6] }).observe(rs);
  fr.addEventListener('load', () => { if (seen) say('riddara:play'); });
  rs.querySelector('.rs-replay').addEventListener('click', () => say('riddara:play'));
}

// ---- 04 walk the page
const rg = document.querySelector('.rg');
if (rg && RIDDARA_PLATE) {
  const P = RIDDARA_PLATE, PW = 1440;
  const stage = rg.querySelector('.rg-stage'), screen = rg.querySelector('.rg-screen'), bar = rg.querySelector('.rg-bar'), scroll = rg.querySelector('.rg-scroll');
  const tabs = [...rg.querySelectorAll('.rg-tab')], status = rg.querySelector('.rg-status');
  const [TW, TH] = P.tex; screen.style.width = TW + 'px'; screen.style.height = TH + 'px';
  bar.style.height = P.bar + 'px'; scroll.style.top = P.bar + 'px';
  const fit = () => { const k = stage.clientWidth / P.size[0]; screen.style.transform = homography(TW, TH, P.quad.map(([x, y]) => [x * k, y * k])); };
  new ResizeObserver(fit).observe(stage); fit();
  const tops = tabs.map((t) => +t.dataset.y);
  const pageY = () => scroll.scrollTop * PW / scroll.clientWidth;
  function say() {
    const y = pageY() + 40, end = scroll.scrollHeight > scroll.clientHeight + 40 && scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2;
    let i = 0; while (i < tops.length - 1 && y >= tops[i + 1]) i++; if (end) i = tops.length - 1;
    tabs.forEach((t, j) => t.setAttribute('aria-current', i === j));
    status.innerHTML = ''; const b = document.createElement('b'); b.textContent = SECTIONS[i]; status.append('Now showing: ', b);
  }
  tabs.forEach((t) => t.addEventListener('click', () => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    scroll.scrollTo({ top: +t.dataset.y * scroll.clientWidth / PW, behavior: reduce ? 'auto' : 'smooth' });
  }));
  let raf = 0; scroll.addEventListener('scroll', () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(say); }, { passive: true });
  keepScroll(scroll); say(); rg.querySelector('.rg-img').addEventListener('load', say);
}
