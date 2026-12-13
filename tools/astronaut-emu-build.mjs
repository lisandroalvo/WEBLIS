/* Step 2 of 2 (see astronaut-emu-decode.mjs): builds assets/env/astronaut/emu.bin from the decoded EMU.
   dedupe -> drop SAFER, opaque visor and helmet interior -> simplify the lamps -> face +z, feet at 0 -> fit visor sphere
   -> bake ambient occlusion -> pack. Format: Float32 header [nv, ni, min xyz, max xyz, helmet centre xyz, visor radius, 0 x4];
   Uint16 positions (nv*3, quantised to the box, padded to 4); Int8 normal xyz + material kind (nv*4); Uint8 occlusion (padded to 4);
   Uint16 decal uvs (nv*2); Uint32 indices. */
import fs from 'node:fs';
const [D, OUT] = process.argv.slice(2);
const parts = JSON.parse(fs.readFileSync(D + '/emu-parts.json'));
const bb = fs.readFileSync(D + '/emu-parts.bin'); const ab = bb.buffer.slice(bb.byteOffset, bb.byteOffset + bb.byteLength);
const arr = (k) => { const p = parts[k]; return {
  P: new Float32Array(ab, p.off, p.nv * 3), N: new Float32Array(ab, p.off + p.nv * 12, p.nv * 3),
  I: new Uint32Array(ab, p.off + p.nv * 24, p.nf * 3), UV: new Float32Array(ab, p.off + p.nv * 24 + p.nf * 12, p.nv * 2) }; };
const A = parts.map((p, k) => arr(k));

// what each source material becomes
const KIND = { cloth: 0, hard: 1, red: 2, hose: 3, inner: 4, housing: 5, lens: 6, reflector: 7, dcmlabel: 8, flag: 9, glove: 10 };
const kindOf = { 0: 'cloth', 2: 'cloth', 10: 'cloth', 19: 'cloth', 20: 'cloth', 12: 'hard', 14: 'hard', 1: 'hard', 7: 'hard', 9: 'red', 15: 'hose',
  22: 'inner', 16: 'housing', 23: 'housing', 17: 'lens', 24: 'lens', 18: 'reflector', 11: 'dcmlabel', 21: 'flag' };
const DROP_PART = new Set([3, 4, 5, 6, 8, 13]);           // SAFER pieces and the opaque gold visor

// 1. dedupe (textured first)
const order = parts.map((p, i) => i).sort((a, b) => (parts[b].tex - parts[a].tex) || a - b);
const seen = new Set(); let tris = [];
const q = (P, i) => `${Math.round(P[i*3]*100000)},${Math.round(P[i*3+1]*100000)},${Math.round(P[i*3+2]*100000)}`;   // exact copies only (0.01 mm)
for (const k of order) { const { P, I } = A[k]; for (let f = 0; f < parts[k].nf; f++) { const a = I[f*3], b = I[f*3+1], c = I[f*3+2];
  const key = [q(P,a), q(P,b), q(P,c)].sort().join('|'); if (seen.has(key)) continue; seen.add(key); tris.push([k, a, b, c]); } }

// 2. connected pieces
const comp = (list) => { const id = new Map(), par = []; const find = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  const vid = (k, i) => { const P = A[k].P; const key = `${Math.round(P[i*3]*5000)},${Math.round(P[i*3+1]*5000)},${Math.round(P[i*3+2]*5000)}`; let v = id.get(key); if (v === undefined) { v = par.length; par.push(v); id.set(key, v); } return v; };
  const tv = list.map(([k, a, b, c]) => [vid(k, a), vid(k, b), vid(k, c)]);
  for (const [a, b, c] of tv) { const ra = find(a); par[find(b)] = ra; par[find(c)] = ra; }
  const ids = new Map(); return tv.map(([a]) => { const r = find(a); if (!ids.has(r)) ids.set(r, ids.size); return ids.get(r); }); };
const cid = comp(tris);
// SAFER towers, hand controllers and their arms, struts and tanks: matched by their bounds (source space, metres)
const DROP_BOX = [[-0.57,0.477,0.057,-0.293,1.934,0.715], [-0.342,0.983,-0.484,-0.149,1.256,-0.143], [-0.486,0.83,0.146,0.299,1.934,0.802],
  [0.13,0.477,0.243,0.407,1.934,0.901], [0.359,0.983,-0.298,0.549,1.256,0.043], [0.26,1.05,-0.058,0.47,1.368,0.448], [-0.441,1.05,-0.245,-0.231,1.368,0.261],
  [0.303,0.586,0.431,0.371,0.603,0.628], [0.026,0.832,0.704,0.25,1.699,0.929], [-0.554,0.832,0.549,-0.338,1.699,0.773], [-0.465,0.807,0.537,0.157,1.893,0.923]];
