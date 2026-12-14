// The astronaut: the site's author, from their own photographic reference (astronaut/astro.webp), standing on a depth
// relief (astronaut/astro.bin: rounded volumes from the outline plus a depth model's relief, the helmet one sphere).
// It is made for the views the journey gives it: from the front it turns gently to keep facing the visitor, as anything
// adrift in space may; from behind it is a backlit silhouette. If it cannot load, NASA's Extravehicular Mobility Unit
// (NASA 3D Resources; insignia patch removed) stands in, with the author's face in its helmet.
// Over either, a gold-coated visor reflects the real surroundings: the sun, the planet, the stars and the station nearby.
// At a distance it is a mirror; as the camera arrives head-on it clears and the author's face shows inside.
import * as THREE from 'three';

const HELMET = new THREE.Vector3(0, 1.714, .03);     // helmet centre, suit-local (metres; feet at 0, facing +z); read from the asset
let VISOR_R = .235;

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
}
// a height gradient applied to the shading normal (three's perturbNormalArb, which exists only with a bump map)
vec3 bumpN(vec3 surf_pos, vec3 surf_norm, vec2 dHdxy, float faceDir){
  vec3 sx = normalize(dFdx(surf_pos)), sy = normalize(dFdy(surf_pos));
  vec3 r1 = cross(sy, surf_norm), r2 = cross(surf_norm, sx);
  float det = dot(sx, r1) * faceDir;
  return normalize(abs(det) * surf_norm - sign(det) * (dHdxy.x * r1 + dHdxy.y * r2));
}`;
const VISOR_VS = `
varying vec3 vN; varying vec3 vP; varying vec3 vL; varying vec3 vCamL;
void main(){ vL = position; vec4 w = modelMatrix * vec4(position, 1.); vP = w.xyz; vN = normalize(mat3(modelMatrix) * normal);
  vCamL = (inverse(modelMatrix) * vec4(cameraPosition, 1.)).xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const VISOR_FS = `
precision highp float;
uniform vec3 uSun, uPlanet, uStation, uStUp, uMix; uniform vec2 uLook; uniform float uTint, uTime, uR, uPlanetSize, uStSize, uReveal, uClear, uPow;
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
  float e = pow(abs(ax / .78), uPow) + pow(abs(ay / .7), uPow);      // 4: the suit's squared visor; 2: the photograph's round glass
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
  // the reveal: head-on and close, the gold steps back and the glass lets the face through. What it still reflects
  // (the sun, bright skies, a chosen skill) and the glass at grazing angles stay, so it reads as a visor, not a hole.
  float facing = smoothstep(.78, .97, normalize(vCamL).z);
  float cl = uClear * facing;
  if (cl > .001) {
    float lum = dot(col, vec3(.3, .59, .11));
    float ga = clamp(.05 + f * 1.1 + lum * lum * 4., 0., 1.);
    ga = max(ga, smoothstep(.72, .93, e));                  // the seal and its ring stay solid
    a *= mix(1., ga, cl);
    col *= mix(1., .85, cl);
  }
  gl_FragColor = vec4(col, a);
}`;

export async function createAstronaut(o) {
  try { return await build(o, true); }
  catch (e) { console.warn('astronaut: the photographic figure did not load; the suit model stands in', e); return build(o, false); }
}

/* the photographic figure: the reference cut out, on its depth grid (see tools/astronaut-photo.py for the format) */
function photoGeometry(buf) {
  const h = new Float32Array(buf, 0, 16), [gw, gh, W, H, cx, top, hy, hz, vr, zlo, zhi] = h;
  const q = new Uint16Array(buf, 64, gw * gh);
  // the grid, its triangles and its normals exactly as PlaneGeometry and computeVertexNormals would make them (same
  // order, same arithmetic), on plain arrays: a few milliseconds instead of ~50 in the middle of a flight
  const n = gw * gh, sx = W / (gw - 1), sy = H / (gh - 1), oy = top - H / 2;
  const pos = new Float32Array(n * 3), uv = new Float32Array(n * 2), nrm = new Float32Array(n * 3);
  for (let iy = 0, i = 0; iy < gh; iy++) for (let ix = 0; ix < gw; ix++, i++) {
    pos[i * 3] = Math.fround(ix * sx - W / 2) + cx; pos[i * 3 + 1] = Math.fround(-(iy * sy - H / 2)) + oy; pos[i * 3 + 2] = zlo + q[i] / 65535 * (zhi - zlo);
    uv[i * 2] = ix / (gw - 1); uv[i * 2 + 1] = 1 - iy / (gh - 1);
  }
  const idx = new Uint32Array((gw - 1) * (gh - 1) * 6);
  for (let iy = 0, k = 0; iy < gh - 1; iy++) for (let ix = 0; ix < gw - 1; ix++) {
    const a = ix + gw * iy, b = ix + gw * (iy + 1), c = ix + 1 + gw * (iy + 1), d = ix + 1 + gw * iy;
    idx[k++] = a; idx[k++] = b; idx[k++] = d; idx[k++] = b; idx[k++] = c; idx[k++] = d;
  }
  for (let k = 0; k < idx.length; k += 3) {
    const A = idx[k] * 3, B = idx[k + 1] * 3, C = idx[k + 2] * 3;
    const cbx = pos[C] - pos[B], cby = pos[C + 1] - pos[B + 1], cbz = pos[C + 2] - pos[B + 2];
    const abx = pos[A] - pos[B], aby = pos[A + 1] - pos[B + 1], abz = pos[A + 2] - pos[B + 2];
    const nx = cby * abz - cbz * aby, ny = cbz * abx - cbx * abz, nz = cbx * aby - cby * abx;
    nrm[A] += nx; nrm[A + 1] += ny; nrm[A + 2] += nz; nrm[B] += nx; nrm[B + 1] += ny; nrm[B + 2] += nz; nrm[C] += nx; nrm[C + 1] += ny; nrm[C + 2] += nz;
  }
  for (let i = 0; i < n * 3; i += 3) { const x = nrm[i], y = nrm[i + 1], z = nrm[i + 2], r = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); nrm[i] = x * r; nrm[i + 1] = y * r; nrm[i + 2] = z * r; }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nrm, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  g.computeBoundingSphere();
  return { g, helmet: [0, hy, hz], visorR: vr };
}
const PHOTO_VS = `varying vec2 vUv; varying vec3 vN; varying vec3 vNl; varying vec3 vW; varying vec3 vL; varying vec3 vFwd;
void main(){ vUv = vec2(uv.x, 1. - uv.y); vFwd = normalize(mat3(modelMatrix) * vec3(0., 0., 1.)); vL = position; vNl = normal; vN = normalize(mat3(modelMatrix) * normal);
  vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const PHOTO_FS = `uniform sampler2D tMap; uniform vec3 uSun, uPlanet, uHelm; uniform float uReveal;
