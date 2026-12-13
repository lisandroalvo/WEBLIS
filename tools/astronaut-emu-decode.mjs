/* Step 1 of 2: converts NASA's Extravehicular Mobility Unit (NASA 3D Resources, github.com/nasa/NASA-3D-Resources,
   "3D Models/Extravehicular Mobility Unit/Extravehicular Mobility Unit.glb") into plain arrays, one block per material.

   node tools/astronaut-emu-decode.mjs <Extravehicular Mobility Unit.glb> <work dir> <path to draco3d package>
   node tools/astronaut-emu-build.mjs <work dir> assets/env/astronaut/emu.bin
   (draco3d, Apache-2.0, is used only here, offline; it is not a site dependency.)
   The decals are the model's own WebP images 0 (flag) and 2 (control-module label), copied as emu-flag.webp and emu-label.webp. */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const [src, outDir, dracoPath] = process.argv.slice(2);
const draco3d = createRequire(import.meta.url)(path.resolve(dracoPath));
const b = fs.readFileSync(src);
const L = b.readUInt32LE(12); const j = JSON.parse(b.subarray(20, 20 + L).toString());
const bin = b.subarray(20 + L + 8);
const dm = await draco3d.createDecoderModule({});
const node = j.nodes[0]; const t = node.translation;
const parts = []; const chunks = []; let off = 0;
for (const [k, p] of j.meshes[0].primitives.entries()) {
  const ex = p.extensions.KHR_draco_mesh_compression; const bv = j.bufferViews[ex.bufferView];
  const data = bin.subarray(bv.byteOffset || 0, (bv.byteOffset || 0) + bv.byteLength);
  const dec = new dm.Decoder(); const buf = new dm.DecoderBuffer(); buf.Init(new Int8Array(data), data.length);
  const mesh = new dm.Mesh(); const st = dec.DecodeBufferToMesh(buf, mesh); if (!st.ok()) throw new Error(st.error_msg());
  const nv = mesh.num_points(), nf = mesh.num_faces();
  const get = (id, n) => { const a = dec.GetAttributeByUniqueId(mesh, id); const arr = new dm.DracoFloat32Array(); dec.GetAttributeFloatForAllPoints(mesh, a, arr); const o = new Float32Array(nv * n); for (let i = 0; i < nv * n; i++) o[i] = arr.GetValue(i); dm.destroy(arr); return o; };
  const P = get(ex.attributes.POSITION, 3), N = get(ex.attributes.NORMAL, 3), UV = get(ex.attributes.TEXCOORD_0, 2);
  const Iarr = new dm.DracoUInt32Array(); const I = new Uint32Array(nf * 3);
  for (let f = 0; f < nf; f++) { dec.GetFaceFromMesh(mesh, f, Iarr); for (let c = 0; c < 3; c++) I[f * 3 + c] = Iarr.GetValue(c); }
  dm.destroy(Iarr); dm.destroy(mesh); dm.destroy(buf); dm.destroy(dec);
  // node rotation: +90 deg about x  (x, y, z) -> (x, -z, y), then translate
  for (let i = 0; i < nv; i++) { const y = P[i*3+1], z = P[i*3+2]; P[i*3+1] = -z + t[1]; P[i*3+2] = y + t[2]; P[i*3] += t[0];
    const ny = N[i*3+1], nz = N[i*3+2]; N[i*3+1] = -nz; N[i*3+2] = ny; }
  const m = j.materials[p.material]; const pb = m.pbrMetallicRoughness || {};
  let lo = [1e9,1e9,1e9], hi = [-1e9,-1e9,-1e9];
  for (let i = 0; i < nv; i++) for (let c = 0; c < 3; c++) { lo[c] = Math.min(lo[c], P[i*3+c]); hi[c] = Math.max(hi[c], P[i*3+c]); }
  parts.push({ k, name: m.name.replace('EMU:emusuit21_', ''), col: pb.baseColorFactor, tex: !!pb.baseColorTexture, nv, nf, lo: lo.map(v => +v.toFixed(3)), hi: hi.map(v => +v.toFixed(3)), off });
  for (const a of [P, N, I, UV]) { chunks.push(Buffer.from(a.buffer)); off += a.byteLength; }
}
fs.writeFileSync(outDir + '/emu-parts.bin', Buffer.concat(chunks));
fs.writeFileSync(outDir + '/emu-parts.json', JSON.stringify(parts));
for (const p of parts) console.log(p.k, p.name.padEnd(34), (p.col || []).map(v => v.toFixed(2)).join(','), p.tex ? 'T' : ' ', String(p.nf).padStart(6), p.lo.join(','), '|', p.hi.join(','));