const cb = new Map(); tris.forEach(([k, a, b, c], i) => { let B = cb.get(cid[i]); if (!B) cb.set(cid[i], B = [1e9,1e9,1e9,-1e9,-1e9,-1e9]); const P = A[k].P;
  for (const v of [a, b, c]) for (let d = 0; d < 3; d++) { B[d] = Math.min(B[d], P[v*3+d]); B[d+3] = Math.max(B[d+3], P[v*3+d]); } });
const dropC = new Set(), hit = new Set();
for (const [c, B] of cb) DROP_BOX.forEach((X, j) => { if (X.every((x, d) => Math.abs(x - B[d]) < .012)) { dropC.add(c); hit.add(j); } });
console.log('SAFER boxes matched', hit.size, 'of', DROP_BOX.length, 'pieces dropped', dropC.size);
// the gloves: two pieces of their own, given their own material
const GLOVE_BOX = [[-0.456,1.134,-0.353,-0.197,1.344,-0.086], [0.388,1.134,-0.163,0.548,1.344,0.138]];
const gloveC = new Set(); for (const [c, B] of cb) if (GLOVE_BOX.some((X) => X.every((x, d) => Math.abs(x - B[d]) < .015))) gloveC.add(c);
console.log('glove pieces', gloveC.size);
const isGlove = new Set(); tris.forEach((t, i) => { if (gloveC.has(cid[i])) isGlove.add(t); });
tris = tris.filter((t, i) => !dropC.has(cid[i]) && !DROP_PART.has(t[0]));

// 3. fit the visor sphere to the original gold visor surface (part 13)
{ /* least squares sphere: |p|^2 = 2c.p + (r^2 - |c|^2) */ }
const fitSphere = (pts) => { // normal equations for [cx, cy, cz, d]
  const M = Array.from({ length: 4 }, () => new Float64Array(4)), v = new Float64Array(4);
  for (const [x, y, z] of pts) { const row = [2*x, 2*y, 2*z, 1], rhs = x*x + y*y + z*z; for (let i = 0; i < 4; i++) { v[i] += row[i] * rhs; for (let j = 0; j < 4; j++) M[i][j] += row[i] * row[j]; } }
  for (let i = 0; i < 4; i++) { let p = i; for (let r = i + 1; r < 4; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r; [M[i], M[p]] = [M[p], M[i]]; [v[i], v[p]] = [v[p], v[i]];
    for (let r = 0; r < 4; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let j = 0; j < 4; j++) M[r][j] -= f * M[i][j]; v[r] -= f * v[i]; } }
  const c = [v[0] / M[0][0], v[1] / M[1][1], v[2] / M[2][2]], d = v[3] / M[3][3]; return { c, r: Math.sqrt(d + c[0]**2 + c[1]**2 + c[2]**2) }; };
const vp = []; { const P = A[13].P; for (let i = 0; i < parts[13].nv; i++) vp.push([P[i*3], P[i*3+1], P[i*3+2]]); }
const vs = fitSphere(vp);
// the visor's angular extent around its centre, facing -z in source space
let ax = [1e9, -1e9], ay = [1e9, -1e9];
for (const [x, y, z] of vp) { const dx = x - vs.c[0], dy = y - vs.c[1], dz = z - vs.c[2]; const a = Math.atan2(dx, -dz), e = Math.asin(Math.max(-1, Math.min(1, dy / vs.r)));
  if (-dz > 0) { ax = [Math.min(ax[0], a), Math.max(ax[1], a)]; ay = [Math.min(ay[0], e), Math.max(ay[1], e)]; } }

// 4. nothing inside the helmet: no head, no interior clutter behind the glass
const inside = (P, i) => { const dx = P[i*3] - vs.c[0], dy = P[i*3+1] - vs.c[1], dz = P[i*3+2] - vs.c[2]; return dx*dx + dy*dy + dz*dz < (vs.r * .8) ** 2; };
tris = tris.filter(([k, a, b, c]) => !(inside(A[k].P, a) && inside(A[k].P, b) && inside(A[k].P, c)));

