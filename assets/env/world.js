// The lunar plain, rendered as real geometry: baked terrain, scanned rocks, one carved sculpture.
// Live frames: full resolution, 4x MSAA. At rest: jittered frames accumulate into a supersampled still.
// The sky, the planet and the project image are composited last, so they stay alive and true to colour.
import * as THREE from 'three';
import { makeTerrain, GRID, gridPoint } from './terrain.js?v=30';
import { COMPOSITIONS } from './compositions.js?v=30';

const DIR = new URL('./', import.meta.url).href;
const ACCUM = 24;

const fetchBin = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer(); };
const texLoader = new THREE.TextureLoader();
const tex = (u, srgb) => new Promise((res, rej) => texLoader.load(u, (t) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; res(t);
}, undefined, rej));

/* ---------- assets ---------- */
async function loadRock(id, lod) {
  const dir = `${DIR}rocks/${id}/`, g = await (await fetch(dir + id + '.gltf')).json(), buf = await fetchBin(dir + g.buffers[0].uri);
  const acc = (i) => {
    const a = g.accessors[i], bv = g.bufferViews[a.bufferView], n = { SCALAR: 1, VEC2: 2, VEC3: 3 }[a.type];
    const T = { 5126: Float32Array, 5125: Uint32Array, 5123: Uint16Array, 5121: Uint8Array }[a.componentType];
    return new T(buf, (bv.byteOffset || 0) + (a.byteOffset || 0), a.count * n);
  };
  const p = g.meshes[Math.min(lod, g.meshes.length - 1)].primitives[0], geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(acc(p.attributes.POSITION), 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(acc(p.attributes.NORMAL), 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(acc(p.attributes.TEXCOORD_0), 2));
  geo.setIndex(new THREE.BufferAttribute(acc(p.indices), 1));
  geo.computeBoundingBox();
  return geo;
}
async function rockMaterial(id) {
  const t = (m, s) => tex(`${DIR}rocks/${id}/textures/${id}_${m}_1k.jpg`, s);
  const [map, nor, arm] = await Promise.all([t('diff', true), t('nor_gl'), t('arm')]);
  return new THREE.MeshStandardMaterial({ map, normalMap: nor, roughnessMap: arm, aoMap: arm, roughness: 1, metalness: 0, color: 0x8f8b86 });
}
async function loadSculpture(v) {
  const b = await fetchBin(`${DIR}sculpt-${v}.bin`), h = new Float32Array(b, 0, 8);
  const nv = h[0], nt = h[1], mn = [h[2], h[3], h[4]], mx = [h[5], h[6], h[7]];
  let o = 32; const Q = new Uint16Array(b, o, nv * 3); o += nv * 6; o += (4 - (o % 4)) % 4;
  const N = new Int8Array(b, o, nv * 4); o += nv * 4;
  const A = new Uint8Array(b, o, nv); o += nv; o += (4 - (o % 4)) % 4;
  const I = new Uint32Array(b, o, nt * 3);
  const P = new Float32Array(nv * 3), NN = new Float32Array(nv * 3);
  for (let v = 0; v < nv; v++) for (let a = 0; a < 3; a++) { P[v * 3 + a] = mn[a] + Q[v * 3 + a] / 65535 * (mx[a] - mn[a]); NN[v * 3 + a] = N[v * 4 + a] / 127; }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(NN, 3));
  geo.setAttribute('ao', new THREE.BufferAttribute(A, 1, true));
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  geo.computeBoundingSphere();
  return geo;
}
async function loadTerrain(comp, C) {
  const b = await fetchBin(`${DIR}terrain-${comp}.bin`), h = new Float32Array(b, 0, 4);
  const rows = h[0], cols = h[1], lo = h[2], hi = h[3], n = rows * cols;
  const Q = new Uint16Array(b, 16, n), VIS = new Uint8Array(b, 16 + n * 2, n);
  const P = new Float32Array(n * 3);
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const k = i * cols + j, [x, z] = gridPoint(C.site, i, j, { ...GRID, rows, cols });
    P[k * 3] = x; P[k * 3 + 1] = lo + Q[k] / 65535 * (hi - lo); P[k * 3 + 2] = z;
  }
  const I = new Uint32Array((rows - 1) * (cols - 1) * 6); let o = 0;
  for (let i = 0; i < rows - 1; i++) for (let j = 0; j < cols - 1; j++) {
    const a = i * cols + j, b2 = a + 1, c = a + cols, d = c + 1;
    I[o++] = a; I[o++] = b2; I[o++] = c; I[o++] = b2; I[o++] = d; I[o++] = c;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('vis', new THREE.BufferAttribute(new Uint8Array(VIS), 1, true));
  geo.setIndex(new THREE.BufferAttribute(I, 1));
  geo.computeVertexNormals(); geo.computeBoundingSphere();
  return geo;
}

