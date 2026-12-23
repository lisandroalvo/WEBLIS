// Gifts for Good slides: (02) the platform on a laptop at the linen table, live screens mapped into the rendered plate's
// display with a perspective-correct matrix3d; (04) the campaign flows step by step; (05) phones scroll on their own.
const A = 'assets/showcase/gifts-for-good/', FL = 'assets/gifts-for-good/flows/';
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const PLATE = { size: [2000, 1400], laptop: { quad: [[318.56, 237.48], [1377.13, 232.93], [1420.68, 809.86], [328.15, 849.7]] } };   // still_g.py plate.json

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
function keys(tabs, i, pick) {
  return (e) => {
    const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
    e.preventDefault(); e.stopPropagation(); pick((i + k + tabs.length) % tabs.length, true);
  };
}

// ---- 02 the platform
const gp = document.querySelector('.gp');
if (gp && PLATE) {
  const stage = gp.querySelector('.gp-stage'), scr = gp.querySelector('.gp-screen'), box = gp.querySelector('.gp-ui');
  const fit = () => {
    const k = stage.clientWidth / PLATE.size[0], q = PLATE.laptop.quad;
    const cx = q.reduce((s, p) => s + p[0], 0) / 4, cy = q.reduce((s, p) => s + p[1], 0) / 4;
    scr.style.transform = homography(scr.offsetWidth, scr.offsetHeight, q.map(([x, y]) => [(cx + (x - cx) * 1.006) * k, (cy + (y - cy) * 1.006) * k]));
  };
  new ResizeObserver(fit).observe(stage); fit();
  const SRC = { discover: 'collections.webp', impact: 'product-impact.webp', campaigns: 'campaigns.webp', overview: 'dashboard.webp' };
  const cache = new Map();
  function show(name) {
    let img = cache.get(name);
    if (!img) { img = new Image(); img.src = A + 'ui/' + SRC[name]; img.alt = ''; img.decoding = 'async'; cache.set(name, img); }
    if (img.parentNode !== box) box.appendChild(img);
    requestAnimationFrame(() => { for (const o of box.children) o.classList.toggle('on', o === img); });
  }
  const desc = Object.fromEntries([...gp.querySelector('template').content.querySelectorAll('[data-desc]')].map((s) => [s.dataset.desc, s.textContent]));
  const tabs = [...gp.querySelectorAll('.gp-tab')], panel = gp.querySelector('.gp-panel');
  function select(i, focus) {
    const name = tabs[i].dataset.f;
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', i === j); t.tabIndex = i === j ? 0 : -1; if (i === j && focus) t.focus(); });
    panel.setAttribute('aria-labelledby', 'gp-t-' + name); gp.querySelector('.gp-desc').textContent = desc[name]; show(name);
  }
  tabs.forEach((t, i) => { t.addEventListener('click', () => select(i)); t.addEventListener('keydown', keys(tabs, i, select)); });
  select(0);
  new IntersectionObserver((es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    Object.values(SRC).forEach((s) => { const i = new Image(); i.src = A + 'ui/' + s; });
  }, { rootMargin: '0px 60% 0px 60%' }).observe(gp);
}

