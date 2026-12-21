// Bake the eleven project asteroids: one radius per icosphere vertex (level 6) plus baked cavity occlusion.
// Each body has its own geology: faceted shards, a contact binary, a spinning top, a rubble pile...
// Usage: node tools/asteroids.mjs  ->  assets/env/asteroids.bin
import { writeFileSync } from 'node:fs';
import { icosphere, vertsAt } from '../assets/env/icosphere.js';

const LEVEL = 6;
const { P, faces } = icosphere(LEVEL);
const NV = vertsAt(LEVEL), F = faces[LEVEL];

/* ---- noise ---- */
let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const perm = new Uint8Array(512); { const p = [...Array(256).keys()]; let s = 99; for (let i = 255; i > 0; i--) { s = (s * 16807) % 2147483647; const j = s % (i + 1); [p[i], p[j]] = [p[j], p[i]]; } for (let i = 0; i < 512; i++) perm[i] = p[i & 255]; }
const G = [[1, 1, 0], [-1, 1, 0], [1, -1, 0], [-1, -1, 0], [1, 0, 1], [-1, 0, 1], [1, 0, -1], [-1, 0, -1], [0, 1, 1], [0, -1, 1], [0, 1, -1], [0, -1, -1]];
const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);
function noise(x, y, z) {
  const X = Math.floor(x), Y = Math.floor(y), Z = Math.floor(z); x -= X; y -= Y; z -= Z;
  const xi = X & 255, yi = Y & 255, zi = Z & 255, u = fade(x), v = fade(y), w = fade(z);
  const g = (i, j, k, dx, dy, dz) => { const h = G[perm[i + perm[j + perm[k]]] % 12]; return h[0] * dx + h[1] * dy + h[2] * dz; };
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(g(xi, yi, zi, x, y, z), g(xi + 1, yi, zi, x - 1, y, z), u), L(g(xi, yi + 1, zi, x, y - 1, z), g(xi + 1, yi + 1, zi, x - 1, y - 1, z), u), v),
    L(L(g(xi, yi, zi + 1, x, y, z - 1), g(xi + 1, yi, zi + 1, x - 1, y, z - 1), u), L(g(xi, yi + 1, zi + 1, x, y - 1, z - 1), g(xi + 1, yi + 1, zi + 1, x - 1, y - 1, z - 1), u), v), w);
}
const fbm = (x, y, z, o = 5) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { s += a * noise(x * f + i * 7.1, y * f - i * 3.3, z * f + i * 1.7); f *= 2.03; a *= .5; } return s; };
const ridged = (x, y, z, o = 4) => { let s = 0, a = .5, f = 1; for (let i = 0; i < o; i++) { const n = 1 - Math.abs(noise(x * f + 11 + i, y * f, z * f - 5)); s += a * n * n; f *= 2.1; a *= .5; } return s; };

/* ---- shape primitives: each returns a signed distance in unit space ---- */
const len = (x, y, z) => Math.hypot(x, y, z);
const ellipsoid = (c, r) => (x, y, z) => { const qx = (x - c[0]) / r[0], qy = (y - c[1]) / r[1], qz = (z - c[2]) / r[2]; return (len(qx, qy, qz) - 1) * Math.min(...r); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
const union = (list, k) => (x, y, z) => list.reduce((d, f) => smin(d, f(x, y, z), k), 1e9);

/* surface distance along a direction, marching in from outside */
function radial(sdf, dx, dy, dz, R = 2.2) {
  let t = R;
  for (let i = 0; i < 160; i++) {
    const d = sdf(dx * t, dy * t, dz * t);
    if (d < 1e-4) {
      let lo = t, hi = t + Math.max(.02, d < 0 ? -d * 2 + .01 : .01);       // refine
      for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (sdf(dx * m, dy * m, dz * m) < 0) lo = m; else hi = m; }
      return lo;
    }
    t -= Math.max(d * .7, 1e-3);
    if (t < .02) return .02;
  }
  return t;
}

/* ---- the eleven bodies ---- */
const randDir = () => { const z = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - z * z); return [s * Math.cos(a), z, s * Math.sin(a)]; };
const planes = (n, lo, hi, bias = [1, 1, 1]) => Array.from({ length: n }, () => { const d = randDir(); return [d[0] * bias[0], d[1] * bias[1], d[2] * bias[2], lo + rnd() * (hi - lo)]; }).map(([x, y, z, o]) => { const l = len(x, y, z); return [x / l, y / l, z / l, o]; });

