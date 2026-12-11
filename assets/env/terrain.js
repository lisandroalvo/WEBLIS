// Shared terrain definition: used offline (tools/bake-terrain.mjs) and in the browser (rock placement).
// Units are metres. The visitor stands near the origin looking toward -z.

const PERM = new Uint8Array(512);
{ let s = 1013; const r = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (r() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; }
  for (let i = 0; i < 512; i++) PERM[i] = p[i & 255]; }
const GR = [[1, 0], [-1, 0], [0, 1], [0, -1], [.7071, .7071], [-.7071, .7071], [.7071, -.7071], [-.7071, -.7071]];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export function noise(x, y) {
  const X = Math.floor(x), Y = Math.floor(y); x -= X; y -= Y;
  const xi = X & 255, yi = Y & 255, u = fade(x), v = fade(y);
  const g = (h, a, b) => { const q = GR[h & 7]; return q[0] * a + q[1] * b; };
  const aa = PERM[PERM[xi] + yi], ab = PERM[PERM[xi] + yi + 1], ba = PERM[PERM[xi + 1] + yi], bb = PERM[PERM[xi + 1] + yi + 1];
  const x1 = g(aa, x, y) + (g(ba, x - 1, y) - g(aa, x, y)) * u, x2 = g(ab, x, y - 1) + (g(bb, x - 1, y - 1) - g(ab, x, y - 1)) * u;
  return (x1 + (x2 - x1) * v) * 1.4;
}
export function fbm(x, y, o = 5) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y); const t = x; x = 1.6 * x - 1.2 * y + 3.1; y = 1.2 * t + 1.6 * y + 7.7; a *= .5; } return s; }
function ridged(x, y, o = 5) { let s = 0, a = .55, w = 1; for (let i = 0; i < o; i++) { let n = 1 - Math.abs(noise(x, y)); n *= n * w; w = Math.min(1, n * 2); s += a * n; const t = x; x = 1.7 * x - 1.1 * y + 5.3; y = 1.1 * t + 1.7 * y + 2.9; a *= .48; } return s; }
const hash = (i, j, k) => { let h = (i * 374761393 + j * 668265263 + k * 1442695041) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// a field of impact craters: bowl, raised rim, faint ejecta
function craters(x, z, S, prob, k) {
  const ci = Math.floor(x / S), cj = Math.floor(z / S); let h = 0;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    const i = ci + a, j = cj + b; if (hash(i, j, k) > prob) continue;
    const cx = (i + .2 + .6 * hash(i, j, k + 1)) * S, cz = (j + .2 + .6 * hash(i, j, k + 2)) * S;
    const r = S * (.12 + .3 * Math.pow(hash(i, j, k + 3), 1.6));
    const d = Math.hypot(x - cx, z - cz) / r; if (d > 2.6) continue;
    const age = .45 + .55 * hash(i, j, k + 4);                           // older craters are softer
    const bowl = d < 1 ? (d * d - 1) * .22 : 0;
    const rim = .07 * Math.exp(-((d - 1) * (d - 1)) / (.05 + .08 * (1 - age)));
    const ejecta = d > 1 ? .012 * Math.exp(-(d - 1) * 2.2) : 0;
    h += r * (bowl + rim + ejecta) * age;
  }
  return h;
}

/**
 * @param {object} site  { cam:[x,z], sculpt:[x,z], plinth: radius }
 */
export function makeTerrain(site) {
  const [cx, cz] = site.cam, [sx, sz] = site.sculpt, PL = site.plinth || 34;
  function macro(x, z) {
    let h = 26 * fbm(x / 1100 + 3, z / 1100 - 2, 4) + 7 * fbm(x / 260, z / 260, 4);
    h += craters(x, z, 520, .55, 11) + craters(x, z, 170, .5, 23);
    // distant highlands: a broken range at the horizon, and a nearer massif off to one side
    const dc = Math.hypot(x - cx, z - cz);
    h += 300 * Math.pow(ridged(x / 2300 + 9, z / 2300 + 4, 6), 2.6) * sm(2200, 6500, dc);
    h += 120 * Math.pow(Math.max(0, ridged(x / 1100 - 3, z / 1100 + 8, 5) - .3), 1.6) * sm(1400, 3200, dc);
    return h;
  }
  function fine(x, z) {
    const dc = Math.hypot(x - cx, z - cz);
    const f = sm(1100, 300, dc), ff = sm(260, 60, dc);                   // detail only where it can be seen
    return f * (craters(x, z, 52, .6, 37) + craters(x, z, 26, .45, 53) + 1.6 * fbm(x / 55, z / 55, 3)) + ff * (craters(x, z, 11, .55, 41) + craters(x, z, 4.5, .4, 61) + .3 * fbm(x / 9, z / 9, 3));
  }
  const base = (x, z) => macro(x, z) + fine(x, z);
  const hS = macro(sx, sz) + .3, hC = macro(cx, cz);
  function h(x, z) {
    let y = base(x, z);
    // the sculpture sits on a slightly levelled shelf; the visitor stands on a low, gentle rise
    const ds = Math.hypot(x - sx, z - sz), ws = sm(PL * 1.9, PL * .7, ds);
    y += (hS + .25 * fine(x, z) - y) * ws;
    const dcam = Math.hypot(x - cx, z - cz), wc = sm(60, 6, dcam);
    y += (hC + 1.2 + .5 * fine(x, z) - y) * wc * .8;
    return y;
  }
  return { h, macro, hS, hC };
}

/* polar grid around the visitor: screen-uniform density */
export const GRID = { rows: 640, cols: 560, r0: 1.4, r1: 9000, span: 1.55 };
export function gridPoint(site, i, j, g = GRID) {
  const r = g.r0 * Math.pow(g.r1 / g.r0, i / (g.rows - 1));
  const a = site.heading + (j / (g.cols - 1) - .5) * 2 * g.span;
  return [site.cam[0] + Math.sin(a) * r, site.cam[1] - Math.cos(a) * r];
}