// 5. build one vertex list, per source part (normals and uvs stay split where the model splits them)
const vmap = new Map(); const Vp = [], Vn = [], Vk = [], Vuv = []; const IDX = [];
const kindIdx = (k) => KIND[kindOf[k] || 'cloth'];
for (const t of tris) { const [k, a, b, c] = t; const gl = isGlove.has(t);
  for (const i of [a, b, c]) { const key = k * 1e7 + i + (gl ? .5 : 0); let v = vmap.get(key);
  if (v === undefined) { v = Vk.length; vmap.set(key, v); const { P, N, UV } = A[k];
    // a vertex with no usable normal gets one pointing up, rather than shading NaN
    const nl = Math.hypot(N[i*3], N[i*3+1], N[i*3+2]);
    if (nl < .05) Vn.push(0, 1, 0); else Vn.push(N[i*3], N[i*3+1], N[i*3+2]);
    Vp.push(P[i*3], P[i*3+1], P[i*3+2]); Vk.push(gl ? KIND.glove : kindIdx(k)); Vuv.push(UV[i*2], UV[i*2+1]); }
  IDX.push(v); } }

// 6. simplify the helmet lamps (vertex clustering, 2 mm) - they carry half the model's triangles in a few centimetres
{ const isLamp = (v) => [KIND.housing, KIND.lens, KIND.reflector].includes(Vk[v]);
  const cell = .002, rep = new Map(), remap = new Int32Array(Vk.length).fill(-1);
  for (let v = 0; v < Vk.length; v++) { if (!isLamp(v)) { remap[v] = v; continue; }
    const key = `${Vk[v]}:${Math.round(Vp[v*3]/cell)},${Math.round(Vp[v*3+1]/cell)},${Math.round(Vp[v*3+2]/cell)}`;
    const r = rep.get(key); if (r === undefined) { rep.set(key, v); remap[v] = v; } else { remap[v] = r; Vn[r*3] += Vn[v*3]; Vn[r*3+1] += Vn[v*3+1]; Vn[r*3+2] += Vn[v*3+2]; } }
  const out = []; for (let t = 0; t < IDX.length; t += 3) { const a = remap[IDX[t]], b = remap[IDX[t+1]], c = remap[IDX[t+2]]; if (a === b || b === c || a === c) continue; out.push(a, b, c); }
  IDX.length = 0; for (const x of out) IDX.push(x); }

// compact
const used = new Int32Array(Vk.length).fill(-1); let nv = 0; for (const v of IDX) if (used[v] < 0) used[v] = nv++;
let P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), K = new Uint8Array(nv), UV = new Float32Array(nv * 2);
for (let v = 0; v < Vk.length; v++) { const u = used[v]; if (u < 0) continue;
  // 7. face +z like the rest of the scene (180 deg about y), feet at y = 0, centred on the torso
  P[u*3] = -Vp[v*3]; P[u*3+1] = Vp[v*3+1]; P[u*3+2] = -Vp[v*3+2];
  const l = Math.hypot(Vn[v*3], Vn[v*3+1], Vn[v*3+2]) || 1; N[u*3] = -Vn[v*3] / l; N[u*3+1] = Vn[v*3+1] / l; N[u*3+2] = -Vn[v*3+2] / l;
  K[u] = Vk[v]; UV[u*2] = Vuv[v*2]; UV[u*2+1] = Vuv[v*2+1]; }
const I = Uint32Array.from(IDX, (v) => used[v]);
let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (let i = 0; i < nv; i++) for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], P[i*3+d]); hi[d] = Math.max(hi[d], P[i*3+d]); }
const off = [-(-vs.c[0]), -lo[1], 0];                     // centre x on the helmet, feet on 0
off[2] = -(-vs.c[2]) + .03;                                // helmet centre at z .03, as the Z-2's was
for (let i = 0; i < nv; i++) { P[i*3] += off[0]; P[i*3+1] += off[1]; P[i*3+2] += off[2]; }
const helmet = [-vs.c[0] + off[0], vs.c[1] + off[1], -vs.c[2] + off[2]];
lo = [1e9, 1e9, 1e9]; hi = [-1e9, -1e9, -1e9];
for (let i = 0; i < nv; i++) for (let d = 0; d < 3; d++) { lo[d] = Math.min(lo[d], P[i*3+d]); hi[d] = Math.max(hi[d], P[i*3+d]); }

