// DEK NOI Rewards slides: (02) the four stages on the rendered phone, the owner's screens mapped onto its glass with
// a perspective-correct matrix3d; (04) the live admin panel's captures linked through their own visible controls:
// the tab bar, the menu, Review on a bill, + Add on a member, + New Reward, and the modals' Cancel and close buttons.
// Scrolling the Review Bill modal moves between its two captures (the receipt photo, then the actions). Nothing
// else is clickable.
const S = 'assets/dek-noi-rewards/';
const PLATE = {"size": [1200, 900], "display": {"quad": [[450.9, 99.81], [731.37, 100.59], [746.41, 707.58], [465.52, 719.55]]}};   // anim_r.py PLATE -> plate.json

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

// ---- 02 the programme
const rj = document.querySelector('.rj');
if (rj) {
  const stage = rj.querySelector('.rj-stage'), scr = rj.querySelector('.rj-screen'), page = rj.querySelector('.rj-page');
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
  const tpl = rj.querySelector('template').content;
  const txt = (k, n) => tpl.querySelector(`[data-${k}="${n}"]`).textContent;
  const tabs = [...rj.querySelectorAll('.rj-tab')], panel = rj.querySelector('.rj-panel');
  function select(i, focus) {
    const t = tabs[i], key = t.dataset.k;
    tabs.forEach((x, j) => { x.setAttribute('aria-selected', i === j); x.tabIndex = i === j ? 0 : -1; if (i === j && focus) x.focus(); });
    panel.setAttribute('aria-labelledby', t.id);
    rj.querySelector('.rj-h').textContent = txt('h', key); rj.querySelector('.rj-desc').textContent = txt('desc', key);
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
  }, { rootMargin: '0px 60% 0px 60%' }).observe(rj);
}

