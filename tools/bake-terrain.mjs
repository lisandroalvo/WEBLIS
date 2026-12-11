// Bake the plain for one composition: heights on the visitor-centred polar grid + soft sun visibility.
// Usage: node tools/bake-terrain.mjs <threshold|procession|eclipse>
import { writeFileSync } from 'node:fs';
import { makeTerrain, GRID, gridPoint } from '../assets/env/terrain.js';
import { COMPOSITIONS } from '../assets/env/compositions.js';

const name = process.argv[2] || 'threshold';
const C = COMPOSITIONS[name], site = C.site, T = makeTerrain(site);
const { rows, cols } = GRID;

console.time('heightmap');
// coarse map for shadow marching
const X0 = site.cam[0] - 4500, X1 = site.cam[0] + 4500, Z0 = site.cam[1] - 8500, Z1 = site.cam[1] + 700, M = 1400;
const HM = new Float32Array(M * M);
for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) HM[i + j * M] = T.h(X0 + (X1 - X0) * i / (M - 1), Z0 + (Z1 - Z0) * j / (M - 1));
const hm = (x, z) => {
  const u = (x - X0) / (X1 - X0) * (M - 1), v = (z - Z0) / (Z1 - Z0) * (M - 1);
  if (u < 0 || v < 0 || u >= M - 1 || v >= M - 1) return null;
  const i = u | 0, j = v | 0, fu = u - i, fv = v - j, k = i + j * M;
  return (HM[k] * (1 - fu) + HM[k + 1] * fu) * (1 - fv) + (HM[k + M] * (1 - fu) + HM[k + M + 1] * fu) * fv;
};
console.timeEnd('heightmap');

console.time('grid');
const H = new Float32Array(rows * cols), VIS = new Uint8Array(rows * cols);
const [sx, sy, sz] = C.sun, horiz = Math.hypot(sx, sz), tanE = sy / horiz, dx = sx / horiz, dz = sz / horiz;
let lo = 1e9, hi = -1e9;
for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
  const [x, z] = gridPoint(site, i, j); const y = T.h(x, z); H[i * cols + j] = y; lo = Math.min(lo, y); hi = Math.max(hi, y);
  // soft horizon test toward the sun
  let vis = 1, t = 1.5;
  for (let s = 0; s < 70 && t < 4000; s++) {
    const g = hm(x + dx * t, z + dz * t); if (g === null) break;
    const ry = y + .15 + t * tanE;
    vis = Math.min(vis, (ry - g) / (t * .035) + .5);
    if (vis <= 0) { vis = 0; break; }
    t *= 1.085; t += .5;
  }
  VIS[i * cols + j] = Math.round(255 * Math.max(0, Math.min(1, vis)));
}
console.timeEnd('grid');

const Q = new Uint16Array(rows * cols);
for (let k = 0; k < Q.length; k++) Q[k] = Math.round((H[k] - lo) / (hi - lo) * 65535);
const head = new Float32Array([rows, cols, lo, hi]);
const out = Buffer.concat([Buffer.from(head.buffer), Buffer.from(Q.buffer), Buffer.from(VIS.buffer)]);
writeFileSync(new URL(`../assets/env/terrain-${name}.bin`, import.meta.url), out);
console.log(name, { rows, cols, lo: lo.toFixed(1), hi: hi.toFixed(1), kb: (out.length / 1024) | 0, hS: T.hS.toFixed(2), hC: T.hC.toFixed(2) });