// ---- 04 campaign flows: labels as in the case study's own flow viewer
const FLOWS = [
  ['Reminder emails', [['d-notif-1', 'Open reminders', 'The bell on each campaign card opens its reminder emails.'],
    ['d-notif-5', 'Nothing scheduled yet', 'Sent reminders stay listed; an empty upcoming list invites the next one.'],
    ['d-notif-2', 'Add a reminder', 'Each new reminder appears as its own row, with a counter for the limit.'],
    ['d-notif-3', 'Pick the date and time', 'A calendar and a time picker open from the reminder field.'],
    ['d-notif-7', 'Up to four reminders', 'At 4/4 the counter turns red and the add button steps back.']]],
  ['Bounced emails', [['d-alert-1', 'An alert on the campaign', 'The red alert counts emails that bounced.'],
    ['d-alert-2', 'Fix 2 bounced emails', 'Each bounced address gets a field for the new one.'],
    ['d-alert-4', 'Resend one', 'Type the corrected address and resend from the row.'],
    ['d-alert-6', 'Resend selected', 'Select rows to resend several at once.'],
    ['d-alert-8', 'Resent', 'The row confirms the gift was resent.'],
    ['d-alert-9', 'Who sent it, and when', 'Hovering the info icon shows the send details.']]],
  ['Impact pledge', [['d-pledge-1', 'Hover the impact pledge', 'A tooltip invites people to learn about their pledge.'],
    ['d-pledge-2', 'Your impact pledge', 'A dialog explains where unredeemed credit goes.']]],
  ['Analytics', [['d-analytics-1', 'Open analytics', 'The chart button sits with the other campaign actions.'],
    ['d-analytics-2', 'Metrics in place', 'Campaign results expand inside the card.']]],
  ['Download', [['d-download-1', 'Download', 'Reports are one click from the campaign.'],
    ['d-download-2', 'Export as CSV', 'Redemption, impact and thank-you reports.']]],
  ['More actions', [['d-more-1', 'More', 'Less frequent actions live behind one button.'],
    ['d-more-2', 'Campaign actions', 'Rename, clone, edit, preview, manage contacts or pause.']]],
  ['Search & status', [['d-search-1', 'Search campaigns', 'The search field highlights when active.'],
    ['d-status-1', 'Filter by status', 'All statuses, active, scheduled or paused.']]],
];
const ga = document.querySelector('.ga');
if (ga) {
  const groups = ga.querySelector('.ga-groups'), img = ga.querySelector('.ga-view img'), view = ga.querySelector('.ga-view');
  const stepB = ga.querySelector('.ga-step b'), stepS = ga.querySelector('.ga-step span'), desc = ga.querySelector('.ga-desc'), count = ga.querySelector('.ga-count');
  const tabs = FLOWS.map(([label], i) => {
    const b = document.createElement('button'); b.className = 'ga-group'; b.setAttribute('role', 'tab'); b.id = 'ga-g' + i;
    b.textContent = label; groups.appendChild(b); return b;
  });
  let g = 0, s = 0;
  function render(focus) {
    const [, steps] = FLOWS[g], [src, title, text] = steps[s];
    tabs.forEach((t, j) => { t.setAttribute('aria-selected', g === j); t.tabIndex = g === j ? 0 : -1; if (g === j && focus) t.focus(); });
    ga.querySelector('[role="tabpanel"]').setAttribute('aria-labelledby', 'ga-g' + g);
    stepB.textContent = String(s + 1).padStart(2, '0'); stepS.textContent = title; desc.textContent = text;
    count.textContent = `${s + 1} / ${steps.length}`;
    img.classList.remove('on'); const n = new Image(); n.src = FL + src + '.webp';
    n.decode().catch(() => {}).then(() => { img.src = n.src; img.alt = `${FLOWS[g][0]}, step ${s + 1}: ${title}`; requestAnimationFrame(() => img.classList.add('on')); });
    const nx = steps[s + 1] || (FLOWS[g + 1] || FLOWS[0])[1][0]; new Image().src = FL + nx[0] + '.webp';
  }
  const step = (d) => {
    s += d;
    if (s >= FLOWS[g][1].length) { g = (g + 1) % FLOWS.length; s = 0; }
    if (s < 0) { g = (g - 1 + FLOWS.length) % FLOWS.length; s = FLOWS[g][1].length - 1; }
    render();
  };
  tabs.forEach((t, i) => { t.addEventListener('click', () => { g = i; s = 0; render(); }); t.addEventListener('keydown', keys(tabs, i, (j, f) => { g = j; s = 0; render(f); })); });
  ga.querySelector('.ga-next').addEventListener('click', () => step(1));
  ga.querySelector('.ga-prev').addEventListener('click', () => step(-1));
  view.addEventListener('click', () => step(1));
  render();
}

// ---- 05 phones: wheel scrolls the screen while it can; past its ends the gallery takes over
document.querySelectorAll('.gr-glass').forEach((glass) => glass.addEventListener('wheel', (e) => {
  const down = e.deltaY > 0, room = down ? glass.scrollTop + glass.clientHeight < glass.scrollHeight - 1 : glass.scrollTop > 0;
  if (room && Math.abs(e.deltaY) > Math.abs(e.deltaX)) e.stopPropagation();
}, { passive: true }));