// ---- 04 the details between the main steps
const rd = document.querySelector('.rd');
if (rd) {
  const W = 585, VH = 1266, TAB = 112;
  // page: [capture height, label, the case study's line for it, has the tab bar]
  const P = {
    dashboard: [2037, 'Dashboard', 'Total members, active rewards, redemptions that need attention and points given out lead the dashboard.', 1],
    bills: [3138, 'Bill review', 'Each bill waits in a review queue with the photo, the scanned amount and the points it would earn, and bills that may come from another shop are flagged.', 1],
    review: [1266, 'Review bill', 'The receipt photo, the member and the scanned amount, with the points already worked out. Scroll the bill for its actions.', 0],
    'review-actions': [1266, 'Approve or reject', 'Adjust the amount, add a note, then approve or reject the bill.', 0],
    customers: [2404, 'Customers', 'Members are ranked by points with their total spend.', 1],
    'add-points': [1266, 'Add points', 'Correct a balance by hand, with a reason and an option to count it as spend.', 0],
    rewards: [2008, 'Rewards', 'Every reward has a points cost and a value ceiling, written in Thai and English.', 1],
    'new-reward': [1266, 'New reward', 'Name, description, points cost, value ceiling, emoji or photo, and visibility.', 0],
    redemptions: [1982, 'Redemptions', 'Completed, rejected and stuck redemptions, each rejection with its reason.', 1],
    activity: [1648, 'Activity log', 'Every point transaction across all members, searchable by reason.', 1],
    menu: [1266, 'Navigation menu', 'The admin menu counts pending bills next to Bill Review.', 0],
  };
  const TABS = [['dashboard', 'Dashboard'], ['bills', 'Bill Review'], ['customers', 'Customers'], ['rewards', 'Rewards']];
  const HAM = ['menu', 'Open the menu', 505, 14, 570, 80];
  const MENU = [['dashboard', 'Dashboard', 370], ['bills', 'Bill Review', 435], ['customers', 'Customers', 500], ['rewards', 'Rewards', 567],
                ['redemptions', 'Redemptions', 633], ['activity', 'Activity Log', 700]];
  // controls drawn on the captures themselves (capture px): page -> [[to, label, x0, y0, x1, y1]]
  const IN = {
    dashboard: [HAM, ['redemptions', 'View all redemptions', 430, 744, 545, 784]],
    bills: [HAM, ['review', 'Review the bill from Oscar R.', 50, 1022, 535, 1083]],
    customers: [HAM, ['add-points', 'Add points to Nina C.', 50, 518, 285, 566]],
    rewards: [HAM, ['new-reward', 'New reward', 345, 108, 560, 160]],
    redemptions: [HAM], activity: [HAM],
    'review-actions': [['bills', 'Cancel', 365, 1095, 515, 1165]],
    'add-points': [['customers', 'Cancel', 60, 845, 280, 912], ['customers', 'Close', 478, 350, 525, 395]],
    'new-reward': [['rewards', 'Close', 505, 92, 552, 140]],
    menu: [...MENU.map(([to, l, y]) => [to, l, 18, y - 28, 410, y + 28]), ['dashboard', 'Close the menu', 362, 18, 412, 62]],
  };
  const FIXED = new Set(['review', 'review-actions', 'add-points', 'new-reward', 'menu']);
  const scr = rd.querySelector('.rd-screen'), scroll = rd.querySelector('.rd-scroll'), pg = rd.querySelector('.rd-page');
  const img = rd.querySelector('.rd-img'), tab = rd.querySelector('.rd-tab'), hots = rd.querySelector('.rd-hots');
  const status = rd.querySelector('.rd-status');
  const pre = {}; let cur = null;
  const src = (n) => S + n + '-preview.webp';
  const top0 = 4.7, bandH = 100 - top0;           // the status band above the capture
  function button(label, to, css, parent) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'rd-hot'; b.setAttribute('aria-label', label);
    Object.assign(b.style, css); b.addEventListener('click', () => { b.classList.add('hit'); setTimeout(() => go(to), 140); });
    parent.appendChild(b); return b;
  }
  function go(name) {
    if (!pre[name]) { pre[name] = new Image(); pre[name].src = src(name); }
    const [h, label, line, hasTab] = P[name]; cur = name;
    img.src = src(name); img.height = h; img.width = W;
    pg.style.aspectRatio = hasTab ? `${W} / ${h - TAB}` : `${W} / ${h}`;
    scroll.style.bottom = hasTab ? (TAB / VH * bandH) + '%' : '0';
    tab.style.display = hasTab ? '' : 'none'; tab.style.height = (TAB / VH * bandH) + '%';
    tab.style.backgroundImage = `url("${src(name)}")`;
    scroll.scrollTop = 0;
    for (const o of [...hots.children, ...pg.querySelectorAll('.rd-hot')]) o.remove();
    if (hasTab) TABS.forEach(([to, l], i) => button(l, to, { left: i * 25 + '%', width: '25%', bottom: '0', height: (TAB / VH * bandH * .8) + '%' }, hots));
    for (const [to, l, x0, y0, x1, y1] of IN[name] || []) {
      const fixed = FIXED.has(name);
      const css = { left: x0 / W * 100 + '%', width: (x1 - x0) / W * 100 + '%' };
      if (fixed) Object.assign(css, { top: top0 + y0 / VH * bandH + '%', height: (y1 - y0) / VH * bandH + '%' });
      else Object.assign(css, { top: y0 / (h - TAB) * 100 + '%', height: (y1 - y0) / (h - TAB) * 100 + '%' });
      button(l, to, css, fixed ? hots : pg);
    }
    status.innerHTML = ''; const b = document.createElement('b'); b.textContent = label + '. '; status.append(b, line);
  }
  // the Review Bill modal scrolls between its two captures
  let wheelLock = 0;
  scr.addEventListener('wheel', (e) => {
    if (cur !== 'review' && cur !== 'review-actions') return;
    e.preventDefault(); e.stopPropagation(); const now = performance.now(); if (now < wheelLock) return;
    if (e.deltaY > 8 && cur === 'review') { go('review-actions'); wheelLock = now + 450; }
    else if (e.deltaY < -8 && cur === 'review-actions') { go('review'); wheelLock = now + 450; }
  }, { passive: false });
  let ty = null;
  scr.addEventListener('touchstart', (e) => { ty = e.touches[0].clientY; }, { passive: true });
  scr.addEventListener('touchend', (e) => {
    if (ty === null || (cur !== 'review' && cur !== 'review-actions')) return;
    const dy = ty - e.changedTouches[0].clientY; ty = null;
    if (dy > 30 && cur === 'review') go('review-actions'); else if (dy < -30 && cur === 'review-actions') go('review');
  }, { passive: true });
  scroll.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowDown' && cur === 'review') { e.preventDefault(); e.stopPropagation(); go('review-actions'); }
    if (e.key === 'ArrowUp' && cur === 'review-actions') { e.preventDefault(); e.stopPropagation(); go('review'); }
  });
  rd.querySelector('.rd-reset').addEventListener('click', () => go('dashboard'));
  new IntersectionObserver((es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    for (const n of Object.keys(P)) { pre[n] = new Image(); pre[n].src = src(n); }
  }, { rootMargin: '0px 60% 0px 60%' }).observe(rd);
  go('dashboard');
}
