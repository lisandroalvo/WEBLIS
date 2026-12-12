// One universe, two places: the lunar plain where the visitor stands, and the field of bodies in its sky.
// Real geometry throughout: baked terrain with a live sand heightfield, scanned rocks and pebbles,
// ten baked asteroids. Live frames render at full resolution with 4x MSAA; when nothing moves, jittered
// frames accumulate into a supersampled still. Sky, sun, depth of field and grade are composited last.
import * as THREE from 'three';
import { makeTerrain, GRID, gridPoint } from './terrain.js?v=51';
import { COMPOSITIONS } from './compositions.js?v=51';
import { createSand, SAND_VERTEX_HEAD, SAND_VERTEX, SAND_FRAGMENT_HEAD, SAND_FRAGMENT } from './sand.js?v=51';
import { createField } from './field.js?v=51';
import { createDust } from './dust.js?v=51';
import { createPebbles } from './pebbles.js?v=51';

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
async function loadTerrain(name, C) {
  const b = await fetchBin(`${DIR}terrain-${name}.bin`), h = new Float32Array(b, 0, 4);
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

/* ---------- the plain ---------- */
const WORLD_VARYINGS = `varying vec3 vWP; varying vec3 vWN;`;
const WORLD_VERTEX = `vWP = (modelMatrix * vec4(transformed, 1.)).xyz; vWN = normalize(mat3(modelMatrix) * objectNormal);`;

function terrainMaterial(T, sandU) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tDiff: { value: T.diff }, tNor: { value: T.nor }, tArm: { value: T.arm }, tDisp: { value: T.disp } }, sandU);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\n${WORLD_VARYINGS}\n${SAND_VERTEX_HEAD}\nattribute float vis; varying float vVis;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${SAND_VERTEX}`)
      .replace('#include <fog_vertex>', `#include <fog_vertex>\n${WORLD_VERTEX}\nvVis = vis;`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\n${WORLD_VARYINGS}\n${SAND_FRAGMENT_HEAD}\nvarying float vVis;\nuniform sampler2D tDiff, tNor, tArm, tDisp;\nconst mat2 ROT = mat2(.8, -.6, .6, .8);`)
      .replace('#include <map_fragment>', `
        ${SAND_FRAGMENT}
        vec2 p1 = vWP.xz / 3.1, p2 = ROT * vWP.xz / 12.9;
        float dcam = length(vWP - cameraPosition);
        float mv = texture(tDisp, vWP.xz / 330.).r, mv2 = texture(tDisp, ROT * vWP.xz / 2100. + .37).r;
        vec3 alb = mix(texture(tDiff, p1).rgb, texture(tDiff, p2).rgb, .5);
        alb *= .8 + .55 * (mv - .5) + .5 * (mv2 - .5);
        // freshly turned regolith is a shade darker and finer, as in the Apollo bootprints
        alb *= 1. - .13 * sandD;
        diffuseColor.rgb *= alb;
        vec4 arm = mix(texture(tArm, p1), texture(tArm, p2), .5);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = roughness * mix(.85, 1., arm.g) * (1. - .08 * sandD);')
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 n1 = texture(tNor, p1).xyz * 2. - 1., n2 = texture(tNor, p2).xyz * 2. - 1.;
          vec2 t2 = n2.xy * ROT;
          float ns = mix(.75, .3, smoothstep(25., 1200., dcam)) * (1. - .45 * sandD);
          vec2 t = (n1.xy + t2) * ns + sandN;
          vec3 gn = normalize(vWN);
          vec3 wn = normalize(vec3(t.x + gn.x, gn.y, t.y + gn.z));
          normal = normalize((viewMatrix * vec4(wn, 0.)).xyz);
        }`)
      .replace('#include <aomap_fragment>', `
        float ambientOcclusion = mix(1., arm.r, .8) * (1. - .25 * clamp(-texture(tSand, (vWP.xz - uSandR.xy) / uSandR.z).r * 18., 0., 1.));
        reflectedLight.indirectDiffuse *= ambientOcclusion;`)
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\nreflectedLight.directDiffuse *= vVis * sandSh; reflectedLight.directSpecular *= vVis * sandSh;`);
  };
  return m;
}

/* ---------- composite: sky, sun, depth of field, grade ---------- */
const COMPOSITE_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const COMPOSITE_FS = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tScene, tDepth;
uniform mat4 uInvVP; uniform vec3 uCam, uSun, uPlanet, uFog;
uniform float uPlanetSize, uTime, uExposure, uVeil, uGrain, uNear, uFar;
uniform vec3 uDof;                     // focus distance (m), blur scale (px), amount 0..1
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
  // the galaxy's band, very faint
  float band = exp(-pow(dot(d, normalize(vec3(.3, .85, -.42))) / .2, 2.));
  c += vec3(.85, .86, .9) * band * (fbm(d * 7.) * .6 + fbm(d * 30.) * .25) * .012;
  return c * .55;
}
vec3 planet(vec3 d){
  float ca = dot(d, uPlanet);
  if (ca < cos(uPlanetSize * 1.12)) return vec3(0.);
  vec3 up = normalize(cross(cross(uPlanet, vec3(0,1,0)), uPlanet)), rt = normalize(cross(uPlanet, up));
  float R = sin(uPlanetSize);
  vec2 q = vec2(dot(d, rt), dot(d, up)) / R;
  float r = length(q);
  vec3 ln = normalize(rt * q.x + up * q.y);
  float limbLit = smoothstep(-.2, .7, dot(ln, normalize(uSun - uPlanet * dot(uSun, uPlanet))));
  if (r > 1.) {
    // the atmosphere seen edge-on: a thin blue line on the sunlit limb
    float h = r - 1.;
    return vec3(.35, .55, .95) * (exp(-h * 120.) * .5 + exp(-h * 22.) * .06) * limbLit;
  }
  vec3 n = normalize(rt * q.x + up * q.y - uPlanet * sqrt(1. - r * r));
  // the planet is lit from behind and to the right: a crescent world, as in the reference
  vec3 sunP = normalize(uSun + uPlanet * 1.5);
  float ndl = dot(n, sunP);
  float rot = uTime * .0025;
  vec3 sp = vec3(n.x * cos(rot) - n.z * sin(rot), n.y, n.x * sin(rot) + n.z * cos(rot));
  float cont = fbm(sp * 2.2 + 4.);
  float land = smoothstep(.5, .56, cont);
  vec3 w = vec3(fbm(sp * 3. + 1.), fbm(sp * 3. + 7.), fbm(sp * 3. + 13.));
  float cloud = smoothstep(.48, .78, fbm(sp * 4.5 + w * 1.6 + vec3(uTime * .0015, 0, 0)));
  // a storm system turning on itself, low on the visible face
  vec3 sc = normalize(vec3(.42, -.35, .84)); float ds = length(sp - sc);
  float ang = atan(dot(sp - sc, cross(sc, vec3(0,1,0))), dot(sp - sc, vec3(0,1,0))) + 9. * exp(-ds * 7.);
  cloud = max(cloud, smoothstep(.55, .8, fbm(vec3(cos(ang), sin(ang), ds) * 5.)) * exp(-ds * ds * 18.));
  vec3 alb = mix(vec3(.025, .045, .085), mix(vec3(.2, .17, .13), vec3(.34, .29, .22), fbm(sp * 9.)), land);
  alb = mix(alb, vec3(.8, .82, .86), cloud * .8);
  float lit = smoothstep(-.05, .35, ndl);
  vec3 c = alb * lit * .95 + alb * .035 + vec3(.006, .01, .022);
  float mu = sqrt(1. - r * r);
  c += vec3(.3, .5, .95) * pow(1. - mu, 4.) * .45 * smoothstep(-.1, .4, ndl);           // scattering toward the limb
  c += vec3(1., .9, .75) * pow(max(0., dot(reflect(-sunP, n), -d)), 80.) * .35 * (1. - land) * (1. - cloud) * lit;   // the sun glinting on an ocean
  return c;
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float lin(float d){ return uNear * uFar / (uFar - d * (uFar - uNear)); }
float coc(float z){ return min(uDof.y, uDof.y * abs(z - uDof.x) / max(z, 1.)) * uDof.z; }
void main(){
  vec4 s = texture2D(tScene, vUv);
  // depth of field: a gather over a golden-angle disc, each tap weighted by its own blur
  if (uDof.z > .001) {
    float zc = lin(texture2D(tDepth, vUv).r), rc = coc(zc);
    if (rc > .6) {
      vec4 acc = s; float wsum = 1.;
      for (int i = 1; i < 28; i++) {
        float fi = float(i), r = sqrt(fi / 27.) * rc, a = fi * 2.39996;
        vec2 uv = vUv + vec2(cos(a), sin(a)) * r / uRes;
        float rt = coc(lin(texture2D(tDepth, uv).r));
        float w = smoothstep(r - 1.5, r, rt);
        acc += texture2D(tScene, uv) * w; wsum += w;
      }
      s = acc / wsum;
    }
  }
  vec4 pw = uInvVP * vec4(vUv * 2. - 1., 1., 1.);
  vec3 d = normalize(pw.xyz / pw.w - uCam);
  vec3 sky = stars(d) + planet(d);
  float sd = max(dot(d, uSun), 0.);
  sky += vec3(1., .97, .92) * (smoothstep(.99997, .99999, sd) * 60. + pow(sd, 30000.) * 2. + pow(sd, 2500.) * .22 + pow(sd, 260.) * .05 + pow(sd, 30.) * .008);
  sky += vec3(.07, .06, .055) * exp(-abs(d.y) * 40.) * smoothstep(900., 100., uCam.y);
  float cov = clamp(s.a, 0., 1.);
  vec3 c = s.rgb + sky * (1. - cov);
  float sv = 0.;
  if (uSunOn > 0.) {
    for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i % 3) - 1., float(i / 3) - 1.) * 2.5 / uRes; sv += 1. - clamp(texture2D(tScene, uSunUv + o).a, 0., 1.); }
    sv /= 9.;
    c += vec3(1., .96, .9) * sv * (pow(sd, 1800.) * .25 + pow(sd, 120.) * .035 + pow(sd, 12.) * .006);
  }
  c *= uExposure;
  c = aces(c);
  float L = dot(c, vec3(.2126, .7152, .0722));
  c = mix(c, vec3(L), .42);
  c *= mix(vec3(.9, .96, 1.08), vec3(1.06, 1., .9), smoothstep(.04, .55, L));        // charcoal-blue shadows, warm stone light
  vec2 p = vUv - .5; p.x *= uRes.x / uRes.y;
  c *= 1. - .32 * smoothstep(.45, 1.15, length(p));
  c += (h21(gl_FragCoord.xy + vec2(floor(fract(uTime * .37) * 977.), floor(fract(uTime * .61) * 613.))) - .5) * uGrain;
  c = mix(c, vec3(0.), uVeil);
  gl_FragColor = vec4(toSRGB(max(c, 0.)), 1.);
}`;
const BLEND_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tPrev, tCur; uniform float uW;
void main(){ gl_FragColor = mix(texture2D(tPrev, vUv), texture2D(tCur, vUv), uW); }`;

const halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
const smooth = (k) => k * k * k * (k * (k * 6 - 15) + 10);
const clamp01 = (k) => Math.max(0, Math.min(1, k));

/* ---------- world ---------- */
export async function createWorld(canvas, opts = {}) {
  const C = COMPOSITIONS.plain;
  const narrow = innerWidth < 760 || matchMedia('(pointer: coarse)').matches;
  const still = !!opts.still;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: false, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.capture });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const T = makeTerrain(C.site);
  const [terrGeo, ground, rocks] = await Promise.all([
    loadTerrain('plain', C),
    Promise.all(['diff', 'nor_gl', 'arm', 'disp'].map((m, i) => tex(`${DIR}ground/moon_dusted_02_${m}_1k.jpg`, i === 0))),
    Promise.all(['moon_rock_01', 'moon_rock_02', 'moon_rock_04', 'moon_rock_05'].map(async (id) => ({ id, near: await loadRock(id, 1), far: await loadRock(id, 3), mat: await rockMaterial(id) }))),
  ]);

  const scene = new THREE.Scene();
  const FOG = new THREE.Color(.045, .04, .036);
  scene.fog = new THREE.FogExp2(FOG, .00034);
  const sunDir = new THREE.Vector3(...C.sun).normalize();

  /* where the visitor stands and looks */
  const [cx, cz] = C.site.cam;
  const eye0 = new THREE.Vector3(cx, T.h(cx, cz) + C.eye, cz);
  const head = C.site.heading;
  const fwd0 = new THREE.Vector3(Math.sin(head), 0, -Math.cos(head));

  /* the interactive ground: a square of regolith in front of the visitor */
  const SAND = { size: narrow ? 28 : 36, res: narrow ? 512 : 1024, ahead: narrow ? 13 : 16.5 };
  const sc = eye0.clone().addScaledVector(fwd0, SAND.ahead);
  const sand = createSand(renderer, { center: [sc.x, sc.z], size: SAND.size, res: SAND.res });
  const sandU = { tSand: { value: sand.texture }, uSandR: { value: new THREE.Vector4(sand.origin.x, sand.origin.y, sand.size, sand.size / sand.res) }, uSunDir: { value: sunDir } };

  const terrain = new THREE.Mesh(terrGeo, terrainMaterial({ diff: ground[0], nor: ground[1], arm: ground[2], disp: ground[3] }, sandU));
  terrain.receiveShadow = true; terrain.frustumCulled = false; scene.add(terrain);

  /* rocks scattered over the plain; the patch of ground nearest the visitor is left open */
  let rs = 4242; const rnd = () => ((rs = (rs * 16807) % 2147483647) - 1) / 2147483646;
  const place = { near: rocks.map(() => []), far: rocks.map(() => []) };
  const put = (x, z, size, far) => {
    const k = (rnd() * rocks.length) | 0, bb = rocks[k].near.boundingBox, w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z);
    const s = size / w, y = T.h(x, z) - (bb.max.y - bb.min.y) * s * (.18 + rnd() * .2);
    const m = new THREE.Matrix4().compose(new THREE.Vector3(x, y, z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler((rnd() - .5) * .3, rnd() * 6.283, (rnd() - .5) * .3)), new THREE.Vector3(s, s * (.75 + rnd() * .4), s));
    (far ? place.far : place.near)[k].push(m);
  };
  for (let i = 0; i < 460; i++) {
    const r = 6 * Math.pow(900 / 6, Math.pow(rnd(), .7)), a = head + (rnd() - .5) * 1.6;
    const x = cx + Math.sin(a) * r, z = cz - Math.cos(a) * r;
    const size = (.12 + Math.pow(rnd(), 6) * 2.2) * (1 + r / 180);
    if (sand.inside(x, z) && size > .22) continue;
    put(x, z, size, r > 110);
  }
  // large stones framing the open ground in the foreground corners, as in the reference
  [[-6.2, -9.5, 1.5], [7.4, -12, 1.4], [-11, -22, 2.2], [13, -30, 2.8]].forEach(([x, z, s]) => put(cx + x, cz + z, s, false));
  rocks.forEach((R, k) => ['near', 'far'].forEach((band) => {
    const list = place[band][k]; if (!list.length) return;
    const im = new THREE.InstancedMesh(band === 'near' ? R.near : R.far, R.mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = band === 'near'; im.receiveShadow = true; im.frustumCulled = false; scene.add(im);
  }));

  // two hero stones in the foreground corners: full-resolution scans and 2K textures
  const hero = await Promise.all([['moon_rock_01', -2.75, -3.9, 2.9, 3.9], ['moon_rock_05', 3.9, -4.3, 3.1, .9]].map(async ([id, x, z, size, yaw]) => {
    const geo = await loadRock(id, 0);
    const t = (m, s) => tex(`${DIR}rocks/${id}/textures/${id}_${m}_2k.jpg`, s);
    const [map, nor, arm] = await Promise.all([t('diff', true), t('nor_gl'), t('arm')]);
    const mat = new THREE.MeshStandardMaterial({ map, normalMap: nor, normalScale: new THREE.Vector2(1.3, 1.3), roughnessMap: arm, aoMap: arm, roughness: 1, metalness: 0, color: 0x8a837b });
    const m = new THREE.Mesh(geo, mat), bb = geo.boundingBox, w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z), k = size / w;
    const px = cx + x, pz = cz + z;
    m.scale.set(k, k * 1.05, k); m.rotation.set(.08, yaw, -.05);
    m.position.set(px, T.h(px, pz) - bb.min.y * k - (bb.max.y - bb.min.y) * k * .22, pz);
    m.castShadow = m.receiveShadow = true; scene.add(m);
    return m;
  }));

  const pebbles = createPebbles({ rocks, heightAt: T.h, region: sand, sand, count: narrow ? 80 : 150 });
  pebbles.objects.forEach((o) => scene.add(o));

  /* light: one low sun, earthshine and regolith bounce as fill */
  const sun = new THREE.DirectionalLight(0xffdcb4, C.sunI);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(narrow ? 2048 : 4096, narrow ? 2048 : 4096);
  sun.shadow.bias = -.0002; sun.shadow.normalBias = .05; sun.shadow.radius = 2.5; sun.shadow.blurSamples = 12;
  {
    const mid = eye0.clone().addScaledVector(fwd0, 60);
    sun.target.position.copy(mid); sun.position.copy(mid).addScaledVector(sunDir, 2000);
    const lv = new THREE.Matrix4().lookAt(sun.position, sun.target.position, new THREE.Vector3(0, 1, 0)).setPosition(sun.position).invert();
    const box = new THREE.Box3();
    for (const [d, r] of [[8, 14], [40, 40], [140, 90]]) {
      const c = eye0.clone().addScaledVector(fwd0, d);
      for (const ox of [-r, r]) for (const oz of [-r, r]) for (const y of [T.h(c.x, c.z) - 8, T.h(c.x, c.z) + 14]) box.expandByPoint(new THREE.Vector3(c.x + ox, y, c.z + oz).applyMatrix4(lv));
    }
    const cam = sun.shadow.camera;
    cam.left = box.min.x; cam.right = box.max.x; cam.bottom = box.min.y; cam.top = box.max.y; cam.near = -box.max.z - 50; cam.far = -box.min.z + 50;
    cam.updateProjectionMatrix();
  }
  scene.add(new THREE.HemisphereLight(new THREE.Color(.045, .058, .085), new THREE.Color(.17, .15, .13), C.fill ?? 1.));

  /* the field, hanging in the sky; its local +z looks back toward the plain */
  const fDir = new THREE.Vector3(Math.sin(head + C.field.az) * Math.cos(C.field.el), Math.sin(C.field.el), -Math.cos(head + C.field.az) * Math.cos(C.field.el));
  const F = eye0.clone().addScaledVector(fDir, C.field.dist);
  const field = await createField({ DIR, fetchBin, tex, rocks, narrow, sun: sunDir, planet: new THREE.Vector3(...C.planet.dir).normalize() });
  const back = new THREE.Vector3(-fDir.x, 0, -fDir.z).normalize();
  field.group.position.copy(F); field.group.scale.setScalar(C.field.scale || 1);
  const FS = C.field.scale || 1;
  field.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(new THREE.Vector3(0, 1, 0), back).normalize(), new THREE.Vector3(0, 1, 0), back));
  field.group.updateMatrixWorld(true);
  scene.add(field.group);

  const dust = createDust({
    heightAt: T.h, field: field.group, sun: sunDir,
    area: [sc.x, sc.z - 4, 34, 46],
    counts: { kicked: narrow ? 700 : 1600, motes: narrow ? 220 : 520, space: narrow ? 500 : 1100 },
  });
  dust.objects.forEach((o) => scene.add(o));

  /* ---------- camera ---------- */
  const camera = new THREE.PerspectiveCamera(C.fov, 1, .1, 30000);
  // st: everything the page drives. k = 0 on the plain, 1 among the bodies
  const st = {
    k: 0,
    sx: 0, sy: 0, syaw: 0, spitch: 0,                         // plain: parallax and look
    oyaw: 0, opitch: 0, odist: 0, ox: 0, oy: 0,              // field: orbit, dolly, parallax
    look: -1, lookK: 0,                                       // attention toward a body
    sel: -1, approach: 0,                                     // the chosen body, and how close we are
  };
  const G0 = new THREE.Vector3(0, 12, 430);                    // gallery viewpoint, field-local
  const Fw = (v) => v.clone().applyMatrix4(field.group.matrixWorld);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const cam = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), focus: 400, dof: 0 };

  function surfacePose(t, out) {
    const yaw = head + st.syaw, pitch = C.pitch + st.spitch;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const right = new THREE.Vector3(-Math.cos(yaw), 0, -Math.sin(yaw)).negate();
    const breathe = still ? 0 : Math.sin(t * .7) * .012;
    out.pos.copy(eye0).addScaledVector(right, st.sx * .55).add(tmp.set(0, st.sy * .22 + breathe, 0));
    out.tgt.copy(out.pos).addScaledVector(dir, 60);
    // attention: the view leans a little toward the body under the cursor
    if (st.look >= 0 && st.lookK > 0) {
      const to = Fw(field.bodies[st.look].pos).sub(out.pos).normalize();
      out.tgt.copy(out.pos).addScaledVector(dir.lerp(to, .06 * st.lookK).normalize(), 60);
    }
    return out;
  }
  function galleryPose(t, out) {
    // orbit the gallery viewpoint around the field centre
    const piv = new THREE.Vector3(0, 0, -40);
    const rel = G0.clone().sub(piv).multiplyScalar(1 + st.odist);
    rel.applyAxisAngle(up, st.oyaw);
    const side = new THREE.Vector3(1, 0, 0).applyAxisAngle(up, st.oyaw);
    rel.applyAxisAngle(side, -st.opitch);
    const p = piv.clone().add(rel).add(side.clone().multiplyScalar(st.ox * 9)).add(tmp.set(0, st.oy * 6, 0));
    let tg = piv.clone();
    // attention: look a little toward the body under the cursor
    if (st.look >= 0 && st.lookK > 0) tg.lerp(field.bodies[st.look].pos, .14 * st.lookK);
    // keep out of the bodies themselves
    for (const B of field.bodies) { const d = p.distanceTo(B.pos), m = B.radius * 1.9 + 4; if (d < m) p.add(tmp.subVectors(p, B.pos).setLength(m - d)); }
    out.pos.copy(Fw(p)); out.tgt.copy(Fw(tg));
    return out;
  }
  function approachPose(out) {
    const B = field.bodies[st.sel];
    const bp = Fw(B.pos), from = out.pos.clone().sub(bp).normalize();
    const right = new THREE.Vector3().crossVectors(from, up).normalize().negate();
    const portrait = camera.aspect < .9;
    const R = B.radius * FS, d = R * (portrait ? 4.4 : 3.3);
    const shift = portrait ? up.clone().multiplyScalar(-R * .9) : right.clone().multiplyScalar(-R * 1.25);
    return { pos: bp.clone().addScaledVector(from, d).add(shift), tgt: bp.clone().add(shift), dist: d };
  }
  const A = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() }, Bp = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  function placeCamera(t) {
    const k = st.k;
    if (k <= 0) surfacePose(t, A);
    else if (k >= 1) galleryPose(t, A);
    else {
      // rise: lift off the plain, turn toward the field, and travel up into it
      surfacePose(t, A); galleryPose(t, Bp);
      const e = smooth(k);
      const P0 = A.pos, P3 = Bp.pos;
      const P1 = P0.clone().add(tmp.set(0, 160, 0)).addScaledVector(fDir, 120);
      const P2 = P3.clone().addScaledVector(tmp2.subVectors(P0, P3).normalize(), 520).add(tmp.set(0, -40, 0));
      const u = 1 - e;
      const pos = P0.clone().multiplyScalar(u * u * u).addScaledVector(P1, 3 * u * u * e).addScaledVector(P2, 3 * u * e * e).addScaledVector(P3, e * e * e);
      const lk = smooth(clamp01((k - .02) / .55));
      const tgt = A.tgt.clone().lerp(F, lk).lerp(Bp.tgt, smooth(clamp01((k - .5) / .5)));
      A.pos.copy(pos); A.tgt.copy(tgt);
    }
    let focus = A.pos.distanceTo(F), dof = 0;
    if (k > .6) {
      dof = smooth(clamp01((k - .6) / .4)) * .55;
      if (st.look >= 0) focus += (A.pos.distanceTo(Fw(field.bodies[st.look].pos)) - focus) * st.lookK;
    }
    if (st.sel >= 0 && st.approach > 0) {
      const e = smooth(st.approach), P = approachPose(A);
      A.pos.lerp(P.pos, e); A.tgt.lerp(P.tgt, e);
      focus += (A.pos.distanceTo(Fw(field.bodies[st.sel].pos)) - focus) * Math.min(1, e * 1.5);
      dof = Math.max(dof, .55 + .45 * e);
    }
    camera.position.copy(A.pos); camera.lookAt(A.tgt);
    camera.updateMatrixWorld();
    cam.focus = focus; cam.dof = dof;
  }

  /* ---------- targets and passes ---------- */
  let W = 1, H = 1, quality = 1;
  const rtOpts = { type: THREE.HalfFloatType, depthBuffer: false };
  const msaa = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1, THREE.UnsignedIntType) });
  const acc = [new THREE.WebGLRenderTarget(1, 1, rtOpts), new THREE.WebGLRenderTarget(1, 1, rtOpts)];
  const quad = new THREE.PlaneGeometry(2, 2), ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const blendMat = new THREE.ShaderMaterial({ vertexShader: COMPOSITE_VS, fragmentShader: BLEND_FS, uniforms: { tPrev: { value: null }, tCur: { value: null }, uW: { value: 1 } }, depthTest: false, depthWrite: false });
  const U = {
    tScene: { value: null }, tDepth: { value: msaa.depthTexture }, uInvVP: { value: new THREE.Matrix4() }, uCam: { value: new THREE.Vector3() },
    uSun: { value: sunDir }, uPlanet: { value: new THREE.Vector3(...C.planet.dir).normalize() }, uPlanetSize: { value: C.planet.size }, uFog: { value: FOG },
    uTime: { value: 0 }, uExposure: { value: C.exposure }, uNear: { value: camera.near }, uFar: { value: camera.far }, uDof: { value: new THREE.Vector3() },
    uRes: { value: new THREE.Vector2() }, uVeil: { value: 0 }, uGrain: { value: .018 }, uSunUv: { value: new THREE.Vector2() }, uSunOn: { value: 0 },
  };
  const compMat = new THREE.ShaderMaterial({ vertexShader: COMPOSITE_VS, fragmentShader: COMPOSITE_FS, uniforms: U, depthTest: false, depthWrite: false });
  const blendScene = new THREE.Scene(), compScene = new THREE.Scene();
  blendScene.add(new THREE.Mesh(quad, blendMat)); compScene.add(new THREE.Mesh(quad, compMat));

  let n = 0, cur = 0, live = true, dirty = true, shadowDirty = true;
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, narrow ? 2 : 1.5) * (opts.scale || 1) * quality;
    W = Math.max(2, Math.round(r.width * dpr)); H = Math.max(2, Math.round(r.height * dpr));
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    msaa.setSize(W, H); acc.forEach((a) => a.setSize(W, H));
    camera.aspect = W / H;
    camera.fov = W / H < 1 ? C.fov * (1 + .75 * (1 - W / H)) : C.fov;     // portrait: a wider lens
    camera.updateProjectionMatrix();
    field.layout(W / H);
    U.uRes.value.set(W, H); n = 0; dirty = true;
  }

  /* GPU time, where the browser exposes it, so quality adapts to the real cost of a frame */
  const gl = renderer.getContext(), tq = gl.getExtension('EXT_disjoint_timer_query_webgl2');
  const timing = { gpu: 0, queries: [], samples: [] };
  function beginTimer() { if (!tq || timing.queries.length > 3) return null; const q = gl.createQuery(); gl.beginQuery(tq.TIME_ELAPSED_EXT, q); return q; }
  function endTimer(q) { if (!q) return; gl.endQuery(tq.TIME_ELAPSED_EXT); timing.queries.push(q); }
  function pollTimers() {
    while (timing.queries.length) {
      const q = timing.queries[0];
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) break;
      const ok = !gl.getParameter(tq.GPU_DISJOINT_EXT), ns = gl.getQueryParameter(q, gl.QUERY_RESULT);
      gl.deleteQuery(q); timing.queries.shift();
      if (ok) { timing.gpu = timing.gpu ? timing.gpu * .9 + ns / 1e6 * .1 : ns / 1e6; timing.samples.push(ns / 1e6); if (timing.samples.length > 240) timing.samples.shift(); }
    }
  }

  function renderScene(t) {
    placeCamera(t);
    if (!live && n < ACCUM) {
      const jx = halton(n + 1, 2) - .5, jy = halton(n + 1, 3) - .5;
      camera.setViewOffset(W, H, jx, jy, W, H);
    }
    renderer.shadowMap.autoUpdate = false;
    if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
    renderer.setRenderTarget(msaa); renderer.clear(); renderer.render(scene, camera);
    camera.clearViewOffset();
    const prev = acc[cur], next = acc[1 - cur];
    blendMat.uniforms.tPrev.value = prev.texture; blendMat.uniforms.tCur.value = msaa.texture;
    blendMat.uniforms.uW.value = live ? 1 : 1 / (n + 1);
    renderer.setRenderTarget(next); renderer.render(blendScene, ortho);
    cur = 1 - cur; n = live ? 0 : n + 1;
  }
  function composite(t) {
    U.uTime.value = t;
    U.tScene.value = acc[cur].texture;
    U.uCam.value.copy(camera.position);
    U.uInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    const sp = camera.position.clone().addScaledVector(sunDir, 1e4).project(camera);
    U.uSunOn.value = sp.z < 1 && Math.abs(sp.x) < 1.2 && Math.abs(sp.y) < 1.2 ? 1 : 0;
    U.uSunUv.value.set(sp.x * .5 + .5, sp.y * .5 + .5);
    U.uDof.value.set(cam.focus, 15 * H / 1000, cam.dof);
    renderer.setRenderTarget(null); renderer.render(compScene, ortho);
  }

  let last = 0;
  /** t: seconds */
  function frame(t, input = {}) {
    const dt = Math.min(.05, Math.max(0, t - (last || t))); last = t;
    pollTimers();
    // simulation
    const touch = input.touch || null;
    field.lod(!narrow || st.k > .45);
    field.update(dt, t, { touch, still });
    const sandMoved = sand.step(dt);
    sandU.tSand.value = sand.texture;
    if (pebbles.update(dt)) shadowDirty = true;
    dust.update(dt, t, { scale: H / (2 * Math.tan(camera.fov * Math.PI / 360)), still });
    const animating = !still || sandMoved || dirty || st.k % 1 !== 0;
    if (animating) live = true;
    const q = beginTimer();
    if (dirty || live || n < ACCUM) { renderScene(t); dirty = false; }
    composite(t);
    endTimer(q);
  }

  /* ---------- picking ---------- */
  const ray = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  function rayAt(x, y) {
    const r = canvas.getBoundingClientRect();
    ndc.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray;
  }
  /** where a screen point meets the ground, or null (sky, or too far to touch) */
  function groundAt(x, y, maxD = 60) {
    const R = rayAt(x, y), o = R.origin, d = R.direction;
    if (d.y > -.005) return null;
    let t0 = 0, t = .3;
    const f = (t) => o.y + d.y * t - T.h(o.x + d.x * t, o.z + d.z * t);
    if (f(t) < 0) return null;
    while (t < maxD) { t0 = t; t += Math.max(.12, t * .04); if (f(t) < 0) break; }
    if (t >= maxD) return null;
    for (let i = 0; i < 12; i++) { const m = (t0 + t) / 2; if (f(m) < 0) t = m; else t0 = m; }
    const p = new THREE.Vector3().copy(o).addScaledVector(d, t);
    return { p, dist: t };
  }
  /** bodies near a screen point, nearest first: { i, d (px from rim, <0 inside), r (screen radius px) } */
  function bodiesAt(x, y) {
    const r = canvas.getBoundingClientRect(), out = [];
    const projH = r.height / (2 * Math.tan(camera.fov * Math.PI / 360));
    for (const B of field.bodies) {
      const wp = Fw(B.pos), v = wp.clone().project(camera);
      if (v.z > 1) continue;
      const sx = r.left + (v.x * .5 + .5) * r.width, sy = r.top + (-v.y * .5 + .5) * r.height;
      const dist = camera.position.distanceTo(wp), rad = B.radius * FS * .82 * projH / dist;
      out.push({ i: B.i, d: Math.hypot(x - sx, y - sy) - rad, r: rad, x: sx, y: sy, z: dist });
    }
    return out.sort((a, b) => (a.d < 0 && b.d < 0 ? a.z - b.z : a.d - b.d));
  }
  /** a body's screen position and radius */
  function bodyScreen(i) {
    const B = field.bodies[i], r = canvas.getBoundingClientRect(), wp = Fw(B.pos), v = wp.clone().project(camera);
    const projH = r.height / (2 * Math.tan(camera.fov * Math.PI / 360)), dist = camera.position.distanceTo(wp);
    return { x: r.left + (v.x * .5 + .5) * r.width, y: r.top + (-v.y * .5 + .5) * r.height, r: B.radius * FS * projH / dist, z: dist, behind: v.z > 1 };
  }
  /** turn a screen-space cursor movement over a body into a torque on it */
  function torqueFor(i, vx, vy) {
    const B = field.bodies[i], dist = camera.position.distanceTo(Fw(B.pos));
    const r = canvas.getBoundingClientRect(), m = dist * 2 * Math.tan(camera.fov * Math.PI / 360) / r.height;   // metres per px at the body
    const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0), upv = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 1), fw = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 2).negate();
    const v = right.multiplyScalar(vx * m).addScaledVector(upv, -vy * m);
    // drag the near face: rotation axis = view direction × surface velocity, in the field's own frame
    const omega = new THREE.Vector3().crossVectors(fw.negate(), v).divideScalar(Math.max(B.radius * FS, 1));
    const inv = new THREE.Quaternion().copy(field.group.quaternion).invert();
    return omega.applyQuaternion(inv).multiplyScalar(.22);          // the cursor grips lightly: a quarter of a real drag
  }

  resize();
  return {
    renderer, camera, scene, state: st, comp: C, uniforms: U, terrain: T, sand, pebbles, dust, field, timing,
    resize, frame, groundAt, bodiesAt, bodyScreen, torqueFor, rayAt,
    get quality() { return quality; },
    setQuality(q) { if (Math.abs(q - quality) < .01) return; quality = q; resize(); },
    set(p) { Object.assign(st, p); dirty = true; },
    moving(on) { live = on; if (!on) { n = 0; dirty = true; } },
    settled: () => !live && n >= ACCUM,
    destroy() { renderer.dispose(); },
  };
}
