// The astronaut: NASA's Z-2 suit (NASA 3D Resources; NASA logos removed), anonymous behind a mirrored visor.
// The suit's own visor is cut away and replaced by a gold-coated mirror that reflects the real surroundings: the sun,
// the planet, the stars and the station nearby. As the camera arrives its coating warms and the reflections sharpen.
import * as THREE from 'three';

const HELMET = new THREE.Vector3(0, 1.725, .03);     // helmet centre, suit-local (metres; feet at 0, facing +z)
const VISOR_R = .236;

const SUIT_HEAD = `varying vec3 vLoc;`;
const VISOR_VS = `
varying vec3 vN; varying vec3 vP; varying vec3 vL;
void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`;
const VISOR_FS = `
precision highp float;
uniform vec3 uSun, uPlanet, uStation, uStUp; uniform float uTint, uTime, uR, uPlanetSize, uStSize, uReveal;
varying vec3 vN; varying vec3 vP; varying vec3 vL;
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p){ return n3(p) * .5 + n3(p * 2.1) * .25 + n3(p * 4.3) * .125; }
vec3 env(vec3 r){
  vec3 c = vec3(0.);
  float s = max(dot(r, uSun), 0.);
  c += vec3(1., .95, .88) * (pow(s, 1400.) * 60. + pow(s, 90.) * 1.2 + pow(s, 8.) * .05);
  // the planet: oceans, land and weather on its sunlit side, a blue rim of air
  float pa = dot(r, uPlanet), ps = cos(uPlanetSize);
  if (pa > ps) {
    float k = (pa - ps) / (1. - ps);
    vec3 q = normalize(r - uPlanet * pa);
    float lit = smoothstep(-.3, .5, dot(q, normalize(uSun - uPlanet * dot(uSun, uPlanet))));
    vec3 sp = r * 6. + vec3(uTime * .004, 0, 0);
    float land = smoothstep(.52, .6, fb(sp * .8 + 3.)), cloud = smoothstep(.5, .75, fb(sp * 1.7 + 9.));
    vec3 alb = mix(mix(vec3(.02, .05, .12), vec3(.16, .15, .1), land), vec3(.75, .78, .82), cloud * .8);
    c += (alb * (.04 + lit * .9) + vec3(.35, .55, 1.) * exp(-k * 14.) * .35 * lit) * smoothstep(0., .05, k);
  }
  // the station nearby: a long truss, its modules and four wide solar wings, catching the sun
  float sd = dot(r, uStation);
  if (sd > .2) {
    vec3 sx = normalize(cross(uStUp, uStation)), sy = cross(uStation, sx);
    vec2 q = vec2(dot(r, sx), dot(r, sy)) / max(sd, .2) / uStSize;
    float truss = step(abs(q.y), .035) * step(abs(q.x), 1.);
    float mods = step(length(q * vec2(.45, 1.)), .09);
    vec2 w = vec2(abs(abs(q.x) - 1.04), abs(abs(q.y) - .5));
    float wing = step(w.x, .07) * step(w.y, .44);
    float m = max(max(truss, mods), wing);
    vec3 sc = mix(vec3(.75, .72, .66), vec3(.25, .2, .1) + vec3(.5, .35, .15) * step(.5, fract(q.y * 9.)), wing);
    c = mix(c, sc * (.6 + 1.4 * max(dot(uSun, uStation) * -.5 + .5, .3)), m * smoothstep(.2, .5, sd));
  }
  vec3 p = r * 140.; vec3 i = floor(p); float h = h31(i);
  if (h > .985) c += vec3(.9) * pow((h - .985) / .015, 3.) * smoothstep(.5, .1, length(fract(p) - .5)) * .6;
  c += vec3(.5, .46, .42) * smoothstep(.0, -.8, r.y) * .4;                         // the white suit below, curved in the glass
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
  // a faint waviness in the coating bends the reflections, as real visors do
  N = normalize(N + (vec3(n3(vL * 60.), n3(vL * 60. + 5.), n3(vL * 60. + 9.)) - .5) * .012);
  float f = .04 + .96 * pow(1. - max(dot(N, V), 0.), 5.);
  vec3 R = reflect(-V, N);
  // the gold coating: a mirror at grazing angles, a warm tint head on; it brightens a little as the visitor arrives
  vec3 gold = mix(vec3(1., .74, .36), vec3(1., .86, .62), uTint);
  float refl = mix(.85, 1.1, f) * (.9 + .25 * uReveal);
  vec3 col = env(R) * gold * refl;
  col += gold * vec3(.05, .035, .015) * (1. - f) * (1. + uReveal);                                                     // the coating's own faint body colour
  float dust = h31(floor(vL * 900.)) * .5 + .5;
  col += vec3(1., .95, .9) * pow(max(dot(R, uSun), 0.), 12.) * .03 * dust;
  // where the glass meets its seal it darkens
  float seal = smoothstep(.55, 1., e);
  col *= 1. - .55 * seal;
  float a = smoothstep(1., .94, e);
  gl_FragColor = vec4(col, a);
}`;