const BODIES = [
  { name: 'shard', seed: 11, sdf: ellipsoid([0, 0, 0], [1, .5, .78]), cuts: planes(9, .4, .72, [1, 1.6, 1]), craters: [34, .04, .22, .2], bumps: 0, fbm: .028, fq: 2.2, ridge: .04 },
  { name: 'moonlet', seed: 23, sdf: ellipsoid([0, 0, 0], [1, .84, .88]), cuts: planes(3, .82, .9), craters: [70, .03, .3, .22], bumps: 10, fbm: .03, fq: 2.6, ridge: .015 },
  { name: 'cratered', seed: 37, sdf: ellipsoid([0, 0, 0], [1, .9, .84]), craters: [140, .03, .46, .24], bumps: 14, fbm: .02, fq: 2.4, ridge: .015 },
  { name: 'peanut', seed: 41, sdf: union([ellipsoid([-.5, 0, 0], [.56, .46, .5]), ellipsoid([.52, .03, .02], [.48, .42, .44])], .3), craters: [60, .03, .2, .2], bumps: 20, fbm: .022, fq: 2.8, ridge: .02 },
  { name: 'great-crater', seed: 53, sdf: ellipsoid([0, 0, 0], [1, .88, .8]), big: [[.2, .9, .35], .85, .3], craters: [80, .03, .28, .22], bumps: 8, fbm: .018, fq: 2, ridge: .012 },
  { name: 'spinning-top', seed: 67, facets: 12, top: [1, .74], craters: [46, .04, .22, .18], bumps: 70, fbm: .015, fq: 3, ridge: .01 },
  { name: 'rubble', seed: 79, rubble: 8, craters: [24, .04, .16, .16], bumps: 120, fbm: .02, fq: 3.2, ridge: .015 },
  { name: 'cigar', seed: 83, sdf: (x, y, z) => ellipsoid([0, 0, 0], [1, .34, .38])(x, y - .16 * (x * x - .4), z), cuts: planes(4, .3, .36, [.3, 1, 1]), craters: [40, .03, .14, .2], bumps: 6, fbm: .02, fq: 2.6, ridge: .03 },
  { name: 'block', seed: 97, facets: 4, sdf: ellipsoid([0, 0, 0], [1, .8, .86]), cuts: [[1, 0, 0, .68], [-1, 0, 0, .66], [0, 1, 0, .54], [0, -1, 0, .56], [0, 0, 1, .6], [0, 0, -1, .58], ...planes(6, .74, .82)], craters: [30, .04, .18, .18], bumps: 16, fbm: .045, fq: 2.2, ridge: .045 },
  { name: 'binary', seed: 101, sdf: union([ellipsoid([-.48, 0, 0], [.6, .3, .5]), ellipsoid([.55, .02, .04], [.46, .27, .4])], .16), craters: [36, .03, .16, .18], bumps: 12, fbm: .02, fq: 2.6, ridge: .015 },
  // Riddara: a slab split along clean planes, low and long. Last in the file, so the ten before it never change
  { name: 'slab', seed: 113, facets: 5, sdf: ellipsoid([0, 0, 0], [1, .62, .72]), cuts: [[0, 1, 0, .42], [0, -1, 0, .46], [.5, .8, .2, .5], ...planes(5, .56, .74, [1, .7, 1])], craters: [38, .04, .2, .18], bumps: 8, fbm: .022, fq: 2.4, ridge: .03 },
  // Waste Connections: a squat, rounded lump, pitted all over. After the slab, so every body before it stays as it was
  { name: 'lump', seed: 127, sdf: union([ellipsoid([0, 0, 0], [1, .8, .86]), ellipsoid([.34, .34, .1], [.52, .44, .48])], .34), craters: [96, .03, .24, .2], bumps: 26, fbm: .026, fq: 2.6, ridge: .02 },
];

