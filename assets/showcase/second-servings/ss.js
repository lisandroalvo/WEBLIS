// Second Servings slides: (02) the six stages on the rendered phone, the owner's screens mapped into its display with a
// perspective-correct matrix3d; (04) the listing steps on the original screens: category, pickup details, description, confirm.
const A = 'assets/showcase/second-servings/', S = 'assets/second-servings/';
const PLATE = {"size": [880, 1080], "phone": {"quad": [[310.83, 101.96], [594.52, 106.9], [537.14, 803.23], [262.45, 757.67]]}};   // still_s.py plate -> plate.json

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
const sj = document.querySelector('.sj');
if (sj) {
  const stage = sj.querySelector('.sj-stage'), scr = sj.querySelector('.sj-screen');
  const fit = () => {
    const k = stage.clientWidth / PLATE.size[0];
    scr.style.transform = homography(scr.offsetWidth, scr.offsetHeight, PLATE.phone.quad.map(([x, y]) => [x * k, y * k]));
  };
  new ResizeObserver(fit).observe(stage); fit();
  const cache = new Map();
  function show(name) {
    let img = cache.get(name);
    if (!img) { img = new Image(); img.src = S + name + '-preview.webp'; img.alt = ''; img.decoding = 'async'; cache.set(name, img); }
    if (img.parentNode !== scr) scr.insertBefore(img, scr.firstChild);
    requestAnimationFrame(() => { for (const o of scr.querySelectorAll('img')) o.classList.toggle('on', o === img); });
  }
  const tpl = sj.querySelector('template').content;
  const txt = (k, n) => tpl.querySelector(`[data-${k}="${n}"]`).textContent;
  const tabs = [...sj.querySelectorAll('.sj-tab')], panel = sj.querySelector('.sj-panel');
  function select(i, focus) {
    const t = tabs[i], key = t.dataset.k;
    tabs.forEach((x, j) => { x.setAttribute('aria-selected', i === j); x.tabIndex = i === j ? 0 : -1; if (i === j && focus) x.focus(); });
    panel.setAttribute('aria-labelledby', t.id);
    sj.querySelector('.sj-h').textContent = txt('h', key); sj.querySelector('.sj-desc').textContent = txt('desc', key); show(t.dataset.f);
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
    tabs.forEach((t) => { const i = new Image(); i.src = S + t.dataset.f + '-preview.webp'; });
  }, { rootMargin: '0px 60% 0px 60%' }).observe(sj);
}

// ---- 04 list a food: every image is one of the owner's screens
const sl = document.querySelector('.sl');
if (sl) {
  const img = sl.querySelector('.sl-img'), status = sl.querySelector('.sl-status'), steps = [...sl.querySelectorAll('.sl-steps li')];
  const STATES = ['category-empty', 'categorize', 'home-16', 'home-17', 'home-20', 'home-21', 'home-26'];
  const WANT = ['dairy', 'confirm', 'confirm', 'box', 'go', 'confirm', null];
  const STEP = ['cat', 'cat', 'when', 'desc', 'desc', 'desc', 'done'];
  const MSG = ['', 'Dairy products chosen: confirm turns on.', '', '', 'The keyboard opens over the description.', 'Description written.',
               'Food listed. In the full flow, a review of the terms comes before this confirmation.'];
  const HOT = { dairy: [45, 948, 855, 2075], confirm: [339, 2319, 839, 2500], box: [40, 930, 1140, 2030], go: [893, 2183, 1167, 2310] };
  for (const b of sl.querySelectorAll('.sl-hot')) {
    const [x0, y0, x1, y1] = HOT[b.dataset.k];
    Object.assign(b.style, { left: x0 / 11.79 + '%', top: y0 / 25.56 + '%', width: (x1 - x0) / 11.79 + '%', height: (y1 - y0) / 25.56 + '%' });
  }
  let st = 0;
  const pre = STATES.map((s) => { const i = new Image(); i.src = A + 'ui/' + s + '.webp'; return i; });
  const order = ['cat', 'when', 'desc', 'done'];
  function render() {
    img.src = pre[st].src;
    for (const b of sl.querySelectorAll('.sl-hot')) { const on = b.dataset.k === WANT[st]; b.classList.toggle('next', on); b.tabIndex = on ? 0 : -1; b.setAttribute('aria-disabled', !on); }
    const cur = order.indexOf(STEP[st]);
    steps.forEach((li, i) => { li.classList.toggle('on', i === cur && st < 6); li.classList.toggle('done', i < cur || st === 6); });
    status.textContent = MSG[st];
  }
  function press(k) {
    if (k !== WANT[st]) return;
    const hot = sl.querySelector(`.sl-hot[data-k="${k}"]`); hot.classList.add('hit'); setTimeout(() => hot.classList.remove('hit'), 160);
    st += 1; render();
  }
  sl.querySelectorAll('.sl-hot').forEach((b) => b.addEventListener('click', () => press(b.dataset.k)));
  sl.querySelector('.sl-reset').addEventListener('click', () => { st = 0; render(); });
  render();
}
