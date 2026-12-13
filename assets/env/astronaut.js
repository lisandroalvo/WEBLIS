// The astronaut: NASA's Z-2 suit (NASA 3D Resources; NASA logos removed), anonymous behind a mirrored visor.
// The suit's own visor is cut away and replaced by a gold-coated mirror that reflects the real surroundings: the sun,
// the planet, the stars and the station nearby. As the camera arrives its coating warms and the reflections sharpen.
import * as THREE from 'three';

const HELMET = new THREE.Vector3(0, 1.725, .03);     // helmet centre, suit-local (metres; feet at 0, facing +z)
const VISOR_R = .236;

const SUIT_HEAD = `varying vec3 vLoc; varying vec3 vLocN;`;
/* the cloth, close up: a ripstop grid of heavier threads over a fine twill, projected along the surface's own axes
   and faded out where it would be finer than a pixel, so it reads as texture and never as shimmer */
const FABRIC = `
float fh1(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float fn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(fh1(i), fh1(i + vec3(1,0,0)), f.x), mix(fh1(i + vec3(0,1,0)), fh1(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(fh1(i + vec3(0,0,1)), fh1(i + vec3(1,0,1)), f.x), mix(fh1(i + vec3(0,1,1)), fh1(i + vec3(1,1,1)), f.x), f.y), f.z); }
float weave(vec2 u){
  float rip = max(pow(abs(cos(u.x * 3.14159)), 24.), pow(abs(cos(u.y * 3.14159)), 24.));
  float twill = sin((u.x * 6. + u.y * 6.) * 3.14159) * .5 + .5;
  return rip * .7 + twill * .1;
}
float fabric(vec3 p, vec3 n){
  vec3 w = pow(abs(n), vec3(6.)); w /= dot(w, vec3(1.));
  vec3 q = p * 150.;
  return weave(q.yz) * w.x + weave(q.xz) * w.y + weave(q.xy) * w.z;
}`;
const VISOR_VS = `
varying vec3 vN; varying vec3 vP; varying vec3 vL; varying vec3 vCamL;
void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  vCamL = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const VISOR_FS = `
precision highp float;
uniform vec3 uSun, uPlanet, uStation, uStUp, uMix; uniform vec2 uLook; uniform float uTint, uTime, uR, uPlanetSize, uStSize, uReveal;
varying vec3 vN; varying vec3 vP; varying vec3 vL; varying vec3 vCamL;
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float n3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p){ return n3(p) * .5 + n3(p * 2.1) * .25 + n3(p * 4.3) * .125; }

/* ---- what the visor reflects when a skill is chosen ----
   Each is drawn on one or more planes floating just in front of the helmet, and traced through the reflection, so
   the convex glass bends, shrinks and curves them exactly as it does the sky. k is 0..1: how far it has unfolded. */
float sdBox(vec2 p, vec2 c, vec2 h, float r){ vec2 q = abs(p - c) - h + r; return length(max(q, 0.)) + min(max(q.x, q.y), 0.) - r; }
float sdSeg(vec2 p, vec2 a, vec2 b){ vec2 pa = p - a, ba = b - a; float h = clamp(dot(pa, ba) / dot(ba, ba), 0., 1.); return length(pa - ba * h); }
float hair(float d, float w){ return smoothstep(w * 1.5, 0., abs(d)); }
float fillIn(float d, float w){ return smoothstep(w, -w, d); }
float ap(float k, float i){ return smoothstep(i * .09, i * .09 + .32, k * 1.5); }        // staggered arrival of element i
vec2 onPlane(vec3 P, vec3 R, float z, out float ok){ ok = step(.05, R.z); float t = (z - P.z) / max(R.z, .05); return (P + R * t).xy; }

