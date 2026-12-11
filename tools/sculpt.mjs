// Offline sculpture generator: signed-distance form -> surface-nets mesh with baked occlusion.
// Usage: node tools/sculpt.mjs <a|b|c> [voxel]
// Output: assets/env/sculpt-<v>.bin  (header + uint16 positions + int8 normals + uint8 ao + uint32 indices)
import { writeFileSync } from 'node:fs';

const V = process.argv[2] || 'a';
const H = +(process.argv[3] || .3);

/* ---------- noise ---------- */
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const P = new Uint8Array(512); { const p = [...Array(256).keys()]; for (let i = 255; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) P[i] = p[i & 255]; }
const G = [[1,1,0],[-1,1,0],[1,-1,0],[-1,-1,0],[1,0,1],[-1,0,1],[1,0,-1],[-1,0,-1],[0,1,1],[0,-1,1],[0,1,-1],[0,-1,-1]];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z);
  x -= X; y -= Y; z -= Z; const xi = X & 255, yi = Y & 255, zi = Z & 255;
  const u = fade(x), v = fade(y), w = fade(z);
  const g = (h, a, b, c) => { const q = G[h % 12]; return q[0] * a + q[1] * b + q[2] * c; };
  const A = P[xi] + yi, AA = P[A] + zi, AB = P[A + 1] + zi, B = P[xi + 1] + yi, BA = P[B] + zi, BB = P[B + 1] + zi;
  const l = (a, b, t) => a + (b - a) * t;
  return l(l(l(g(P[AA], x, y, z), g(P[BA], x - 1, y, z), u), l(g(P[AB], x, y - 1, z), g(P[BB], x - 1, y - 1, z), u), v),
           l(l(g(P[AA + 1], x, y, z - 1), g(P[BA + 1], x - 1, y, z - 1), u), l(g(P[AB + 1], x, y - 1, z - 1), g(P[BB + 1], x - 1, y - 1, z - 1), u), v), w);
}
function fbm(x, y, z, o = 5) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * noise(x, y, z); x = x * 2.03 + 11.1; y = y * 2.03 + 3.7; z = z * 2.03 + 7.3; a *= .5; } return s; }
function ridged(x, y, z, o = 4) { let s = 0, a = .5; for (let i = 0; i < o; i++) { s += a * (1 - Math.abs(noise(x, y, z))); x = x * 2.1 + 5.2; y = y * 2.1 + 1.3; z = z * 2.1 + 9.9; a *= .5; } return s; }

/* ---------- sdf helpers ---------- */
const len3 = (x, y, z) => Math.sqrt(x * x + y * y + z * z);
function box(x, y, z, bx, by, bz, r = 0) {
  const qx = Math.abs(x) - bx + r, qy = Math.abs(y) - by + r, qz = Math.abs(z) - bz + r;
  return len3(Math.max(qx, 0), Math.max(qy, 0), Math.max(qz, 0)) + Math.min(Math.max(qx, Math.max(qy, qz)), 0) - r;
}
const smax = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * .25; };

/* chips: half-ball cuts on edges -> fractured facets */
function makeChips(n, place) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const c = place(i); if (!c) continue;
    let [nx, ny, nz] = c.n; const l = len3(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    out.push({ px: c.p[0], py: c.p[1], pz: c.p[2], nx, ny, nz, r: c.r, off: c.off ?? 0 });
  }
  return out;
}
function chipCut(d, x, y, z, chips) {
  for (const c of chips) {
    const dx = x - c.px, dy = y - c.py, dz = z - c.pz;
    const sp = Math.sqrt(dx * dx + dy * dy + dz * dz) - c.r; if (sp > 1.5) continue;
    const pl = -(dx * c.nx + dy * c.ny + dz * c.nz) + c.off; // inside chip where pl<0 (beyond the plane)
    d = Math.max(d, -Math.max(pl, sp));
  }
  return d;
}

/* ---------- the three forms ---------- */
let sdf, bb, label;

