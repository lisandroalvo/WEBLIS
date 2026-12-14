// The Sun (Trusted by). The camera stands just above the solar limb, so the Sun is a fiery horizon filling the lower
// part of the view. On the disc: granulation that boils cell by cell and drifts in slow currents, the supergranular
// network, faculae, sunspots and a flare's ribbons. Off the limb, in one layer drawn on the plane of the limb: the
// chromosphere and its spicules, prominences of several kinds (hedgerows, quiescent sheets, loop systems, a twisted
// eruptive one, an arcade of hot loops), and the corona's streamers and rays. All of that is optically thin light, so it
// is drawn as emission shaped by warped noise rather than as geometry. The visitor's hand draws the plasma toward it.
// Surface activity follows the Solar System Scope map (CC BY 4.0, from NASA imagery); everything else is computed.
import * as THREE from 'three';
import { NOISE } from './deep.js?v=296';

export const SUN_R = 7000;
const DIR = new URL('./deep/', import.meta.url).href;

const SURF_VS = `varying vec3 vN, vW; void main(){ vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SURF_FS = `
precision highp float;
varying vec3 vN, vW;
uniform sampler2D tAct; uniform float uT, uFlare, uQ, uGain; uniform vec3 uFlareAt, uSpots[4]; uniform vec4 uSpotR, uTouch;
${NOISE}
vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
// one granule: a bright dome, dark intergranular lanes, and its own slow pulse (granules live ten minutes or so)
float granule(vec4 c, float t){ float lane = smoothstep(.0, .11, c.g - c.r); float dome = 1. - smoothstep(.0, .6, c.r);
  float life = .78 + .32 * sin(t * .5 + c.b * 61.);
  return mix(.26, 1., lane * life) * (.72 + .3 * dome) * (.8 + .4 * c.b); }
