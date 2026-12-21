/* One project's opening, shared by the homepage (where it grows out of the asteroid) and the case study (where it
   stays), so the two are the same composition and the hand-off between pages is seamless. Built only from each
   project's own screens and its own name, number and field, as listed on the homepage. */
export const PROJECTS = {"gifts-for-good": {"kind": "desk", "shots": ["assets/lunar/previews/gifts-for-good-1.webp", "assets/lunar/previews/gifts-for-good-2.webp"], "field": "Gifting platform", "num": "01", "name": "Gifts for Good", "i": 0}, "dek-noi": {"kind": "phones", "shots": ["assets/lunar/previews/dek-noi-1.webp", "assets/lunar/previews/dek-noi-2.webp", "assets/lunar/previews/dek-noi-3.webp"], "field": "Retail operations", "num": "02", "name": "Dek Noi Dashboard", "i": 1}, "riddara": {"kind": "desk", "shots": ["assets/lunar/previews/riddara-1.webp", "assets/lunar/previews/riddara-2.webp"], "field": "Electric vehicles", "num": "03", "name": "Riddara", "i": 2}, "mediary": {"kind": "devices", "shots": ["assets/lunar/previews/mediary-phone-1.webp", "assets/lunar/previews/mediary-phone-2.webp", "assets/lunar/previews/mediary-phone-3.webp"], "field": "Healthcare AI", "num": "04", "name": "Mediary", "i": 3}, "dek-noi-rewards": {"kind": "phones", "shots": ["assets/lunar/previews/dek-noi-rewards-1.webp", "assets/lunar/previews/dek-noi-rewards-2.webp", "assets/lunar/previews/dek-noi-rewards-3.webp"], "field": "Loyalty programme", "num": "05", "name": "Dek Noi Rewards", "i": 4}, "volindo": {"kind": "stack", "shots": ["assets/lunar/previews/volindo-1.webp", "assets/lunar/previews/volindo-2.webp"], "field": "Travel platform", "num": "06", "name": "Volindo", "i": 5}, "bankshift": {"kind": "phones", "shots": ["assets/lunar/previews/bankshift-1.webp", "assets/lunar/previews/bankshift-2.webp", "assets/lunar/previews/bankshift-3.webp"], "field": "Mobile banking", "num": "07", "name": "Bankshift", "i": 6}, "second-servings": {"kind": "phones", "shots": ["assets/lunar/previews/second-servings-1.webp", "assets/lunar/previews/second-servings-2.webp", "assets/lunar/previews/second-servings-3.webp"], "field": "Food-sharing app", "num": "08", "name": "Second Servings", "i": 7}, "captain": {"kind": "cover", "shots": ["assets/lunar/previews/captain-1.webp", "assets/lunar/previews/captain-2.webp"], "field": "Skincare commerce", "num": "09", "name": "Captain", "i": 8}, "kitchen-tune-up": {"kind": "resp", "shots": ["assets/lunar/previews/kitchen-tune-up-1.webp", "assets/lunar/previews/kitchen-tune-up-2.webp", "assets/lunar/previews/kitchen-tune-up-3.webp"], "field": "Responsive website", "num": "10", "name": "Kitchen Tune-Up", "i": 9}, "travelers": {"kind": "phones", "shots": ["assets/lunar/previews/travelers-1.webp", "assets/lunar/previews/travelers-2.webp", "assets/lunar/previews/travelers-3.webp"], "field": "Travel community app", "num": "11", "name": "Travelers", "i": 10}, "waste-connections": {"kind": "desk", "shots": ["assets/lunar/previews/waste-connections-1.webp", "assets/lunar/previews/waste-connections-2.webp"], "field": "Waste management", "num": "12", "name": "Waste Connections", "i": 11}};
export const ACC = {
  riddara: '#8fb573',
  'dek-noi': '#e8462b', 'dek-noi-rewards': '#f2b632', 'gifts-for-good': '#c9a46a', volindo: '#d4b25a', mediary: '#3fbfa4',
  bankshift: '#8fb3ff', 'second-servings': '#7fc46b', captain: '#e3a07c', 'kitchen-tune-up': '#e06a4a', travelers: '#5fa8e8', 'waste-connections': '#5fae7a',
};
export const slugOf = (href) => String(href).split('/').pop().replace('-case-study.html', '').replace(/[?#].*$/, '');
export function topHTML() {
  return `<a class="lc-mark" href="index.html">Lisandro Alvo</a>
  <a class="lc-exit" href="index.html#work" data-exit><span class="lc-exit-ring" aria-hidden="true"><svg viewBox="0 0 24 24" width="16" height="16"><path d="M19 12H6M11 7l-5 5 5 5" fill="none" stroke="currentColor" stroke-width="1.2"/></svg></span><span>Back to the field</span></a>
  <button class="lc-sound" type="button" aria-pressed="false" aria-label="Sound off"><i></i><i></i><i></i><i></i><i></i></button>`;
}
export function heroHTML(P) {
  const words = P.name.split(' ');
  return `<div class="lc-arrive-text">
      <p class="lc-k"><span>${P.num}</span> · ${P.field}</p>
      <p class="lc-name" aria-hidden="true">${words.map((w, i) => `<span class="lc-w" style="--d:${i}"><span>${w}</span></span>`).join(' ')}</p>
      <a class="lc-begin" href="#lc-read"><span class="lc-begin-line" aria-hidden="true"><i></i></span><span>Read the case study</span></a>
    </div>
    <div class="lc-stage" aria-hidden="true"><div class="lc-plate" data-kind="${P.kind}">${P.shots.map((s, i) => `<span class="lc-shot lc-shot-${i + 1}" style="--depth:${[.06, .14, .24][i] || .1}"><img src="${s}" alt="" decoding="async" fetchpriority="${i ? 'auto' : 'high'}"></span>`).join('')}</div></div>
    <div class="lc-horizon" aria-hidden="true"></div>`;
}