function bake(B) {
  seed = B.seed * 7919;
  // base form
  let sdf = B.sdf;
  if (B.top) { const [a, b] = B.top; sdf = (x, y, z) => { const rr = len(x, 0, z); return (Math.abs(y) / b + rr / a - 1) * Math.min(a, b) * .62 - .02 + .035 * Math.exp(-Math.pow(y / .06, 2)) * -1; }; }
  if (B.rubble) {
    const L = Array.from({ length: B.rubble }, (_, i) => { const d = randDir(), r = .5 + rnd() * .2; return ellipsoid([d[0] * .38 * (i ? 1 : 0), d[1] * .3 * (i ? 1 : 0), d[2] * .38 * (i ? 1 : 0)], [r * (1 + rnd() * .3), r * (.8 + rnd() * .3), r * (.9 + rnd() * .3)]); });
    sdf = union(L, .14);
  }
  const R = new Float32Array(NV);
  for (let v = 0; v < NV; v++) R[v] = radial(sdf, P[v * 3], P[v * 3 + 1], P[v * 3 + 2]);
  // flat fracture faces
  // every body is fractured: flat faces where it was broken from something larger
  const cuts = [...(B.cuts || []), ...planes(B.facets ?? 8, .66, .88)];
  for (let v = 0; v < NV; v++) for (const [nx, ny, nz, o] of cuts) {
    const dn = P[v * 3] * nx + P[v * 3 + 1] * ny + P[v * 3 + 2] * nz;
    if (dn > .05) { const t = o / dn; if (t < R[v]) R[v] = R[v] + (t - R[v]) * .96; }
  }
  // craters and boulders on the surface
  const surf = (d) => { const i = nearest(d); return R[i]; };
  const C = [];
  const [nC, rMin, rMax, depth] = B.craters;
  for (let i = 0; i < nC; i++) { const d = randDir(); C.push({ d, rho: rMin * Math.pow(rMax / rMin, Math.pow(rnd(), 2.6)), depth: depth * (.7 + rnd() * .5) }); }
  if (B.big) { const [d, rho, dp] = B.big, l = len(...d); C.push({ d: d.map((c) => c / l), rho, depth: dp }); }
  const bumps = Array.from({ length: B.bumps || 0 }, () => ({ d: randDir(), rho: .024 + Math.pow(rnd(), 3) * .04 }));
  for (const c of [...C, ...bumps]) { const cr = surf(c.d); c.p = c.d.map((k) => k * cr); }
  const out = new Float32Array(NV);
  for (let v = 0; v < NV; v++) {
    const dx = P[v * 3], dy = P[v * 3 + 1], dz = P[v * 3 + 2], r = R[v];
    let h = 0;
    for (const c of C) {
      const [cx, cy, cz] = c.p;
      const q = len(dx * r - cx, dy * r - cy, dz * r - cz) / c.rho;
      if (q > 2.6) continue;
      // bowl, raised rim, and a soft ejecta skirt
      const bowl = q < 1 ? (q * q - 1) * c.depth * c.rho : 0;
      const rim = .22 * c.depth * c.rho * Math.exp(-Math.pow((q - 1) / .28, 2));
      const skirt = q > 1 ? .05 * c.depth * c.rho * Math.exp(-(q - 1) * 1.8) : 0;
      h += Math.max(bowl, -c.depth * c.rho) + rim + skirt;
    }
    for (const b of bumps) {
      const q = len(dx * r - b.p[0], dy * r - b.p[1], dz * r - b.p[2]) / b.rho;
      if (q < 1) h += b.rho * .55 * Math.pow(1 - q * q, .8);
    }
    const x = dx * r * B.fq, y = dy * r * B.fq, z = dz * r * B.fq;
    h += (fbm(x, y, z) - .02) * B.fbm * 2 + (ridged(x * 1.7, y * 1.7, z * 1.7) - .35) * B.ridge;
    out[v] = Math.max(.05, r + h);
  }
  return out;
}

// nearest icosphere vertex to a direction (level-4 search is plenty for crater centres)
const COARSE = vertsAt(4);
function nearest(d) {
  let best = 0, bd = -2;
  for (let v = 0; v < COARSE; v++) { const k = P[v * 3] * d[0] + P[v * 3 + 1] * d[1] + P[v * 3 + 2] * d[2]; if (k > bd) { bd = k; best = v; } }
  return best;
}

/* cavity occlusion: how far each vertex sits below its smoothed neighbourhood, at two scales */
const ADJ = (() => {
  const s = Array.from({ length: NV }, () => new Set());
  for (let f = 0; f < F.length; f += 3) { const a = F[f], b = F[f + 1], c = F[f + 2]; s[a].add(b).add(c); s[b].add(a).add(c); s[c].add(a).add(b); }
  return s.map((x) => Uint32Array.from(x));
})();
function smooth(R, it) {
  let a = Float32Array.from(R), b = new Float32Array(NV);
  for (let k = 0; k < it; k++) { for (let v = 0; v < NV; v++) { let s = 0; const n = ADJ[v]; for (let j = 0; j < n.length; j++) s += a[n[j]]; b[v] = a[v] * .3 + .7 * s / n.length; } [a, b] = [b, a]; }
  return a;
}
function cavity(R) {
  const s1 = smooth(R, 6), s2 = smooth(R, 40);
  const A = new Uint8Array(NV);
  for (let v = 0; v < NV; v++) {
    const c = Math.max(0, s1[v] - R[v]) * 26 + Math.max(0, s2[v] - R[v]) * 6;
    A[v] = Math.round(255 * Math.max(.18, Math.min(1, 1 - c)));
  }
  return A;
}

console.time('asteroids');
const parts = [], head = new Float32Array(2 + BODIES.length * 2);
head[0] = BODIES.length; head[1] = NV;
BODIES.forEach((B, i) => {
  const R = bake(B), A = cavity(R);
  let lo = 1e9, hi = -1e9; for (const r of R) { lo = Math.min(lo, r); hi = Math.max(hi, r); }
  head[2 + i * 2] = lo; head[3 + i * 2] = hi;
  const Q = new Uint16Array(NV); for (let v = 0; v < NV; v++) Q[v] = Math.round((R[v] - lo) / (hi - lo) * 65535);
  parts.push(Buffer.from(Q.buffer), Buffer.from(A.buffer));
  console.log(B.name, lo.toFixed(3), hi.toFixed(3));
});
const out = Buffer.concat([Buffer.from(head.buffer), ...parts]);
writeFileSync(new URL('../assets/env/asteroids.bin', import.meta.url), out);
console.timeEnd('asteroids');
console.log('kb', (out.length / 1024) | 0);