void main(){
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float mu = clamp(dot(n, V), 0., 1.);
  vec3 p = rotY(n, uT * .0016);
  // the currents: large slow cells carry the granulation round with them
  vec4 f1 = tri(p * 1.7 + vec3(0., uT * .0011, 0.), n), f2 = tri(p * 4.1 - vec3(uT * .0017, 0., 0.), n);
  vec3 flow = (vec3(f1.a, f2.a, f1.b) - .5) * .11 + (vec3(f2.a, f1.a, f2.b) - .5) * .035;
  vec3 q = p * (150. / 32.) + flow;
  float k = .5 + .5 * sin(uT * .07);
  float g1 = granule(tri(q + vec3(uT * .0013, 0., 0.), n), uT);
  float g2 = granule(tri(q * 1.04 + vec3(.37, .71, .13) - vec3(0., uT * .0013, 0.), n), uT + 9.);
  float gran = mix(g1, g2, k);
  if (uQ > .5) gran *= .88 + .24 * tri(p * (520. / 32.) + flow * 3. + vec3(uT * .002), n).a;
  // the supergranular network: a fainter, larger web, bright along its edges
  vec4 m = tri(p * (34. / 32.) + flow * .3, n);
  float net = smoothstep(.0, .07, m.g - m.r);
  float meso = mix(1.1, .9, net) * (.9 + .2 * tri(p * .9, n).a);
  // activity from the photographic map: the plage of active regions and the quieter Sun around them
  vec2 uv = vec2(atan(p.x, p.z) / 6.2831853 + .5, asin(clamp(p.y, -1., 1.)) / 3.1415927 + .5);
  float act = texture2D(tAct, uv).r - .5;
  float b = mix(1., gran, .55 + .45 * mu) * meso * (1. + act * .8);
  // faculae: bright near the limb where the Sun is active, and along the network
  b += (max(act, 0.) * 2.4 + (1. - net) * .25) * pow(1. - mu, 1.4) * (.6 + .4 * gran);
  // sunspots: dark umbra, a penumbra of radial filaments
  for (int i = 0; i < 4; i++) {
    vec3 c = normalize(uSpots[i]); float r = uSpotR[i];
    float cd = dot(p, c);
    if (cd > cos(r * 2.6)) {
      float d = acos(clamp(cd, -1., 1.));
      vec3 t1 = normalize(cross(c, vec3(0, 1, 0))), t2 = cross(c, t1);
      float ang = atan(dot(p, t2), dot(p, t1));
      float fil = .72 + .28 * sin(ang * 80. + nz(vec2(ang * .6, d * 40. - uT * .004)).a * 10.);
      float wob = 1. + .22 * (nz(vec2(ang / 6.2831853 * 3., float(i) * .37)).a - .5);
      float pen = smoothstep(r * 2.2 * wob, r * 1.55 * wob, d), um = smoothstep(r * .95 * wob, r * .68 * wob, d);
      b *= mix(1., mix(.45 * fil, .08, um), pen);
    }
  }
  // the flare: two ribbons either side of the active region's neutral line, moving apart as it goes on
  vec3 fa = normalize(uFlareAt); float fd = acos(clamp(dot(p, fa), -1., 1.));
  vec3 ft = normalize(cross(fa, vec3(0., 1., 0.))); float across = dot(p - fa, ft), along = dot(p - fa, cross(fa, ft));
  float sep = .004 + .01 * (1. - uFlare);
  float rib = exp(-pow((abs(across) - sep) / .0022, 2.)) * exp(-along * along * 9000.) * (.5 + tri(p * 40. + vec3(uT * .02), n).a);
  b += uFlare * (6. * rib + 2.5 * exp(-fd * fd * 3000.));
  // where the visitor's hand rests on the Sun, the granulation brightens with the heat beneath it
  float td = acos(clamp(dot(n, normalize(uTouch.xyz)), -1., 1.));
  b *= 1. + uTouch.w * .55 * exp(-td * td * 2600.) * (.6 + .8 * gran);
  // limb darkening, and the colour of the light it leaves: gold at the centre, deep orange at the edge
  float ld = .12 + .88 * pow(mu, .6);
  float I = b * ld;
  vec3 col = mix(vec3(1., .2, .02), vec3(1., .5, .13), smoothstep(.15, .8, I));
  col = mix(col, vec3(1., .78, .45), smoothstep(.9, 1.45, I));
  gl_FragColor = vec4(col * I * uGain, 1.);
}`;

/* everything off the limb, on the plane where the limb is: r = 1 is the limb, in units of its radius */
const LIMB_VS = `varying vec2 vQ; uniform float uExt; void main(){ vQ = position.xy * uExt; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const LIMB_FS = `
precision highp float; varying vec2 vQ;
uniform float uT, uFlare, uFlareA, uRise, uGain, uQ;
uniform vec4 uP[8];      // prominences: angle, half-width (rad), height, kind + seed / 10
uniform vec4 uF;         // the organization in focus: angle, amount
uniform vec4 uPtr;       // the hand: x, y on this plane, nearness
${NOISE}
float n2(vec2 p){ return nz(p).a; }
float wrapA(float a){ return mod(a + 3.14159265, 6.2831853) - 3.14159265; }
// a prominence; X along the limb and Y up from it, in limb radii
vec3 prom(float X, float Y, vec4 P, float amp){
  float kind = floor(P.w), sd = fract(P.w) * 10.;
  float w = P.y, H = P.z;
  if (abs(X) > w * 2.4 || Y > H * 3.2 + uRise * .6 || Y < -.004) return vec3(0.);
  // a slow warp in two scales, so no edge is regular and the shape keeps changing
  vec2 wp = vec2(n2(vec2(X, Y) * 2.1 + vec2(sd, uT * .0016)), n2(vec2(X, Y) * 2.3 + vec2(uT * .0013, sd * 1.7))) - .5;
  vec2 wq = vec2(n2(vec2(X, Y) * 7.3 + wp + sd), n2(vec2(Y, X) * 6.7 + wp - sd)) - .5;
  float Xw = X + wp.x * w * .5 + wq.x * w * .05, Yw = Y + wp.y * H * .3 + wq.y * H * .04;
  float e = 0., hot = 0.;
  if (kind < .5) {
    // a hedgerow, or a quiescent sheet: a ragged curtain of fine vertical threads, raining down
    float xs = Xw / w;
    float top = H * (.45 + .75 * n2(vec2(xs * .18 + sd, uT * .0009))) * pow(max(0., 1. - xs * xs), .45) + 1e-4;
    float env = smoothstep(top, top * .55, Yw) * smoothstep(-.002, .01, Y) * smoothstep(1.15, .7, abs(xs));
    // the curtain stands on a few dark-footed arches
    float feet = .55 + .45 * smoothstep(.15, .5, abs(sin(xs * 4.2 + sd * 3.)) + Yw / max(top, 1e-3) * .8);
    float thr = n2(vec2(Xw * 15., Yw * .5 - uT * .004 + sd));
    thr = smoothstep(.38, .72, thr) * (.5 + 1.1 * smoothstep(.3, .8, n2(vec2(Xw * 42., Yw * 1.4 - uT * .007))));
    float knot = smoothstep(.55, .85, n2(vec2(Xw * 1.6, Yw * 1.1 - uT * .009) + sd));
    e = env * feet * (.25 + 1.25 * thr + 1.6 * knot);
    hot = knot * .5;
  } else if (kind < 2.5) {
    // a loop system: plasma along arched field lines, draining down both legs; kind 2 twists, and erupts
    float rise = kind > 1.5 ? uRise : 0.;
    float sx = Xw / (w * (1. + rise * 2.6)), sy = (Yw - rise * H * 1.6 * smoothstep(0., .3, Yw / H)) / (H * (1. + rise * 1.4));
    sy *= 1. + .5 * sx * (fract(P.w * 7.) - .5);                           // one leg stands higher than the other
    float q = length(vec2(sx, sy)), s = atan(max(sy, 1e-4), sx);
    q += (n2(vec2(s * .4 + sd, q * .5 + uT * .0012)) - .5) * .35;
    float env = smoothstep(.3, .55, q) * smoothstep(1.06, .84, q) * smoothstep(-.004, .02, Y);
    float leg = abs(s - 1.5708);
    float thr = n2(vec2(q * 7. + sd, leg * .1 - uT * .006));
    thr = smoothstep(.36, .74, thr) * (.5 + 1.1 * smoothstep(.3, .8, n2(vec2(q * 21. + sd, leg * .4 - uT * .01))));
    float knot = smoothstep(.56, .86, n2(vec2(q * 1.4 + sd, leg * .5 - uT * .018)));
    float twist = kind > 1.5 ? .55 + .45 * sin(s * 11. + q * 26. - uT * .25) : 1.;
    e = env * (.2 + 1.3 * thr * twist + 1.8 * knot) * (1. - .45 * rise);
    hot = knot * .6;
  } else {
    // an arcade of small hot loops over an active region
    float xs = Xw / w; float cell = floor(xs * 2. + 2.), fx = fract(xs * 2. + 2.) * 2. - 1.;
    float hk = H * (.6 + .5 * h21(vec2(cell, sd)));
    float q = length(vec2(fx, Yw / hk)), s = atan(max(Yw, 1e-4), fx);
    float env = smoothstep(.45, .75, q) * smoothstep(1.05, .85, q) * smoothstep(1.1, .8, abs(xs)) * smoothstep(-.002, .01, Y);
    float thr = smoothstep(.4, .8, n2(vec2(q * 4. + cell, s * .2 - uT * .01)));
    e = env * (.25 + .8 * thr) * .7;
    hot = .35;
  }
  vec3 col = mix(vec3(1., .2, .045), vec3(1., .5, .18), hot);
  col = mix(col, vec3(1., .82, .55), hot * hot * .6);
  return col * e * amp;
}
void main(){
  float r = length(vQ), a = atan(vQ.y, vQ.x + 1e-6), h = r - 1.;
  if (h < -.003) discard;
  vec3 c = vec3(0.);
  // the hand: within reach of the limb it draws the plasma up toward it
  vec2 pq = uPtr.xy; float pr = length(pq), pa = atan(pq.y, pq.x + 1e-5), ph = pr - 1.;
  float reach = uPtr.z * smoothstep(.55, .04, ph);
  float dpa = wrapA(a - pa);
  // the chromosphere: a thin red fringe of spicules, longer where the Sun is active and beneath the hand
  float spl = .0045 + .007 * n2(vec2(a * 9.549, uT * .006)) + .012 * reach * exp(-dpa * dpa * 600.) + .01 * uF.y * exp(-pow(wrapA(a - uF.x), 2.) * 500.);
  float spic = n2(vec2(a * 57.3, h * 6. - uT * .01)) * .6 + n2(vec2(a * 143.2, h * 3. - uT * .02)) * .4;
  float chrom = smoothstep(spl * (.6 + .8 * spic), 0., h) * (.5 + 1.4 * smoothstep(.35, .7, spic));
  c += vec3(1., .16, .035) * chrom * 3.2;
  if (h < .6) {
    for (int i = 0; i < 8; i++) {
      vec4 P = uP[i];
      float dx = wrapA(a - P.x);
      if (abs(dx) > P.y * 2.6 + .05) continue;
      float amp = i == 7 ? uF.y : 1.;
      if (amp < .01) continue;
      c += prom(dx, h, P, amp) * 2.4;
    }
    // the hand's own loop: a small arch rises beneath it, its feet either side
    if (reach > .01 && abs(dpa) < .2) {
      vec4 P = vec4(0., .05, .025 + .06 * clamp(ph, 0., .5), 1.37);
      c += prom(dpa, h, P, reach * .9) * 2.4;
      // coronal rain: knots of cooled plasma sliding down the field lines of loops beneath the hand, each its own arch
      for (int k = 0; k < 12; k++) {
        float fk = float(k), sk = fract(sin(fk * 12.9898 + 4.1) * 43758.5453);
        float wk = .02 + .055 * sk, Hk = (.025 + .065 * fract(sk * 7.13)) * (.7 + .6 * clamp(ph * 2., 0., 1.));
        float ck = (fract(sk * 3.31) - .5) * .09;                        // each arch's centre, near the hand
        float pk = fract(sk * 5.7 + uT * (.035 + .05 * fract(sk * 9.1)));  // from the top of the arch down one leg
        float th = 1.5708 * (1. + pk) * (fract(sk * 17.) > .5 ? 1. : -1.) + (fract(sk * 17.) > .5 ? 0. : 3.14159);
        vec2 bp = vec2(ck + wk * cos(th), Hk * abs(sin(th)));
        vec2 dd = vec2(dpa, h) - bp;
        float fall = smoothstep(0., .15, pk) * smoothstep(1., .8, pk);
        c += mix(vec3(1., .42, .16), vec3(1., .75, .45), fall) * exp(-dot(dd, dd) / .000022) * reach * fall * 1.7;
      }
    }
  }
  // the corona: a glow falling away from the limb, helmet streamers, fine rays, all slowly evolving
  float hc = max(h, 0.);
  float streak = pow(n2(vec2(a * 1.273, hc * .05 - uT * .0004)), 3.) * 1.4 + pow(n2(vec2(a * 3.82, hc * .12 - uT * .0009)), 4.) * 1.6;
  float helmet = 0.;
  for (int i = 0; i < 3; i++) { float ac = 1.2 + float(i) * .85 + .1 * sin(uT * .01 + float(i)); float dd = wrapA(a - ac); float wd = .25 / (1. + hc * 1.8); helmet += exp(-dd * dd / (wd * wd)) * (i == 1 ? .5 : 1.); }
  float glow = exp(-hc * 8.) * .55 + exp(-hc * 2.2) * .07 + exp(-hc * .7) * .005;
  float I = glow * (.4 + streak + helmet * 1.2);
  // the corona brightens toward the organization in focus, and toward the hand
  I += uF.y * exp(-pow(wrapA(a - uF.x), 2.) * 160.) * exp(-hc * 4.) * .45;
  I += reach * exp(-dpa * dpa * 120.) * exp(-hc * 5.) * .35;
  c += vec3(1., .62, .32) * I * 1.4;
  // a flare: the region flashes, and its loops fill with hot light
  if (uFlare > .001) {
    float df = wrapA(a - uFlareA);
    c += vec3(1., .85, .6) * uFlare * exp(-df * df * 300.) * exp(-hc * 18.) * 5.;
    c += prom(df, h, vec4(0., .045, .03, 3.81), uFlare * 2.) * 2.;
  }
  gl_FragColor = vec4(c * uGain, 1.);
}`;

/* the solar wind: faint motes streaming outward */
const WIND_VS = `
attribute vec4 aP; uniform float uT, uPx; uniform vec3 uC; uniform float uR; varying float vA;
void main(){
  float ph = fract(aP.w + uT * .012 * (.6 + aP.w));
  vec3 d = normalize(aP.xyz);
  vec3 p = uC + d * uR * (1.02 + ph * 1.4);
  vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v;
  vA = sin(3.1416 * ph) * .45;
  gl_PointSize = max(1., uPx * 1.4);
}`;
const DOT_FS = `precision highp float; varying float vA; uniform vec3 uCol; void main(){ vec2 q = gl_PointCoord - .5; float k = exp(-dot(q, q) * 18.); gl_FragColor = vec4(uCol * vA * k, 1.); }`;

/* the orbits the organizations travel: thin circles round the Sun, in front of it; light gathers where one is in focus */
const ORB_VS = `attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const ORB_FS = `precision highp float; varying float vA; uniform float uK, uT, uR, uShow; uniform vec4 uHi; uniform vec3 uCol;
void main(){
  float d = abs(mod(vA - uHi.x + 3.14159, 6.28318) - 3.14159);
  float hi = smoothstep(uHi.y, uHi.y * .3, d) * uHi.z * step(abs(uHi.w - uR), .5);
  // a faint line, a slow pulse running along it; it draws itself out from the apex as the chapter arrives
  float run = .7 + .3 * pow(.5 + .5 * sin(vA * 3. - uT * .35 + uR * 2.), 6.);
  float drawn = smoothstep(uShow * 3.3, uShow * 3.3 - .2, abs(vA - 1.5708));
  gl_FragColor = vec4(uCol * (.45 * run + 4. * hi) * uK * drawn, 1.);
}`;

const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(1717);
const DEG = Math.PI / 180;

export async function createSun(S) {
  const group = new THREE.Group();
  const R = SUN_R, C = new THREE.Vector3(0, 0, 0);
  const tAct = await S.texDecoded(DIR + 'sun.webp?v=200', false);
  tAct.wrapS = THREE.RepeatWrapping; tAct.wrapT = THREE.ClampToEdgeWrapping;

  // the camera's view at rest: looking along f, the Sun below and ahead, its limb a horizon (see pose)
  const basis = { f: new THREE.Vector3(-.22, -.06, -1).normalize(), u: new THREE.Vector3(0, 1, 0), r: new THREE.Vector3() };
  basis.r.crossVectors(basis.f, basis.u).normalize(); basis.u.crossVectors(basis.r, basis.f).normalize();
  const portraitB = { f: basis.f.clone(), u: basis.u.clone().negate(), r: basis.r.clone().negate() };     // on a phone the Sun hangs above

  /* the disc */
  const spots = [[.3, .2, .93], [.34, .17, .92], [-.2, .35, .91], [.1, -.25, .96]].map((v) => new THREE.Vector3(...v).normalize());
  const surfU = { tNoise: { value: S.noise }, uGain: { value: 3.4 }, tAct: { value: tAct }, uT: { value: 0 }, uFlare: { value: 0 }, uQ: { value: S.narrow ? 0 : 1 }, uFlareAt: { value: new THREE.Vector3(0, 1, 0) }, uSpots: { value: spots }, uSpotR: { value: new THREE.Vector4(.012, .007, .009, .006) }, uTouch: { value: new THREE.Vector4(0, 1, 0, 0) } };
  const disc = new THREE.Mesh(new THREE.SphereGeometry(R, 320, 160), new THREE.ShaderMaterial({ vertexShader: SURF_VS, fragmentShader: SURF_FS, uniforms: surfU }));
  group.add(disc);

  /* the limb layer: prominences by angle on the limb as seen at rest (0 = right, 90° = up) */
  // kind 0 hedgerow or sheet, 1 loop system, 2 the eruptive one, 3 an arcade; the fraction seeds each one's shape
  const PROM = [[67, 4, .045, 0.31], [77, 4.2, .07, 1.62], [89, 6.5, .085, 0.77], [99, 1.8, .03, 3.14], [110, 5.6, .11, 2.45], [124, 7, .06, 0.53], [137, 4.5, .05, 1.29]];
  const P8 = PROM.map(([a, w, h, k]) => new THREE.Vector4(a * DEG, w * DEG, h, k));
  P8.push(new THREE.Vector4(Math.PI / 2, 2.6 * DEG, .05, 1.88));       // the one that rises for the organization in focus
  const PA = P8.map((p) => p.x);                                          // on a phone the Sun hangs above: its lower limb faces the view
  const limbU = { tNoise: surfU.tNoise, uT: surfU.uT, uExt: { value: 4 }, uFlare: { value: 0 }, uFlareA: { value: 95 * DEG }, uRise: { value: 0 }, uGain: { value: 1 }, uQ: surfU.uQ, uP: { value: P8 }, uF: { value: new THREE.Vector4(Math.PI / 2, 0, 0, 0) }, uPtr: { value: new THREE.Vector4() } };
  const limb = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ vertexShader: LIMB_VS, fragmentShader: LIMB_FS, uniforms: limbU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  limb.frustumCulled = false; limb.matrixAutoUpdate = false; group.add(limb);
  const L0 = { P: new THREE.Vector3(), e1: new THREE.Vector3(), e2: new THREE.Vector3(), d0: new THREE.Vector3(), rl: R };
  const m3 = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const placeLimb = (camPos, camUp) => {
    const d0 = L0.d0.copy(camPos).sub(C), D = d0.length(); d0.divideScalar(D);
    const c = Math.min(.999, R / D);
    L0.rl = R * Math.sqrt(1 - c * c); L0.P.copy(C).addScaledVector(d0, R * c);
    L0.e2.copy(camUp).addScaledVector(d0, -camUp.dot(d0)).normalize(); L0.e1.crossVectors(L0.e2, d0).normalize();
    const s = L0.rl * limbU.uExt.value;
    limb.matrix.makeBasis(m3[0].copy(L0.e1).multiplyScalar(s), m3[1].copy(L0.e2).multiplyScalar(s), m3[2].copy(d0).multiplyScalar(s)).setPosition(L0.P);
    limb.matrixWorld.multiplyMatrices(group.matrixWorld, limb.matrix);
  };

  /* the solar wind */
  const NW = S.narrow ? 900 : 2200, wp = new Float32Array(NW * 4);
  for (let i = 0; i < NW; i++) { const v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(); wp.set([v.x, v.y, v.z, rnd()], i * 4); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('aP', new THREE.BufferAttribute(wp, 4)); wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NW * 3), 3));
  const windU = { uT: surfU.uT, uPx: { value: 1 }, uC: { value: C }, uR: { value: R }, uCol: { value: new THREE.Color(1, .7, .45).multiplyScalar(2) } };
  const wind = new THREE.Points(wg, new THREE.ShaderMaterial({ vertexShader: WIND_VS, fragmentShader: DOT_FS, uniforms: windU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  wind.frustumCulled = false; group.add(wind);

  /* orbits: drawn in a plane square to the view at rest, centred on the line to the Sun */
  const orbU = { uK: { value: 1 }, uT: surfU.uT, uShow: { value: 1 }, uHi: { value: new THREE.Vector4(0, .3, 0, 0) }, uCol: { value: new THREE.Color(1, .78, .55) } };
  const orbits = [0, 1, 2].map((ri) => {
    const N = 720, pts = new Float32Array((N + 1) * 3), a = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2; pts.set([Math.cos(t), Math.sin(t), 0], i * 3); a[i] = t; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pts, 3)); g.setAttribute('aA', new THREE.BufferAttribute(a, 1));
    const l = new THREE.Line(g, new THREE.ShaderMaterial({ vertexShader: ORB_VS, fragmentShader: ORB_FS, uniforms: { ...orbU, uR: { value: ri } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.frustumCulled = false; group.add(l); return l;
  });

  // the active region and its spots, just this side of the limb as seen at rest (placed once the view is known)
  let built = false;
  function build(camPos, B) {
    if (built) return; built = true;
    const d0 = camPos.clone().sub(C).normalize(), D = camPos.distanceTo(C);
    const e2 = B.u.clone().addScaledVector(d0, -B.u.dot(d0)).normalize(), e1 = new THREE.Vector3().crossVectors(e2, d0).normalize();
    const c = R / D, s = Math.sqrt(1 - c * c);
    const L = (th, back) => d0.clone().multiplyScalar(c + back).addScaledVector(e1, Math.cos(th) * s * (1 - back)).addScaledVector(e2, Math.sin(th) * s * (1 - back)).normalize();
    const ar = L((lay.portrait ? 275 : 95) * DEG, .14);
    surfU.uFlareAt.value.copy(ar);
    const t1 = new THREE.Vector3().crossVectors(ar, B.u).normalize(), t2 = new THREE.Vector3().crossVectors(ar, t1).normalize();
    spots[0].copy(ar.clone().addScaledVector(t1, -.04).addScaledVector(t2, .05).normalize());
    spots[1].copy(ar.clone().addScaledVector(t1, -.06).addScaledVector(t2, .06).normalize());
    spots[2].copy(L((lay.portrait ? 260 : 80) * DEG, .4)); spots[3].copy(L((lay.portrait ? 298 : 118) * DEG, .6));
  }

  /* layout: the composition is set from the viewport, so the horizon and the orbits sit where the words are not */
  const lay = { key: '', cam: new THREE.Vector3(), centre: new THREE.Vector2(), rS: 0, rings: [], depth: 0, basis, portrait: false };
  function layout(ctx) {
    const key = `${ctx.W}x${ctx.H}`;
    if (lay.key === key) return lay;
    lay.key = key;
    const { W, H } = ctx, portrait = W / H < .9, B = portrait ? portraitB : basis;
    const projH = (H / 2) / Math.tan(ctx.fov * Math.PI / 360);
    let cx, cy, rpx;
    if (portrait) { cx = W * .5; cy = -H * .3; rpx = H * .58; }
    else { const panelR = Math.min(Math.max(.071 * W, 22), 120) + Math.min(.32 * W, 460); cx = panelR + (W - panelR) * .55; cy = H * 1.58; rpx = H * .98; }
    // distance to the Sun's centre so that its disc spans rpx at that place on screen (solved on the view axis)
    const dist = R * projH / rpx * 1.02;
    const out = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
    S.frame(C, cx, cy, dist, B, ctx, out);
    lay.cam.copy(out.pos); lay.centre.set(cx, cy); lay.rS = rpx; lay.portrait = portrait; lay.basis = B; lay.projH = projH; lay.dist = dist;
    // the orbits: centred on the Sun's place on screen, at a depth a third of the way to it
    lay.depth = dist * .42;
    lay.rings = portrait ? [1.1, 1.24, 1.38] : [1.12, 1.27, 1.42];
    for (let i = 0; i < 7; i++) P8[i].x = PA[i] + (portrait ? Math.PI : 0);
    limbU.uFlareA.value = (portrait ? 275 : 95) * DEG;
    const toC = C.clone().sub(out.pos).normalize();
    orbits.forEach((o, i) => {
      const P = out.pos.clone().addScaledVector(toC, lay.depth / toC.dot(B.f));
      o.position.copy(P);
      o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(B.r, B.u, B.f.clone().negate()));
      o.scale.setScalar(lay.rings[i] * rpx * lay.depth / projH);
      o.updateMatrixWorld();
    });
    build(out.pos, B);
    return lay;
  }
  /** a point on an orbit, by screen angle (0 = right, π/2 = up): where an organization is shown */
  function slot(ring, theta, out = new THREE.Vector3()) {
    const o = orbits[ring];
    return out.set(Math.cos(theta), Math.sin(theta), 0).applyMatrix4(o.matrixWorld);
  }

  const state = { flareT: -99, flareK: 1, hi: Math.PI / 2, hiK: 0, hiRing: 0, focusK: 0, focusA: Math.PI / 2, show: 1, touch: 0 };
  const ray = new THREE.Ray(), sph = new THREE.Sphere(C, R), hit = new THREE.Vector3(), plane = new THREE.Plane(), camUp = new THREE.Vector3();
  const pc = new THREE.Vector3(), pl = new THREE.Vector3();
  return {
    group, R, C, layout, slot, orbits, state, basis,
    pose(u, ctx, out, view) {
      const L = layout(ctx), B = L.basis;
      // at rest a slow drift along the horizon, a breath of movement; the pointer tilts the view a little
      const t = performance.now() / 1000, br = ctx.still ? 0 : Math.sin(t * .11) * .5 + Math.sin(t * .067 + 1) * .5;
      out.pos.copy(L.cam).addScaledVector(B.r, (u - .5) * R * .035 + ctx.look2.x * R * .012).addScaledVector(B.u, ctx.look2.y * R * .008 + br * R * .002);
      out.tgt.copy(out.pos).addScaledVector(B.f, 100).addScaledVector(B.r, ctx.look2.x * 1.2).addScaledVector(B.u, ctx.look2.y * .8);
      out.up = B.u;
      view.fov = 40; view.near = R * .002; view.far = R * 400; view.dof = 0; view.exposure = .3; view.sat = 0; view.bloom = .07; view.bloomT = 2.2;
      return out;
    },
    /** a flare, now and then on its own */
    flare(k = 1) { state.flareT = performance.now() / 1000; state.flareK = k; },
    /** an organization in focus: its orbit lights there and the Sun raises a loop of plasma beneath it */
    highlight(theta, ring, k) { if (k > 0) { state.hi = theta; state.hiRing = ring; } state.hiK = k; },
    update(dt, t, st) {
      surfU.uT.value = t;
      S.skyU.uGain.value = .38; S.skyU.uSat.value = .4; S.skyU.uBlur.value = 1.5; S.skyU.uRes.value = .3; S.skyU.uTint.value.setRGB(1, 1, 1); S.starU.uGain.value = .8;
      windU.uPx.value = st.px || 1;
      const cam = st.camera;
      camUp.setFromMatrixColumn(cam.matrixWorld, 1);
      placeLimb(cam.position, camUp);
      // a flare now and then, gentle, on its own
      if (t - (state.flareT || -99) > 41 && !st.reduced) { state.flareT = t; state.flareK = .8; }
      const ft = t - state.flareT, fk = state.flareK || 1;
      const fl = ft >= 0 && ft < 16 ? fk * Math.exp(-ft * .35) * Math.min(1, ft * 2) : 0;
      surfU.uFlare.value = fl; limbU.uFlare.value = fl;
      // the eruptive prominence rises and lets go over a long, slow cycle
      { const c = (t % 110) / 110; limbU.uRise.value = st.reduced ? 0 : Math.pow(Math.max(0, (c - .72) / .28), 2.2); }
      // the organization in focus: the loop beneath it grows and travels to it, never jumps
      const k = Math.min(1, dt * 3.5);
      state.focusK += (state.hiK - state.focusK) * k;
      const dA = Math.atan2(Math.sin(state.hi - state.focusA), Math.cos(state.hi - state.focusA));
      state.focusA += dA * (state.focusK < .05 ? 1 : Math.min(1, dt * 4));
      P8[7].x = state.focusA; P8[7].z = .04 + .05 * state.focusK;
      limbU.uF.value.set(state.focusA, state.focusK, 0, 0);
      orbU.uHi.value.set(state.hi, .16, state.focusK, state.hiRing || 0);
      orbU.uShow.value = state.show;
      // the hand: on the limb's plane, and on the disc
      const p = st.pointer;
      let reach = 0;
      if (p) {
        ray.origin.copy(cam.position); ray.direction.set(p.x, p.y, .5).unproject(cam).sub(cam.position).normalize();
        plane.setFromNormalAndCoplanarPoint(L0.d0, L0.P);
        if (ray.intersectPlane(plane, hit)) { hit.sub(L0.P); limbU.uPtr.value.set(hit.dot(L0.e1) / L0.rl, hit.dot(L0.e2) / L0.rl, 1, 0); reach = 1; }
        if (ray.intersectSphere(sph, hit)) surfU.uTouch.value.set(hit.x - C.x, hit.y - C.y, hit.z - C.z, 1);
      }
      state.touch += ((p ? 1 : 0) - state.touch) * Math.min(1, dt * 2.5);
      limbU.uPtr.value.z = state.touch * reach * (st.reduced ? .5 : 1);
      surfU.uTouch.value.w = state.touch * .9;
      // where the Sun is on screen, for the heat that shimmers above its limb
      pc.copy(C).project(cam); pl.copy(L0.P).addScaledVector(L0.e2, L0.rl).project(cam);
      S.heat = pc.z < 1 ? { x: pc.x * .5 + .5, y: pc.y * .5 + .5, r: Math.hypot((pl.x - pc.x) * cam.aspect, pl.y - pc.y) * .5, k: st.reduced ? 0 : 1 } : null;
    },
  };
}
