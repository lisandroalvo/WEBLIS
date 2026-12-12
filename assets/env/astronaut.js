// The astronaut: NASA's Z-2 suit (NASA 3D Resources; NASA logos removed), with a face made from Lisandro's portrait.
// The suit's opaque visor is cut away and replaced by real glass: a clear inner shell and a gold sun-visor coating that
// thins as the camera arrives, while a warm helmet light rises on the face.
import * as THREE from 'three';

const HELMET = new THREE.Vector3(0, 1.725, .03);     // helmet centre, suit-local (metres; feet at 0, facing +z)
const VISOR_R = .236;

const SUIT_HEAD = `varying vec3 vLoc;`;
const FACE_VS = `
varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying vec3 vLoc;
void main(){ vUv = uv; vLoc = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const FACE_FS = `
precision highp float;
uniform sampler2D tFace; uniform vec3 uSun, uPlanet, uKey; uniform float uReveal, uSunVis;
varying vec2 vUv; varying vec3 vN; varying vec3 vP; varying vec3 vLoc;
void main(){
  vec4 t = texture2D(tFace, vUv);
  if (t.a < .5) discard;
  vec3 n = normalize(vN);
  if (!gl_FrontFacing) n = -n;
  vec3 alb = t.rgb;
  // the photograph already carries soft, natural light; keep its modelling and add the helmet's own light on top
  // a soft key from the helmet's interior lamp (above, to one side), falling away toward the silhouette
  float wrap = max(dot(n, uKey) * .7 + .3, 0.);
  float key = .18 + .82 * wrap;
  // the helmet closes in around the head: hair, ears and neck sink into its shadow
  float r = length(vLoc.xy * vec2(1., .82));
  float enclose = mix(.25, 1., smoothstep(.15, .07, r)) * mix(.45, 1., smoothstep(-.12, -.06, vLoc.y));
  float sun = smoothstep(.0, .7, dot(n, uSun)) * uSunVis;
  vec3 c = alb * (vec3(1., .87, .74) * key * (.05 + .95 * uReveal) * enclose + vec3(1., .93, .84) * sun * .32 * enclose + vec3(.25, .4, .8) * max(dot(n, uPlanet), 0.) * .05);
  gl_FragColor = vec4(c, 1.);
}`;
const VISOR_VS = `
varying vec3 vN; varying vec3 vP; varying vec3 vL;
void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const VISOR_FS = `
precision highp float;
uniform vec3 uSun, uPlanet; uniform float uTint, uTime, uR, uPlanetSize;
varying vec3 vN; varying vec3 vP; varying vec3 vL;
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 env(vec3 r){
  vec3 c = vec3(0.);
  float s = max(dot(r, uSun), 0.);
  c += vec3(1., .95, .88) * (pow(s, 1400.) * 60. + pow(s, 90.) * 1.2 + pow(s, 8.) * .05);
  float pa = dot(r, uPlanet), ps = cos(uPlanetSize);
  if (pa > ps) {
    float k = (pa - ps) / (1. - ps);
    float lit = smoothstep(-.3, .5, dot(normalize(r - uPlanet), normalize(uSun - uPlanet * dot(uSun, uPlanet))));
    float edge = smoothstep(0., .06, k);                                             // a soft limb: the glass is curved and scuffed
    c += (mix(vec3(.008, .014, .028), vec3(.05, .09, .2), lit) + vec3(.35, .55, 1.) * exp(-k * 18.) * .35 * lit) * edge;
  }
  vec3 p = r * 140.; vec3 i = floor(p); float h = h31(i);
  if (h > .985) c += vec3(.9) * pow((h - .985) / .015, 3.) * smoothstep(.5, .1, length(fract(p) - .5)) * .6;
  // the suit itself and the station's light below: a soft warm floor in the reflection
  c += vec3(.5, .46, .42) * smoothstep(.0, -.8, r.y) * .32;                       // the white suit below, curved in the glass
  c += vec3(.05, .08, .16) * smoothstep(-.2, .9, dot(r, uPlanet));                  // the planet's blue spill across the sky
  return c;
}
void main(){
  // the opening of the helmet, as an angular superellipse on the cap
  float ax = atan(vL.x, vL.z), ay = asin(clamp(vL.y / uR, -1., 1.));
  float e = pow(abs(ax / .78), 4.) + pow(abs(ay / .7), 4.);
  if (e > 1.) discard;
  vec3 V = normalize(cameraPosition - vP), N = normalize(vN);
  if (dot(N, V) < 0.) N = -N;
  float f = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 R = reflect(-V, N);
  vec3 gold = vec3(1., .76, .38);
  float refl = mix(f * 1.4 + .1, .8 + .2 * f, uTint);
  vec3 col = env(R) * mix(vec3(1.), gold * 1.15, uTint) * refl;
  // a faint scuff and dust film catch the light on the glass
  float dust = h31(floor(vL * 900.)) * .5 + .5;
  col += vec3(1., .95, .9) * pow(max(dot(R, uSun), 0.), 12.) * .02 * dust;
  float a = clamp(refl + uTint * .2, 0., 1.);
  // where the glass meets its seal it darkens, and the face behind falls into that shade
  float seal = smoothstep(.55, 1., e);
  col *= 1. - .5 * seal; a = mix(a, .85, seal * .8);
  a *= smoothstep(1., .94, e);
  gl_FragColor = vec4(col / max(a, 1e-3), a);
}`;

