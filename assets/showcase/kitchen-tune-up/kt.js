// Kitchen Tune-Up slides: (02) the desktop, tablet and phone designs mapped onto the three rendered devices with
// perspective-correct matrix3d transforms; a stage tab scrolls all three pages to that section together.
// (04) the full page at each designed width in one frame; switching width keeps the reader's place by section.
const PLATE = {"size": [1600, 900], "quads": {"laptop": [[87.22, 267.46], [536.23, 252.78], [552.8, 487.69], [98.93, 517.36]], "tablet": [[847.28, 216.36], [1115.94, 220.66], [1104.41, 581.75], [832.6, 569.72]], "phone": [[1359.56, 397.69], [1487.82, 404.15], [1470.87, 668.18], [1343.17, 657.34]]}};   // anim_k.py PLATE -> plate.json
// section tops in css px of each design: discovery, inspiration, trust, process, enquiry
const TOPS = {
  laptop: [0, 1400, 2900, 3560, 4440],
  tablet: [0, 1150, 2990, 3560, 4290],
  phone: [0, 1320, 2800, 3380, 4290],
};
const KEYS = ['discovery', 'inspiration', 'trust', 'process', 'enquiry'];
// screen geometry: texture size, css width of the design, top band in texture px (ui_k.py's Dev)
const DEV = { laptop: { w: 1280, h: 720, css: 1440, top: 31 }, tablet: { w: 768, h: 1024, css: 768, top: 0 }, phone: { w: 540, h: 1170, css: 430, top: 59 } };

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

// ---- 02 one page, three screens
const kj = document.querySelector('.kj');
if (kj && PLATE) {
  const stage = kj.querySelector('.kj-stage'), screens = [...kj.querySelectorAll('.kj-screen')];
  screens.forEach((s) => { const g = DEV[s.dataset.dev]; s.style.width = g.w + 'px'; s.style.height = g.h + 'px';
    s.querySelector('.kj-page').style.top = g.top + 'px'; });
  const fit = () => {
    const k = stage.clientWidth / PLATE.size[0];
    for (const s of screens) s.style.transform = homography(s.offsetWidth, s.offsetHeight, PLATE.quads[s.dataset.dev].map(([x, y]) => [x * k, y * k]));
  };
  new ResizeObserver(fit).observe(stage); fit();
  const tpl = kj.querySelector('template').content;
  const txt = (k, n) => tpl.querySelector(`[data-${k}="${n}"]`).textContent;
  const tabs = [...kj.querySelectorAll('.kj-tab')], panel = kj.querySelector('.kj-panel');
  function select(i, focus) {
    const t = tabs[i], key = t.dataset.k;
    tabs.forEach((x, j) => { x.setAttribute('aria-selected', i === j); x.tabIndex = i === j ? 0 : -1; if (i === j && focus) x.focus(); });
    panel.setAttribute('aria-labelledby', t.id);
    kj.querySelector('.kj-h').textContent = txt('h', key); kj.querySelector('.kj-desc').textContent = txt('desc', key);
    screens.forEach((s, n) => {
      const dv = s.dataset.dev, g = DEV[dv], y = TOPS[dv][i] * g.w / g.css;
      const img = s.querySelector('img'); img.style.transitionDelay = (n * 70) + 'ms'; img.style.transform = `translateY(${-y}px)`;
    });
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
      e.preventDefault(); e.stopPropagation(); select((i + k + tabs.length) % tabs.length, true);
    });
  });
  select(0);
}

// ---- 04 try every width
const kw = document.querySelector('.kw');
if (kw) {
  const P = 'assets/showcase/kitchen-tune-up/pages/';
  const W = { desktop: [1440, 6074, 'laptop'], tablet: [768, 5611, 'tablet'], phone: [430, 5779, 'phone'] };
  const frame = kw.querySelector('.kw-frame'), scroll = kw.querySelector('.kw-scroll'), img = kw.querySelector('.kw-img');
  const opts = [...kw.querySelectorAll('.kw-opt')], status = kw.querySelector('.kw-status');
  let cur = 'desktop';
  const cssY = () => scroll.scrollTop * W[cur][0] / scroll.clientWidth;     // scroll position in the design's css px
  function where(name, y) {   // [section index, fraction through it]
    const t = TOPS[W[name][2]], end = W[name][1];
    let i = 0; while (i < t.length - 1 && y >= t[i + 1]) i++;
    const b = i < t.length - 1 ? t[i + 1] : end; return [i, Math.min(1, (y - t[i]) / (b - t[i]))];
  }
  function say(name) {
    const end = scroll.scrollHeight > scroll.clientHeight + 40 && scroll.scrollTop + scroll.clientHeight >= scroll.scrollHeight - 2;   // the page's end is in view
    const i = end ? KEYS.length - 1 : where(name, cssY())[0];
    status.innerHTML = ''; const b = document.createElement('b');
    b.textContent = `${name[0].toUpperCase() + name.slice(1)}, ${W[name][0]} px. `;
    status.append(b, `You are at ${KEYS[i][0].toUpperCase() + KEYS[i].slice(1)}.`);
  }
  function pick(name, focus) {
    if (name === cur) return;
    const [i, f] = where(cur, cssY());
    opts.forEach((o) => { const on = o.dataset.w === name; o.setAttribute('aria-checked', on); o.tabIndex = on ? 0 : -1; if (on && focus) o.focus(); });
    frame.dataset.w = name; cur = name;
    const [w, h] = W[name]; img.src = P + name + '.webp'; img.width = w; img.height = h;
    const t = TOPS[W[name][2]], b = i < t.length - 1 ? t[i + 1] : h;
    keepY = t[i] + f * (b - t[i]); hold = true; settle();
    img.addEventListener('load', settle, { once: true });
    clearTimeout(holdT); holdT = setTimeout(() => { settle(); hold = false; }, 700);   // the frame resizes for .45 s
  }
  // keep the reader's place while the frame and the image change size
  let keepY = 0, hold = false, holdT = 0;
  function settle() { scroll.scrollTop = keepY * scroll.clientWidth / W[cur][0]; say(cur); }
  new ResizeObserver(() => { if (hold) settle(); }).observe(scroll);
  opts.forEach((o, n) => {
    o.addEventListener('click', () => pick(o.dataset.w));
    o.addEventListener('keydown', (e) => {
      const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!k) return;
      e.preventDefault(); e.stopPropagation(); pick(opts[(n + k + opts.length) % opts.length].dataset.w, true);
    });
  });
  let raf = 0; scroll.addEventListener('scroll', () => { if (!hold) keepY = cssY(); cancelAnimationFrame(raf); raf = requestAnimationFrame(() => say(cur)); }, { passive: true });
  scroll.addEventListener('wheel', (e) => e.stopPropagation(), { passive: true });
  scroll.addEventListener('keydown', (e) => { if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) e.stopPropagation(); });
  frame.dataset.w = 'desktop'; say('desktop'); img.addEventListener('load', () => say(cur));
  new IntersectionObserver((es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    for (const n of ['tablet', 'phone']) { const i = new Image(); i.src = P + n + '.webp'; }
  }, { rootMargin: '0px 60% 0px 60%' }).observe(kw);
}