if (V === 'a') {
  // THRESHOLD: a tall carved stele with one precise circular void. Crafted inside, geological outside.
  label = 'threshold';
  const W = 19, T = 3.4, TOP = 58, AY = 33, AR = 12.5;
  const chips = makeChips(90, () => {
    const s = rnd();
    if (s < .45) { const x = (rnd() * 2 - 1) * W, sz = rnd() < .5 ? -1 : 1; return { p: [x, TOP - 1 + rnd() * 2, sz * T], n: [rnd() - .5, 1.2, sz * 1.1], r: 1.6 + rnd() * 4.5, off: .2 }; }
    if (s < .9) { const sx = rnd() < .5 ? -1 : 1, sz = rnd() < .5 ? -1 : 1, y = rnd() * TOP; const w = W - y * .045; return { p: [sx * w, y, sz * T], n: [sx * 1.1, rnd() - .5, sz], r: 1.4 + rnd() * 4, off: .15 }; }
    const sx = rnd() < .5 ? -1 : 1; return { p: [sx * (W - 2), TOP, (rnd() - .5) * 2], n: [sx, 1, rnd() - .5], r: 3 + rnd() * 3, off: .4 };
  });
  const crack = { x: 6.5, nx: .985, ny: .17 };
  sdf = (x, y, z) => {
    const w = W - y * .045;                                     // slight taper
    const top = TOP + 2.2 * fbm(x * .05, 0, z * .05, 3) - 1.5 * Math.max(0, x / W);   // weathered crown, lower on one side
    let d = box(x, y - top / 2 + 3, z, w, top / 2 + 3, T, .35);
    // aperture with a crisp 45° chamfer on both faces
    const rr = len3(x, y - AY, 0), ch = Math.max(0, Math.abs(z) - (T - .7));
    const hole = rr - (AR + ch);
    d = Math.max(d, -hole);
    // erosion grows away from the carved rim; strata reads horizontally
    const rim = rr - AR, m = Math.min(1, Math.max(0, (rim - 1.2) / 7));
    const ero = (1.1 * fbm(x * .07, y * .07, z * .07) + .38 * ridged(x * .32, y * .55, z * .32, 3) - .3) * m
              + .06 * fbm(x * .9, y * .9, z * .9, 2) * (.3 + m);
    const strata = .12 * m * Math.pow(Math.abs(Math.sin(y * 1.9 + 1.6 * fbm(x * .04, y * .04, 0, 2))), 6);
    d += ero + strata;
    // the outer silhouette weathers hardest: erosion concentrated within a few metres of the outline
    const edge = Math.min(w - Math.abs(x), top - y);
    const ew = Math.max(0, 1 - edge / 5);
    d += ew * ew * (1.6 * ridged(x * .16 + 3, y * .16, z * .16, 4) - .7 + .5 * fbm(x * .5, y * .5, z * .5, 3));
    d = chipCut(d, x, y, z, chips);
    // one vertical fracture from the crown, closing as it descends
    const cy = TOP - y; if (cy > -2 && cy < 24) { const lx = (x - crack.x) * crack.nx + (y - TOP) * crack.ny + .5 * fbm(y * .2, z * .2, 0, 2); d = Math.max(d, -(Math.abs(lx) - .22 * (1 - cy / 24))); }
    return d;
  };
  bb = [[-W - 3, -4, -T - 3], [W + 3, TOP + 6, T + 3]];
} else if (V === 'b') {
  // PROCESSION: a ring of fifteen dressed stone voussoirs, settled and slightly misaligned.
  label = 'voussoirs';
  const R = 21, N = 15, HR = 3.3, HZ = 2.7, CY = 18.5, GAP = .16;
  const segs = [...Array(N)].map(() => ({ dr: (rnd() - .5) * .35, dz: (rnd() - .5) * .45, rot: (rnd() - .5) * .025, tw: (rnd() - .5) * .04, e: rnd() }));
  const chips = makeChips(110, (i) => {
    const s = i % N, a = (s + .5 + (rnd() - .5) * .8) / N * Math.PI * 2, rr = R + (rnd() < .5 ? -1 : 1) * HR, sz = rnd() < .5 ? -1 : 1;
    return { p: [Math.cos(a) * rr, CY + Math.sin(a) * rr, sz * HZ], n: [Math.cos(a) * Math.sign(rr - R), Math.sin(a) * Math.sign(rr - R), sz], r: .8 + rnd() * 2.2, off: .12 };
  });
  sdf = (x, y, z) => {
    const py = y - CY, a = Math.atan2(py, x), r = Math.hypot(x, py);
    const step = Math.PI * 2 / N; let d = 1e9;
    const s0 = Math.round(a / step);
    for (let k = -1; k <= 1; k++) {
      const s = s0 + k, sg = segs[((s % N) + N) % N], ac = s * step + sg.rot;
      const ca = Math.cos(-ac), sa = Math.sin(-ac);
      const lx = x * ca - py * sa - sg.dr, ly = x * sa + py * ca, lz = z - sg.dz + ly * sg.tw;
      // wedge: tangential half-size grows with radius so joints are radial
      const half = Math.tan(step / 2) * lx - GAP;
      const db = Math.max(Math.abs(lx - R) - HR, Math.abs(lz) - HZ, Math.abs(ly) - half);
      d = Math.min(d, db + .08);
    }
    const e = .5 * fbm(x * .1, y * .1, z * .1) + .22 * ridged(x * .45, y * .45, z * .45, 3) - .14 + .05 * fbm(x, y, z, 2);
    d += e;
    return chipCut(d, x, y, z, chips);
  };
  bb = [[-R - HR - 2, CY - R - HR - 2, -HZ - 2.5], [R + HR + 2, CY + R + HR + 2, HZ + 2.5]];
} else {
  // STRATUM: an eroded geological ring, layered like sediment, worn through in places.
  label = 'stratum';
  const R = 21, CY = 19;
  sdf = (x, y, z) => {
    const py = y - CY, a = Math.atan2(py, x), r = Math.hypot(x, py);
    const thick = 4.6 + 1.6 * fbm(Math.cos(a) * 1.3, Math.sin(a) * 1.3, 2.2, 3) + .9 * Math.max(0, -Math.sin(a));
    const q = Math.hypot((r - R) * .95, z * 1.25) - thick;
    let d = q;
    d += 1.5 * fbm(x * .06, y * .06, z * .06, 4) + .5 * ridged(x * .25, y * .25, z * .25, 3) - .45;
    const band = Math.abs(((y + 2.2 * fbm(x * .03, 0, z * .03, 2)) / 1.35) % 1 - .5);
    d += .32 * Math.max(0, 1 - band / .09);
    d += .05 * fbm(x * 1.1, y * 1.1, z * 1.1, 2);
    return d;
  };
  bb = [[-R - 10, CY - R - 10, -10], [R + 10, CY + R + 10, 10]];
}