export async function createAstronaut({ DIR, fetchBin, tex, narrow, sunDir, planetDir }) {
    const T = (n, s) => tex(`${DIR}astronaut/${n}.webp`, s).then((t) => { t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; });
  const [sb, fb, col, bump, spec, face] = await Promise.all([
    fetchBin(`${DIR}astronaut/suit.bin`), fetchBin(`${DIR}astronaut/face.bin`),
    T('color', true), T('bump'), T('spec'),
    tex(`${DIR}astronaut/face.webp`, true),
  ]);
  face.wrapS = face.wrapT = THREE.ClampToEdgeWrapping; face.anisotropy = 8;

  /* ---- the suit ---- */
  const h = new Float32Array(sb, 0, 8), nv = h[0], ni = h[1], lo = h.slice(2, 5), hi = h.slice(5, 8);
  let o = 32;
  const Q = new Uint16Array(sb, o, nv * 3); o += nv * 6;
  const N8 = new Int8Array(sb, o, nv * 3); o += nv * 3; o += (4 - (o % 4)) % 4;
  const UV = new Uint16Array(sb, o, nv * 2); o += nv * 4;
  const I = nv > 65535 ? new Uint32Array(sb, o, ni) : new Uint16Array(sb, o, ni);
  const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), U2 = new Float32Array(nv * 2);
  for (let i = 0; i < nv * 3; i++) { const k = i % 3; P[i] = lo[k] + Q[i] / 65535 * (hi[k] - lo[k]); Nn[i] = N8[i] / 127; }
  for (let i = 0; i < nv * 2; i++) U2[i] = UV[i] / 65535;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(U2, 2));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeBoundingSphere();

  const U = {
    uReveal: { value: 0 }, uSunVis: { value: 1 }, uTint: { value: 1 }, uTime: { value: 0 },
    uSun: { value: sunDir }, uPlanet: { value: planetDir }, uKey: { value: new THREE.Vector3(0, .5, 1).normalize() },
    uR: { value: VISOR_R }, uPlanetSize: { value: .46 }, tSpec: { value: spec }, tFace: { value: face },
    uGlow: { value: new THREE.Vector3() },
  };
  const suitMat = new THREE.MeshStandardMaterial({ map: col, bumpMap: bump, bumpScale: 2.2, roughness: .85, metalness: 0, side: THREE.DoubleSide, color: 0xe8e2d8 });
  suitMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tSpec: U.tSpec, uReveal: U.uReveal, uGlow: U.uGlow });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SUIT_HEAD}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SUIT_HEAD}\nuniform sampler2D tSpec; uniform float uReveal; uniform vec3 uGlow;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        // the suit's opaque visor is replaced by real glass
        float lumv = dot(diffuseColor.rgb, vec3(.3333));
        if (lumv < .03 && vLoc.y > 1.5 && vLoc.z > -.03 && abs(vLoc.x) < .3) discard;
        bool inner = !gl_FrontFacing && vLoc.y > 1.42;
        if (inner) diffuseColor.rgb = vec3(.022, .021, .02);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.95, .42, texture2D(tSpec, vMapUv).r);')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // the helmet's interior light spills onto the inside of the shell
        if (vLoc.y > 1.45) totalEmissiveRadiance += vec3(1., .8, .6) * uReveal * .05 * exp(-pow(length(vLoc - uGlow) / .16, 2.)) * (inner ? 1. : .0);`);
  };
  const suit = new THREE.Mesh(g, suitMat);
  suit.castShadow = suit.receiveShadow = true;
  U.uGlow.value.copy(HELMET).add(new THREE.Vector3(0, .02, .02));

  /* ---- the face: depth-shaped surface carrying the portrait ---- */
  const fh = new Float32Array(fb, 0, 3), fnv = fh[0], fni = fh[1];
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(fb, 12, fnv * 3), 3));
  fg.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(fb, 12 + fnv * 12, fnv * 2), 2));
  fg.setIndex(new THREE.BufferAttribute(new Uint16Array(fb, 12 + fnv * 20, fni), 1));
  fg.computeVertexNormals();
  // the portrait's uv origin is bottom-left; three's default flipY handles the image the right way up
  const faceMat = new THREE.ShaderMaterial({ vertexShader: FACE_VS, fragmentShader: FACE_FS, uniforms: U, side: THREE.DoubleSide });
  const faceMesh = new THREE.Mesh(fg, faceMat);
  faceMesh.position.copy(HELMET).add(new THREE.Vector3(.003, -.018, -.03));
  faceMesh.scale.setScalar(.79);
  faceMesh.castShadow = false; faceMesh.receiveShadow = false;

  /* ---- the visor: clear shell with a gold coating ---- */
  const vg = new THREE.SphereGeometry(VISOR_R, 64, 48, Math.PI / 2 - .9, 1.8, Math.PI / 2 - .8, 1.6);
  const visorMat = new THREE.ShaderMaterial({
    vertexShader: VISOR_VS, fragmentShader: VISOR_FS, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const visor = new THREE.Mesh(vg, visorMat);
  visor.position.copy(HELMET); visor.renderOrder = 5;

  const body = new THREE.Group();
  body.add(suit, faceMesh, visor);
  const group = new THREE.Group();
  group.add(body);
  // pivot the drift about the chest, not the feet
  body.position.set(0, -1.1, 0);
  const pivot = new THREE.Group(); pivot.position.set(0, 1.1, 0); pivot.add(body); group.add(pivot);

  const state = { yaw: 0, look: new THREE.Vector2(), calm: 0 };
  const tmp = new THREE.Vector3();
  return {
    group, uniforms: U, helmet: HELMET,
    /** world position of a point given in suit-local metres */
    toWorld: (v, out = new THREE.Vector3()) => out.copy(v).applyMatrix4(body.matrixWorld),
    helmetWorld: (out = new THREE.Vector3()) => out.copy(HELMET).applyMatrix4(body.matrixWorld),
    /** dt, t (s); near: 0 far .. 1 at the helmet; reveal 0..1; look: pointer -1..1 */
    update(dt, t, { near = 0, reveal = 0, look = null } = {}) {
      U.uTime.value = t;
      // drifting in free space: a slow turn and roll that settle as the visitor arrives
      const calm = near;
      const wander = 1 - .85 * calm;
      if (look) state.look.lerp(look, 1 - Math.exp(-dt * 2.2));
      pivot.rotation.set(
        Math.sin(t * .11) * .08 * wander + state.look.y * -.05 * calm,
        Math.sin(t * .07 + 1.3) * .45 * wander + state.look.x * .1 * calm,
        Math.sin(t * .09 + .4) * .1 * wander);
      pivot.position.y = 1.1 + Math.sin(t * .23) * .05 * wander;
      U.uReveal.value = reveal;
      U.uTint.value = 1 - smoothstepJS(.15, .85, reveal) * .93;
      U.uKey.value.set(.25 + state.look.x * .2, .55, 1).normalize().transformDirection(body.matrixWorld);
      group.updateMatrixWorld(true);
      tmp.copy(sunHelmetDir(body, U.uSun.value));
      U.uSunVis.value = .55;
    },
  };
}
function smoothstepJS(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
function sunHelmetDir(body, sun) { return sun; }