vec3 vizUX(vec3 P, vec3 R, float k){
  float ok; vec2 u = onPlane(P, R, .42, ok) * 1.15 + uLook * vec2(-.06, .04);
  float w = max(fwidth(u.x) + fwidth(u.y), 1e-4);
  float a = 0.;
  // the layout grid: twelve columns and a baseline, the faintest layer
  vec2 g = abs(fract(u * vec2(10., 14.)) - .5) / vec2(10., 14.);
  a += .045 * ap(k, 0.) * max(hair(g.x, w), hair(g.y, w) * .6) * smoothstep(.5, .25, length(u * vec2(.85, 1.1)));
  // components, drawn as outlines: a card with its image and lines, a field, a button, a toggle
  float c1 = sdBox(u, vec2(-.24, .1), vec2(.17, .2), .025);
  a += .75 * ap(k, 1.) * hair(c1, w);
  a += .16 * ap(k, 2.) * fillIn(sdBox(u, vec2(-.24, .19), vec2(.14, .08), .012), w);
  for (int i = 0; i < 3; i++) a += .5 * ap(k, 2. + float(i) * .4) * hair(sdSeg(u, vec2(-.37, .03 - float(i) * .05), vec2(-.12 - float(i) * .06, .03 - float(i) * .05)), w);
  float f1 = sdBox(u, vec2(.2, .17), vec2(.17, .035), .012);   a += .7 * ap(k, 3.) * hair(f1, w);
  float b1 = sdBox(u, vec2(.13, .05), vec2(.1, .035), .035);    a += .25 * ap(k, 4.) * fillIn(b1, w) + .4 * ap(k, 4.) * hair(b1, w);
  float t1 = sdBox(u, vec2(.33, .05), vec2(.045, .022), .022);  a += .7 * ap(k, 5.) * hair(t1, w);
  a += .8 * ap(k, 5.5) * fillIn(length(u - vec2(.35 - .03 * sin(uTime * .8), .05)) - .014, w);
  // design tokens: a row of swatches and a type scale
  vec3 tok = vec3(0.);
  for (int i = 0; i < 5; i++) { float fi = float(i); float d = length(u - vec2(-.3 + fi * .085, -.2)) - .028;
    vec3 sw = mix(vec3(1., .96, .9), vec3(.55, .42, .3), fi / 4.);
    tok += sw * ap(k, 6. + fi * .25) * (fillIn(d, w) * .55 + hair(d, w) * .4); }
  for (int i = 0; i < 4; i++) { float fi = float(i); a += .45 * ap(k, 7. + fi * .3) * hair(sdSeg(u, vec2(.08, -.17 - fi * .045), vec2(.08 + .26 * pow(.78, fi), -.17 - fi * .045)), w * (2.2 - fi * .4)); }
  // relationships: a light travelling along the links between the parts
  float flow = fract(uTime * .22);
  vec2 L0 = vec2(-.07, .1), L1 = vec2(.03, .17), L2 = vec2(.03, .05), L3 = vec2(-.24, -.1), L4 = vec2(-.24, -.165);
  float lk = ap(k, 8.);
  a += .3 * lk * (hair(sdSeg(u, L0, L1), w) + hair(sdSeg(u, L0, L2), w) + hair(sdSeg(u, L3, L4), w));
  a += .9 * lk * fillIn(length(u - mix(L0, L1, flow)) - .008, w) + .9 * lk * fillIn(length(u - mix(L0, L2, fract(flow + .5))) - .008, w);
  return (vec3(1., .95, .88) * a + tok) * ok * .7 * smoothstep(.62, .32, length(u * vec2(.8, 1.)));
}