/* ---------- sample grid ---------- */
const [lo, hi] = bb;
const nx = Math.ceil((hi[0] - lo[0]) / H) + 1, ny = Math.ceil((hi[1] - lo[1]) / H) + 1, nz = Math.ceil((hi[2] - lo[2]) / H) + 1;
const F = new Float32Array(nx * ny * nz);
const id = (i, j, k) => i + nx * (j + ny * k);
console.time('sample');
for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
  const x = lo[0] + i * H, y = lo[1] + j * H, z = lo[2] + k * H;
  let d = sdf(x, y, z);
  if (y < 0) d = Math.max(d, -(y + .0));          // nothing under the ground plane matters; cap it
  if (i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1) d = Math.max(d, H);
  F[id(i, j, k)] = d;
}
console.timeEnd('sample');

/* ---------- surface nets ---------- */
const cell = new Int32Array((nx - 1) * (ny - 1) * (nz - 1)).fill(-1);
const cid = (i, j, k) => i + (nx - 1) * (j + (ny - 1) * k);
const pos = [], idx = [];
const CO = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]];
const ED = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
  const v = CO.map(([a, b, c]) => F[id(i + a, j + b, k + c)]);
  let m = 0; for (let q = 0; q < 8; q++) if (v[q] < 0) m |= 1 << q;
  if (m === 0 || m === 255) continue;
  let sx = 0, sy = 0, sz = 0, n = 0;
  for (const [a, b] of ED) {
    if ((v[a] < 0) === (v[b] < 0)) continue;
    const t = v[a] / (v[a] - v[b]), A = CO[a], B = CO[b];
    sx += A[0] + (B[0] - A[0]) * t; sy += A[1] + (B[1] - A[1]) * t; sz += A[2] + (B[2] - A[2]) * t; n++;
  }
  cell[cid(i, j, k)] = pos.length / 3;
  pos.push(lo[0] + (i + sx / n) * H, lo[1] + (j + sy / n) * H, lo[2] + (k + sz / n) * H);
}
function quad(a, b, c, d, flip) { if (a < 0 || b < 0 || c < 0 || d < 0) return; if (flip) idx.push(a, c, b, a, d, c); else idx.push(a, b, c, a, c, d); }
for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
  const s0 = F[id(i, j, k)] < 0;
  if (j > 0 && k > 0 && s0 !== (F[id(i + 1, j, k)] < 0)) quad(cell[cid(i, j - 1, k - 1)], cell[cid(i, j, k - 1)], cell[cid(i, j, k)], cell[cid(i, j - 1, k)], !s0);
  if (i > 0 && k > 0 && s0 !== (F[id(i, j + 1, k)] < 0)) quad(cell[cid(i - 1, j, k - 1)], cell[cid(i - 1, j, k)], cell[cid(i, j, k)], cell[cid(i, j, k - 1)], !s0);
  if (i > 0 && j > 0 && s0 !== (F[id(i, j, k + 1)] < 0)) quad(cell[cid(i - 1, j - 1, k)], cell[cid(i, j - 1, k)], cell[cid(i, j, k)], cell[cid(i - 1, j, k)], !s0);
}

