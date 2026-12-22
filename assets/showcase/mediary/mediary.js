// Mediary slides: (02) one encounter on a laptop and a phone, screens mapped into the rendered plate's display
// holes with a perspective-correct matrix3d; (03) wireframe vs final comparison slider.
const A = 'assets/showcase/mediary/';
const PLATE = { size: [2000, 1400],
  laptop: [[212.4, 112.2], [1012.44, 84.88], [1028.77, 523.6], [250.3, 562.43]],
  phone: [[1426.98, 927.9], [1635.02, 951.08], [1632.9, 1241.09], [1392.22, 1210.0]] };   // from still_devices.py
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

// projective map of the rectangle (0,0)-(w,h) onto quad q, as a CSS matrix3d
function homography(w, h, q) {
  const src = [[0, 0], [w, 0], [w, h], [0, h]], M = [], b = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i], [u, v] = q[i];
    M.push([x, y, 1, 0, 0, 0, -x * u, -y * u]); b.push(u);
    M.push([0, 0, 0, x, y, 1, -x * v, -y * v]); b.push(v);
  }
  for (let c = 0; c < 8; c++) {           // Gaussian elimination with partial pivoting
    let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]]; [b[c], b[p]] = [b[p], b[c]];
    for (let r = 0; r < 8; r++) if (r !== c) { const f = M[r][c] / M[c][c]; for (let k = c; k < 8; k++) M[r][k] -= f * M[c][k]; b[r] -= f * b[c]; }
  }
  const [a, bb, c, d, e, f, g, hh] = b.map((v, i) => v / M[i][i]);
  return `matrix3d(${a},${d},0,${g},${bb},${e},0,${hh},0,0,1,0,${c},${f},0,1)`;
}

const md = document.querySelector('.md');
if (md) {
  const stage = md.querySelector('.md-stage'), lap = md.querySelector('.md-laptop'), ph = md.querySelector('.md-phone');
  const fit = () => {
    const k = stage.clientWidth / PLATE.size[0], grow = (q, cx, cy, s) => q.map(([x, y]) => [(cx + (x - cx) * s) * k, (cy + (y - cy) * s) * k]);
    const c = (q) => [q.reduce((s, p) => s + p[0], 0) / 4, q.reduce((s, p) => s + p[1], 0) / 4];
    // 0.6% larger than the hole: the plate's own glass edge covers the seam
    let [cx, cy] = c(PLATE.laptop); lap.style.transform = homography(lap.offsetWidth, lap.offsetHeight, grow(PLATE.laptop, cx, cy, 1.006));
    [cx, cy] = c(PLATE.phone); ph.style.transform = homography(ph.offsetWidth, ph.offsetHeight, grow(PLATE.phone, cx, cy, 1.01));
  };
  new ResizeObserver(fit).observe(stage); fit();

  const ui = (el) => el.querySelector('.md-ui'), cache = new Map();
  function show(el, src, up) {
    const box = ui(el); let img = cache.get(src);
    if (!img) { img = new Image(); img.src = A + 'ui/' + src; img.alt = ''; img.decoding = 'async'; cache.set(src, img); }
    if (img.parentNode !== box) box.appendChild(img);
    img.classList.toggle('up', !!up);
    requestAnimationFrame(() => { for (const o of box.children) o.classList.toggle('on', o === img); });
  }
  const F = {
    record: { l: 'l-recording.webp', p: 'p-recording.webp' },
    generate: { l: ['l-recorded.webp', 'l-generating.webp', 'l-review.webp', 'l-ready.webp'], p: ['p-recording.webp', 'p-building.webp', 'p-building.webp', 'p-summary.webp'] },
    review: { l: 'l-note.webp', p: 'p-summary.webp' },
    code: { l: 'l-coding.webp', p: 'p-coding.webp' },
  };
  const desc = Object.fromEntries([...md.querySelector('template').content.querySelectorAll('[data-desc]')].map((s) => [s.dataset.desc, s.textContent]));
  const tabs = [...md.querySelectorAll('.md-tab')], steps = [...md.querySelectorAll('.md-steps li')], panel = md.querySelector('.md-panel');
  let timer = null;
  function select(name, focus) {
    clearInterval(timer); timer = null;
    tabs.forEach((t) => { const on = t.dataset.f === name; t.setAttribute('aria-selected', on); t.tabIndex = on ? 0 : -1; if (on && focus) t.focus(); });
    panel.setAttribute('aria-labelledby', 'md-t-' + name); md.querySelector('.md-desc').textContent = desc[name];
    md.classList.toggle('gen', name === 'generate'); const f = F[name];
    if (Array.isArray(f.l)) {
      let i = 0; const step = () => { show(lap, f.l[i], true); show(ph, f.p[i], i === 3); steps.forEach((s, j) => s.classList.toggle('on', j <= i)); i = (i + 1) % 4; };
      step(); if (!reduced) timer = setInterval(step, 1900); else { i = 3; step(); }
    } else { show(lap, f.l, true); show(ph, f.p, true); }
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(t.dataset.f));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
      e.preventDefault(); e.stopPropagation(); select(tabs[(i + k + tabs.length) % tabs.length].dataset.f, true);
    });
  });
  select('record');
  // preload the rest once the slide is near
  new IntersectionObserver((es, ob) => { if (es.some((e) => e.isIntersecting)) { ob.disconnect(); Object.values(F).flatMap((f) => [f.l, f.p].flat()).forEach((s) => { const i = new Image(); i.src = A + 'ui/' + s; }); } }, { rootMargin: '0px 60% 0px 60%' }).observe(md);
}

const wf = document.querySelector('.wf');
if (wf) {
  const cmp = wf.querySelector('.wf-cmp'), h = wf.querySelector('.wf-handle'), note = wf.querySelector('.wf-note');
  const notes = Object.fromEntries([...wf.querySelector('template').content.querySelectorAll('[data-note]')].map((s) => [s.dataset.note, s.textContent]));
  const set = (p) => { p = Math.max(0, Math.min(100, p)); cmp.style.setProperty('--p', p + '%'); h.setAttribute('aria-valuenow', Math.round(p)); };
  const at = (x) => { const r = cmp.getBoundingClientRect(); set((x - r.left) / r.width * 100); };
  let drag = false;
  cmp.addEventListener('pointerdown', (e) => { drag = true; cmp.setPointerCapture(e.pointerId); at(e.clientX); e.stopPropagation(); });
  cmp.addEventListener('pointermove', (e) => { if (drag) { at(e.clientX); e.stopPropagation(); } });
  cmp.addEventListener('pointerup', () => { drag = false; }); cmp.addEventListener('pointercancel', () => { drag = false; });
  h.addEventListener('keydown', (e) => {
    const k = { ArrowLeft: -5, ArrowRight: 5, Home: -100, End: 100 }[e.key]; if (k === undefined) return;
    e.preventDefault(); e.stopPropagation(); set(parseFloat(cmp.style.getPropertyValue('--p')) + k);
  });
  wf.querySelector('.wf-reset').addEventListener('click', () => set(50));
  const pairs = [...wf.querySelectorAll('.wf-pair')];
  function pick(p) {
    pairs.forEach((b) => b.setAttribute('aria-pressed', b.dataset.p === p)); cmp.dataset.p = p;
    cmp.querySelector('.wf-final').src = A + 'wf/f-' + p + '.webp'; cmp.querySelector('.wf-wire').src = A + 'wf/wf-' + p + '.webp';
    note.textContent = notes[p]; set(50);
  }
  pairs.forEach((b) => b.addEventListener('click', () => pick(b.dataset.p)));
  pick('list');
}
