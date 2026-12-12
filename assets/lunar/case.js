/* The case studies, inside the same world.
   Loaded last on every case-study page. It does not replace a project's content: it gives each page the
   homepage's top bar, sound, type and palette, and opens it with an arrival built from the project's own
   art-directed screens, the same composition the visitor saw beside its asteroid. Where the browser supports
   cross-document view transitions, that composition and the project's name carry across from the homepage.
   Images then reveal through masks as they are reached, with a little depth between layers. No 3D here: the
   world is unloaded while reading and rebuilt, at the same asteroid, on the way back. */
import { sound } from './audio.js?v=96';

const PROJECTS = {"dek-noi": {"kind": "phones", "shots": ["assets/lunar/previews/dek-noi-1.webp", "assets/lunar/previews/dek-noi-2.webp", "assets/lunar/previews/dek-noi-3.webp"], "field": "Retail operations", "num": "01", "name": "Dek Noi Dashboard", "i": 0}, "dek-noi-rewards": {"kind": "phones", "shots": ["assets/lunar/previews/dek-noi-rewards-1.webp", "assets/lunar/previews/dek-noi-rewards-2.webp", "assets/lunar/previews/dek-noi-rewards-3.webp"], "field": "Loyalty programme", "num": "02", "name": "Dek Noi Rewards", "i": 1}, "gifts-for-good": {"kind": "desk", "shots": ["assets/lunar/previews/gifts-for-good-1.webp", "assets/lunar/previews/gifts-for-good-2.webp"], "field": "Gifting platform", "num": "03", "name": "Gifts for Good", "i": 2}, "volindo": {"kind": "stack", "shots": ["assets/lunar/previews/volindo-1.webp", "assets/lunar/previews/volindo-2.webp"], "field": "Travel platform", "num": "04", "name": "Volindo", "i": 3}, "mediary": {"kind": "stack", "shots": ["assets/lunar/previews/mediary-1.webp", "assets/lunar/previews/mediary-2.webp"], "field": "Healthcare AI", "num": "05", "name": "Mediary", "i": 4}, "bankshift": {"kind": "phones", "shots": ["assets/lunar/previews/bankshift-1.webp", "assets/lunar/previews/bankshift-2.webp", "assets/lunar/previews/bankshift-3.webp"], "field": "Mobile banking", "num": "06", "name": "Bankshift", "i": 5}, "second-servings": {"kind": "phones", "shots": ["assets/lunar/previews/second-servings-1.webp", "assets/lunar/previews/second-servings-2.webp", "assets/lunar/previews/second-servings-3.webp"], "field": "Food-sharing app", "num": "07", "name": "Second Servings", "i": 6}, "captain": {"kind": "cover", "shots": ["assets/lunar/previews/captain-1.webp", "assets/lunar/previews/captain-2.webp"], "field": "Skincare commerce", "num": "08", "name": "Captain", "i": 7}, "kitchen-tune-up": {"kind": "resp", "shots": ["assets/lunar/previews/kitchen-tune-up-1.webp", "assets/lunar/previews/kitchen-tune-up-2.webp", "assets/lunar/previews/kitchen-tune-up-3.webp"], "field": "Responsive website", "num": "09", "name": "Kitchen Tune-Up", "i": 8}, "travelers": {"kind": "phones", "shots": ["assets/lunar/previews/travelers-1.webp", "assets/lunar/previews/travelers-2.webp", "assets/lunar/previews/travelers-3.webp"], "field": "Travel community app", "num": "10", "name": "Travelers", "i": 9}};
const root = document.documentElement;
const slug = location.pathname.split('/').pop().replace('-case-study.html', '');
const P = PROJECTS[slug];
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
root.classList.add('lc');

/* ---------------- the top bar: the same as the homepage, with one consistent way back */
const order = Object.keys(PROJECTS).sort((a, b) => PROJECTS[a].i - PROJECTS[b].i);
const next = order[(order.indexOf(slug) + 1) % order.length];
const top = document.createElement('div');
top.className = 'lc-top';
top.innerHTML = `<a class="lc-mark" href="index.html">Lisandro Alvo</a>
  <a class="lc-exit" href="index.html#work" data-exit><span class="lc-exit-ring" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M19 12H6M11 7l-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg></span><span>Back to the field</span></a>
  <button class="lc-sound" type="button" aria-pressed="false" aria-label="Sound off"><i></i><i></i><i></i><i></i><i></i></button>`;
document.body.prepend(top);
$$('body > header').forEach((h) => h.classList.add('lc-old-header'));
const sBtn = $('.lc-sound', top);
sound.onChange((on) => { root.classList.toggle('lc-sound-on', on); sBtn.setAttribute('aria-pressed', on); sBtn.setAttribute('aria-label', on ? 'Sound on' : 'Sound off'); });
sBtn.addEventListener('click', () => sound.toggle());
sound.arm(); sound.wire(); sound.wireFocus();

/* leaving: back to the exact asteroid. If the visitor came from the field, history keeps their place; otherwise
   the homepage is told which body to return to. */