/* ---------- materials ---------- */
const WORLD_VARYINGS = `varying vec3 vWP; varying vec3 vWN;`;
const WORLD_VERTEX = `vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);`;

function terrainMaterial(T) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tDiff: { value: T.diff }, tNor: { value: T.nor }, tArm: { value: T.arm }, tDisp: { value: T.disp } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WORLD_VARYINGS}\nattribute float vis; varying float vVis;`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>\n${WORLD_VERTEX}\nvVis = vis;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${WORLD_VARYINGS}\nvarying float vVis;\nuniform sampler2D tDiff, tNor, tArm, tDisp;\nconst mat2 ROT = mat2(.8, -.6, .6, .8);`)
      .replace('#include <map_fragment>', `
        vec2 p1 = vWP.xz / 3.1, p2 = ROT * vWP.xz / 12.9;
        float dcam = length(vWP - cameraPosition);
        float mv = texture(tDisp, vWP.xz / 330.).r, mv2 = texture(tDisp, ROT * vWP.xz / 2100. + .37).r;
        vec3 alb = mix(texture(tDiff, p1).rgb, texture(tDiff, p2).rgb, .5);
        alb *= .8 + .55 * (mv - .5) + .5 * (mv2 - .5);
        diffuseColor.rgb *= alb;
        vec4 arm = mix(texture(tArm, p1), texture(tArm, p2), .5);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * mix(.85, 1., arm.g);')
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 n1 = texture(tNor, p1).xyz * 2. - 1., n2 = texture(tNor, p2).xyz * 2. - 1.;
          vec2 t2 = n2.xy * ROT;
          float ns = mix(1.15, .3, smoothstep(25., 1200., dcam));
          vec2 t = (n1.xy + t2) * ns;
          vec3 gn = normalize(vWN);
          vec3 wn = normalize(vec3(t.x + gn.x, gn.y, t.y + gn.z));
          normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);
        }`)
      .replace('#include <aomap_fragment>', `
        float ambientOcclusion = mix(1., arm.r, .8);
        reflectedLight.indirectDiffuse *= ambientOcclusion;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse *= vVis; reflectedLight.directSpecular *= vVis;`);
  };
  return m;
}