export async function createAstronaut({ DIR, fetchBin, tex, narrow, sunDir, planetDir }) {
    const T = (n, s) => tex(`${DIR}astronaut/${n}.webp`, s).then((t) => { t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true; return t; });
  const [sb, col, bump, spec] = await Promise.all([
    fetchBin(`${DIR}astronaut/suit.bin`), T('color', true), T('bump'), T('spec'),
  ]);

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
    uReveal: { value: 0 }, uTint: { value: 1 }, uTime: { value: 0 },
    uSun: { value: sunDir }, uPlanet: { value: planetDir },
    uStation: { value: new THREE.Vector3(1, 0, 0) }, uStUp: { value: new THREE.Vector3(0, 1, 0) }, uStSize: { value: .2 },
    uR: { value: VISOR_R }, uPlanetSize: { value: .46 }, tSpec: { value: spec },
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

  /* ---- the visor: a gold-coated mirror ---- */
  const vg = new THREE.SphereGeometry(VISOR_R, 64, 48, Math.PI / 2 - .9, 1.8, Math.PI / 2 - .8, 1.6);
  const visorMat = new THREE.ShaderMaterial({
    vertexShader: VISOR_VS, fragmentShader: VISOR_FS, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const visor = new THREE.Mesh(vg, visorMat);
  visor.position.copy(HELMET); visor.renderOrder = 5;

  const body = new THREE.Group();
  body.add(suit, visor);
  const group = new THREE.Group();
  group.add(body);
  // pivot the drift about the chest, not the feet
  body.position.set(0, -1.1, 0);
  const pivot = new THREE.Group(); pivot.position.set(0, 1.1, 0); pivot.add(body); group.add(pivot);

  const state = { yaw: 0, look: new THREE.Vector2(), calm: 0 };
  const sTmp = new THREE.Vector3();
  return {
    group, uniforms: U, helmet: HELMET,
    /** world position of a point given in suit-local metres */
    toWorld: (v, out = new THREE.Vector3()) => out.copy(v).applyMatrix4(body.matrixWorld),
    helmetWorld: (out = new THREE.Vector3()) => out.copy(HELMET).applyMatrix4(body.matrixWorld),
    /** dt, t (s); near: 0 far .. 1 at the helmet; reveal 0..1; look: pointer -1..1 */
    /** world position and up of the station, so the visor can mirror it */
    setStation(pos, up, size) { U.uStation.value.copy(pos).sub(this.helmetWorld(sTmp)).normalize(); U.uStUp.value.copy(up); U.uStSize.value = size / Math.max(pos.distanceTo(sTmp), 1); },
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
      U.uTint.value = smoothstepJS(.15, .85, reveal);
      group.updateMatrixWorld(true);
    },
  };
}
function smoothstepJS(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
