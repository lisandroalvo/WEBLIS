/* Converts NASA's Z-2 spacesuit (NASA 3D Resources, github.com/nasa/NASA-3D-Resources) into the site's
   compact mesh format, so the page needs no glTF or Draco runtime.

   node tools/astronaut.mjs <Z2 Spacesuit.glb> <path to draco3d package>
   (draco3d, Apache-2.0, is used only here, offline; it is not a site dependency)

   Writes assets/env/astronaut/suit.bin and the source textures (WebP) beside it:
   header: Float32 [nv, ni, minx, miny, minz, maxx, maxy, maxz]
   then Uint16 positions (nv*3, quantised to the box), Int8 normals (nv*3, padded to 4), Uint16 uvs (nv*2), Uint16|Uint32 indices */
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const [src, dracoDir] = process.argv.slice(2);
const require = createRequire(import.meta.url);
const draco = await require(path.resolve(dracoDir, 'draco3d.js')).createDecoderModule({});
const b = fs.readFileSync(src);
const jl = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + jl).toString());
const bin = b.subarray(20 + jl + 8);
const view = (i) => { const v = J.bufferViews[i]; return bin.subarray(v.byteOffset || 0, (v.byteOffset || 0) + v.byteLength); };

const prim = J.meshes[0].primitives[0], ext = prim.extensions.KHR_draco_mesh_compression;
const buf = new draco.DecoderBuffer(), data = view(ext.bufferView);
buf.Init(new Int8Array(data.buffer, data.byteOffset, data.byteLength), data.byteLength);
const dec = new draco.Decoder(), mesh = new draco.Mesh();
const status = dec.DecodeBufferToMesh(buf, mesh);
if (!status.ok()) throw new Error(status.error_msg());
const nv = mesh.num_points(), nf = mesh.num_faces();
function attr(id, comps) {
  const a = dec.GetAttributeByUniqueId(mesh, id), n = nv * comps, ptr = draco._malloc(n * 4);
  dec.GetAttributeDataArrayForAllPoints(mesh, a, draco.DT_FLOAT32, n * 4, ptr);
  const out = new Float32Array(draco.HEAPF32.buffer, ptr, n).slice(); draco._free(ptr); return out;
}
const P = attr(ext.attributes.POSITION, 3), N = attr(ext.attributes.NORMAL, 3), UV = attr(ext.attributes.TEXCOORD_0, 2);
const ptr = draco._malloc(nf * 12);
dec.GetTrianglesUInt32Array(mesh, nf * 12, ptr);
const I = new Uint32Array(draco.HEAPU32.buffer, ptr, nf * 3).slice(); draco._free(ptr);

// the model is Z-up with its feet at -z; the site is Y-up, facing +z
const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
for (let i = 0; i < nv; i++) {
  const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2];
  P[i * 3] = x; P[i * 3 + 1] = -z; P[i * 3 + 2] = y;
  const nx = N[i * 3], ny = N[i * 3 + 1], nz = N[i * 3 + 2];
  N[i * 3] = nx; N[i * 3 + 1] = -nz; N[i * 3 + 2] = ny;
  for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k], P[i * 3 + k]); hi[k] = Math.max(hi[k], P[i * 3 + k]); }
}
const big = nv > 65535;
const parts = [
  Buffer.from(new Float32Array([nv, nf * 3, ...lo, ...hi]).buffer),
  Buffer.from(Uint16Array.from({ length: nv * 3 }, (_, j) => Math.round((P[j] - lo[j % 3]) / (hi[j % 3] - lo[j % 3]) * 65535)).buffer),
];
const n8 = Buffer.from(Int8Array.from({ length: nv * 3 }, (_, j) => Math.round(Math.max(-1, Math.min(1, N[j])) * 127)).buffer);
parts.push(n8, Buffer.alloc((4 - (n8.length % 4)) % 4));
parts.push(Buffer.from(Uint16Array.from(UV, (v) => Math.round(Math.max(0, Math.min(1, v)) * 65535)).buffer));
parts.push(Buffer.from((big ? Uint32Array : Uint16Array).from(I).buffer));

const out = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../assets/env/astronaut');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'suit.bin'), Buffer.concat(parts));
// the WebP copies of the textures (the GLB also carries JPEG duplicates, which are not needed)
const mat = J.materials[prim.material];
console.log('material', JSON.stringify(mat));
J.textures.forEach((t, i) => {
  const im = J.images[t.extensions?.EXT_texture_webp?.source ?? t.source];
  if (im.mimeType !== 'image/webp') return;
  fs.writeFileSync(path.join(out, `src-${im.name}.webp`), view(im.bufferView));
  console.log('texture', i, im.name);
});
console.log({ nv, tris: nf, lo, hi, kb: Math.round(Buffer.concat(parts).length / 1024) });
