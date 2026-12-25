// Volindo slides: (02) the four stages on the rendered laptop, the owner's screens mapped into its display with a
// perspective-correct matrix3d; (04) one booking followed across the original screens through their visible controls.
const S = 'assets/volindo/';
const PLATE = {"size": [1260, 810], "display": {"quad": [[255.45, 92.26], [1011.05, 92.35], [1022.95, 514.45], [236.68, 510.86]]}};   // anim_v.py PLATE -> plate.json
const SIZE = { search: [1440, 2232], hotel: [1440, 2511], booking: [1440, 2487], reservations: [1440, 1427] };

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

// ---- 02 the journey
const vj = document.querySelector('.vj');
if (vj) {
  const stage = vj.querySelector('.vj-stage'), scr = vj.querySelector('.vj-screen'), page = vj.querySelector('.vj-page');
  const fit = () => {
    const k = stage.clientWidth / PLATE.size[0];
    scr.style.transform = homography(scr.offsetWidth, scr.offsetHeight, PLATE.display.quad.map(([x, y]) => [x * k, y * k]));
  };
  new ResizeObserver(fit).observe(stage); fit();
  const cache = new Map();
  function show(name, y) {
    let img = cache.get(name);
    if (!img) { img = new Image(); img.src = S + name + '-hd-preview.webp'; img.alt = ''; img.decoding = 'async'; cache.set(name, img); }
    if (img.parentNode !== page) page.appendChild(img);
    const k = 1600 / SIZE[name][0];
    img.style.transform = `translateY(${-y * k}px)`;
    requestAnimationFrame(() => { for (const o of page.querySelectorAll('img')) o.classList.toggle('on', o === img); });
  }
  const tpl = vj.querySelector('template').content;
  const txt = (k, n) => tpl.querySelector(`[data-${k}="${n}"]`).textContent;
  const tabs = [...vj.querySelectorAll('.vj-tab')], panel = vj.querySelector('.vj-panel');
  function select(i, focus) {
    const t = tabs[i], key = t.dataset.k;
    tabs.forEach((x, j) => { x.setAttribute('aria-selected', i === j); x.tabIndex = i === j ? 0 : -1; if (i === j && focus) x.focus(); });
    panel.setAttribute('aria-labelledby', t.id);
    vj.querySelector('.vj-h').textContent = txt('h', key); vj.querySelector('.vj-desc').textContent = txt('desc', key);
    show(t.dataset.f, +t.dataset.y);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
      e.preventDefault(); e.stopPropagation(); select((i + k + tabs.length) % tabs.length, true);
    });
  });
  select(0);
  new IntersectionObserver((es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    tabs.forEach((t) => { const i = new Image(); i.src = S + t.dataset.f + '-hd-preview.webp'; });
  }, { rootMargin: '0px 60% 0px 60%' }).observe(vj);
}

// ---- 04 take a trip: every image is one of the owner's screens; only their visible controls move the booking on
const vb = document.querySelector('.vb');
if (vb) {
  const img = vb.querySelector('.vb-img'), pg = vb.querySelector('.vb-page'), view = vb.querySelector('.vb-view');
  const status = vb.querySelector('.vb-status'), steps = [...vb.querySelectorAll('.vb-steps li')];
  // state: screen, scroll (preview px), the control that moves it on, the step it belongs to, the case-study line
  const ST = [
    ['search', 0, 'search', 0, ''],
    ['search', 440, 'hotel', 1, 'Search criteria keep the trip in focus while photo-led hotel cards invite exploration.'],
    ['hotel', 1440, 'book', 2, 'Photos, amenities, and room prices sit together so the next booking action has context.'],
    ['booking', 0, 'manage', 3, 'Traveler information and cancellation details sit beside a visible sales summary.'],
    ['reservations', 0, null, 4, 'Filters, booking status, and client history connect the overview with the next action.'],
  ];
  const HOT = { search: ['search', 1090, 340, 1313, 385], hotel: ['search', 264, 600, 624, 955],
                book: ['hotel', 1118, 1807, 1265, 1852], manage: ['booking', 20, 405, 175, 475] };
  const pre = {}; for (const n of Object.keys(SIZE)) { pre[n] = new Image(); pre[n].src = S + n + '-hd-preview.webp'; }
  let st = 0;
  function place() {
    const [name, y] = ST[st], [w, h] = SIZE[name], k = view.clientWidth / w;
    const maxY = Math.max(0, h - view.clientHeight / k);
    pg.style.transform = `translateY(${-Math.min(y, maxY) * k}px)`;
    for (const b of vb.querySelectorAll('.vb-hot')) {
      const [n, x0, y0, x1, y1] = HOT[b.dataset.k];
      Object.assign(b.style, { left: x0 / w * 100 + '%', top: y0 / h * 100 + '%', width: (x1 - x0) / w * 100 + '%', height: (y1 - y0) / h * 100 + '%' });
    }
  }
  function render() {
    const [name, , want, step, msg] = ST[st];
    if (!img.src.endsWith(name + '-hd-preview.webp')) { img.src = pre[name].src; img.height = SIZE[name][1]; }
    for (const b of vb.querySelectorAll('.vb-hot')) { const on = b.dataset.k === want; b.classList.toggle('next', on); b.tabIndex = on ? 0 : -1; b.setAttribute('aria-disabled', !on); }
    steps.forEach((li, i) => { li.classList.toggle('on', i === step && st < 4); li.classList.toggle('done', i < step || st === 4); });
    status.textContent = msg; place();
  }
  function press(k) {
    if (k !== ST[st][2]) return;
    const hot = vb.querySelector(`.vb-hot[data-k="${k}"]`); hot.classList.add('hit'); setTimeout(() => hot.classList.remove('hit'), 160);
    st += 1;
    if (ST[st][0] !== ST[st - 1][0] && ST[st][1] > 0) {        // a new screen opens at its top, then glides to the part that matters
      const keep = ST[st][1]; ST[st][1] = 0; pg.style.transition = 'none'; render(); void pg.offsetWidth; pg.style.transition = '';
      setTimeout(() => { ST[st][1] = keep; place(); }, 450);
    } else if (ST[st][0] !== ST[st - 1][0]) { pg.style.transition = 'none'; render(); void pg.offsetWidth; pg.style.transition = ''; }
    else render();
  }
  vb.querySelectorAll('.vb-hot').forEach((b) => b.addEventListener('click', () => press(b.dataset.k)));
  vb.querySelector('.vb-reset').addEventListener('click', () => { st = 0; pg.style.transition = 'none'; render(); void pg.offsetWidth; pg.style.transition = ''; });
  new ResizeObserver(place).observe(view);
  render();
}