function stoneMaterial(T, tile, tint = 1, ns = .6, rough = [.5, .85]) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, color: new THREE.Color(tint, tint, tint) });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tDiff: { value: T.diff }, tNor: { value: T.nor }, tArm: { value: T.arm }, uTile: { value: tile }, uNS: { value: ns } });
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WORLD_VARYINGS}\nattribute float ao; varying float vAO; varying vec3 vOP; varying vec3 vON;`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>\n${WORLD_VERTEX}\nvAO = ao; vOP = position; vON = objectNormal;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${WORLD_VARYINGS}\nvarying float vAO; varying vec3 vOP; varying vec3 vON;\nuniform sampler2D tDiff, tNor, tArm; uniform float uTile, uNS; uniform mat4 modelMatrix;`)
      .replace('#include <map_fragment>', `
        vec3 gN = normalize(vON), tw = pow(abs(gN), vec3(5.)); tw /= dot(tw, vec3(1.));
        vec3 q = vOP / uTile;
        vec2 uX = q.zy, uY = q.xz, uZ = q.xy;
        vec3 alb = texture(tDiff, uX).rgb * tw.x + texture(tDiff, uY).rgb * tw.y + texture(tDiff, uZ).rgb * tw.z;
        vec3 alb2 = texture(tDiff, uX * .27 + .3).rgb * tw.x + texture(tDiff, uY * .27 + .3).rgb * tw.y + texture(tDiff, uZ * .27 + .3).rgb * tw.z;
        alb = mix(alb, alb2, .35);
        diffuseColor.rgb *= alb;
        vec4 arm = texture(tArm, uX) * tw.x + texture(tArm, uY) * tw.y + texture(tArm, uZ) * tw.z;`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(${rough[0].toFixed(3)}, ${rough[1].toFixed(3)}, arm.g);`)
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 s = sign(gN);
          vec3 nX = texture(tNor, uX).xyz * 2. - 1., nY = texture(tNor, uY).xyz * 2. - 1., nZ = texture(tNor, uZ).xyz * 2. - 1.;
          nX.xy *= uNS; nY.xy *= uNS; nZ.xy *= uNS;
          nX.x *= s.x; nY.x *= s.y; nZ.x *= -s.z;
          nX = vec3(nX.xy + gN.zy, abs(nX.z) * gN.x);
          nY = vec3(nY.xy + gN.xz, abs(nY.z) * gN.y);
          nZ = vec3(nZ.xy + gN.xy, abs(nZ.z) * gN.z);
          vec3 wnL = normalize(nX.zyx * tw.x + nY.xzy * tw.y + nZ * tw.z);
          vec3 wn = normalize(mat3(modelMatrix) * wnL);
          normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);
        }`)
      .replace('#include <aomap_fragment>', `
        float ambientOcclusion = vAO * mix(1., arm.r, .7);
        reflectedLight.indirectDiffuse *= ambientOcclusion;
        reflectedLight.directDiffuse *= mix(1., vAO, .45);`);
  };
  return m;
}

