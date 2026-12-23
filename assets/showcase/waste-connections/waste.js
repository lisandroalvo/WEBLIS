// Waste Connections slides: (02) the home page prototype on a laptop at the kerb, screens mapped into the rendered
// plate's display hole with a perspective-correct matrix3d; (03) the usability step counts.
const A = 'assets/showcase/waste-connections/';
const PLATE = { size: [2000, 1400], laptop: [[521.85, 202.62], [1608.4, 200.65], [1653.77, 799.86], [530.17, 830.04]] };   // still_w.py
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

function homography(w, h, q) {          // the rectangle (0,0)-(w,h) onto quad q, as a CSS matrix3d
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

const wc = document.querySelector('.wc');
if (wc) {
  const stage = wc.querySelector('.wc-stage'), scr = wc.querySelector('.wc-screen'), box = wc.querySelector('.wc-ui');
  const fit = () => {
    const k = stage.clientWidth / PLATE.size[0], q = PLATE.laptop;
    const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
    scr.style.transform = homography(scr.offsetWidth, scr.offsetHeight, q.map(([x, y]) => [(cx + (x - cx) * 1.006) * k, (cy + (y - cy) * 1.006) * k]));
  };
  new ResizeObserver(fit).observe(stage); fit();

  const cache = new Map();
  function show(src, up) {
    let img = cache.get(src);
    if (!img) { img = new Image(); img.src = A + 'ui/' + src; img.alt = ''; img.decoding = 'async'; cache.set(src, img); }
    if (img.parentNode !== box) box.appendChild(img);
    img.classList.toggle('up', !!up);
    requestAnimationFrame(() => { for (const o of box.children) o.classList.toggle('on', o === img); });
  }
  const desc = Object.fromEntries([...wc.querySelector('template').content.querySelectorAll('[data-desc]')].map((s) => [s.dataset.desc, s.textContent]));
  const tabs = [...wc.querySelectorAll('.wc-tab')], chips = [...wc.querySelectorAll('.wc-chip')], panel = wc.querySelector('.wc-panel');
  let timer = null;
  const pickChip = (c) => { chips.forEach((b) => b.setAttribute('aria-pressed', b.dataset.c === String(c))); show(`serv-${c}.webp`, false); };
  function select(name, focus) {
    clearTimeout(timer); timer = null;
    tabs.forEach((t) => { const on = t.dataset.f === name; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    panel.setAttribute('aria-labelledby', 'wc-t-' + name); wc.querySelector('.wc-desc').textContent = desc[name];
    wc.classList.toggle('serv', name === 'serv');
    if (name === 'search') show('hero-1.webp', true);
    else if (name === 'menu') show('menu.webp', true);
    else if (name === 'serv') { chips.forEach((b) => b.setAttribute('aria-pressed', 'false')); show('serv-0.webp', true); }
    else {                                  // the prototype: After delay 2500 ms, Smart animate
      if (reduced) { show('hero-2.webp'); return; }
      show('hero-1.webp', true);
      timer = setTimeout(() => { show('hero-2.webp'); timer = setTimeout(() => { show('hero-3.webp'); timer = setTimeout(() => select('hello'), 2500); }, 2500); }, 1400);
    }
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t.dataset.f));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
      e.preventDefault(); e.stopPropagation(); select(tabs[(i + k + tabs.length) % tabs.length].dataset.f, true);
    });
  });
  chips.forEach((b) => b.addEventListener('click', () => pickChip(b.dataset.c)));
  select('search');
  new IntersectionObserver((es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    ['hero-2', 'hero-3', 'menu', 'serv-0', 'serv-1', 'serv-2', 'serv-3'].forEach((s) => { const i = new Image(); i.src = A + 'ui/' + s + '.webp'; });
  }, { rootMargin: '0px 60% 0px 60%' }).observe(wc);
}

// tab sets: personas, component levels, mobile steps (one shown, arrow keys move, description from a template)
function tabset(root, tabSel, key, onPick) {
  if (!root) return;
  const tabs = [...root.querySelectorAll(tabSel)], panel = root.querySelector('[role="tabpanel"]');
  const items = [...panel.querySelectorAll(`[data-${key}]`)];
  const tpl = root.querySelector('template');
  const desc = tpl ? Object.fromEntries([...tpl.content.querySelectorAll('span')].map((s) => [Object.values(s.dataset)[0], s.textContent])) : {};
  const out = root.querySelector('[aria-live]');
  function pick(v, focus) {
    tabs.forEach((t) => { const on = t.dataset[key] === v; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    items.forEach((i) => i.classList.toggle('on', i.dataset[key] === v));
    panel.setAttribute('aria-labelledby', tabs.find((t) => t.dataset[key] === v).id);
    if (out && desc[v]) out.textContent = desc[v];
    if (onPick) onPick(v);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => pick(t.dataset[key]));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
      e.preventDefault(); e.stopPropagation(); pick(tabs[(i + k + tabs.length) % tabs.length].dataset[key], true);
    });
  });
}
tabset(document.querySelector('.wp'), '.wp-tab', 'p');
tabset(document.querySelector('.wk'), '.wk-step', 'k');
const glass = document.querySelector('.wm-glass');
tabset(document.querySelector('.wm'), '.wm-step', 's', () => { if (glass) glass.scrollTop = 0; });
if (glass) glass.addEventListener('wheel', (e) => {   // scroll the screen while it can scroll; past its ends the gallery takes over
  const down = e.deltaY > 0, room = down ? glass.scrollTop + glass.clientHeight < glass.scrollHeight - 1 : glass.scrollTop > 0;
  if (room && Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.stopPropagation();
}, { passive: true });

// research numbers count up once when the slide arrives
const wr = document.querySelector('.wr');
if (wr) {
  const nums = [...wr.querySelectorAll('b[data-to]')];
  new IntersectionObserver((es, ob) => {
    if (!es.some((e) => e.isIntersecting && e.intersectionRatio > .3)) return; ob.disconnect();
    if (reduced) return;
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 1400), e = 1 - (1 - k) ** 3;
      nums.forEach((b) => { const to = +b.dataset.to, d = +(b.dataset.dec || 0); b.textContent = (to * e).toFixed(d); });
      if (k < 1) requestAnimationFrame(step);
    };
    nums.forEach((b) => { b.textContent = (0).toFixed(+(b.dataset.dec || 0)); }); requestAnimationFrame(step);
  }, { threshold: [0, .3, .6] }).observe(wr);
}