varying vec2 vUv; varying vec3 vN; varying vec3 vNl; varying vec3 vW; varying vec3 vL; varying vec3 vFwd;
void main(){
  vec4 t = texture2D(tMap, vUv);
  if (t.a < .02) discard;
  vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
  vec3 c = vec3(0.);
  float inHelm = smoothstep(.17, .13, length(vL.xy - uHelm.xy));
  // which side the visitor is on: the photograph exists only for the front; from the side and behind, a silhouette
  float front = smoothstep(-.05, .3, dot(normalize(cameraPosition - vW), normalize(vFwd)));
  if (gl_FrontFacing && front > 0.) {
    // the photograph carries a soft studio light from the front and a little above: divide part of it out and light
    // the figure as space does, a hard sun, the planet's cool blue, nearly nothing elsewhere
    float studio = .62 + .38 * max(dot(normalize(vNl), normalize(vec3(-.15, .35, 1.))), 0.);
    float ns = dot(N, uSun);
    float sun = clamp((ns + .18) / 1.18, 0., 1.);
    sun *= sun;
    float planet = clamp(dot(N, uPlanet) * .5 + .5, 0., 1.);
    vec3 light = vec3(1., .96, .9) * sun * 1.25 + vec3(.3, .37, .52) * (.22 + .3 * planet);
    vec3 lit = t.rgb / studio * light;
    // inside the helmet more of the photograph stays, so the face keeps its own light and stays the author's
    c = mix(lit, t.rgb * (.72 + .4 * sun), mix(.4, .72, inHelm));
    c += c * vec3(.3, .38, .52) * pow(1. - max(dot(N, V), 0.), 3.) * .35;   // the planet's light along the edges
  }
  if (front < 1. || !gl_FrontFacing) {
    // seen from behind there is no photograph: the white suit, keeping only the photograph's broadest light and dark
    // (a heavily blurred read of it, so nothing mirrored can show), the helmet a plain shell, lit by the sun and planet
    vec3 Nb = gl_FrontFacing ? N : -N;
    float lum = dot(texture2D(tMap, vUv, 5.).rgb, vec3(.3, .59, .11));
    vec3 alb = mix(vec3(.5, .5, .49) * mix(.8, 1.2, lum), vec3(.62, .62, .6), inHelm);
    float sunB = clamp((dot(Nb, uSun) + .1) / 1.1, 0., 1.);
    float planetB = clamp(dot(Nb, uPlanet) * .5 + .5, 0., 1.);
    vec3 sil = alb * (vec3(1., .96, .9) * sunB * sunB * 1.1 + vec3(.3, .37, .52) * (.1 + .25 * planetB));
    sil += alb * vec3(.3, .38, .52) * pow(1. - abs(dot(N, V)), 3.) * .3;
    c = gl_FrontFacing ? mix(sil, c, front) : sil;
  }
  gl_FragColor = vec4(c, t.a);
  #include <colorspace_fragment>
}`;

async function build({ DIR, fetchBin, tex, narrow, sunDir, planetDir }, photo) {
  const T = (n, s) => tex(`${DIR}astronaut/${n}.webp`, s).then((t) => { t.flipY = false; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 4; t.needsUpdate = true; return t; });
  let fig = null, g = null, flag, label, faceTex;
  if (photo) {
    const [pb, map] = await Promise.all([fetchBin(`${DIR}astronaut/astro.bin`), T('astro', true)]);
    map.anisotropy = 8; fig = photoGeometry(pb); fig.map = map;
    HELMET.set(...fig.helmet); VISOR_R = fig.visorR;
  } else {
  const [sb, fl, lb, ft] = await Promise.all([fetchBin(`${DIR}astronaut/emu.bin`), T('emu-flag', true), T('emu-label', true), T('face', true)]);
  flag = fl; label = lb; faceTex = ft;

  /* ---- the suit (see tools/astronaut-emu.mjs for the format) ---- */
  const h = new Float32Array(sb, 0, 16), nv = h[0], ni = h[1], lo = h.slice(2, 5), hi = h.slice(5, 8);
  HELMET.set(h[8], h[9], h[10]); VISOR_R = h[11];
  let o = 64;
  const Q = new Uint16Array(sb, o, nv * 3); o += nv * 6; o += (4 - (o % 4)) % 4;
  const NK = new Int8Array(sb, o, nv * 4); o += nv * 4;
  const AOq = new Uint8Array(sb, o, nv); o += Math.ceil(nv / 4) * 4;
  const UVq = new Uint16Array(sb, o, nv * 2); o += nv * 4;
  const I = new Uint32Array(sb, o, ni);
  const P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), U2 = new Float32Array(nv * 2), KD = new Float32Array(nv), AO = new Float32Array(nv);
  for (let i = 0; i < nv; i++) {
    for (let k = 0; k < 3; k++) { P[i*3+k] = lo[k] + Q[i*3+k] / 65535 * (hi[k] - lo[k]); Nn[i*3+k] = NK[i*4+k] / 127; }
    // a vertex without a normal would shade NaN, which the frame accumulation would then keep: give it one
    if (Math.abs(Nn[i*3]) + Math.abs(Nn[i*3+1]) + Math.abs(Nn[i*3+2]) < .05) { Nn[i*3] = 0; Nn[i*3+1] = 1; Nn[i*3+2] = 0; }
    KD[i] = NK[i*4+3]; AO[i] = AOq[i] / 255; U2[i*2] = UVq[i*2] / 65535; U2[i*2+1] = UVq[i*2+1] / 65535;
  }
  g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(Nn, 3));
  g.setAttribute('uvd', new THREE.BufferAttribute(U2, 2));
  g.setAttribute('kind', new THREE.BufferAttribute(KD, 1));
  g.setAttribute('ao', new THREE.BufferAttribute(AO, 1));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  g.computeBoundingSphere();
  }

  const U = {
    uReveal: { value: 0 }, uTint: { value: 1 }, uTime: { value: 0 },
    uSun: { value: sunDir }, uPlanet: { value: planetDir },
    uStation: { value: new THREE.Vector3(1, 0, 0) }, uStUp: { value: new THREE.Vector3(0, 1, 0) }, uStSize: { value: .2 },
    uR: { value: VISOR_R }, uPlanetSize: { value: .46 },
    uGlow: { value: new THREE.Vector3() },
    uMix: { value: new THREE.Vector3() }, uLook: { value: new THREE.Vector2() }, uClear: { value: 0 }, uPow: { value: photo ? 2 : 4 },
  };
  /* one material for the whole suit; each vertex says what it is made of:
     0 cloth (the white outer layer), 1 hard parts (the chest control module, fittings, rings), 2 the red identification stripes,
     3 hoses, 4 the helmet's dark interior, 5 lamp housings, 6 lamp lenses, 7 lamp reflectors, 8 the control module's dial label, 9 the flag,
     10 gloves */
  const suitMat = new THREE.MeshStandardMaterial({ roughness: .85, metalness: 0, side: THREE.DoubleSide, color: 0xffffff });
  suitMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uReveal: U.uReveal, uGlow: U.uGlow, tFlag: { value: flag }, tLabel: { value: label } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${SUIT_HEAD}\nattribute float kind; attribute float ao; attribute vec2 uvd; varying float vKind; varying float vAO; varying vec2 vUv0;`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLoc = position; vLocN = normal; vKind = kind; vAO = ao; vUv0 = uvd;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${SUIT_HEAD}\n${FABRIC}\nuniform float uReveal; uniform vec3 uGlow; uniform sampler2D tFlag, tLabel; varying float vKind; varying float vAO; varying vec2 vUv0;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
        int K = int(vKind + .5);
        bool cloth = K == 0;
        float grime = fn3(vLoc * 38.) * .6 + fn3(vLoc * 110.) * .4;
        float rough = .85, metal = 0.;
        vec3 base = vec3(.86, .855, .84);
        if (K == 1) { base = vec3(.6, .61, .62); rough = .42; metal = .15; }
        else if (K == 2) { base = length(vLoc - uGlow) < .27 ? vec3(.03) : vec3(.5, .045, .05); rough = .8; }   // the neck ring's inside stays dark
        else if (K == 3) { base = vec3(.36, .24, .12); rough = .55; }
        else if (K == 4) { base = vec3(.02); rough = .7; }
        else if (K == 5) { base = vec3(.74, .74, .72); rough = .4; metal = .25; }
        else if (K == 6) { base = vec3(.8, .82, .85); rough = .08; metal = .2; }
        else if (K == 7) { base = vec3(.9); rough = .18; metal = .85; }
        else if (K == 8) { base = texture2D(tLabel, vUv0).rgb * vec3(.92); rough = .5; }
        else if (K == 9) { base = texture2D(tFlag, vUv0).rgb * .85; rough = .85; }
        else if (K == 10) { base = vec3(.5, .5, .51); rough = .72; }                                   // gloves: grey rubberised fabric
        if (cloth) {
          // the grey reinforcements of the references: knee pads at the front, rubber soles and toe caps
          float knee = smoothstep(.4, .45, vLoc.y) * smoothstep(.64, .59, vLoc.y) * smoothstep(-.1, .35, vLocN.z);
          float sole = smoothstep(.075, .055, vLoc.y);
          float toe = smoothstep(.13, .11, vLoc.y) * smoothstep(.1, .5, vLocN.z);
          base = mix(base, vec3(.42, .42, .43), knee * .9);
          base = mix(base, vec3(.3, .3, .31), max(sole, toe * .8));
          rough = mix(rough, .7, max(knee, sole));
          // a flown suit's outer layer: bright, with the faintest wear in the creases, never grey
          base *= .97 + .05 * grime;
          base = mix(base, base * vec3(.93, .91, .88), (1. - smoothstep(.35, .8, vAO)) * .5);
        }
        diffuseColor.rgb = base;
        bool inner = K == 4;
        // folds and cavities hold less light: the occlusion baked into the model, deepened a little for direct light too
        diffuseColor.rgb *= mix(.62, 1., smoothstep(.12, .85, vAO));`)
      .replace('#include <roughnessmap_fragment>', `
        float roughnessFactor = clamp(rough * (.92 + .16 * grime), .05, 1.);`)
      .replace('#include <metalnessmap_fragment>', `
        float metalnessFactor = metal;`)
      .replace('#include <aomap_fragment>', `
        { float ambientOcclusion = mix(.18, 1., smoothstep(.05, .9, vAO));
          reflectedLight.indirectDiffuse *= ambientOcclusion;
          reflectedLight.indirectSpecular *= mix(.3, 1., ambientOcclusion); }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        if (cloth) {
          float px = length(fwidth(vLoc * 150.));
          float k = 1. - smoothstep(.08, .3, px);
          if (k > .001) {
            float hgt = fabric(vLoc, normalize(vLocN));
            normal = bumpN(-vViewPosition, normal, vec2(dFdx(hgt), dFdy(hgt)) * .2 * k, faceDirection);
          }
        }`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        // the planet's cool light wraps the edges the sun does not reach, so the figure never dissolves into the dark
        { float rim = pow(1. - abs(dot(normal, normalize(vViewPosition))), 3.);
          totalEmissiveRadiance += diffuseColor.rgb * vec3(.3, .38, .52) * rim * .28 * (inner ? 0. : 1.); }
        // the helmet lamps are lit; the interior catches a little of the light from inside
        if (K == 6) totalEmissiveRadiance += vec3(1., .94, .86) * .8;
        if (inner) totalEmissiveRadiance += vec3(1., .8, .6) * uReveal * .05 * exp(-pow(length(vLoc - uGlow) / .16, 2.));`);
  };
  let suit;
  if (photo) {
    suit = new THREE.Mesh(fig.g, new THREE.ShaderMaterial({
      uniforms: { tMap: { value: fig.map }, uSun: U.uSun, uPlanet: U.uPlanet, uReveal: U.uReveal, uHelm: { value: HELMET } },
      vertexShader: PHOTO_VS, fragmentShader: PHOTO_FS, side: THREE.DoubleSide, transparent: true, depthWrite: true,
    }));
    suit.renderOrder = 3;
  } else {
    suit = new THREE.Mesh(g, suitMat);
    suit.castShadow = suit.receiveShadow = true;
  }
  U.uGlow.value.copy(HELMET).add(new THREE.Vector3(0, .02, .02));
  U.uR.value = VISOR_R;

  /* ---- the visor: a gold-coated mirror ---- */
  const vg = new THREE.SphereGeometry(VISOR_R, 64, 48, Math.PI / 2 - .9, 1.8, Math.PI / 2 - .8, 1.6);
  const visorMat = new THREE.ShaderMaterial({
    vertexShader: VISOR_VS, fragmentShader: VISOR_FS, uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    blending: THREE.CustomBlending, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
  });
  const visor = new THREE.Mesh(vg, visorMat);
  visor.position.copy(HELMET); visor.renderOrder = 5;

  /* ---- the face: the author's portrait on a sculpted relief (brow, nose, cheeks, chin), lit by the helmet ----
     Made for the close, head-on view the reveal happens in; from the side the visor stays a mirror. */
  let face = null, faceRest = null;
  if (!photo) {
  const FW = .3, FH = FW * 550 / 512;
  const fg = new THREE.PlaneGeometry(FW, FH, 96, 104);
  {
    const Pp = fg.attributes.position, g2 = (x, y, cx, cy, sx, sy) => Math.exp(-(((x - cx) / sx) ** 2 + ((y - cy) / sy) ** 2));
    for (let i = 0; i < Pp.count; i++) {
      const x = Pp.getX(i), y = Pp.getY(i);
      // texture space: u 0..1 left to right, v 0..1 top to bottom; the face's features sit at known places in it
      const u = x / FW + .5, v = .5 - y / FH;
      const e = ((u - .5) / .4) ** 2 + ((v - .52) / .47) ** 2;
      let z = e < 1 ? .062 * Math.sqrt(1 - e) : -.12 * (e - 1);
      z += .022 * g2(u, v, .49, .56, .045, .1) + .01 * g2(u, v, .49, .6, .05, .035);       // nose: bridge and tip
      z += .008 * g2(u, v, .49, .37, .22, .05);                                           // brow
      z -= .007 * (g2(u, v, .36, .43, .07, .035) + g2(u, v, .62, .43, .07, .035));      // eye sockets
      z += .006 * (g2(u, v, .3, .55, .08, .08) + g2(u, v, .68, .55, .08, .08));          // cheekbones
      z += .006 * g2(u, v, .49, .7, .07, .03) + .008 * g2(u, v, .49, .82, .12, .06);      // lips, chin
      Pp.setZ(i, z);
    }
    fg.computeVertexNormals();
  }
  const faceMat = new THREE.ShaderMaterial({
    uniforms: { tFace: { value: faceTex }, uClear: U.uClear, uReveal: U.uReveal, uSun: U.uSun },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){ vUv = vec2(uv.x, 1. - uv.y); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `uniform sampler2D tFace; uniform float uClear, uReveal; uniform vec3 uSun; varying vec2 vUv; varying vec3 vN; varying vec3 vW;
      void main(){
        vec4 t = texture2D(tFace, vUv);
        vec3 N = normalize(vN), V = normalize(cameraPosition - vW);
        // the portrait carries its own soft light; the relief adds the helmet's: a warm light from above the brow,
        // a little of the sun through the glass, and darkness falling off toward the sides of the helmet
        float top = max(dot(N, normalize(vec3(0., .7, .7))), 0.);
        float sun = max(dot(N, uSun), 0.);
        float wrap = .55 + .45 * max(dot(N, V), 0.);
        vec3 c = t.rgb * (1.02 * wrap + .16 * top + .08 * sun);
        c += vec3(1., .82, .62) * .018 * top * (.5 + uReveal);
        gl_FragColor = vec4(c, t.a * smoothstep(0., .35, uClear));
      }`,
    transparent: true, depthWrite: true,
  });
  face = new THREE.Mesh(fg, faceMat);
  face.position.set(HELMET.x, HELMET.y - .018, HELMET.z + .085); face.renderOrder = 4; face.visible = false;
  faceRest = face.position.clone();
  }

  const body = new THREE.Group();
  body.add(suit, visor); if (face) body.add(face);
  const group = new THREE.Group();
  group.add(body);
  // pivot the drift about the chest, not the feet
  body.position.set(0, -1.1, 0);
  const pivot = new THREE.Group(); pivot.position.set(0, 1.1, 0); pivot.add(body); group.add(pivot);

  const state = { yaw: 0, look: new THREE.Vector2(), calm: 0, mode: -1, mix: [0, 0, 0], ty: 0, tp: 0, seen: false };
  if (photo) pivot.rotation.order = 'YXZ';      // turn toward the visitor, then lean
  const sTmp = new THREE.Vector3();
  return {
    group, uniforms: U, helmet: HELMET,
    /** world position of a point given in suit-local metres */
    toWorld: (v, out = new THREE.Vector3()) => out.copy(v).applyMatrix4(body.matrixWorld),
    helmetWorld: (out = new THREE.Vector3()) => out.copy(HELMET).applyMatrix4(body.matrixWorld),
    /** where the helmet would be without the drift: the camera frames this, so the drift shows */
    helmetRest: (out = new THREE.Vector3()) => out.copy(HELMET).applyMatrix4(group.matrixWorld),
    /** dt, t (s); near: 0 far .. 1 at the helmet; reveal 0..1; look: pointer -1..1 */
    /** world position and up of the station, so the visor can mirror it */
    /** which skill the visor reflects: 0 design systems, 1 web and SaaS, 2 AI; -1 the sky alone */
    setMode(i) { state.mode = i; },
    get busy() { return state.mix.some((m, i) => m > 0 && m < 1) || state.mode >= 0; },
    setStation(pos, up, size) { U.uStation.value.copy(pos).sub(this.helmetWorld(sTmp)).normalize(); U.uStUp.value.copy(up); U.uStSize.value = size / Math.max(pos.distanceTo(sTmp), 1); },
    photo,
    update(dt, t, { near = 0, reveal = 0, look = null, cam = null } = {}) {
      U.uTime.value = t;
      // drifting in free space: a slow turn and roll that settle as the visitor arrives
      const calm = near;
      const wander = 1 - .85 * calm;
      if (look) state.look.lerp(look, 1 - Math.exp(-dt * 2.2));
      // weightless drift: several slow, unrelated periods, so the motion never visibly repeats; close up it keeps a
      // faint residual sway and turns a little toward the visitor's pointer
      const sw = (photo ? .5 : .25) + (photo ? .5 : .75) * wander;
      if (photo) {
        // the photograph holds up only near the angle it was taken from: while the visitor is in front, the figure
        // turns to face them (slowly, as a body adrift does) and keeps only a small sway of its own; seen from behind
        // it is let go and reads as a silhouette
        let ty = 0, tp = 0;
        if (cam) {
          group.worldToLocal(sTmp.copy(cam)); sTmp.y -= 1.1;
          const az = Math.atan2(sTmp.x, sTmp.z), el = Math.atan2(sTmp.y, Math.hypot(sTmp.x, sTmp.z));
          const k = smoothstepJS(2.1, 1.3, Math.abs(az));
          ty = az * k; tp = -el * .75 * k;
          visor.visible = Math.abs(az) < 1.75;      // from behind the glass is inside the helmet, out of sight
        }
        const f = state.seen ? 1 - Math.exp(-dt * 2.4) : 1; state.seen = true;
        state.ty += (ty - state.ty) * f; state.tp += (tp - state.tp) * f;
        // however fast the visitor scrolls, it never shows more than ~12 degrees off the angle of the photograph
        state.ty = Math.max(ty - .12, Math.min(ty + .12, state.ty)); state.tp = Math.max(tp - .08, Math.min(tp + .08, state.tp));
        pivot.rotation.set(
          state.tp + (Math.sin(t * .11) * .05 + Math.sin(t * .043 + 2.1) * .02) * sw + state.look.y * -.04 * calm,
          state.ty + (Math.sin(t * .07 + 1.3) * .09 + Math.sin(t * .031 + .7) * .03) * sw + state.look.x * .07 * calm,
          (Math.sin(t * .09 + .4) * .09 + Math.sin(t * .057 + 1.9) * .03 + Math.sin(t * .37 + .2) * .012) * sw);
      } else pivot.rotation.set(
        (Math.sin(t * .11) * .08 + Math.sin(t * .043 + 2.1) * .035) * sw + state.look.y * -.06 * calm,
        Math.sin(t * .07 + 1.3) * .45 * wander + Math.sin(t * .031 + .7) * .03 * calm + state.look.x * .12 * calm,
        (Math.sin(t * .09 + .4) * .1 + Math.sin(t * .057 + 1.9) * .03) * sw);
      pivot.position.set(Math.sin(t * .05 + .3) * .02 * sw + (photo ? Math.sin(t * .21) * .008 : 0), 1.1 + (Math.sin(t * .23) * .05 + Math.sin(t * .071 + 1.1) * .02) * sw + (photo ? Math.sin(t * .52 + .8) * .01 : 0), Math.sin(t * .061 + 2.4) * .015 * sw);
      U.uReveal.value = reveal;
      // the chosen skill unfolds in the glass over about a second and a half; the previous one folds away faster
      for (let i = 0; i < 3; i++) { const to = state.mode === i ? 1 : 0, m = state.mix[i];
        state.mix[i] = to > m ? Math.min(1, m + dt / 1.6) : Math.max(0, m - dt / .55); }
      U.uMix.value.set(...state.mix);
      U.uLook.value.copy(state.look);
      U.uTint.value = smoothstepJS(.15, .85, reveal);
      // the face appears in the last part of the approach and stays through About; a chosen skill only tints the
      // glass a little, so the face is always there to see
      const busy = Math.max(...state.mix);
      U.uClear.value = smoothstepJS(.4, .95, near) * (1 - .2 * busy);
      if (face) face.visible = U.uClear.value > .002;
      if (face?.visible) {   // alive, not a statue: the head follows the visitor a little and drifts with breathing
        face.rotation.set(-state.look.y * .07 + Math.sin(t * .31) * .01, state.look.x * .12, Math.sin(t * .23 + 1.) * .012);
        face.position.copy(faceRest).add(sTmp.set(state.look.x * .006, Math.sin(t * 1.1) * .0012, 0));
      }
      group.updateMatrixWorld(true);
    },
  };
}
function smoothstepJS(a, b, x) { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
