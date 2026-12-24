// BankShift slides: (02) the four stages on the rendered phone, the owner's HD screens mapped into its display with a
// perspective-correct matrix3d; (04) the transfer flow on the original screens: open the field, type 1,020, send.
const A = 'assets/showcase/bankshift/', S = 'assets/bankshift/';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PLATE = {"size": [1400, 1600], "phone": {"quad": [[521.13, 67.12], [1094.68, 35.18], [978.65, 1532.04], [399.59, 1451.59]]}};   // still_b.py SF 4 -> plate.json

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
const bj = document.querySelector('.bj');
if (bj) {
  const stage = bj.querySelector('.bj-stage'), scr = bj.querySelector('.bj-screen');
  const fit = () => {
    const k = stage.clientWidth / PLATE.size[0];
    scr.style.transform = homography(scr.offsetWidth, scr.offsetHeight, PLATE.phone.quad.map(([x, y]) => [x * k, y * k]));
  };
  new ResizeObserver(fit).observe(stage); fit();
  const cache = new Map();
  function show(name) {
    let img = cache.get(name);
    if (!img) { img = new Image(); img.src = S + name + '-preview.webp'; img.alt = ''; img.decoding = 'async'; cache.set(name, img); }
    if (img.parentNode !== scr) scr.appendChild(img);
    requestAnimationFrame(() => { for (const o of scr.children) o.classList.toggle('on', o === img); });
  }
  const tpl = bj.querySelector('template').content;
  const txt = (k, n) => tpl.querySelector(`[data-${k}="${n}"]`).textContent;
  const tabs = [...bj.querySelectorAll('.bj-tab')], panel = bj.querySelector('.bj-panel');
  function select(i, focus) {
    const name = tabs[i].dataset.f;
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', i === j); t.tabIndex = i === j ? 0 : -1; if (i === j && focus) t.focus(); });
    panel.setAttribute('aria-labelledby', 'bj-t-' + name);
    bj.querySelector('.bj-h').textContent = txt('h', name); bj.querySelector('.bj-desc').textContent = txt('desc', name); show(name);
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
  }, { rootMargin: '0px 60% 0px 60%' }).observe(bj);
}

// ---- 04 transfer states: every image is the owner's screen or a state assembled from its own pixels (ui_b2.py)
const bt = document.querySelector('.bt');
if (bt) {
  const img = bt.querySelector('.bt-img'), status = bt.querySelector('.bt-status'), steps = [...bt.querySelectorAll('.bt-steps li')];
  const STATES = ['t-empty', 't-kb', 't-1', 't-2', 't-3', 't-4', 't-wait'];
  const NEXT = ['1', '0', '2', '0'];
  // hot spots in screen fractions (1080 x 2400 screen px)
  const HOT = { field: [60, 1066, 790, 1182], 1: [93, 1662, 381, 1785], 2: [396, 1662, 684, 1785], 0: [396, 2103, 684, 2226], send: [805, 1076, 985, 1172] };
  for (const b of bt.querySelectorAll('.bt-hot')) {
    const [x0, y0, x1, y1] = HOT[b.dataset.k];
    Object.assign(b.style, { left: x0 / 10.8 + '%', top: y0 / 24 + '%', width: (x1 - x0) / 10.8 + '%', height: (y1 - y0) / 24 + '%' });
  }
  let st = 0;   // index into STATES
  const pre = STATES.map((s) => { const i = new Image(); i.src = A + 'ui/' + s + '.webp'; return i; });
  function want() { return st === 0 ? 'field' : st >= 1 && st <= 4 ? NEXT[st - 1] : st === 5 ? 'send' : null; }
  function render(msg) {
    img.src = pre[st].src;
    const w = want();
    for (const b of bt.querySelectorAll('.bt-hot')) { const on = b.dataset.k === w; b.classList.toggle('next', on); b.tabIndex = on ? 0 : -1; b.setAttribute('aria-disabled', !on); }
    steps.forEach((li) => li.classList.toggle('on', li.dataset.s === (st === 0 ? 'field' : st <= 4 ? 'type' : st === 5 ? 'send' : '')));
    steps.forEach((li) => li.classList.toggle('done', (li.dataset.s === 'field' && st > 0) || (li.dataset.s === 'type' && st > 4) || (li.dataset.s === 'send' && st > 5)));
    status.textContent = msg || '';
  }
  function press(k) {
    if (k !== want()) { if (/^[0-9]$/.test(k) && st >= 1 && st <= 4) status.textContent = 'This demo types the amount from the design: press ' + want() + '.'; return; }
    const hot = bt.querySelector(`.bt-hot[data-k="${k}"]`); hot.classList.add('hit'); setTimeout(() => hot.classList.remove('hit'), 160);
    st += 1; render(st === 6 ? 'Transfer sent. The app verifies the details on a dedicated waiting screen.' : st === 5 ? 'Amount entered: $1,020.' : '');
  }
  bt.querySelectorAll('.bt-hot').forEach((b) => b.addEventListener('click', () => press(b.dataset.k)));
  bt.addEventListener('keydown', (e) => {
    if (/^[0-9]$/.test(e.key)) { e.preventDefault(); e.stopPropagation(); press(e.key); }
    else if (e.key === 'Enter' && want() === 'send') { e.preventDefault(); press('send'); }
  });
  bt.querySelector('.bt-reset').addEventListener('click', () => { st = 0; render(); });
  render();
}
