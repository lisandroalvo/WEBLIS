// Captain slides: (02) the case board by stage, in one scrollable frame; (04) the desktop home page mapped onto the
// display from the films (anim_c.py PLATE -> plate.json) with a perspective-correct matrix3d; it scrolls on the
// screen, and a section button scrolls it there.
const CAPTAIN_PLATE = {"size": [1600, 900], "quad": [[289.22, 208.24], [1087.83, 223.95], [1101.2, 655.88], [305.3, 721.36]], "tex": [2560, 1440], "bar": 61};   // anim_c.py PLATE -> plate.json (Cycles, the display off)
const SECTIONS = ['Hero', 'Personalized routine', 'Benefits', 'How it works', 'Reviews', 'FAQ', 'Shop all', 'Ready when you are'];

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

// ---- 02 the case board
const cb = document.querySelector('.cb');
if (cb) {
  const H = { research: 4850, identity: 6000, structure: 4150, experience: 3330, commerce: 2400 };
  const tpl = cb.querySelector('template').content, txt = (k, n) => tpl.querySelector(`[data-${k}="${n}"]`).textContent;
  const tabs = [...cb.querySelectorAll('.cb-tab')], frame = cb.querySelector('.cb-frame'), scroll = cb.querySelector('.cb-scroll'), img = cb.querySelector('.cb-img');
  let cur = 'research', swapT = 0;
  function select(i, focus) {
    const t = tabs[i], key = t.dataset.k;
    tabs.forEach((x, j) => { x.setAttribute('aria-selected', i === j); x.tabIndex = i === j ? 0 : -1; if (i === j && focus) x.focus(); });
    frame.setAttribute('aria-labelledby', t.id);
    cb.querySelector('.cb-h').textContent = txt('h', key); cb.querySelector('.cb-desc').textContent = txt('desc', key); cb.querySelector('.cb-note').textContent = txt('note', key);
    if (key === cur) return; cur = key;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    img.classList.add('is-out'); clearTimeout(swapT);
    swapT = setTimeout(() => {
      img.src = `assets/showcase/captain/board/${key}.webp`; img.height = H[key]; img.alt = txt('alt', key); scroll.scrollTop = 0;
      const show = () => img.classList.remove('is-out'); img.complete ? show() : img.addEventListener('load', show, { once: true });
    }, reduce ? 0 : 300);
  }
  tabs.forEach((t, i) => {
    t.addEventListener('click', () => select(i));
    t.addEventListener('keydown', (e) => {
      const k = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (!k) return;
      e.preventDefault(); e.stopPropagation(); select((i + k + tabs.length) % tabs.length, true);
    });
  });
  keepScroll(scroll); select(0);
  new IntersectionObserver((es, ob) => {
    if (!es.some((e) => e.isIntersecting)) return; ob.disconnect();
    for (const k of Object.keys(H)) { const i = new Image(); i.src = `assets/showcase/captain/board/${k}.webp`; }
  }, { rootMargin: '0px 60% 0px 60%' }).observe(cb);
}

// ---- 04 try the page
const cg = document.querySelector('.cg');
if (cg && CAPTAIN_PLATE) {
  const P = CAPTAIN_PLATE, PW = 1389;
  const stage = cg.querySelector('.cg-stage'), screen = cg.querySelector('.cg-screen'), bar = cg.querySelector('.cg-bar'), scroll = cg.querySelector('.cg-scroll');
  const tabs = [...cg.querySelectorAll('.cg-tab')], status = cg.querySelector('.cg-status');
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
  keepScroll(scroll); say(); cg.querySelector('.cg-img').addEventListener('load', say);
}