function exit(e) {
  if (e && (e.metaKey || e.ctrlKey || e.shiftKey || e.button)) return;
  e?.preventDefault();
  try { if (P) sessionStorage.setItem('lunar:return', JSON.stringify({ i: P.i })); } catch { /* storage unavailable */ }
  sound.play('breath-out');
  let fromHome = false;
  try { const r = new URL(document.referrer); fromHome = r.origin === location.origin && /(^\/$|index\.html$)/.test(r.pathname); } catch { /* none */ }
  root.classList.add('lc-leaving');
  setTimeout(() => { if (fromHome && history.length > 1) history.back(); else location.href = 'index.html#work'; }, reduced ? 0 : 380);
}
$('[data-exit]', top).addEventListener('click', exit);
addEventListener('keydown', (e) => { if (e.key === 'Escape' && !document.querySelector('dialog[open]')) exit(); });
addEventListener('pageshow', (e) => { if (e.persisted) root.classList.remove('lc-leaving'); });

/* ---------------- the arrival: name, field and the project's own screens */
if (P) {
  const main = $('main') || document.body;
  const h = document.createElement('section');
  h.className = 'lc-arrive'; h.dataset.kind = P.kind;
  h.setAttribute('aria-label', `${P.name}, ${P.field}`);
  const words = P.name.split(' ');
  h.innerHTML = `<div class="lc-arrive-text">
      <p class="lc-k"><span>${P.num}</span> · ${P.field}</p>
      <p class="lc-name" aria-hidden="true">${words.map((w, i) => `<span class="lc-w" style="--d:${i}"><span>${w}</span></span>`).join(' ')}</p>
      <a class="lc-begin" href="#lc-read"><span class="lc-begin-line" aria-hidden="true"><i></i></span><span>Read the case study</span></a>
    </div>
    <div class="lc-stage" aria-hidden="true"><div class="lc-plate" data-kind="${P.kind}">${P.shots.map((s, i) => `<span class="lc-shot lc-shot-${i + 1}" style="--depth:${[.06, .14, .24][i] || .1}"><img src="${s}" alt="" decoding="async" fetchpriority="${i ? 'auto' : 'high'}"></span>`).join('')}</div></div>
    <div class="lc-horizon" aria-hidden="true"></div>`;
  main.prepend(h);
  const anchor = document.createElement('span'); anchor.id = 'lc-read'; anchor.className = 'lc-anchor';
  h.after(anchor);
  Promise.all($$('img', h).map((im) => (im.complete ? Promise.resolve() : new Promise((r) => { im.onload = im.onerror = r; }))))
    .then(() => requestAnimationFrame(() => root.classList.add('lc-ready')));
  setTimeout(() => root.classList.add('lc-ready'), 2200);                 // never leave the arrival hidden
  $('.lc-begin', h).addEventListener('click', (e) => { e.preventDefault(); anchor.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); });

  /* depth: as the arrival scrolls away the screens separate a little, nearer ones faster */
  if (!reduced) {
    const shots = $$('.lc-shot', h), name = $('.lc-arrive-text', h);
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const y = scrollY, hh = h.offsetHeight;
        if (y > hh * 1.2) return;
        shots.forEach((s) => { s.style.translate = `0 ${(-y * +s.style.getPropertyValue('--depth')).toFixed(1)}px`; });
        name.style.translate = `0 ${(y * .18).toFixed(1)}px`; name.style.opacity = String(Math.max(0, 1 - y / (hh * .7)));
      });
    };
    addEventListener('scroll', onScroll, { passive: true });
  }
}

/* ---------------- reading: images reveal through masks as they are reached */
const figs = $$('main figure, main .screen, main .walk-preview, main picture').filter((el) => !el.closest('.lc-arrive') && !el.closest('figure figure'));
const uniq = figs.filter((el) => !figs.some((o) => o !== el && o.contains(el)));
if ('IntersectionObserver' in window && !reduced) {
  uniq.forEach((el) => el.classList.add('lc-mask'));
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('lc-in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -12% 0px', threshold: .08 });
  uniq.forEach((el) => io.observe(el));
  // headings settle in, line by line
  $$('main h2').forEach((el) => el.classList.add('lc-rise'));
  const io2 = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('lc-in'); io2.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
  $$('.lc-rise').forEach((el) => io2.observe(el));
}

/* ---------------- the next project, as a quiet invitation at the end */
if (P && PROJECTS[next]) {
  const N = PROJECTS[next];
  const end = document.createElement('section');
  end.className = 'lc-next';
  end.innerHTML = `<a href="${next}-case-study.html"><span class="lc-k"><span>${N.num}</span> · Next · ${N.field}</span><span class="lc-next-name">${N.name}</span><span class="lc-next-img" aria-hidden="true"><img src="${N.shots[0]}" alt="" loading="lazy" decoding="async"></span></a>
    <a class="lc-next-back" href="index.html#work" data-exit>Back to the field</a>`;
  ($('main') || document.body).append(end);
  $('[data-exit]', end).addEventListener('click', exit);
}
