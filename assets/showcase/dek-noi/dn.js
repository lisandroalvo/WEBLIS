// Dek Noi Dashboard slides: (02) the four stages on the rendered phone, the owner's screens mapped onto its glass
// with a perspective-correct matrix3d; (04) the live dashboard's captures linked through their own visible
// controls: the tab bar, the menu behind More, and the staff flags from Ordering. Nothing else is clickable.
const S = 'assets/dek-noi/';
const PLATE = {"size": [1200, 900], "display": {"quad": [[450.9, 99.81], [731.37, 100.59], [746.41, 707.58], [465.52, 719.55]]}};   // anim_d.py PLATE -> plate.json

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

// ---- 02 the routine
const dj = document.querySelector('.dj');
if (dj) {
  const stage = dj.querySelector('.dj-stage'), scr = dj.querySelector('.dj-screen'), page = dj.querySelector('.dj-page');
  const fit = () => {
    const k = stage.clientWidth / PLATE.size[0];
    scr.style.transform = homography(scr.offsetWidth, scr.offsetHeight, PLATE.display.quad.map(([x, y]) => [x * k, y * k]));
  };
  new ResizeObserver(fit).observe(stage); fit();
  const cache = new Map();
  function show(name) {
    let img = cache.get(name);
    if (!img) { img = new Image(); img.src = S + name + '-preview.webp'; img.alt = ''; img.decoding = 'async'; cache.set(name, img); }
    if (img.parentNode !== page) page.appendChild(img);
    requestAnimationFrame(() => { for (const o of page.querySelectorAll('img')) o.classList.toggle('on', o === img); });
  }
  const tpl = dj.querySelector('template').content;
  const txt = (k, n) => tpl.querySelector(`[data-${k}="${n}"]`).textContent;
  const tabs = [...dj.querySelectorAll('.dj-tab')], panel = dj.querySelector('.dj-panel');
  function select(i, focus) {
    const t = tabs[i], key = t.dataset.k;
    tabs.forEach((x, j) => { x.setAttribute('aria-selected', i === j); x.tabIndex = i === j ? 0 : -1; if (i === j && focus) x.focus(); });
    panel.setAttribute('aria-labelledby', t.id);
    dj.querySelector('.dj-h').textContent = txt('h', key); dj.querySelector('.dj-desc').textContent = txt('desc', key);
    show(t.dataset.f);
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
  }, { rootMargin: '0px 60% 0px 60%' }).observe(dj);
}

// ---- 04 every section within reach
const dd = document.querySelector('.dd');
if (dd) {
  const W = 585, TAB = 66;
  // page: [capture height, label, the case study's line for it, has the tab bar]
  const P = {
    overview: [3728, 'Overview', 'Revenue, cost of goods, gross profit, operating costs, losses and net profit sit in one stack of cards.', 1],
    warehouse: [1266, 'Warehouse', 'Tracked products, items that need reordering and items that are out of stock are counted at a glance.', 1],
    inventory: [1266, 'Inventory', 'Top sellers that are out or running low rise to the top, with an estimate of the sales lost each day.', 1],
    ordering: [1266, 'Ordering', "Ordering is a numbered checklist: build the wholesale cart from the low-stock list, review what staff flagged, then run today's order.", 1],
    flags: [1266, 'Flagged for reorder', 'Items flagged by staff are grouped by vendor with quantities to adjust.', 0],
    menu: [1266, 'Navigation menu', 'The menu adds categories, products, receipts, reports, settings and a Thai language switch.', 0],
    categories: [3798, 'Categories', 'Revenue and margin roll up by category, with the strongest category called out.', 1],
    products: [1266, 'Products', 'New arrivals show how recently added products are selling.', 1],
    receipts: [1266, 'Receipts', 'Operating costs and stock purchases are logged separately, so profit stays accurate.', 1],
  };
  const TABS = [['overview', 'Overview'], ['warehouse', 'Warehouse'], ['inventory', 'Inventory'], ['ordering', 'Ordering'], ['menu', 'More']];
  // controls drawn on the captures themselves (capture px): page -> [[to, label, x0, y0, x1, y1]]
  const MENU = [['overview', 'Overview', 248], ['categories', 'Categories', 296], ['products', 'Products', 344], ['inventory', 'Inventory', 392],
                ['warehouse', 'Warehouse', 440], ['ordering', 'Ordering', 488], ['receipts', 'Receipts', 536]];
  const IN = {
    ordering: [['flags', 'Open flags', 48, 560, 196, 618]],
    flags: [['ordering', 'Back to Ordering', 20, 16, 140, 56]],
    menu: [...MENU.map(([to, l, y]) => [to, l, 18, y - 22, 330, y + 22]), ['overview', 'Close the menu', 440, 0, 585, 1266]],
  };
  const scr = dd.querySelector('.dd-screen'), scroll = dd.querySelector('.dd-scroll'), pg = dd.querySelector('.dd-page');
  const img = dd.querySelector('.dd-img'), tab = dd.querySelector('.dd-tab'), hots = dd.querySelector('.dd-hots');
  const status = dd.querySelector('.dd-status');
  const pre = {}; let cur = null;
  const src = (n) => S + n + '-preview.webp';
  function button(label, to, css, parent) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'dd-hot'; b.setAttribute('aria-label', label);
    Object.assign(b.style, css); b.addEventListener('click', () => { b.classList.add('hit'); setTimeout(() => go(to), 140); });
    parent.appendChild(b); return b;
  }
  function go(name) {
    if (!pre[name]) { pre[name] = new Image(); pre[name].src = src(name); }
    const [h, label, line, hasTab] = P[name]; cur = name;
    img.src = src(name); img.height = h; img.width = W;
    pg.style.aspectRatio = `${W} / ${h - TAB}`;   // the capture's own tab bar sits under the fixed one
    tab.style.backgroundImage = `url("${src(name)}")`;
    scroll.scrollTop = 0;
    for (const o of [...hots.children, ...pg.querySelectorAll('.dd-hot')]) o.remove();
    if (hasTab) TABS.forEach(([to, l], i) => button(l, to, { left: i * 20 + '%', width: '20%', bottom: '0', height: '5.2%' }, hots));
    for (const [to, l, x0, y0, x1, y1] of IN[name] || []) {
      const fixed = name === 'menu';      // the drawer does not scroll
      const css = { left: x0 / W * 100 + '%', width: (x1 - x0) / W * 100 + '%' };
      if (fixed) Object.assign(css, { top: 4.7 + y0 / 1266 * 90.1 + '%', height: (y1 - y0) / 1266 * 90.1 + '%' });
      else Object.assign(css, { top: y0 / (h - TAB) * 100 + '%', height: (y1 - y0) / (h - TAB) * 100 + '%' });
      button(l, to, css, fixed ? hots : pg);
    }
    status.innerHTML = ''; const b = document.createElement('b'); b.textContent = label + '. '; status.append(b, line);
  }
  dd.querySelector('.dd-reset').addEventListener('click', () => go('overview'));
  new IntersectionObserver((es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    for (const n of Object.keys(P)) { pre[n] = new Image(); pre[n].src = src(n); }
  }, { rootMargin: '0px 60% 0px 60%' }).observe(dd);
  go('overview');
}