// 8. ambient occlusion: voxelise the surface (4 mm), march 48 rays per vertex over the hemisphere, up to 30 cm
const VX = .004, gx = Math.ceil((hi[0] - lo[0]) / VX) + 2, gy = Math.ceil((hi[1] - lo[1]) / VX) + 2, gz = Math.ceil((hi[2] - lo[2]) / VX) + 2;
const G = new Uint8Array(gx * gy * gz); const gi = (x, y, z) => { const i = Math.floor((x - lo[0]) / VX) + 1, j = Math.floor((y - lo[1]) / VX) + 1, k = Math.floor((z - lo[2]) / VX) + 1;
  return (i < 0 || j < 0 || k < 0 || i >= gx || j >= gy || k >= gz) ? -1 : (k * gy + j) * gx + i; };
for (let t = 0; t < I.length; t += 3) { const a = I[t]*3, b = I[t+1]*3, c = I[t+2]*3;
  const e = Math.max(Math.hypot(P[b]-P[a], P[b+1]-P[a+1], P[b+2]-P[a+2]), Math.hypot(P[c]-P[a], P[c+1]-P[a+1], P[c+2]-P[a+2]), Math.hypot(P[c]-P[b], P[c+1]-P[b+1], P[c+2]-P[b+2]));
  const n = Math.max(1, Math.ceil(e / (VX * .5)));
  for (let u = 0; u <= n; u++) for (let w = 0; w <= n - u; w++) { const s = u / n, r = w / n, o = 1 - s - r;
    const g = gi(P[a]*o + P[b]*s + P[c]*r, P[a+1]*o + P[b+1]*s + P[c+1]*r, P[a+2]*o + P[b+2]*s + P[c+2]*r); if (g >= 0) G[g] = 1; } }
const RAYS = 48, dirs = []; for (let i = 0; i < RAYS; i++) { const z = 1 - (i + .5) / RAYS, r = Math.sqrt(1 - z * z), a = i * 2.39996; dirs.push([Math.cos(a) * r, Math.sin(a) * r, z]); }
let AO = new Uint8Array(nv);
for (let v = 0; v < nv; v++) { const n = [N[v*3], N[v*3+1], N[v*3+2]];
  const t1 = Math.abs(n[0]) < .9 ? [0, -n[2], n[1]] : [n[2], 0, -n[0]]; const l1 = Math.hypot(...t1); t1[0] /= l1; t1[1] /= l1; t1[2] /= l1;
  const t2 = [n[1]*t1[2] - n[2]*t1[1], n[2]*t1[0] - n[0]*t1[2], n[0]*t1[1] - n[1]*t1[0]];
  let occ = 0, wsum = 0;
  for (const [dx, dy, dz] of dirs) { const d = [t1[0]*dx + t2[0]*dy + n[0]*dz, t1[1]*dx + t2[1]*dy + n[1]*dz, t1[2]*dx + t2[2]*dy + n[2]*dz];
    const w = dz; wsum += w;
    for (let s = 2.5; s < 75; s *= 1.12) { const g = gi(P[v*3] + n[0]*VX*1.5 + d[0]*VX*s, P[v*3+1] + n[1]*VX*1.5 + d[1]*VX*s, P[v*3+2] + n[2]*VX*1.5 + d[2]*VX*s);
      if (g >= 0 && G[g]) { occ += w * (1 - .5 * (s / 75)); break; } } }
  AO[v] = Math.round(255 * Math.max(0, 1 - occ / wsum)); }

// smooth the occlusion over the surface (neighbours by shared welded position), so no single vertex is left dark
{ const pk = (i) => `${Math.round(P[i*3]*20000)},${Math.round(P[i*3+1]*20000)},${Math.round(P[i*3+2]*20000)}`;
  const grp = new Map(), gid = new Int32Array(nv); for (let i = 0; i < nv; i++) { const k = pk(i); let g = grp.get(k); if (g === undefined) { g = grp.size; grp.set(k, g); } gid[i] = g; }
  const ng = grp.size; let A = new Float32Array(ng), C = new Float32Array(ng);
  for (let i = 0; i < nv; i++) { A[gid[i]] += AO[i]; C[gid[i]]++; } for (let g = 0; g < ng; g++) A[g] /= C[g];
  for (let it = 0; it < 3; it++) { const S = new Float32Array(ng), W = new Float32Array(ng);
    for (let t = 0; t < I.length; t += 3) { const a = gid[I[t]], b = gid[I[t+1]], c = gid[I[t+2]];
      S[a] += A[b] + A[c]; W[a] += 2; S[b] += A[a] + A[c]; W[b] += 2; S[c] += A[a] + A[b]; W[c] += 2; }
    const A2 = new Float32Array(ng); for (let g = 0; g < ng; g++) A2[g] = W[g] ? .4 * A[g] + .6 * S[g] / W[g] : A[g]; A = A2; }
  for (let i = 0; i < nv; i++) AO[i] = Math.round(A[gid[i]]); }