/* ---------- normals (sdf gradient) + occlusion ---------- */
const nv = pos.length / 3, NRM = new Int8Array(nv * 4), AO = new Uint8Array(nv);
const e = H * .5;
console.time('shade');
for (let v = 0; v < nv; v++) {
  const x = pos[v * 3], y = pos[v * 3 + 1], z = pos[v * 3 + 2];
  let gx = sdf(x + e, y, z) - sdf(x - e, y, z), gy = sdf(x, y + e, z) - sdf(x, y - e, z), gz = sdf(x, y, z + e) - sdf(x, y, z - e);
  const l = len3(gx, gy, gz) || 1; gx /= l; gy /= l; gz /= l;
  NRM[v * 4] = Math.round(gx * 127); NRM[v * 4 + 1] = Math.round(gy * 127); NRM[v * 4 + 2] = Math.round(gz * 127);
  let occ = 0, w = 1;
  for (let s = 1; s <= 6; s++) { const h = s * .55; occ += w * Math.max(0, h - sdf(x + gx * h, y + gy * h, z + gz * h)) / h; w *= .72; }
  const ground = Math.min(1, .45 + .55 * Math.max(0, y) / 5);       // contact with the plain
  AO[v] = Math.round(255 * Math.max(0, Math.min(1, 1 - occ * .42)) * ground);
}
console.timeEnd('shade');

/* ---------- pack ---------- */
const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
for (let v = 0; v < nv; v++) for (let a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], pos[v * 3 + a]); mx[a] = Math.max(mx[a], pos[v * 3 + a]); }
const Q = new Uint16Array(nv * 3);
for (let v = 0; v < nv; v++) for (let a = 0; a < 3; a++) Q[v * 3 + a] = Math.round((pos[v * 3 + a] - mn[a]) / (mx[a] - mn[a]) * 65535);
const head = new Float32Array([nv, idx.length / 3, ...mn, ...mx]);
const I = new Uint32Array(idx);
const pad = (n) => (4 - (n % 4)) % 4;
const parts = [head, Q, new Uint8Array(pad(Q.byteLength)), NRM, AO, new Uint8Array(pad(AO.byteLength)), I];
const total = parts.reduce((s, p) => s + p.byteLength, 0), out = new Uint8Array(total);
let o = 0; for (const p of parts) { out.set(new Uint8Array(p.buffer, p.byteOffset, p.byteLength), o); o += p.byteLength; }
writeFileSync(new URL(`../assets/env/sculpt-${V}.bin`, import.meta.url), out);
console.log(label, { verts: nv, tris: idx.length / 3, grid: [nx, ny, nz], kb: (total / 1024) | 0, bounds: [mn.map((n) => +n.toFixed(1)), mx.map((n) => +n.toFixed(1))] });