vec3 screen(vec2 u, vec2 c, vec2 h, float w, float k, float i, bool phone){
  float a = 0.;
  float fr = sdBox(u, c, h, phone ? .03 : .014);
  float in_ = fillIn(fr, w);
  a += .7 * hair(fr, w) + .07 * in_;
  vec2 q = u - c;
  if (phone) {
    a += .5 * in_ * fillIn(sdBox(q, vec2(0., h.y - .06), vec2(h.x - .02, .035), .008), w);
    for (int j = 0; j < 4; j++) a += .35 * in_ * hair(sdBox(q, vec2(0., h.y - .16 - float(j) * .085), vec2(h.x - .025, .03), .01), w);
  } else {
    a += .35 * in_ * step(h.y - .035, q.y);                                                  // the top bar
    a += .18 * in_ * step(q.x, -h.x + h.x * .38) * step(q.y, h.y - .035);                    // the sidebar
    float cx = -h.x + h.x * .38 + .03;
    for (int j = 0; j < 3; j++) a += .45 * in_ * hair(sdBox(q, vec2(cx + .07 + float(j) * (h.x * .42), h.y - .12), vec2(h.x * .17, .045), .008), w);
    for (int j = 0; j < 4; j++) a += .4 * in_ * hair(sdSeg(q, vec2(cx + .02, -.03 - float(j) * .05), vec2(h.x - .05 - float(j % 2) * .1, -.03 - float(j) * .05)), w);
  }
  return vec3(a) * ap(k, i);
}
vec3 vizWeb(vec3 P, vec3 R, float k){
  // three layers at different distances: the glass separates them in depth as the head turns
  float ok1, ok2, ok3; float d = sin(uTime * .25) * .015;
  vec2 u1 = onPlane(P, R, .34, ok1) * 1.15 + uLook * vec2(-.03, .02);
  vec2 u2 = onPlane(P, R, .48, ok2) * 1.15 + uLook * vec2(-.07, .05);
  vec2 u3 = onPlane(P, R, .66, ok3) * 1.15 + uLook * vec2(-.12, .08);
  float w1 = max(fwidth(u1.x) + fwidth(u1.y), 1e-4), w2 = max(fwidth(u2.x) + fwidth(u2.y), 1e-4), w3 = max(fwidth(u3.x) + fwidth(u3.y), 1e-4);
  vec3 c = vec3(0.);
  c += screen(u3, vec2(.17, .12 + d), vec2(.24, .16), w3, k, 0., false) * .55 * ok3;          // the far desktop
  c += screen(u2, vec2(-.18, .0 - d), vec2(.2, .14), w2, k, 2., false) * .8 * ok2;          // a dashboard, nearer
  c += screen(u1, vec2(.3, -.12 + d * .5), vec2(.07, .14), w1, k, 4., true) * ok1;          // a phone, nearest
  c += screen(u1, vec2(-.02, -.21), vec2(.12, .085), w1, k, 5., false) * .7 * ok1;           // a tablet, low
  return c * vec3(1., .95, .88);
}