// weld: identical quantised position, normal, kind (and uv on decals) become one vertex
{ const key = (i) => { const qp = (d) => Math.round((P[i*3+d] - lo[d]) / (hi[d] - lo[d]) * 65535), qn = (d) => Math.round(N[i*3+d] * 127);
    return `${qp(0)},${qp(1)},${qp(2)}|${qn(0)},${qn(1)},${qn(2)}|${K[i]}` + (K[i] >= 8 ? `|${Math.round(UV[i*2]*65535)},${Math.round(UV[i*2+1]*65535)}` : ''); };
  const m = new Map(), re = new Int32Array(nv); let n2 = 0; const keep = [];
  for (let i = 0; i < nv; i++) { const k = key(i); let r = m.get(k); if (r === undefined) { r = n2++; m.set(k, r); keep.push(i); } re[i] = r; }
  const P2 = new Float32Array(n2 * 3), N2 = new Float32Array(n2 * 3), K2 = new Uint8Array(n2), U2 = new Float32Array(n2 * 2), A2 = new Uint8Array(n2);
  keep.forEach((i, r) => { P2.set(P.subarray(i*3, i*3+3), r*3); N2.set(N.subarray(i*3, i*3+3), r*3); K2[r] = K[i]; U2.set(UV.subarray(i*2, i*2+2), r*2); A2[r] = AO[i]; });
  for (let t = 0; t < I.length; t++) I[t] = re[I[t]];
  console.log('weld', nv, '->', n2); nv = n2; P = P2; N = N2; K = K2; UV = U2; AO = A2; }
// 9. pack: header 16 floats, then positions u16x3, normals i8x3 + kind u8, ao u8 (pad to 4), uv u16x2, indices u32
const H = new Float32Array(16); H.set([nv, I.length, ...lo, ...hi, ...helmet, vs.r]);
const Q = new Uint16Array(nv * 3); for (let i = 0; i < nv * 3; i++) { const d = i % 3; Q[i] = Math.round((P[i] - lo[d]) / (hi[d] - lo[d]) * 65535); }
const NK = new Int8Array(nv * 4); for (let i = 0; i < nv; i++) { NK[i*4] = Math.round(N[i*3]*127); NK[i*4+1] = Math.round(N[i*3+1]*127); NK[i*4+2] = Math.round(N[i*3+2]*127); NK[i*4+3] = K[i]; }
const AOp = new Uint8Array(Math.ceil(nv / 4) * 4); AOp.set(AO);
const UVq = new Uint16Array(nv * 2); for (let i = 0; i < nv * 2; i++) UVq[i] = Math.round(Math.max(0, Math.min(1, UV[i])) * 65535);
const pad = (b) => { const r = (4 - (b.byteLength % 4)) % 4; return r ? Buffer.concat([Buffer.from(b.buffer, b.byteOffset, b.byteLength), Buffer.alloc(r)]) : Buffer.from(b.buffer, b.byteOffset, b.byteLength); };
fs.writeFileSync(OUT, Buffer.concat([pad(H), pad(Q), pad(NK), pad(AOp), pad(UVq), pad(I)]));
const kc = {}; for (const k of K) kc[k] = (kc[k] || 0) + 1;
console.log({ nv, tris: I.length / 3, bytes: fs.statSync(OUT).size, helmet: helmet.map(v => +v.toFixed(4)), visorR: +vs.r.toFixed(4),
  visorAx: ax.map(v => +v.toFixed(3)), visorAy: ay.map(v => +v.toFixed(3)), lo: lo.map(v => +v.toFixed(3)), hi: hi.map(v => +v.toFixed(3)), kinds: kc,
  aoMean: +(AO.reduce((a, b) => a + b, 0) / nv / 255).toFixed(3) });
