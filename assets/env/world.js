// One universe, two places: the lunar plain where the visitor stands, and the field of bodies in its sky.
// Real geometry throughout: baked terrain with a live sand heightfield, scanned rocks and pebbles,
// ten baked asteroids. Live frames render at full resolution with 4x MSAA; when nothing moves, jittered
// frames accumulate into a supersampled still. Sky, sun, depth of field and grade are composited last.
import * as THREE from 'three';
import { makeTerrain, GRID, gridPoint } from './terrain.js?v=332';
import { COMPOSITIONS } from './compositions.js?v=332';
import { createSand, SAND_VERTEX_HEAD, SAND_VERTEX, SAND_FRAGMENT_HEAD, SAND_FRAGMENT } from './sand.js?v=332';
import { createField } from './field.js?v=332';
import { createDust } from './dust.js?v=332';
import { createPebbles } from './pebbles.js?v=332';
import { createEarth } from './earth.js?v=332';
import { SEG, locate, flight, smoothstep as sstep, span } from './journey.js?v=332';
import { createBloom } from './deep.js?v=332';

const DIR = new URL('./', import.meta.url).href;
const ACCUM = 24;

const fetchRaw = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(u + ' ' + r.status); return r.arrayBuffer(); };
// the largest meshes also ship gzipped beside the original (the same bytes, a third to a half the download).
// Only used where the browser can inflate them; if the copy is missing, or a server has already inflated it, the
// original or the inflated bytes are used as they are
const GZ = /(astronaut\/emu|astronaut\/astro|terrain-plain|deep\/moon-h)\.bin/;
const fetchBin = async (u) => {
  if (!GZ.test(u) || typeof DecompressionStream !== 'function') return fetchRaw(u);
  try {
    const b = await fetchRaw(u.replace('.bin', '.bin.gz')), h = new Uint8Array(b, 0, 2);
    if (h[0] !== 0x1f || h[1] !== 0x8b) return b;
    return await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  } catch { return fetchRaw(u); }
};
const texLoader = new THREE.TextureLoader();
const tex = (u, srgb) => new Promise((res, rej) => texLoader.load(u, (t) => {
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; res(t);
}, undefined, rej));
// large images decoded off the main thread, already the right way up, so uploading them is only a copy
const texDecoded = (u, srgb) => (typeof createImageBitmap !== 'function' ? tex(u, srgb) : fetch(u).then((r) => r.blob())
  .then((b) => createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }))
  .then((bm) => { const t = new THREE.Texture(bm); t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; })
  .catch(() => tex(u, srgb)));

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
uniform float uPlanetSize, uTime, uExposure, uVeil, uGlare, uGrain, uNear, uFar, uSat, uGround, uEarth, uCloudT;
uniform vec4 uHot;
uniform sampler2D tDay, tNightCloud; uniform mat3 uEarthRot;
uniform vec3 uDof;                     // focus distance (m), blur scale (px), amount 0..1
uniform vec2 uRes, uSunUv; uniform float uSunOn;
uniform sampler2D tBloom; uniform float uBloom;
uniform vec4 uHeat, uWarp;          // deep space only: heat over the Sun's limb (centre, radius, amount); a flight's speed (centre, amount, 0)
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
vec3 earth(vec3 n, vec3 d, vec3 rt, vec3 up, float mu){
  // as the visitor turns to it, the planet is Earth: real maps, lit from the right so day and night both show
  vec3 g = uEarthRot * n;
  float lon = atan(g.x, g.z), lat = asin(clamp(g.y, -1., 1.));
  vec2 uv = vec2(lon / 6.2831853 + .5, lat / 3.1415927 + .5);
  // the longitude seam: take derivatives from whichever of two wrapped coordinates is continuous here
  float ua = uv.x, ub = fract(uv.x + .5);
  vec2 dx = vec2(dFdx(ua), dFdx(uv.y)), dy = vec2(dFdy(ua), dFdy(uv.y));
  if (abs(dFdx(ub)) + abs(dFdy(ub)) < abs(dx.x) + abs(dy.x)) { dx.x = dFdx(ub); dy.x = dFdy(ub); }
  vec3 day = textureGrad(tDay, uv, dx, dy).rgb;
  vec2 nc = textureGrad(tNightCloud, uv, dx, dy).rg;
  // the clouds drift a little over the ground, and shade it
  float cl = textureGrad(tNightCloud, uv + vec2(uCloudT * .00012, 0.), dx, dy).g;
  vec3 sunE = normalize(rt * .62 + up * .2 - uPlanet * .85);
  float ndl = dot(n, sunE), dayK = smoothstep(-.12, .22, ndl);
  vec3 c = day * mix(.06, 1.15, dayK) * (1. - cl * .35 * dayK);
  c = mix(c, vec3(.92, .94, .97) * (.05 + 1.05 * dayK), cl * .85);
  vec3 lights = vec3(1., .72, .4) * pow(nc.r, 2.2) * 1.6;
  c += lights * (1. - smoothstep(-.18, .05, ndl)) * (1. - cl * .8);
  // the place the visitor is looking at: a warm, soft light on the ground there, like a city seen from orbit
  float hd = 1. - dot(g, uHot.xyz);
  c += vec3(1., .78, .5) * uHot.w * (exp(-hd * 9000.) * .9 + exp(-hd * 900.) * .12) * (.5 + .5 * (1. - dayK));
  c += vec3(.35, .55, 1.) * pow(1. - mu, 3.) * .6 * smoothstep(-.25, .4, ndl);      // the air at the limb
  c += vec3(1., .9, .75) * pow(max(0., dot(reflect(-sunE, n), -d)), 60.) * .25 * dayK * (1. - cl) * step(dot(day, vec3(1.)), .25);   // sunglint
  return c;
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
  limbLit = mix(limbLit, smoothstep(-.5, .5, dot(ln, normalize(rt * .62 + up * .2))) * 1.6, uEarth);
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
  if (uEarth > 0.) c = mix(c, earth(n, d, rt, up, mu), uEarth);
  return c;
}
vec3 aces(vec3 x){ return clamp((x * (2.51 * x + .03)) / (x * (2.43 * x + .59) + .14), 0., 1.); }
vec3 toSRGB(vec3 c){ return mix(c * 12.92, 1.055 * pow(c, vec3(1. / 2.4)) - .055, step(.0031308, c)); }
float lin(float d){ return uNear * uFar / (uFar - d * (uFar - uNear)); }
float coc(float z){ return min(uDof.y, uDof.y * abs(z - uDof.x) / max(z, 1.)) * uDof.z; }
void main(){
  vec2 uvS = vUv;
  if (uHeat.w > 0.) {
    // hot air does not exist out there, but the corona's light does ripple: a fine shimmer just above the limb
    vec2 q = (vUv - uHeat.xy) * vec2(uRes.x / uRes.y, 1.); float hh = (length(q) - uHeat.z) / max(uHeat.z, .05);
    float m = smoothstep(-.004, .01, hh) * exp(-max(hh, 0.) * 14.) * uHeat.w;
    vec2 f = gl_FragCoord.xy / uRes.y;
    uvS += vec2(sin(f.y * 310. + uTime * 4.1 + sin(f.x * 90. + uTime * 1.3) * 2.), sin(f.x * 260. - uTime * 3.3 + sin(f.y * 70.) * 2.)) * m * .0009;
  }
  vec4 s = texture2D(tScene, uvS);
  if (uWarp.z > 0.) {
    // speed: the frame drawn out along lines from the point the flight heads for
    vec2 dir = uWarp.xy - uvS; vec4 a = s; float ws = 1.;
    for (int i = 1; i < 14; i++) { float f = float(i) / 13., w = 1. - f * .6; a += texture2D(tScene, uvS + dir * f * uWarp.z * .22) * w; ws += w; }
    s = a / ws;
  }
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
  sky += vec3(.07, .06, .055) * exp(-abs(d.y) * 40.) * smoothstep(900., 100., uCam.y) * uGround;
  float cov = clamp(s.a, 0., 1.);
  vec3 c = s.rgb + sky * (1. - cov);
  if (uBloom > 0.) c += texture2D(tBloom, vUv).rgb * uBloom;
  float sv = 0.;
  if (uSunOn > 0.) {
    for (int i = 0; i < 9; i++) { vec2 o = vec2(float(i % 3) - 1., float(i / 3) - 1.) * 2.5 / uRes; sv += 1. - clamp(texture2D(tScene, uSunUv + o).a, 0., 1.); }
    sv /= 9.;
    c += vec3(1., .96, .9) * sv * (pow(sd, 1800.) * .25 + pow(sd, 120.) * .035 + pow(sd, 12.) * .006);
  }
  c *= uExposure;
  c = aces(c);
  float L = dot(c, vec3(.2126, .7152, .0722));
  c = mix(c, vec3(L), uSat);
  c *= mix(vec3(.9, .96, 1.08), vec3(1.06, 1., .9), smoothstep(.04, .55, L));        // charcoal-blue shadows, warm stone light
  vec2 p = vUv - .5; p.x *= uRes.x / uRes.y;
  c *= 1. - .32 * smoothstep(.45, 1.15, length(p));
  c += (h21(gl_FragCoord.xy + vec2(floor(fract(uTime * .37) * 977.), floor(fract(uTime * .61) * 613.))) - .5) * uGrain;
  c = mix(c, vec3(1., .975, .94), uGlare);                                           // the light between two places (nebula → station)
  c = mix(c, vec3(0.), uVeil);
  gl_FragColor = vec4(toSRGB(max(c, 0.)), 1.);
}`;
const BLEND_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tPrev, tCur; uniform float uW;
void main(){ vec4 c = texture2D(tCur, vUv); gl_FragColor = uW >= 1. ? c : mix(texture2D(tPrev, vUv), c, uW); }`;
// the two sides of a handover between worlds, each finished (exposure, glare, speed), dissolved by the flight's progress
const MIX_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tA, tB; uniform float uW;
void main(){ gl_FragColor = mix(texture2D(tA, vUv), texture2D(tB, vUv), uW); }`;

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
  const plain = [terrain];
  rocks.forEach((R, k) => ['near', 'far'].forEach((band) => {
    const list = place[band][k]; if (!list.length) return;
    const im = new THREE.InstancedMesh(band === 'near' ? R.near : R.far, R.mat, list.length);
    list.forEach((m, i) => im.setMatrixAt(i, m));
    im.castShadow = band === 'near'; im.receiveShadow = true; im.frustumCulled = false; scene.add(im); plain.push(im);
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

  plain.push(...hero);
  const pebbles = createPebbles({ rocks, heightAt: T.h, region: sand, sand, count: narrow ? 80 : 150 });
  pebbles.objects.forEach((o) => { scene.add(o); plain.push(o); });
  // the ground's light, which the flight up to the field takes down to nothing before the ground stops being drawn
  const plainFade = { value: 1 };
  let dustLit = 1, dustCol = null;
  new Set(plain.flatMap((o) => [o.material].flat()).filter(Boolean)).forEach((m) => {
    const prev = m.onBeforeCompile, key = (prev && prev !== THREE.Material.prototype.onBeforeCompile ? prev.toString() : '') + '|plainFade';
    m.onBeforeCompile = (sh, r) => {
      prev?.call(m, sh, r);
      sh.uniforms.uPlainFade = plainFade;
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPlainFade;')
        .replace('#include <opaque_fragment>', 'outgoingLight *= uPlainFade;\n#include <opaque_fragment>')
        .replace('#include <fog_fragment>', '#include <fog_fragment>\ngl_FragColor.rgb *= uPlainFade;');
    };
    m.customProgramCacheKey = () => key;
    m.needsUpdate = true;
  });

  /* light: one low sun, earthshine and regolith bounce as fill */
  const sun = new THREE.DirectionalLight(0xffdcb4, C.sunI);
  scene.add(sun, sun.target);
  sun.castShadow = true;
  sun.shadow.mapSize.set(narrow ? 2048 : 4096, narrow ? 2048 : 4096);
  sun.shadow.bias = -.0002; sun.shadow.normalBias = .05; sun.shadow.radius = 2.5; sun.shadow.blurSamples = 12;
  /* the shadow map is fitted to wherever the visitor is: the near plain, or one of the places in space */
  function fitShadow(points, mid) {
    sun.target.position.copy(mid); sun.position.copy(mid).addScaledVector(sunDir, 2000);
    const lv = new THREE.Matrix4().lookAt(sun.position, sun.target.position, new THREE.Vector3(0, 1, 0)).setPosition(sun.position).invert();
    const box = new THREE.Box3();
    for (const p of points) box.expandByPoint(p.clone().applyMatrix4(lv));
    const cam = sun.shadow.camera;
    cam.left = box.min.x; cam.right = box.max.x; cam.bottom = box.min.y; cam.top = box.max.y; cam.near = -box.max.z - 50; cam.far = -box.min.z + 50;
    cam.updateProjectionMatrix(); sun.target.updateMatrixWorld(); sun.updateMatrixWorld();
  }
  const plainShadowPts = [];
  for (const [d, r] of [[8, 14], [40, 40], [140, 90]]) {
    const c = eye0.clone().addScaledVector(fwd0, d);
    for (const ox of [-r, r]) for (const oz of [-r, r]) for (const y of [T.h(c.x, c.z) - 8, T.h(c.x, c.z) + 14]) plainShadowPts.push(new THREE.Vector3(c.x + ox, y, c.z + oz));
  }
  const plainMid = eye0.clone().addScaledVector(fwd0, 60);
  const sphereShadow = (c, r) => { const pts = []; for (const x of [-r, r]) for (const y of [-r, r]) for (const z of [-r, r]) pts.push(c.clone().add(new THREE.Vector3(x, y, z))); return pts; };
  let shadowAt = 'plain';
  fitShadow(plainShadowPts, plainMid);
  const hemi = new THREE.HemisphereLight(new THREE.Color(.045, .058, .085), new THREE.Color(.17, .15, .13), C.fill ?? 1.);
  scene.add(hemi);
  // planetshine: the big world lights everything in space from its side, faint and blue
  const planetLight = new THREE.DirectionalLight(0x8fb0ff, 0);
  planetLight.position.copy(new THREE.Vector3(...C.planet.dir).normalize().multiplyScalar(1000));
  scene.add(planetLight);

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

  /* ---------- the places beyond the field ---------- */
  const fieldBack = new THREE.Vector3(0, 0, 1).applyQuaternion(field.group.quaternion);          // toward the plain
  const away = fieldBack.clone().negate();
  const side = new THREE.Vector3().crossVectors(away, new THREE.Vector3(0, 1, 0)).normalize();
  const A0 = F.clone().addScaledVector(away, 1150).addScaledVector(side, -70).add(new THREE.Vector3(0, 60, 0));
  const planetW = new THREE.Vector3(...C.planet.dir).normalize();
  // each place faces the arriving camera with the sun to one side, so it is modelled by light, never a silhouette
  const sunH = new THREE.Vector3(sunDir.x, 0, sunDir.z).normalize();
  const frontOf = (a, y = 0) => sunH.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), a).add(new THREE.Vector3(0, y, 0));
  // the station turns its back to the planet, so it hangs behind it, lit by the sun from the side
  const awayP = (mix, y) => new THREE.Vector3(-planetW.x, 0, -planetW.z).normalize().lerp(sunH, mix).normalize().add(new THREE.Vector3(0, y, 0));
  const aLook = A0.clone().add(frontOf(.95));
  const frameAt = (pos, look) => { const o = new THREE.Object3D(); o.position.copy(pos); o.lookAt(look); o.updateMatrixWorld(true); return o; };
  const L = (f, x, y, z) => f.localToWorld(new THREE.Vector3(x, y, z));
  const aF = frameAt(A0, aLook);
  // one installation: the station works a short way off the astronaut's left shoulder, so it is in view through the
  // approach and in the visor; the relay dish stands on a mast on the station's own truss
  const S0 = L(aF, ...(C.stationAt || [-44, -7, 22]));
  const sF = frameAt(S0, S0.clone().add(awayP(.55, .1)));
  const RELAY_ON = new THREE.Vector3(-12, 22.1, 0);            // station-local: the mast's foot sits on top of the truss
  const rF = new THREE.Object3D();
  {
    const h0 = awayP(.55, 0), h1 = awayP(.4, 0);
    const yaw = Math.atan2(h0.x * h1.z - h0.z * h1.x, h0.dot(h1)) * -1;
    rF.position.copy(L(sF, RELAY_ON.x, RELAY_ON.y, RELAY_ON.z));
    rF.quaternion.copy(sF.quaternion).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw));
    rF.updateMatrixWorld(true);
  }
  const R0 = rF.position.clone();
  let earthWarm = null;
  const earth = createEarth({ tex: texDecoded, DIR, planetDir: planetW, planetSize: C.planet.size });
  const places = { astro: null, station: null, relay: null, metals: null, deep: null };
  const loading = {};
  /* warming a place before it is seen: its textures go up to the GPU one per idle moment, and its shaders compile in
     parallel where the browser can, so the first frame it appears in costs no more than any other */
  const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 300 }) : setTimeout(f, 50));
  const warmTextures = (list) => new Promise((res) => {
    const q = [...new Set(list)];
    // a texture whose image is still on its way (version 0) goes back in the queue, so it is uploaded once it
    // arrives instead of on the frame that first shows it; it gives up after about a minute
    const tries = new Map();
    const step = () => {
      const t = q.shift(); if (!t) return res();
      if (t.version === 0 && !t.isRenderTargetTexture) { const n = (tries.get(t) || 0) + 1; tries.set(t, n); if (n < 600) q.push(t); return setTimeout(() => idle(step), 100); }
      try { renderer.initTexture(t); } catch { /* not ready */ }
      idle(step);
    };
    idle(step);
  });
  const texturesOf = (root) => {
    const out = [];
    root.traverse((o) => {
      (o.material ? [].concat(o.material) : []).forEach((m) => {
        for (const k in m) if (m[k]?.isTexture) out.push(m[k]);
        if (m.uniforms) for (const k in m.uniforms) if (m.uniforms[k]?.value?.isTexture) out.push(m.uniforms[k].value);
      });
    });
    return out;
  };
  async function warm(g) {
    await warmTextures(texturesOf(g));
    const was = g.visible; g.visible = true;
    const p = renderer.compileAsync ? renderer.compileAsync(g, camera, scene) : Promise.resolve(renderer.compile(g, camera, scene));
    g.visible = was;
    try { await p; } catch { /* compiled on first use instead */ }
    // its geometry goes up to the GPU now too: drawn once into a 1×1 target, alone with the lights, in a quiet moment
    await new Promise((res) => idle(() => {
      const hidden = [], culled = [], prevRT = renderer.getRenderTarget(), au = renderer.shadowMap.autoUpdate;
      try {
        for (const c of scene.children) if (c !== g && !c.isLight && c.visible) { c.visible = false; hidden.push(c); }
        g.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.push(o); } });
        g.visible = true; renderer.shadowMap.autoUpdate = false;
        renderer.setRenderTarget(primeRT); renderer.render(scene, camera);
      } catch { /* uploaded on first use */ }
      renderer.setRenderTarget(prevRT); renderer.shadowMap.autoUpdate = au; g.visible = was;
      hidden.forEach((c) => { c.visible = true; }); culled.forEach((o) => { o.frustumCulled = true; });
      res();
    }));
  }
  const primeRT = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  async function ensure(name) {
    if (places[name]) return places[name];
    if (loading[name]) return loading[name];
    loading[name] = (async () => {
      if (name === 'deep') {
        const { createDeep } = await import('./deep.js?v=332');
        places.deep = await createDeep({ renderer, narrow, texDecoded, fetchBin });
        places.deep.S.sunAxis = sunDir.clone();
        // the glow pass is first needed mid-flight; its targets and shaders are made in a quiet moment beforehand
        (window.requestIdleCallback || setTimeout)(() => {
          if (!W || !H) return;
          const prev = renderer.getRenderTarget();
          try { (bloom ||= createBloom(renderer)).render(acc[cur].texture, W, H, 1); } catch { /* made on first use */ }
          renderer.setRenderTarget(prev);
        });
        return places.deep;
      }
      if (name === 'astro') {
        const { createAstronaut } = await import('./astronaut.js?v=332');
        const a = await createAstronaut({ DIR, fetchBin, tex, narrow, sunDir, planetDir: planetW });
        a.group.position.copy(A0);
        // it faces back toward the field, turned a little so the sun rakes across the helmet
        a.group.lookAt(aLook);
        a.group.updateMatrixWorld(true);
        a.setStation(L(sF, 0, 3, 0), L(sF, 0, 1, 0).sub(S0), 30);
        a.group.visible = false; scene.add(a.group);
        await warm(a.group);
        return (places.astro = a);
      }
      const mod = await import('./station.js?v=332');
      // the metals are sampled inside a custom shader, out of reach of texturesOf: they are warmed here directly
      if (!places.metals) { places.metals = await (loading.metals ||= mod.loadMetals(DIR, tex)); warmTextures(Object.values(places.metals).flatMap((m) => Object.values(m))); }
      if (name === 'station') {
        const s = mod.createStation(places.metals, { sunDir });
        s.group.position.copy(S0);
        s.group.quaternion.copy(sF.quaternion);
        s.group.updateMatrixWorld(true);
        s.orient(sunDir.clone().applyQuaternion(s.group.quaternion.clone().invert()));
        s.group.visible = false; scene.add(s.group);
        await warm(s.group);
        return (places.station = s);
      }
      if (name === 'relay') {
        const r = mod.createRelay(places.metals, { sunDir });
        r.group.position.copy(R0);
        r.group.quaternion.copy(rF.quaternion);
        r.group.updateMatrixWorld(true);
        r.group.visible = false; scene.add(r.group);
        await warm(r.group);
        return (places.relay = r);
      }
    })();
    return loading[name];
  }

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
    j: 0, k: 0,                                              // j: the journey 0..1; k: how far into space (derived)
    look2: new THREE.Vector2(),                              // pointer, -1..1, for the places in space
    sx: 0, sy: 0, syaw: 0, spitch: 0, meet: 0,                         // plain: parallax and look
    oyaw: 0, opitch: 0, odist: 0, ox: 0, oy: 0,              // field: orbit, dolly, parallax
    look: -1, lookK: 0,                                       // attention toward a body
    sel: -1, approach: 0, dive: 0,                                     // the chosen body, and how close we are
  };
  const G0 = new THREE.Vector3(0, 12, 430);                    // gallery viewpoint, field-local
  const Fw = (v) => v.clone().applyMatrix4(field.group.matrixWorld);
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  const cam = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), focus: 400, dof: 0 };

  function surfacePose(t, out) {
    // meeting Lisandro: the view lifts a touch toward the sky and draws a step closer
    const yaw = head + st.syaw - .012 * st.meet, pitch = C.pitch + st.spitch + .018 * st.meet;
    const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const right = new THREE.Vector3(-Math.cos(yaw), 0, -Math.sin(yaw)).negate();
    const breathe = still ? 0 : Math.sin(t * .7) * .012;
    out.pos.copy(eye0).addScaledVector(right, st.sx * .55).add(tmp.set(0, st.sy * .22 + breathe, 0)).addScaledVector(dir, .35 * st.meet);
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
  /* frames for the places in space exist from the start, so flights can be planned before their models arrive */
  const curve = (pts, u) => new THREE.CatmullRomCurve3(pts, false, 'centripetal', .5).getPoint(Math.max(0, Math.min(1, u)));
  const view = { fov: C.fov, near: .1, far: 30000, focus: 400, dof: 0, exposure: C.exposure, sat: .42, ground: 1, reveal: 0, near01: 0, bloom: 0, bloomT: 1, deep: null };
  const helmetW = new THREE.Vector3(), camRight = new THREE.Vector3(), camUp = new THREE.Vector3();

  /* the encounter: u 0 = a speck in open space, 1 = at the helmet */
  function astroPose(u, dwell, out) {
    const e = flight(u), portrait = camera.aspect < .9;
    const d = Math.exp(Math.log(70) + (Math.log(portrait ? 2.9 : 2.35) - Math.log(70)) * e) * (1 - .08 * dwell);
    const az = .85 * (1 - e) + .05 - .05 * dwell + st.look2.x * .07 * e, el = .24 * (1 - e) + .03 + st.look2.y * .04 * e;
    const dir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).transformDirection(aF.matrixWorld);
    if (places.astro) (places.astro.helmetRest || places.astro.helmetWorld)(helmetW); else helmetW.copy(L(aF, 0, 1.714, .03));
    const body = L(aF, 0, 1.0, 0);
    const w = sstep(6, 1.1, d);
    const centre = body.clone().lerp(helmetW, w);
    out.pos.copy(centre).addScaledVector(dir, d);
    camRight.crossVectors(dir.clone().negate(), up).normalize(); camUp.crossVectors(camRight, dir.clone().negate()).normalize();
    out.tgt.copy(centre);
    // the astronaut stands in the right third (high on a phone), leaving the left for the words and the middle for photographs
    if (portrait) out.tgt.addScaledVector(camUp, -.3 * d * w); else out.tgt.addScaledVector(camRight, -.3 * d * w);
    view.fov = C.fov + (34 - C.fov) * e; view.near = Math.max(.008, Math.min(.1, d * .03));
    view.focus = d; view.dof = .45 * sstep(.35, .9, e);
    return out;
  }
  function labPose(u, out) {
    const a = .38 + u * .09 + st.look2.x * .05;
    const base = new THREE.Vector3(12.5, 2.4 + st.look2.y * .4, 23).applyAxisAngle(up, a);
    out.pos.copy(L(sF, base.x, base.y, base.z));
    const portrait = camera.aspect < .9;
    out.tgt.copy(L(sF, portrait ? .6 : -3.6, portrait ? -6 : 0, 1.6));
    if (!portrait) {                                   // the station sits right of the words
      const fwd = out.tgt.clone().sub(out.pos), dist = fwd.length(); fwd.normalize();
      out.tgt.addScaledVector(camRight.crossVectors(fwd, up).normalize(), -.3 * dist);
    }
    view.fov = 40; view.near = .05; view.focus = out.pos.distanceTo(L(sF, .6, -1.1, 2.6)); view.dof = .35;
    return out;
  }
  function contactPose(u, out) {
    const a = -u * .07 + st.look2.x * .04;
    const base = new THREE.Vector3(-8, -2 + st.look2.y * .3, 30).applyAxisAngle(up, a);
    out.pos.copy(L(rF, base.x, base.y, base.z));
    const portrait = camera.aspect < .9;
    out.tgt.copy(L(rF, portrait ? 0 : 5, portrait ? 6 : 5.5, 0));
    view.fov = 42; view.near = .1; view.focus = out.pos.distanceTo(L(rF, 0, 3.2, 0)); view.dof = .28;
    return out;
  }
  /* Earth: over the astronaut's shoulder, the planet fills the sky; the globe sits right of the words */
  const eRt = new THREE.Vector3(), eUp = new THREE.Vector3();
  function earthPose(u, out) {
    if (places.astro) (places.astro.helmetRest || places.astro.helmetWorld)(helmetW); else helmetW.copy(L(aF, 0, 1.714, .03));
    const portrait = camera.aspect < .9;
    eRt.crossVectors(planetW, up).normalize(); eUp.crossVectors(eRt, planetW).normalize();
    const back = 3.2 + u * .35;
    out.pos.copy(helmetW).addScaledVector(planetW, -back).addScaledVector(eRt, portrait ? -.5 : -1.55).addScaledVector(eUp, portrait ? 1.25 : .62);
    out.pos.addScaledVector(eRt, st.look2.x * .12).addScaledVector(eUp, st.look2.y * .08);
    const aim = planetW.clone();
    if (portrait) aim.addScaledVector(eUp, .2); else aim.addScaledVector(eRt, -.16).addScaledVector(eUp, .04);
    out.tgt.copy(out.pos).addScaledVector(aim.normalize(), 100);
    view.fov = portrait ? 52 : 62; view.near = .05; view.focus = 4000; view.dof = .5;
    return out;
  }
  /* the reach: four stations on a wide arc round the installation, each looking outward, so the astronaut and the
     station are always behind the camera and the sky ahead is clear. From the Earth the arc turns away from the
     planet, a little further at each chapter, until only deep space is left. */
  const REACH = { trusted: -122, reviews: -88, education: -54, channel: -20 };     // azimuth of each look, degrees
  const RR = 300, RD = 110;                                             // arc radius; how far ahead of the camera each composition hangs
  const xF = {}, rU = new THREE.Vector3(0, 1, 0);
  for (const [ch, az] of Object.entries(REACH)) {
    const a = az * Math.PI / 180, f = new THREE.Vector3(Math.sin(a), .05, Math.cos(a)).normalize();
    xF[ch] = { o: A0.clone().addScaledVector(f, RR).add(new THREE.Vector3(0, 12, 0)), f, r: new THREE.Vector3().crossVectors(f, rU).normalize() };
    xF[ch].u = new THREE.Vector3().crossVectors(xF[ch].r, f).normalize();
  }
  /** a point in a chapter's own space: x to the right, y up, z away from the camera; the composition centres at (0, 0, 0) */
  const reachAt = (ch, x, y, z, out = new THREE.Vector3()) => { const R = xF[ch]; return out.copy(R.o).addScaledVector(R.r, x).addScaledVector(R.u, y).addScaledVector(R.f, z + RD); };
  function reachPose(ch, u, out) {
    const R = xF[ch], a = camera.aspect, portrait = a < .9;
    // the composition (about 70 m across) sits right of the words on a wide screen and above them on a phone;
    // on narrower windows the camera stands further back so all of it stays in view
    // wide: frame the composition (about 80 x 52 m) in the space right of the panel, standing back until it fits
    const T20 = Math.tan(20 * Math.PI / 180);
    let back = 0, side = 0, lift = 0;
    if (portrait) {
      // a phone: the composition fits the width and sits between the header and the words below
      const W = innerWidth, Hh = innerHeight, Tq = Math.tan(40 * (1 + .75 * (1 - a)) * Math.PI / 360);
      const ppm = Math.min((W / 2 - 12) / 40, (Hh * .2) / 26), dist = (Hh / 2) / Tq / Math.max(ppm, 1);
      back = Math.max(0, dist - RD);
      lift = -(1 - 2 * .29) * (RD + back) * Tq;
    } else {
      const W = innerWidth, Hh = innerHeight, panelR = Math.min(Math.max(.071 * W, 22), 120) + Math.min(.32 * W, 460), free = W - panelR;
      const ppm = Math.min((free / 2 - 36) / 40, (Hh / 2 - 90) / 26), dist = (Hh / 2) / T20 / Math.max(ppm, 1);
      back = Math.max(0, dist - RD);
      side = -((panelR + free / 2) / (W / 2) - 1) * (RD + back) * T20 * a;
    }
    const x = side + st.look2.x * 1.8, y = lift + st.look2.y * 1.1, z = -6 - back + u * 10;
    out.pos.copy(R.o).addScaledVector(R.r, x).addScaledVector(R.u, y).addScaledVector(R.f, z);
    out.tgt.copy(out.pos).addScaledVector(R.f, 100).addScaledVector(R.r, -st.look2.x * 3).addScaledVector(R.u, -st.look2.y * 2);
    view.fov = 40; view.near = .1; view.focus = RD; view.dof = 0;
    return out;
  }
  /** a flight between two chapters of the reach: out along the arc, the view turning with it */
  function reachFlight(a, b, e, out) {
    reachPose(a, 1, tA); reachPose(b, 0, tB);
    const mid = tA.pos.clone().lerp(tB.pos, .5).addScaledVector(xF[a].f.clone().add(xF[b].f).normalize(), 46).add(new THREE.Vector3(0, 10, 0));
    out.pos.copy(curve([tA.pos, mid, tB.pos], e));
    const d = tA.tgt.clone().sub(tA.pos).normalize().lerp(tB.tgt.clone().sub(tB.pos).normalize(), sstep(.08, .92, e)).normalize();
    out.tgt.copy(out.pos).addScaledVector(d, 100);
    view.fov = 40 + 5 * Math.sin(Math.PI * e) ** 2;
    return out;
  }
  function pushOut(p) {
    // keep flights out of the bodies themselves
    const inv = field.group.matrixWorld.clone().invert(), q = p.clone().applyMatrix4(inv);
    for (const B of field.bodies) { const dd = q.distanceTo(B.pos), m = B.radius * 1.9 + 4; if (dd < m) q.add(tmp.subVectors(q, B.pos).setLength(m - dd)); }
    return p.copy(q.applyMatrix4(field.group.matrixWorld));
  }
  const tA = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() }, tB = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
  const DEEP = { trusted: 'sun', reviews: 'galaxy', education: 'orbit', channel: 'nebula' };
  const DEEP_FLIGHT = { toTrusted: ['earth', 'sun'], toReviews: ['sun', 'galaxy'], toEducation: ['galaxy', 'orbit'], toChannel: ['orbit', 'nebula'], toLab: ['nebula', 'lab'] };
  /* where each flight changes worlds (eased progress), and the span either side over which the two are dissolved. Each side
     keeps to its own half: the one leaving holds its last frame as the next arrives, and the reverse going back. The
     dissolve follows the flight's progress, not time, so a visitor who stops in it sees the same frame either way. */
  const HANDOVER = { toTrusted: .42, toReviews: .5, toEducation: .5, toChannel: .5, toLab: .45 }, HW = .05;
  let eSide = 0, eH = .5;
  const fe = (u) => { const e = flight(u); return eSide < 0 ? Math.min(e, eH - 1e-4) : eSide > 0 ? Math.max(e, eH + 1e-4) : e; };
  const deepCtx = () => { const Wc = innerWidth, Hc = innerHeight, a = Wc / Hc; return { W: Wc, H: Hc, fov: a < 1 ? 40 * (1 + .75 * (1 - a)) : 40, look2: st.look2, still }; };
  let deepPointer = null, bloom = null;
  function placeCamera(t) {
    const { seg, u } = locate(st.j);
    view.phase = { id: seg.id, u }; view.warp = 0; view.heat = 1; view.flash = 1; view.glare = 0; view.warpSun = false; view.warpC ||= new THREE.Vector2(.5, .5); view.warpC.set(.5, .5);
    st.k = span(st.j, 'depart');
    view.fov = C.fov; view.near = .1; view.dof = 0; view.focus = 400;
    const k = st.k;
    switch (seg.id) {
      case 'home': surfacePose(t, A); break;
      case 'depart': {
        surfacePose(t, tA); galleryPose(t, tB);
        const e = flight(u);
        const pts = [tA.pos, L0(12, -.25, .95), L0(42, -2.4, 2.1), L0(125, 0, 21), eye0.clone().lerp(F, .45).add(new THREE.Vector3(0, 40, 0)), tB.pos];
        const tg = [tA.tgt, L0(60, 0, 1.1), L0(170, 0, 7), eye0.clone().addScaledVector(planetW, 2600), F.clone(), tB.tgt];
        A.pos.copy(curve(pts, e)); A.tgt.copy(curve(tg, sstep(0, 1, e)));
        view.fov = C.fov + 7 * Math.sin(Math.PI * e) ** 2;
        break;
      }
      case 'work': {
        const o = st.odist; st.odist = o - .06 * u; galleryPose(t, A); st.odist = o;
        break;
      }
      case 'beyond': {
        const o = st.odist; st.odist = o - .06; galleryPose(t, tA); st.odist = o;
        astroPose(0, 0, tB);
        const e = flight(u);
        const pts = [tA.pos, Fw(new THREE.Vector3(30, 18, 205)), Fw(new THREE.Vector3(-18, 2, -40)), Fw(new THREE.Vector3(12, -14, -330)), tB.pos];
        // leaving the field the camera turns to the planet, then finds the speck of the astronaut against it
        const tg = [tA.tgt, Fw(new THREE.Vector3(0, 0, -40)), A0.clone().lerp(F, .5).addScaledVector(planetW, 2600), A0.clone().addScaledVector(planetW, 900), tB.tgt];
        // the turn and the travel settle as the flight arrives, so the heading does not stop dead where the approach takes over
        const eT = e + (1 - (1 - e) * (1 - e) - e) * sstep(.4, 1, e);
        A.pos.copy(pushOut(curve(pts, e + (eT - e) * .8))); A.tgt.copy(curve(tg, eT));
        view.fov = C.fov + 4 * Math.sin(Math.PI * e) ** 2;
        break;
      }
      case 'approach': astroPose(u, 0, A); break;
      case 'about': astroPose(1, u, A); break;
      case 'toEarth': {
        astroPose(1, 1, tA); const fov0 = view.fov; earthPose(0, tB); const fE = view.fov;
        const e = flight(u);
        // back off the visor and over the shoulder, turning from the astronaut to the planet behind it
        const mid = helmetW.clone().addScaledVector(planetW, -2.2).addScaledVector(eRt, 1.6).addScaledVector(eUp, 1.1);
        A.pos.copy(curve([tA.pos, L(aF, .9, 2.1, 1.6), mid, tB.pos], e));
        A.tgt.copy(curve([tA.tgt, helmetW.clone().addScaledVector(planetW, 6), tB.pos.clone().addScaledVector(planetW, 60), tB.tgt], sstep(0, .95, e)));
        view.fov = fov0 + (fE - fov0) * sstep(.1, .9, e); view.near = .02 + .03 * e; view.dof = .5 * sstep(.6, 1, e); view.focus = 4000;
        break;
      }
      case 'earth': earthPose(u, A); break;
      case 'toTrusted': {
        // out of the planet's view and into the Sun's light: the head turns to the Sun and the glare takes the frame;
        // deep space takes the flight on from there (deep.js)
        earthPose(1, tA); const fov0 = view.fov;
        const e = fe(u), a = Math.min(1, e / .42);
        const d0 = tA.tgt.clone().sub(tA.pos).normalize(), d = d0.clone().lerp(sunDir, sstep(0, .85, a)).normalize();
        A.pos.copy(tA.pos).addScaledVector(d, 60 * Math.pow(a, 2.5)).addScaledVector(eUp, 2 * a);
        A.tgt.copy(A.pos).addScaledVector(d, 100);
        view.fov = fov0 + (40 - fov0) * sstep(0, .8, a); view.near = .05; view.dof = .5 * (1 - sstep(0, .3, a)); view.focus = 4000;
        view.flash = 1 + 7 * Math.pow(a, 3); view.warp = .5 * Math.pow(a, 2.6); view.warpSun = true;
        break;
      }
      case 'trusted': reachPose('trusted', u, A); break;
      case 'toReviews': reachFlight('trusted', 'reviews', fe(u), A); break;
      case 'reviews': reachPose('reviews', u, A); break;
      case 'toEducation': reachFlight('reviews', 'education', fe(u), A); break;
      case 'education': reachPose('education', u, A); break;
      case 'toChannel': reachFlight('education', 'channel', fe(u), A); break;
      case 'channel': reachPose('channel', u, A); break;
      case 'toLab': {
        // out of the nebula's light (deep.js) and home: the station comes up out of the glare and the camera settles by it
        labPose(0, tB);
        const e = fe(u), b = Math.max(0, (e - .45) / .55), eb = 1 - Math.pow(1 - b, 2.2);
        // in along the line the station is seen from at rest, from far out, settling at its place
        const back = tB.pos.clone().sub(tB.tgt).normalize(), side = new THREE.Vector3().crossVectors(back, up).normalize();
        const pts = [tB.pos.clone().addScaledVector(back, 900).addScaledVector(up, 160).addScaledVector(side, 120), tB.pos.clone().addScaledVector(back, 220).addScaledVector(up, 34).addScaledVector(side, 30), tB.pos.clone().addScaledVector(back, 50).addScaledVector(up, 6), tB.pos];
        A.pos.copy(curve(pts, eb)); A.tgt.copy(tB.tgt);
        view.fov = 40 + 6 * Math.pow(1 - b, 2); view.near = .05; view.dof = 0;
        view.flash = 1 + 5 * Math.pow(1 - b, 3); view.warp = .5 * Math.pow(1 - b, 2.4);
        view.glare = .86 * Math.pow(1 - sstep(0, .55, b), 1.6);           // the station comes up out of the same light the nebula ended in
        break;
      }
      case 'lab': labPose(u, A); break;
      case 'toContact': {
        labPose(1, tA); contactPose(0, tB);
        const e = flight(u);
        // up the relay's mast, from the station's truss to the dish
        const pts = [tA.pos, L(sF, 4, 8, 28), L(rF, -14, -12, 36), tB.pos];
        const tg = [tA.tgt, L(sF, -9, 8, 0), L(rF, 0, -2, 0), tB.tgt];
        A.pos.copy(curve(pts, e)); A.tgt.copy(curve(tg, e));
        view.fov = 40 + 2 * e + 4 * Math.sin(Math.PI * e) ** 2; view.dof = 0;
        break;
      }
      case 'contact': contactPose(u, A); break;
    }
    // depth of field and selection in the field of work
    if (seg.id === 'work' || (seg.id === 'depart' && u > .6) || (seg.id === 'beyond' && u < .3)) {
      let focus = A.pos.distanceTo(F), dof = 0;
      if (k > .6) {
        dof = smooth(clamp01((k - .6) / .4)) * .55 * (seg.id === 'beyond' ? 1 - u / .3 : 1);
        if (st.look >= 0) focus += (A.pos.distanceTo(Fw(field.bodies[st.look].pos)) - focus) * st.lookK;
      }
      if (seg.id === 'work' && st.sel >= 0 && st.approach > 0) {
        const e = smooth(st.approach), P = approachPose(A);
        A.pos.lerp(P.pos, e); A.tgt.lerp(P.tgt, e);
        focus += (A.pos.distanceTo(Fw(field.bodies[st.sel].pos)) - focus) * Math.min(1, e * 1.5);
        dof = Math.max(dof, .55 + .45 * e);
      }
      // into the project: the view turns square onto the body and passes through it as its surface opens
      if (seg.id === 'work' && st.sel >= 0) {
        const D = st.dive;
        field.bodies.forEach((B) => { B.U.uDive.value = B.i === st.sel ? D : 0; });
        if (D > 0) {
          const Bc = Fw(field.bodies[st.sel].pos), R = field.bodies[st.sel].radius * FS;
          const ein = D * D * D * (D * (6 * D - 15) + 10);
          const dir = tmp2.subVectors(Bc, A.pos).normalize();
          A.tgt.lerp(Bc, smooth(Math.min(1, D * 1.6)));
          A.pos.lerp(tmp.copy(Bc).addScaledVector(dir, R * .4), ein * .985);
          view.fov += 12 * ein;
          focus += (A.pos.distanceTo(Bc) * .9 - focus) * Math.min(1, D * 2);
          dof = dof + (.25 - dof) * D;
        }
      }
      view.focus = focus; view.dof = dof;
    }
    // the look of each place: exposure and grade follow the journey, so the suit and station are not blown out
    const sp = span(st.j, 'beyond', 'approach');
    view.exposure = C.exposure * (1 - .56 * sstep(0, .7, sp)) * (1 + .05 * span(st.j, 'toLab', 'lab')) * (1 - .14 * st.meet) * view.flash;
    view.sat = .42 - .14 * sstep(.4, 1, span(st.j, 'approach')) + .22 * span(st.j, 'toEarth') - .14 * span(st.j, 'toLab');
    view.ground = 1 - span(st.j, 'depart');
    view.reveal = sstep(.62, 1, span(st.j, 'approach')) ;
    view.near01 = sstep(.45, 1, span(st.j, 'approach'));
    // deep space: past Earth the four worlds of the reach are their own scene, framed by their own poses
    view.deep = null; view.far = 30000; view.bloom = 0;
    const Dp = places.deep; view.flying = !!DEEP_FLIGHT[seg.id];
    if (Dp) {
      const w = DEEP[seg.id] || null;
      if (DEEP_FLIGHT[seg.id]) { const fw = Dp.flight(seg.id, fe(u), deepCtx(), A, view); if (fw) view.deep = fw; }
      else if (w && Dp.ready(w)) { Dp.pose(w, u, deepCtx(), A, view); view.deep = w; }
    }
    if (camera.fov !== view.fov || camera.near !== view.near || camera.far !== view.far) { camera.fov = camera.aspect < 1 ? view.fov * (1 + .75 * (1 - camera.aspect)) : view.fov; camera.near = view.near; camera.far = view.far; camera.updateProjectionMatrix(); }
    camera.position.copy(A.pos); camera.up.copy(view.deep && A.up ? A.up : up); camera.lookAt(A.tgt); A.up = null;
    camera.updateMatrixWorld();
    cam.focus = view.focus; cam.dof = view.dof;
  }
  const L0 = (d, s, h) => { const p = eye0.clone().addScaledVector(fwd0, d).addScaledVector(new THREE.Vector3(-fwd0.z, 0, fwd0.x), s); p.y = T.h(p.x, p.z) + h; return p; };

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
    uRes: { value: new THREE.Vector2() }, uVeil: { value: 0 }, uGlare: { value: 0 }, uGrain: { value: .018 }, uSunUv: { value: new THREE.Vector2() }, uSunOn: { value: 0 }, uSat: { value: .42 }, uGround: { value: 1 }, tBloom: { value: null }, uBloom: { value: 0 }, uHeat: { value: new THREE.Vector4() }, uWarp: { value: new THREE.Vector4() },
    uEarth: earth.uniforms.uEarth, uCloudT: earth.uniforms.uCloudT, tDay: earth.uniforms.tDay, tNightCloud: earth.uniforms.tNightCloud, uEarthRot: earth.uniforms.uEarthRot, uHot: earth.uniforms.uHot,
  };
  const compMat = new THREE.ShaderMaterial({ vertexShader: COMPOSITE_VS, fragmentShader: COMPOSITE_FS, uniforms: U, depthTest: false, depthWrite: false });
  const blendScene = new THREE.Scene(), compScene = new THREE.Scene();
  blendScene.add(new THREE.Mesh(quad, blendMat)); compScene.add(new THREE.Mesh(quad, compMat));
  const mixMat = new THREE.ShaderMaterial({ vertexShader: COMPOSITE_VS, fragmentShader: MIX_FS, uniforms: { tA: { value: null }, tB: { value: null }, uW: { value: 0 } }, depthTest: false, depthWrite: false });
  const mixScene = new THREE.Scene(); mixScene.add(new THREE.Mesh(quad, mixMat));
  let sides = null;                                            // made the first time a handover is drawn
  function handover() {
    if (!places.deep || still) return null;
    const { seg, u } = locate(st.j), h = HANDOVER[seg.id];
    if (h == null) return null;
    const e = flight(u);
    return Math.abs(e - h) < HW ? { h, w: sstep(h - HW, h + HW, e) } : null;
  }

  let n = 0, cur = 0, live = true, dirty = true, shadowDirty = true;
  function resize() {
    const r = canvas.getBoundingClientRect();
    const dpr = Math.min(devicePixelRatio || 1, narrow ? 2 : 1.5) * (opts.scale || 1) * quality;
    W = Math.max(2, Math.round(r.width * dpr)); H = Math.max(2, Math.round(r.height * dpr));
    renderer.setPixelRatio(1); renderer.setSize(W, H, false);
    msaa.setSize(W, H); acc.forEach((a) => a.setSize(W, H)); sides?.forEach((a) => a.setSize(W, H));
    camera.aspect = W / H;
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

  // a place in deep space whose world is not ready yet: hold the last frame rather than draw the Moon in its stead
  let hold = false;
  const wantsDeep = () => { const id = locate(st.j).seg.id, f = DEEP_FLIGHT[id]; return !!DEEP[id] || (!!f && !f.some((w) => w === 'earth' || w === 'lab')); };
  function renderScene(t) {
    placeCamera(t);
    hold = !view.deep && wantsDeep();
    if (hold) return;
    if (!live && n < ACCUM) {
      const jx = halton(n + 1, 2) - .5, jy = halton(n + 1, 3) - .5;
      camera.setViewOffset(W, H, jx, jy, W, H);
    }
    renderer.shadowMap.autoUpdate = false;
    if (shadowDirty) { renderer.shadowMap.needsUpdate = true; shadowDirty = false; }
    if (view.deep) places.deep.update(1 / 60, t, { camera, show: [view.deep], pointer: deepPointer, px: Math.min(2, W / Math.max(1, canvas.getBoundingClientRect().width)), reduced: still, j: st.j, flying: view.flying });
    else if (places.deep) places.deep.update(0, t, { camera, show: [], j: st.j });
    renderer.setRenderTarget(msaa); renderer.clear(); renderer.render(view.deep ? places.deep.scene : scene, camera);
    camera.clearViewOffset();
    const prev = acc[cur], next = acc[1 - cur];
    blendMat.uniforms.tPrev.value = prev.texture; blendMat.uniforms.tCur.value = msaa.texture;
    blendMat.uniforms.uW.value = live ? 1 : 1 / (n + 1);
    renderer.setRenderTarget(next); renderer.render(blendScene, ortho);
    cur = 1 - cur; n = live ? 0 : n + 1;
    if (view.deep && view.bloom > 0) { (bloom ||= createBloom(renderer)).render(acc[cur].texture, W, H, view.bloomT); U.tBloom.value = bloom.texture(); U.uBloom.value = view.bloom; }
    else U.uBloom.value = 0;
  }
  function composite(t, target = null) {
    U.uTime.value = t;
    U.tScene.value = acc[cur].texture;
    U.uCam.value.copy(camera.position);
    U.uInvVP.value.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse);
    const sp = camera.position.clone().addScaledVector(sunDir, 1e4).project(camera);
    U.uSunOn.value = sp.z < 1 && Math.abs(sp.x) < 1.2 && Math.abs(sp.y) < 1.2 ? 1 : 0;
    U.uSunUv.value.set(sp.x * .5 + .5, sp.y * .5 + .5);
    U.uDof.value.set(cam.focus, 15 * H / 1000, cam.dof);
    const hs = view.deep === 'sun' ? places.deep?.S.heat : null;
    if (hs) U.uHeat.value.set(hs.x, hs.y, hs.r, hs.k * (view.heat ?? 1)); else U.uHeat.value.w = 0;
    if (still) view.warp = 0;
    if (view.warp > 0) { if (view.warpSun) U.uWarp.value.set(U.uSunUv.value.x, U.uSunUv.value.y, view.warp, 0); else U.uWarp.value.set(view.warpC.x, view.warpC.y, view.warp, 0); } else U.uWarp.value.z = 0;
    U.uExposure.value = view.exposure; U.uGlare.value = still ? 0 : view.glare || 0; U.uSat.value = view.sat; U.uGround.value = view.ground; U.uNear.value = camera.near; U.uFar.value = camera.far;
    renderer.setRenderTarget(target); renderer.render(compScene, ortho);
  }

  let last = 0;
  /** t: seconds */
  let lastSeg = '', shadowTick = 0;
  // resizing the canvas wipes it: a resize asked for between frames waits for the next one, which draws straight after it
  let resizeDue = false;
  function frame(t, input = {}) {
    if (resizeDue) { resizeDue = false; resize(); }
    const dt = Math.min(.05, Math.max(0, t - (last || t))); last = t;
    pollTimers();
    const j = st.j, { seg } = locate(j);
    // what is drawn: each place only while the visitor can see it
    const onPlain = j < SEG.work.j0 + .004;
    const inField = j < SEG.approach.j0 + (SEG.approach.j1 - SEG.approach.j0) * .3;
    for (const o of plain) o.visible = onPlain;
    // the ground darkens away over the end of the flight up, so it is gone before it stops being drawn
    plainFade.value = 1 - sstep(.72, 1, span(j, 'depart'));
    dustCol ||= dust.objects.map((o) => o.material?.uniforms?.uColor).filter(Boolean).map((u) => [u, u.value.clone()]);
    if (plainFade.value !== dustLit) { dustLit = plainFade.value; dustCol.forEach(([u, c]) => u.value.copy(c).multiplyScalar(dustLit)); }
    dust.objects.forEach((o) => { o.visible = onPlain; });
    field.group.visible = inField;
    if (places.astro) places.astro.group.visible = j > SEG.beyond.j0 + (SEG.beyond.j1 - SEG.beyond.j0) * .4 && j < SEG.lab.j0;
    // the station and its relay are one installation: in view from the approach to the end
    const inst = j > SEG.beyond.j0 + (SEG.beyond.j1 - SEG.beyond.j0) * .4;
    if (places.station) places.station.group.visible = inst;
    if (places.relay) places.relay.group.visible = inst;
    earth.update(dt, t, sstep(.15, .85, span(j, 'toEarth')));
    hemi.intensity = (C.fill ?? 1) * (1 - .55 * span(j, 'depart') + 1.6 * span(j, 'toContact'));
    planetLight.intensity = .5 * span(j, 'depart') + 1.1 * span(j, 'toContact');
    // simulation
    const touch = input.touch || null;
    // deep space loads a world ahead of the visitor: the Sun from Earth, each next world from the one before
    if (j > SEG.earth.j0) {
      if (!places.deep) ensure('deep');
      else {
        // the world here and its neighbours either way are kept ready, so a flight forward or back never waits on one;
        // the worlds two chapters or more away are let go, so memory follows the visitor
        const ORDER = ['sun', 'galaxy', 'orbit', 'nebula'];
        const here = j < SEG.reviews.j0 ? 0 : j < SEG.education.j0 ? 1 : j < SEG.channel.j0 ? 2 : j < SEG.lab.j0 ? 3 : 4;
        const at = DEEP[seg.id] || (DEEP_FLIGHT[seg.id] || [])[1];
        // on a large screen the world after next is fetched as well, so even a fast scroll finds it built and uploaded
        const ahead = narrow ? 1 : 2;
        const keep = ORDER.filter((w, i) => i - here >= -1 && i - here <= ahead);
        for (const w of at ? [at, ...keep] : keep) places.deep.ensure(w, { later: w !== at && ORDER.indexOf(w) - here > 1 }).catch(() => {});
        ORDER.forEach((w, i) => { if ((i - here < -1 || i - here > ahead) && places.deep.ready(w)) places.deep.release(w); });
      }
    } else if (places.deep && j < SEG.earth.j0 - .01) ['sun', 'galaxy', 'orbit', 'nebula'].forEach((w) => places.deep.ready(w) && places.deep.release(w));
    if (input.pointer && view.deep) { const r = canvas.getBoundingClientRect(); deepPointer = { x: ((input.pointer.x - r.left) / r.width) * 2 - 1, y: -((input.pointer.y - r.top) / r.height) * 2 + 1, k: input.pointer.k ?? 1, cx: input.pointer.x, cy: input.pointer.y }; }
    else deepPointer = null;
    if (inField) { field.lod(!narrow || st.k > .45); field.update(dt, t, { touch, still, grav: input.cursor ? { ray: rayAt(input.cursor.x, input.cursor.y), k: input.cursor.k } : null }); }
    let sandMoved = false;
    if (onPlain) {
      sandMoved = sand.step(dt);
      sandU.tSand.value = sand.texture;
      if (pebbles.update(dt)) shadowDirty = true;
      dust.update(dt, t, { scale: H / (2 * Math.tan(camera.fov * Math.PI / 360)), still });
    }
    if (places.astro?.group.visible) places.astro.update(dt, t, { near: view.near01, reveal: view.reveal, look: st.look2, cam: camera.position });
    // close to the suit, film grain would sit over the cloth's own detail: it thins out there
    U.uGrain.value = .018 * (1 - .65 * (places.astro?.group.visible ? view.near01 : 0));
    if (places.station?.group.visible) places.station.update(dt, t);
    if (places.relay?.group.visible) places.relay.update(dt, t, { on: seg.id === 'contact' ? 1 : 0 });
    // the shadow map follows the visitor from place to place
    const sAt = j < SEG.beyond.j0 + .01 ? 'plain' : j < (SEG.toLab.j0 + SEG.toLab.j1) / 2 ? 'astro' : 'station';
    if (sAt !== shadowAt) {
      shadowAt = sAt;
      if (sAt === 'plain') fitShadow(plainShadowPts, plainMid);
      else { const c = sAt === 'astro' ? L(aF, 0, 1.1, 0) : L(sF, -4, 10, 0); const r = sAt === 'astro' ? 1.6 : 38; fitShadow(sphereShadow(c, r), c); }
      shadowDirty = true;
    }
    // the astronaut drifts, the pod swings, the dish turns: their shadows refresh at half rate, which the eye does not catch
    if (sAt !== 'plain' && (++shadowTick & 1)) shadowDirty = true;
    if (seg.id !== lastSeg) { lastSeg = seg.id; dirty = true; }
    const animating = !still || sandMoved || dirty || st.k % 1 !== 0 || sAt !== 'plain';
    if (animating) live = true;
    const q = beginTimer();
    const ho = handover();
    if (ho) {
      // both worlds, each finished on its own, dissolved into one frame
      sides ||= [0, 1].map(() => new THREE.WebGLRenderTarget(W, H, { depthBuffer: false }));
      live = true; n = 0; eH = ho.h;
      eSide = -1; renderScene(t); const h0 = hold; if (!h0) composite(t, sides[0]);
      eSide = 1; renderScene(t); const h1 = hold; if (!h1) composite(t, sides[1]);
      eSide = 0;
      mixMat.uniforms.tA.value = sides[0].texture; mixMat.uniforms.tB.value = sides[1].texture; mixMat.uniforms.uW.value = ho.w;
      if (!h0 && !h1) { renderer.setRenderTarget(null); renderer.render(mixScene, ortho); }
      dirty = true;
    } else {
      if (dirty || live || n < ACCUM) { renderScene(t); dirty = hold; }
      if (!hold) composite(t);
    }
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

  function project(v) { const r = canvas.getBoundingClientRect(), p = v.clone().project(camera); return { x: r.left + (p.x * .5 + .5) * r.width, y: r.top + (-p.y * .5 + .5) * r.height, behind: p.z > 1 }; }
  resize();
  return {
    renderer, camera, scene, state: st, comp: C, uniforms: U, terrain: T, sand, pebbles, dust, field, timing,
    resize, frame, groundAt, bodiesAt, bodyScreen, torqueFor, rayAt, ensure, places,
    deepView: () => view.deep,
    /** whether a flight's two worlds are both built: until they are, the journey waits at the flight's start, so a flight
        always looks the same and never changes course when its destination arrives halfway */
    flightReady(id) {
      const ends = DEEP_FLIGHT[id]; if (!ends) return true;
      return ends.every((w) => w === 'earth' || (w === 'lab' ? !!places.station : !!places.deep?.ready(w)));
    },
    /** resolves once what the journey shows at j in deep space is built (for a cut straight to a chapter) */
    async deepFor(j) {
      const { seg } = locate(j), ws = (DEEP[seg.id] ? [DEEP[seg.id]] : DEEP_FLIGHT[seg.id] || []).filter((w) => w !== 'earth' && w !== 'lab');
      if (!ws.length) return;
      const D = places.deep || await ensure('deep');
      await Promise.all(ws.map((w) => D.ensure(w)));
    },
    /** where the visitor is on the journey: the segment and how far through it */
    phase: () => view.phase,
    /** the colour a project's body opens with */
    accent(i, hex) { field.bodies[i]?.U.uAcc.value.set(hex); },
    /** a world point on screen */
    project,
    /** a point in one of the reach's chapters (trusted, reviews, education, channel), in that chapter's own space */
    reachAt,
    /** Earth: load its maps, turn it toward a place (or let it drift), and find a place on screen */
    earth: {
      load: () => (earthWarm ||= earth.load().then((ts) => warmTextures(ts || []))), focus: (lat, lon) => earth.focus(lat, lon), view: earth.view, nudge: (a, b) => earth.nudge(a, b), light: (lat, lon) => earth.light(lat, lon),
      screen(lat, lon) {
        const d = new THREE.Vector3(), facing = earth.place(lat, lon, d);
        const p = camera.position.clone().addScaledVector(d, 1000), q = project(p);
        return { x: q.x, y: q.y, facing, behind: q.behind };
      },
    },
    /** the astronaut on screen: helmet and waist positions and pixels per metre, for hovering it */
    astroScreen() {
      const a = places.astro; if (!a || !a.group.visible) return null;
      const h = a.helmetWorld(), c = a.toWorld(new THREE.Vector3(0, .95, 0));
      const right = new THREE.Vector3().setFromMatrixColumn(camera.matrixWorld, 0);
      const ph = project(h), pc = project(c), pr = project(h.clone().addScaledVector(right, .5));
      return { hx: ph.x, hy: ph.y, cx: pc.x, cy: pc.y, s: Math.abs(pr.x - ph.x) * 2, behind: ph.behind };
    },
    podWorld() { const S = places.station; return S ? S.group.localToWorld(S.spring.pos.clone()) : null; },
    /** drag the pod: the cursor ray meets a plane through the pod, facing the camera */
    dragPod(x, y) {
      const S = places.station; if (!S) return;
      const R = rayAt(x, y), pw = S.group.localToWorld(S.spring.pos.clone()), n = new THREE.Vector3(); camera.getWorldDirection(n);
      const pl = new THREE.Plane().setFromNormalAndCoplanarPoint(n, S.group.localToWorld(S.rest.clone()));
      const hit = new THREE.Vector3(); if (!R.intersectPlane(pl, hit)) return;
      const local = S.group.worldToLocal(hit), off = local.sub(S.rest); if (off.length() > 3.2) off.setLength(3.2);
      S.spring.target.copy(S.rest).add(off); S.spring.held = true; void pw;
    },
    releasePod() { const S = places.station; if (S) S.spring.held = false; },
    get quality() { return quality; },
    setQuality(q) { if (Math.abs(q - quality) < .01) return; quality = q; resizeDue = true; },
    set(p) { Object.assign(st, p); dirty = true; },
    moving(on) { live = on; if (!on) { n = 0; dirty = true; } },
    settled: () => !live && n >= ACCUM,
    destroy() { renderer.dispose(); },
  };
}