float h21(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
vec2 node(vec2 id){ return id * vec2(.17, .15) + (vec2(h21(id), h21(id + 7.)) - .5) * .08 + .015 * vec2(sin(uTime * .5 + h21(id) * 6.), cos(uTime * .4 + h21(id + 3.) * 6.)); }
vec3 vizAI(vec3 P, vec3 R, float k){
  float ok; vec2 u = onPlane(P, R, .46, ok) * 1.15 + uLook * vec2(-.08, .05);
  float w = max(fwidth(u.x) + fwidth(u.y), 1e-4);
  float a = 0., hot = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -3; x <= 3; x++) {
    vec2 id = vec2(float(x), float(y)), p = node(id);
    float r = length(id * vec2(.17, .15));
    float on = ap(k, r * 9.) * step(.25, h21(id + 11.));
    float big = step(.72, h21(id + 1.));
    a += on * (fillIn(length(u - p) - (big > 0. ? .012 : .007), w) * .9 + .25 * exp(-pow(length(u - p) / .035, 2.)) * big);
    // links to the right and above, some not drawn: a sparse network, not a lattice
    for (int n = 0; n < 2; n++) {
      vec2 id2 = id + (n == 0 ? vec2(1., 0.) : vec2(h21(id + 4.) > .5 ? 1. : -1., 1.));
      if (h21(id + id2 * 3.1) < .3) continue;
      vec2 q = node(id2);
      float lo = on * ap(k, r * 9. + 1.5);
      a += .22 * lo * hair(sdSeg(u, p, q), w);
      float s = fract(uTime * (.18 + .2 * h21(id + id2)) + h21(id - id2));                 // a pulse running along it
      hot += lo * fillIn(length(u - mix(p, q, s)) - .006, w) * smoothstep(0., .2, s) * smoothstep(1., .8, s);
    }
  }
  // fine particles drifting through the field
  vec2 pc = u * 26. + vec2(uTime * .25, -uTime * .1); vec2 pi = floor(pc), pf = fract(pc) - .5;
  float hp = h21(pi);
  a += .5 * ap(k, 6.) * step(.9, hp) * smoothstep(.12, 0., length(pf - (vec2(h21(pi + 2.), h21(pi + 5.)) - .5) * .6));
  return (vec3(1., .95, .88) * a * .75 + vec3(1., .9, .72) * hot * 1.2) * ok * smoothstep(.58, .25, length(u * vec2(.8, 1.)));
}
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
    c = mix(c, sc * (.35 + .8 * max(dot(uSun, uStation) * -.5 + .5, .3)), m * smoothstep(.2, .5, sd) * .85);
  }
  vec3 p = r * 140.; vec3 i = floor(p); float h = h31(i);
  if (h > .985) c += vec3(.9) * pow((h - .985) / .015, 3.) * smoothstep(.5, .1, length(fract(p) - .5)) * .6;
  float chest = smoothstep(-.28, -.5, r.y) * smoothstep(-1., -.6, r.y);
  c += vec3(.62, .6, .56) * chest * (.4 + .6 * fb(r * 5.)) * .26 + vec3(.5, .46, .42) * smoothstep(.05, -.8, r.y) * .05;                         // the white suit below, curved in the glass
  c += vec3(.03, .05, .1) * smoothstep(-.2, .9, dot(r, uPlanet)) * .5;                  // the planet's blue spill across the sky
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
  vec3 gold = mix(vec3(.98, .64, .27), vec3(1., .74, .4), uTint);
  float refl = mix(.85, 1.1, f) * (.9 + .25 * uReveal);
  vec3 col = env(R) * gold * refl;
  col = pow(max(col, 0.), vec3(1.55)) * 1.75;                 // a mirror, not a haze: deep where it reflects the dark, bright where it catches light
  // a chosen skill: the visor reflects it, and the sky's own reflection steps back a little to let it read
  float on = max(max(uMix.x, uMix.y), uMix.z);
  if (on > .001) {
    vec3 VL = normalize(vCamL - vL), NL = normalize(vL);
    if (dot(NL, VL) < 0.) NL = -NL;
    NL = normalize(NL + (vec3(n3(vL * 60.), n3(vL * 60. + 5.), n3(vL * 60. + 9.)) - .5) * .008);
    vec3 RL = reflect(-VL, NL);
    vec3 v = vec3(0.);
    if (uMix.x > .001) v += vizUX(vL, RL, uMix.x) * smoothstep(0., .25, uMix.x);
    if (uMix.y > .001) v += vizWeb(vL, RL, uMix.y) * smoothstep(0., .25, uMix.y);
    if (uMix.z > .001) v += vizAI(vL, RL, uMix.z) * smoothstep(0., .25, uMix.z);
    col = col * (1. - .45 * smoothstep(0., .6, on)) + v * gold * refl * .9;
  }
  col += gold * vec3(.025, .017, .008) * (1. - f) * (1. + uReveal);
  // a thin hard-coat over the gold: a cool, sharp second reflection of the sun and a bright rim at grazing angles
  col += vec3(.9, .95, 1.) * (pow(max(dot(R, uSun), 0.), 3000.) * 30. + f * .025);                                                     // the coating's own faint body colour
  float dust = h31(floor(vL * 900.)) * .5 + .5;
  vec2 sc = vec2(atan(vL.x, vL.z), vL.y / uR) * 140.;
  float scr = 0.;
  for (int i = 0; i < 3; i++) { float a = float(i) * 2.1 + .4; vec2 d = vec2(cos(a), sin(a));
    float l = abs(fract(dot(sc, vec2(-d.y, d.x)) * .5 + h31(vec3(floor(dot(sc, d) * .08), float(i), 1.)) ) - .5);
    scr += smoothstep(.03, .0, l) * step(.82, h31(vec3(floor(sc * .07), float(i)))); }
  col += vec3(1., .9, .75) * scr * (pow(max(dot(R, uSun), 0.), 6.) * .5 + .015);
  col += vec3(1., .95, .9) * pow(max(dot(R, uSun), 0.), 12.) * .03 * dust;
  // where the glass meets its seal it darkens
  float seal = smoothstep(.55, 1., e);
  col *= 1. - .45 * seal;
  float ring = smoothstep(.8, .86, e) * smoothstep(.97, .91, e);
  col = mix(col, env(R) * vec3(.85, .86, .88) + vec3(.07, .07, .075) + vec3(1.) * pow(max(dot(R, uSun), 0.), 40.) * 1.5, ring * .9);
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
    uMix: { value: new THREE.Vector3() }, uLook: { value: new THREE.Vector2() },
  };
  const suitMat = new THREE.MeshStandardMaterial({ map: col, bumpMap: bump, bumpScale: 2.2, roughness: .85, metalness: 0, side: THREE.DoubleSide, color: 0xf4f2ee });
  suitMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tSpec: U.tSpec, uReveal: U.uReveal, uGlow: U.uGlow });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SUIT_HEAD}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position; vLocN = normal;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SUIT_HEAD}\n${FABRIC}\nuniform sampler2D tSpec; uniform float uReveal; uniform vec3 uGlow;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        // the suit's opaque visor is replaced by real glass
        float lumv = dot(diffuseColor.rgb, vec3(.3333));
        if (lumv < .03 && vLoc.y > 1.5 && vLoc.z > -.03 && abs(vLoc.x) < .3) discard;
        bool inner = !gl_FrontFacing && vLoc.y > 1.42;
        if (inner) diffuseColor.rgb = vec3(.022, .021, .02);
        else { float lw = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));
          vec3 cl = mix(vec3(lw), diffuseColor.rgb, .4);
          // clean, bright cloth as on a flown suit: the texture keeps its seams, rings and folds, not its grime
          diffuseColor.rgb = mix(cl, vec3(.89, .88, .86), .78 * smoothstep(.03, .32, lw)); }`)
      .replace('#include <roughnessmap_fragment>', `
        float specK = texture2D(tSpec, vMapUv).r;
        // worn cloth is not uniformly matte: handling polishes some areas, dust dulls others
        float grime = fn3(vLoc * 38.) * .6 + fn3(vLoc * 110.) * .4;
        float roughnessFactor = clamp(mix(.95, .42, specK) * (.9 + .2 * grime), .3, 1.);
        // cavities between folds and seams hold less light
        float cav = texture2D(bumpMap, vMapUv).r;
        diffuseColor.rgb *= mix(.78, 1.04, smoothstep(.18, .62, cav)) * (.98 + .04 * grime);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float px = length(fwidth(vLoc * 150.));
          float k = (1. - smoothstep(.08, .3, px)) * (1. - smoothstep(.45, .8, specK));
          if (k > .001) {
            float hgt = fabric(vLoc, normalize(vLocN));
            normal = perturbNormalArb(-vViewPosition, normal, vec2(dFdx(hgt), dFdy(hgt)) * .2 * k, faceDirection);
          }
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // the helmet's interior light spills onto the inside of the shell
        // the planet's cool light wraps the edges the sun does not reach, so the figure never dissolves into the dark
        { float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.3, .38, .52) * rim * .28; }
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

  /* ---- the helmet's lights: a housing on each side, two lamps in each, and a small camera, as on EVA helmets ---- */
  const lamps = new THREE.Group();
  {
    const shell = new THREE.MeshStandardMaterial({ color: 0xc9c6bf, roughness: .6, metalness: .1 });
    const plate = new THREE.MeshStandardMaterial({ color: 0x8d8f93, roughness: .32, metalness: .85 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x1b1c1e, roughness: .4, metalness: .6 });
    const lamp = new THREE.MeshStandardMaterial({ emissive: 0xfff1dc, emissiveIntensity: .75, roughness: .15, metalness: .3, color: 0xcfd2d6 });
    // a box with rounded edges: a subdivided cube pressed onto a rounded core, its normals following the curve
    const rbox = (w, h, d, r) => {
      const g = new THREE.BoxGeometry(w, h, d, 5, 5, 5), P = g.attributes.position, Nn = g.attributes.normal;
      const lim = new THREE.Vector3(w / 2 - r, h / 2 - r, d / 2 - r), v = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();
      for (let i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i); c.copy(v).clamp(n.copy(lim).negate(), lim); n.subVectors(v, c).normalize();
        P.setXYZ(i, c.x + n.x * r, c.y + n.y * r, c.z + n.z * r); Nn.setXYZ(i, n.x, n.y, n.z);
      }
      return g;
    };
    const box = (w, h, d, m) => { const o = new THREE.Mesh(rbox(w, h, d, Math.min(w, h, d) * .22), m); o.castShadow = o.receiveShadow = true; return o; };
    const disc = (r, d, m) => { const o = new THREE.Mesh(new THREE.CylinderGeometry(r, r, d, 28), m); o.rotation.x = Math.PI / 2; return o; };
    for (const sgn of [-1, 1]) {
      const hs = new THREE.Group();
      const a = 1.16 * sgn, R = VISOR_R - .035;
      hs.position.set(Math.sin(a) * R, HELMET.y + .07, HELMET.z + Math.cos(a) * R - .015);
      hs.rotation.y = .7 * sgn; hs.rotation.z = -.1 * sgn;
      hs.add(box(.056, .104, .062, shell));
      // the bracket that clamps the housing to the shell
      const br = box(.05, .026, .05, plate); br.position.set(-.04 * sgn, -.01, -.022); hs.add(br);
      const face = box(.048, .096, .006, plate); face.position.z = .033; hs.add(face);
      for (const y of [-.027, .027]) {
        const ring = disc(.0165, .008, plate); ring.position.set(0, y, .037); hs.add(ring);
        const l = disc(.0115, .006, lamp); l.position.set(0, y, .041); hs.add(l);
      }
      
      if (sgn > 0) { const cam = box(.04, .034, .05, shell); cam.position.set(0, .078, .005); hs.add(cam);
        const lens = disc(.011, .01, dark); lens.position.set(0, .078, .033); hs.add(lens); }
      lamps.add(hs);
    }
  }

  const body = new THREE.Group();
  body.add(suit, visor, lamps);
  const group = new THREE.Group();
  group.add(body);
  // pivot the drift about the chest, not the feet
  body.position.set(0, -1.1, 0);
  const pivot = new THREE.Group(); pivot.position.set(0, 1.1, 0); pivot.add(body); group.add(pivot);

  const state = { yaw: 0, look: new THREE.Vector2(), calm: 0, mode: -1, mix: [0, 0, 0] };
  const sTmp = new THREE.Vector3();
  return {
    group, uniforms: U, helmet: HELMET,
    /** world position of a point given in suit-local metres */
    toWorld: (v, out = new THREE.Vector3()) => out.copy(v).applyMatrix4(body.matrixWorld),
    helmetWorld: (out = new THREE.Vector3()) => out.copy(HELMET).applyMatrix4(body.matrixWorld),
    /** dt, t (s); near: 0 far .. 1 at the helmet; reveal 0..1; look: pointer -1..1 */
    /** world position and up of the station, so the visor can mirror it */
    /** which skill the visor reflects: 0 design systems, 1 web and SaaS, 2 AI; -1 the sky alone */
    setMode(i) { state.mode = i; },
    get busy() { return state.mix.some((m, i) => m > 0 && m < 1) || state.mode >= 0; },
    setStation(pos, up, size) { U.uStation.value.copy(pos).sub(this.helmetWorld(sTmp)).normalize(); U.uStUp.value.copy(up); U.uStSize.value = size / Math.max(pos.distanceTo(sTmp), 1); },
    update(dt, t, { near = 0, reveal = 0, look = null } = {}) {
      U.uTime.value = t;
      // drifting in free space: a slow turn and roll that settle as the visitor arrives
      const calm = near;
      const wander = 1 - .85 * calm;
      if (look) state.look.lerp(look, 1 - Math.exp(-dt * 2.2));
      // weightless drift: several slow, unrelated periods, so the motion never visibly repeats; close up it keeps a
      // faint residual sway and turns a little toward the visitor's pointer
      const sw = .25 + .75 * wander;
      pivot.rotation.set(
        (Math.sin(t * .11) * .08 + Math.sin(t * .043 + 2.1) * .035) * sw + state.look.y * -.06 * calm,
        Math.sin(t * .07 + 1.3) * .45 * wander + Math.sin(t * .031 + .7) * .03 * calm + state.look.x * .12 * calm,
        (Math.sin(t * .09 + .4) * .1 + Math.sin(t * .057 + 1.9) * .03) * sw);
      pivot.position.set(Math.sin(t * .05 + .3) * .02 * sw, 1.1 + (Math.sin(t * .23) * .05 + Math.sin(t * .071 + 1.1) * .02) * sw, Math.sin(t * .061 + 2.4) * .015 * sw);
      U.uReveal.value = reveal;
      // the chosen skill unfolds in the glass over about a second and a half; the previous one folds away faster
      for (let i = 0; i < 3; i++) { const to = state.mode === i ? 1 : 0, m = state.mix[i];
        state.mix[i] = to > m ? Math.min(1, m + dt / 1.6) : Math.max(0, m - dt / .55); }
      U.uMix.value.set(...state.mix);
      U.uLook.value.copy(state.look);
      U.uTint.value = smoothstepJS(.15, .85, reveal);
      group.updateMatrixWorld(true);
    },
  };
}
function smoothstepJS(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