/* ---------- composite: sky, planet, project image, grade ---------- */
const COMPOSITE_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const COMPOSITE_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene, tImgA, tImgB;
uniform mat4 uInvVP; uniform vec3 uCam, uSun, uPlanet, uFog;
uniform float uPlanetSize, uTime, uExposure, uImgOn, uImgMix, uImgAspA, uImgAspB, uApR, uVeil, uGrain;
uniform vec3 uApC, uApN, uApU, uApV;
uniform vec2 uRes, uSunUv; uniform float uSunOn;
float h21(vec2 p){ uvec2 q = uvec2(ivec2(p)); uint h = q.x * 1597334677u ^ q.y * 3812015801u; h = (h ^ (h >> 15)) * 2246822519u; h ^= h >> 13; return float(h) / 4294967295.; }
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 6; i++){ s += a * vn(p); p = p * 2.03 + 1.7; a *= .5; } return s; }
vec3 stars(vec3 d){
  vec3 c = vec3(0.);
  for (int l = 0; l < 3; l++){
    float sc = 260. + float(l) * 230.;
    vec3 p = d * sc, i = floor(p), f = fract(p) - .5;
    float h = h31(i + float(l) * 17.);
    if (h > .965){
      vec3 o = vec3(h31(i + 3.1), h31(i + 7.7), h31(i + 1.9)) - .5;
      float r = length(f - o * .6);
      float b = pow((h - .965) / .035, 3.) * (1. + .08 * sin(uTime * (1.3 + h * 4.) + h * 40.));
      c += b * exp(-r * r * 90.) * mix(vec3(1., .93, .86), vec3(.86, .92, 1.), h31(i + 5.));
    }
  }
  return c * .55;
}
vec3 planet(vec3 d){
  float ca = dot(d, uPlanet), ang = acos(clamp(ca, -1., 1.));
  if (ang > uPlanetSize * 1.25) return vec3(0.);
  // local frame on the disc
  vec3 up = normalize(cross(cross(uPlanet, vec3(0,1,0)), uPlanet)), rt = normalize(cross(uPlanet, up));
  vec2 q = vec2(dot(d, rt), dot(d, up)) / sin(uPlanetSize);
  float r2 = dot(q, q);
  if (r2 > 1.) { float rim = exp(-(sqrt(r2) - 1.) * 60.); return vec3(.55, .62, .75) * rim * .05 * max(0., dot(normalize(rt * q.x + up * q.y), uSun) + .3); }
  vec3 n = normalize(rt * q.x + up * q.y - uPlanet * sqrt(1. - r2));
  float ndl = dot(n, uSun);
  // slowly turning weather over a darker surface
  float rot = uTime * .004;
  vec3 sp = vec3(n.x * cos(rot) - n.z * sin(rot), n.y, n.x * sin(rot) + n.z * cos(rot));
  float land = smoothstep(.52, .6, fbm(sp * 2.6 + 4.));
  float cloud = smoothstep(.45, .8, fbm(sp * 5. + vec3(uTime * .002, 0, 0)));
  vec3 alb = mix(vec3(.1, .12, .16), vec3(.36, .33, .28), land);
  alb = mix(alb, vec3(.95), cloud * .85);
  float lit = smoothstep(-.06, .25, ndl);
  vec3 c = alb * lit * 1.6 + alb * .006;
  float limb = pow(1. - sqrt(1. - r2), 3.);
  c += vec3(.4, .55, .85) * limb * .35 * smoothstep(-.2, .3, ndl);
  return c;
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
void main(){
  vec4 s = texture2D(tScene, vUv);
  vec4 pw = uInvVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(pw.xyz / pw.w - uCam);
  // sky behind the scene: black, stars, the planet, the sun and a thin dust glow at the horizon
  vec3 sky = stars(d) + planet(d);
  float sd = max(dot(d, uSun), 0.);
  sky += vec3(1., .97, .92) * (smoothstep(.99997, .99999, sd) * 60. + pow(sd, 30000.) * 2. + pow(sd, 2500.) * .22 + pow(sd, 260.) * .05 + pow(sd, 30.) * .008);
  sky += uFog * exp(-abs(d.y) * 55.) * .9;
  float cov = clamp(s.a, 0., 1.);
  vec3 c = s.rgb + sky * (1. - cov);
  // veiling glare: the lens sees the sun only where the scene lets it through
  float sv = 0.;
  if (uSunOn > 0.) {
    for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i % 3) - 1., float(i / 3) - 1.) * 2.5 / uRes; sv += 1. - clamp(texture2D(tScene, uSunUv + o).a, 0., 1.); }
    sv /= 9.;
    c += vec3(1., .96, .9) * sv * (pow(sd, 1800.) * .25 + pow(sd, 120.) * .035 + pow(sd, 12.) * .006) * (1. - uImgOn * .7);
  }
  c *= uExposure;
  c = aces(c);
  float L = dot(c, vec3(.2126, .7152, .0722));
  c = mix(c, vec3(L), .86);
  c *= mix(vec3(.985, .99, 1.02), vec3(1.025, 1., .97), smoothstep(.1, .7, L));      // cool shadows, warm light
  // the project, inside the aperture
  if (uImgOn > .001){
    float dn = dot(d, uApN);
    if (dn < -1e-4){
      float t = dot(uApC - uCam, uApN) / dn;
      vec3 hit = uCam + d * t - uApC;
      vec2 q = vec2(dot(hit, uApU), dot(hit, uApV)) / uApR;
      float r = length(q);
      if (r < 1.02){
        vec2 ua = q * .5 * vec2(min(1., 1. / uImgAspA), min(1., uImgAspA)) + .5;
        vec2 ub = q * .5 * vec2(min(1., 1. / uImgAspB), min(1., uImgAspB)) + .5;
        vec3 im = mix(texture2D(tImgA, ua).rgb, texture2D(tImgB, ub).rgb, uImgMix);       // image textures arrive flipped already
        float li = dot(im, vec3(.2126, .7152, .0722));
        im = mix(vec3(li), im, .82) * (1. - .35 * r * r);
        float m = smoothstep(1., .985, r) * uImgOn;
        c = mix(c, im, m);
      }
    }
  }
  vec2 p = vUv - .5; p.x *= uRes.x / uRes.y;
  c *= 1. - .32 * smoothstep(.45, 1.15, length(p));
  c += (h21(gl_FragCoord.xy + vec2(floor(fract(uTime * .37) * 977.), floor(fract(uTime * .61) * 613.))) - .5) * uGrain;
  c = mix(c, vec3(0.), uVeil);
  gl_FragColor = vec4(toSRGB(max(c, 0.)), 1.);
}`;

const BLEND_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tPrev, tCur; uniform float uW;
void main(){ gl_FragColor = mix(texture2D(tPrev, vUv), texture2D(tCur, vUv), uW); }`;

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };

/* ---------- world ---------- */
export async function createWorld(canvas, opts = {}) {
  const comp = opts.comp || 'threshold', C = COMPOSITIONS[comp];
  const narrow = () => innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.capture });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const T = makeTerrain(C.site);
  const [terrGeo, sculptGeo, ground, stone, rocks] = await Promise.all([
    loadTerrain(comp, C),
    loadSculpture(C.sculpt),
    Promise.all(['diff', 'nor_gl', 'arm', 'disp'].map((m, i) => tex(`${DIR}ground/moon_dusted_02_${m}_1k.jpg`, i === 0))),
    Promise.all(['diff', 'nor_gl', 'arm'].map((m, i) => tex(`${DIR}stone/${C.stone}_${m}_1k.jpg`, i === 0))),
    Promise.all(['moon_rock_01', 'moon_rock_02', 'moon_rock_04', 'moon_rock_05'].map(async (id) => ({ id, near: await loadRock(id, 1), far: await loadRock(id, 3), mat: await rockMaterial(id) }))),
  ]);

  const scene = new THREE.Scene();
  const FOG = new THREE.Color(.03, .029, .028);
  scene.fog = new THREE.FogExp2(FOG, .00034);

  const terrain = new THREE.Mesh(terrGeo, terrainMaterial({ diff: ground[0], nor: ground[1], arm: ground[2], disp: ground[3] }));
  terrain.receiveShadow = true; terrain.frustumCulled = false; scene.add(terrain);

  const sculpt = new THREE.Mesh(sculptGeo, stoneMaterial({ diff: stone[0], nor: stone[1], arm: stone[2] }, C.tile, C.stoneTint || 1.6, C.stoneNS ?? .6, C.stoneRough || [.5, .85]));
  const SP = new THREE.Vector3(C.site.sculpt[0], T.hS - C.sink, C.site.sculpt[1]);
  sculpt.position.copy(SP); sculpt.rotation.y = C.yaw;
  sculpt.castShadow = sculpt.receiveShadow = true; scene.add(sculpt);

  /* rocks: a few near the visitor, debris at the base of the sculpture, a sparse field between */
  let rs = 4242; const rnd = () => ((rs = (rs * 16807) % 2147483647) - 1) / 2147483646;
  const place = { near: rocks.map(() => []), far: rocks.map(() => []) };
  const [cx, cz] = C.site.cam, [sx, sz] = C.site.sculpt;
  const put = (x, z, size, far) => {
    const k = (rnd() * rocks.length) | 0, bb = rocks[k].near.boundingBox, w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
    const s = size / w, y = T.h(x, z) - (bb.max.y - bb.min.y) * s * (.18 + rnd() * .2);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - .5) * .3, rnd() * 6.283, (rnd() - .5) * .3)), new THREE.Vector3(s, s * (.75 + rnd() * .4), s));
    (far ? place.far : place.near)[k].push(m);
  };
  const toS = Math.atan2(sx - cx, -(sz - cz));
  for (let i = 0; i < 420; i++) {
    const r = 7 * Math.pow(900 / 7, Math.pow(rnd(), .7)), a = C.site.heading + (rnd() - .5) * 1.6;
    const x = cx + Math.sin(a) * r, z = cz - Math.cos(a) * r;
    if (Math.hypot(x - sx, z - sz) < C.site.plinth * .9) continue;
    if (Math.abs(a - toS) < .02 && r > 40) continue;               // keep the sightline to the sculpture clear
    const size = (.12 + Math.pow(rnd(), 6) * 2.2) * (1 + r / 180);
    put(x, z, size, r > 110);
  }
  for (let i = 0; i < 34; i++) {                                    // debris fallen from the sculpture
    const a = rnd() * 6.283, r = C.site.plinth * (.35 + rnd() * .7);
    put(sx + Math.cos(a) * r, sz + Math.sin(a) * r, .4 + Math.pow(rnd(), 3) * 3.4, false);
  }
  (C.anchors || []).forEach(([x, z, s]) => put(cx + x, cz + z, s, false));
  rocks.forEach((R, k) => ['near', 'far'].forEach((band) => {
    const list = place[band][k]; if (!list.length) return;
    const im = new THREE.InstancedMesh(band === 'near' ? R.near : R.far, R.mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = band === 'near'; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  }));

  /* light */
  const sunDir = new THREE.Vector3(...C.sun).normalize();
  const sun = new THREE.DirectionalLight(0xfff6ec, C.sunI);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(narrow() ? 2048 : 4096, narrow() ? 2048 : 4096);
  sun.shadow.bias = -.0002; sun.shadow.normalBias = .12; sun.shadow.radius = 2.5; sun.shadow.blurSamples = 12;
  {
    const mid = new THREE.Vector3((cx + sx) / 2, T.hS, (cz + sz) / 2);
    sun.target.position.copy(mid); sun.position.copy(mid).addScaledVector(sunDir, 2000);
    // fit the shadow frustum to the visitor, the sculpture and the ground between them
    const lv = new THREE.Matrix4().lookAt(sun.position, sun.target.position, new THREE.Vector3(0, 1, 0)).setPosition(sun.position).invert();
    const box = new THREE.Box3();
    const pts = [];
    for (const [x, z, r] of [[cx, cz, 70], [sx, sz, 120], [(cx + sx) / 2, (cz + sz) / 2, 90]])
      for (const ox of [-r, r]) for (const oz of [-r, r]) for (const y of [T.h(x, z) - 30, T.h(x, z) + 75]) pts.push(new THREE.Vector3(x + ox, y, z + oz));
    pts.forEach((p) => box.expandByPoint(p.applyMatrix4(lv)));
    const cam = sun.shadow.camera;
    cam.left = box.min.x; cam.right = box.max.x; cam.bottom = box.min.y; cam.top = box.max.y; cam.near = -box.max.z - 50; cam.far = -box.min.z + 50;
    cam.updateProjectionMatrix();
  }
  scene.add(new THREE.HemisphereLight(new THREE.Color(.05, .056, .072), new THREE.Color(.2, .19, .18), C.fill ?? 1.));

  /* camera */
  const camera = new THREE.PerspectiveCamera(C.fov, 1, .3, 30000);
  const eye0 = new THREE.Vector3(cx, T.h(cx, cz) + C.eye, cz);
  const look0 = new THREE.Vector3(C.look[0], T.hS + C.look[1], C.look[2]);
  const lookP = new THREE.Vector3(SP.x, T.hS + C.look[1] + 4, SP.z);          // portrait: centre the stone
  const st = { yaw: 0, px: 0, py: 0, push: 0 };

  /* aperture in world space, facing the visitor */
  const yawM = new THREE.Matrix4().makeRotationY(C.yaw);
  const apN = new THREE.Vector3(0, 0, 1).applyMatrix4(yawM);
  let front = C.aperture.front;
  if (apN.dot(new THREE.Vector3().subVectors(eye0, SP)) < 0) { apN.negate(); front = -front; }
  const apC = new THREE.Vector3(C.aperture.c[0], C.aperture.c[1], front).applyMatrix4(yawM).add(SP);
  const apU = new THREE.Vector3(1, 0, 0).applyMatrix4(yawM); if (front < 0) apU.negate();
  const apV = new THREE.Vector3(0, 1, 0);

  function placeCamera() {
    const k = st.push, e = k * k * (3 - 2 * k);
    const pk = Math.min(1, Math.max(0, (1.05 - camera.aspect) / .5));
    const look = look0.clone().lerp(lookP, pk * pk * (3 - 2 * pk));
    const fwd = new THREE.Vector3().subVectors(look, eye0);
    fwd.applyAxisAngle(new THREE.Vector3(0, 1, 0), st.yaw);
    const right = new THREE.Vector3().crossVectors(fwd, camera.up).normalize();
    const eye = eye0.clone().addScaledVector(right, st.px * .9).add(new THREE.Vector3(0, st.py * .35, 0));
    let tgt = eye0.clone().add(fwd);
    if (e > 0) {
      // fly low over the plain, rise into the aperture and pass through it
      const end = apC.clone().addScaledVector(apN, -6);
      const ctrl = new THREE.Vector3().lerpVectors(eye, apC, .55); ctrl.y = Math.max(eye.y + 3, apC.y * .45);
      const a = eye.clone().lerp(ctrl, e), b = ctrl.clone().lerp(end, e);
      eye.copy(a.lerp(b, e));
      tgt = tgt.lerp(apC.clone().addScaledVector(apN, -30), Math.min(1, e * 1.6));
    }
    camera.position.copy(eye); camera.lookAt(tgt);
    camera.updateMatrixWorld();
  }

  /* targets and passes */
  let W = 1, H = 1, scale = 1;
  const rtOpts = { type: THREE.HalfFloatType, depthBuffer: false };
  const msaa = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const acc = [new THREE.WebGLRenderTarget(1, 1, rtOpts), new THREE.WebGLRenderTarget(1, 1, rtOpts)];
  const quad = new THREE.PlaneGeometry(2, 2), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blendMat = new THREE.ShaderMaterial({ vertexShader: COMPOSITE_VS, fragmentShader: BLEND_FS, uniforms: { tPrev: { value: null }, tCur: { value: null }, uW: { value: 1 } }, depthTest: false, depthWrite: false });
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const U = {
    tScene: { value: null }, tImgA: { value: blank }, tImgB: { value: blank }, uInvVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() },
    uSun: { value: sunDir }, uPlanet: { value: new THREE.Vector3(...C.planet.dir).normalize() }, uPlanetSize: { value: C.planet.size }, uFog: { value: FOG },
    uTime: { value: 0 }, uExposure: { value: C.exposure || 3.1 }, uImgOn: { value: 0 }, uImgMix: { value: 0 }, uImgAspA: { value: 1 }, uImgAspB: { value: 1 },
    uApC: { value: apC }, uApN: { value: apN }, uApU: { value: apU }, uApV: { value: apV }, uApR: { value: C.aperture.r - .25 },
    uRes: { value: new THREE.Vector2() }, uVeil: { value: 0 }, uGrain: { value: .018 }, uSunUv: { value: new THREE.Vector2() }, uSunOn: { value: 0 },
  };
  const compMat = new THREE.ShaderMaterial({ vertexShader: COMPOSITE_VS, fragmentShader: COMPOSITE_FS, uniforms: U, depthTest: false, depthWrite: false });
  const blendScene = new THREE.Scene(), compScene = new THREE.Scene();
  blendScene.add(new THREE.Mesh(quad, blendMat)); compScene.add(new THREE.Mesh(quad, compMat));

  let n = 0, cur = 0, live = false, dirty = true;
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, narrow() ? 2 : 1.5) * (opts.scale || 1);
    W = Math.max(2, Math.round(r.width * dpr)); H = Math.max(2, Math.round(r.height * dpr)); scale = dpr;
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    msaa.setSize(W, H); acc.forEach((a) => a.setSize(W, H));
    camera.aspect = W / H;
    // portrait: widen the lens and bring the sculpture toward the centre
    camera.fov = W / H < 1 ? C.fov * (1 + .9 * (1 - W / H)) : C.fov;
    camera.updateProjectionMatrix();
    U.uRes.value.set(W, H); n = 0; dirty = true;
  }

  function renderScene() {
    placeCamera();
    if (!live && n < ACCUM) {
      const jx = halton(n + 1, 2) - .5, jy = halton(n + 1, 3) - .5;
      camera.setViewOffset(W, H, jx, jy, W, H);
    }
    renderer.setRenderTarget(msaa); renderer.clear(); renderer.render(scene, camera);
    renderer.shadowMap.autoUpdate = false;                                   // the light never moves: one shadow pass is enough
    camera.clearViewOffset();
    const prev = acc[cur], next = acc[1 - cur];
    blendMat.uniforms.tPrev.value = prev.texture; blendMat.uniforms.tCur.value = msaa.texture;
    blendMat.uniforms.uW.value = live ? 1 : 1 / (n + 1);
    renderer.setRenderTarget(next); renderer.render(blendScene, ortho);
    cur = 1 - cur; n = live ? 0 : n + 1;
  }
  function composite(t) {
    U.uTime.value = t / 1000;
    U.tScene.value = acc[cur].texture;
    U.uCam.value.copy(camera.position);
    U.uInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    const sp = camera.position.clone().addScaledVector(sunDir, 1e4).project(camera);
    U.uSunOn.value = sp.z < 1 && Math.abs(sp.x) < 1.2 && Math.abs(sp.y) < 1.2 ? 1 : 0;
    U.uSunUv.value.set(sp.x * .5 + .5, sp.y * .5 + .5);
    renderer.setRenderTarget(null); renderer.render(compScene, ortho);
  }
  function frame(t) {
    if (dirty || live || n < ACCUM) { renderScene(); dirty = false; }
    composite(t);
  }

  resize();
  return {
    renderer, camera, scene, state: st, comp: C, uniforms: U, terrain: T,
    resize, frame,
    set(p) { Object.assign(st, p); n = 0; dirty = true; },
    moving(on) { live = on; if (!on) { n = 0; dirty = true; } },
    settled: () => !live && n >= ACCUM,
    setImage(img, asp) {
      if (!img) { U.uImgOn.value = 0; return; }
      const t = img.isTexture ? img : new THREE.Texture(img);
      if (!img.isTexture) { t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; t.minFilter = THREE.LinearFilter; }
      U.tImgA.value = U.tImgB.value; U.uImgAspA.value = U.uImgAspB.value;
      U.tImgB.value = t; U.uImgAspB.value = asp || (img.width / img.height) || 1; U.uImgMix.value = 0;
      return t;
    },
    /* a point in the sculpture's own space, in CSS pixels */
    toScreen(x, y, z) {
      const v = new THREE.Vector3(x, y, z).applyMatrix4(sculpt.matrixWorld).project(camera);
      const r = canvas.getBoundingClientRect();
      return { x: r.left + (v.x * .5 + .5) * r.width, y: r.top + (-v.y * .5 + .5) * r.height, z: v.z };
    },
    destroy() { renderer.dispose(); },
  };
}
