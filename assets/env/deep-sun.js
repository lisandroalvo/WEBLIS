// The Sun (Trusted by). The camera stands just above the solar limb, so the Sun is a fiery horizon filling the lower
// part of the view: granulation, sunspots, faculae and limb darkening on the disc; spicules, prominences and coronal
// loops on the limb; the corona and the solar wind beyond. The organizations orbit in the dark above it.
// Surface activity follows the Solar System Scope map (CC BY 4.0, from NASA imagery); everything else is computed.
import * as THREE from 'three';
import { NOISE } from './deep.js?v=239';

export const SUN_R = 7000;
const DIR = new URL('./deep/', import.meta.url).href;

const SURF_VS = `varying vec3 vN, vW; void main(){ vN = normal; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const SURF_FS = `
precision highp float;
varying vec3 vN, vW;
uniform sampler2D tAct; uniform float uT, uFlare, uQ, uGain; uniform vec3 uFlareAt, uSpots[4]; uniform vec4 uSpotR;
${NOISE}
vec3 rotY(vec3 p, float a){ float c = cos(a), s = sin(a); return vec3(c * p.x + s * p.z, p.y, -s * p.x + c * p.z); }
float granule(vec4 c){ float lane = smoothstep(.0, .1, c.g - c.r); float dome = 1. - smoothstep(.0, .6, c.r); return mix(.3, 1., lane) * (.7 + .3 * dome) * (.78 + .4 * c.b); }
void main(){
  vec3 n = normalize(vN);
  vec3 V = normalize(cameraPosition - vW);
  float mu = clamp(dot(n, V), 0., 1.);
  vec3 p = rotY(n, uT * .0016);
  // granulation: bright convective cells parted by dark lanes. Two layers drift apart and cross-fade, so cells
  // swell, split and fade as real granules do over minutes
  float wv = tri(p * 2.3, n).a - .5;
  vec3 q = p * (150. / 32.) + wv * .06;
  float k = .5 + .5 * sin(uT * .09);
  float g1 = granule(tri(q + vec3(uT * .0012, 0., 0.), n));
  float g2 = granule(tri(q * 1.04 + vec3(.37, .71, .13) - vec3(0., uT * .0012, 0.), n));
  float gran = mix(g1, g2, k);
  if (uQ > .5) gran *= .9 + .2 * tri(p * (520. / 32.) + vec3(uT * .002), n).a;
  vec4 m = tri(p * (34. / 32.), n);
  float meso = mix(.84, 1.08, smoothstep(.0, .4, m.g - m.r)) * (.9 + .2 * tri(p * .9, n).a);
  // activity from the photographic map: the plage of active regions and the quieter Sun around them
  vec2 uv = vec2(atan(p.x, p.z) / 6.2831853 + .5, asin(clamp(p.y, -1., 1.)) / 3.1415927 + .5);
  float act = texture2D(tAct, uv).r - .5;
  float b = mix(1., gran, .55 + .45 * mu) * meso * (1. + act * .8);
  // faculae: bright near the limb where the Sun is active
  b += max(act, 0.) * pow(1. - mu, 1.4) * 2.4 * (.6 + .4 * gran);
  // sunspots: dark umbra, a penumbra of radial filaments
  for (int i = 0; i < 4; i++) {
    vec3 c = normalize(uSpots[i]); float r = uSpotR[i];
    float cd = dot(p, c);
    if (cd > cos(r * 2.6)) {
      float d = acos(clamp(cd, -1., 1.));
      vec3 t1 = normalize(cross(c, vec3(0, 1, 0))), t2 = cross(c, t1);
      float ang = atan(dot(p, t2), dot(p, t1));
      float fil = .72 + .28 * sin(ang * 80. + nz(vec2(ang * .6, d * 40.)).a * 10.);
      float wob = 1. + .22 * (nz(vec2(ang / 6.2831853 * 3., float(i) * .37)).a - .5);
      float pen = smoothstep(r * 2.2 * wob, r * 1.55 * wob, d), um = smoothstep(r * .95 * wob, r * .68 * wob, d);
      b *= mix(1., mix(.45 * fil, .08, um), pen);
    }
  }
  // the flare: a ribbon of light along the active region's neutral line
  float fd = acos(clamp(dot(p, normalize(uFlareAt)), -1., 1.));
  b += uFlare * 5. * exp(-fd * fd * 6000.) * (.6 + .8 * tri(p * 20., n).a);
  // limb darkening, and the colour of the light it leaves: gold at the centre, deep orange at the edge
  float ld = .12 + .88 * pow(mu, .6);
  float I = b * ld;
  vec3 col = mix(vec3(1., .2, .02), vec3(1., .5, .13), smoothstep(.15, .8, I));
  col = mix(col, vec3(1., .78, .45), smoothstep(.9, 1.45, I));
  gl_FragColor = vec4(col * I * uGain, 1.);
}`;

/* the chromosphere and spicules: a thin red fringe standing just off the limb */
const RIM_VS = `varying vec3 vN, vW; void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const RIM_FS = `
precision highp float; varying vec3 vN, vW; uniform float uT; uniform vec3 uC; uniform float uR;
${NOISE}
void main(){
  vec3 V = normalize(cameraPosition - vW), n = normalize(vN);
  float edge = 1. - abs(dot(n, V));
  if (edge < .45) discard;
  vec3 d = normalize(vW - uC);
  float sp = tri(d * 60. + vec3(0., uT * .004, 0.), d).a;
  float spic = smoothstep(.4, .75, sp);
  float k = pow(edge, 16.) * (.3 + 2.2 * spic);
  gl_FragColor = vec4(vec3(1., .16, .03) * k * 6., 1.);
}`;

/* the corona: a camera-facing glow around the disc, streamers combed outward */
const COR_VS = `varying vec2 vQ; void main(){ vQ = position.xy; vec4 c = modelViewMatrix * vec4(0., 0., 0., 1.); c.xy += position.xy; gl_Position = projectionMatrix * c; }`;
const COR_FS = `
precision highp float; varying vec2 vQ; uniform float uT, uRs;
${NOISE}
void main(){
  float r = length(vQ) / uRs, a = atan(vQ.y, vQ.x) / 6.2831853;
  if (r < .985) discard;
  float s = nz(vec2(a * 6., r * .12 - uT * .0006)).a * .8 + nz(vec2(a * 22., r * .3 - uT * .0012)).a * .5;
  float streak = pow(s, 4.) * 3.;
  float glow = exp(-(r - 1.) * 9.) * .5 + exp(-(r - 1.) * 2.2) * .06;
  float I = glow * (.35 + streak) + exp(-(r - 1.) * 60.) * 1.2;
  gl_FragColor = vec4(vec3(1., .58, .28) * I * 1.1, 1.);
}`;

/* plasma threads: prominences and coronal loops are bundles of fine tubes; light runs along them */
const PL_VS = `
attribute float aS; varying vec2 vUv; varying float vS, vF; varying vec3 vW;
uniform float uT, uRise; uniform vec3 uC;
void main(){
  vUv = uv; vS = aS;
  vec3 p = position;
  // an eruption lifts the prominence away from the Sun, its top first
  vec3 out_ = p - uC; float h = length(out_);
  float sn = sin(3.1416 * uv.x); p += normalize(out_) * uRise * sn * sn * h * .45;
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
  vec3 nn = mat3(modelMatrix) * normal; float ln = length(nn); vF = ln > 1e-6 ? abs(dot(nn / ln, normalize(cameraPosition - w.xyz))) : .5;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const PL_FS = `
precision highp float; varying vec2 vUv; varying float vS, vF; varying vec3 vW;
uniform float uT, uGain, uRise; uniform vec3 uCol, uC; uniform float uR, uHot;
${NOISE}
void main(){
  // plasma flowing down both legs, knots of brighter material
  float flow = nz(vec2(vUv.x * 2.5 + (vUv.x < .5 ? -1. : 1.) * uT * .012 + vS * 7., vS * 3.)).a;
  float knot = smoothstep(.4, .75, flow);
  float soft = pow(clamp(vF, 1e-4, 1.), 1.3);
  float h = (length(vW - uC) - uR) / uR;
  float feet = smoothstep(0., .01, h);
  float I = (.3 + 1.5 * knot) * soft * feet * uGain * (1. + uHot);
  gl_FragColor = vec4(uCol * I * (1. - .5 * uRise), 1.);
}`;

/* particles: the solar wind streaming out, and motes of light near the camera that the cursor moves */
const WIND_VS = `
attribute vec4 aP; uniform float uT, uPx; uniform vec3 uC; uniform float uR; varying float vA;
void main(){
  float ph = fract(aP.w + uT * .012 * (.6 + aP.w));
  vec3 d = normalize(aP.xyz);
  vec3 p = uC + d * uR * (1.02 + ph * 1.4);
  vec4 v = viewMatrix * vec4(p, 1.); gl_Position = projectionMatrix * v;
  vA = sin(3.1416 * ph) * .6;
  gl_PointSize = max(1., uPx * 1.6);
}`;
const MOTE_VS = `
attribute vec4 aP; uniform float uT, uPx, uK; uniform vec3 uPtr; uniform mat4 uCamM; varying float vA; varying vec3 vCol;
void main(){
  // positions live in the camera's frame at rest, so the field fills the view; they drift and rise with the heat
  vec3 p = aP.xyz; p.y += mod(uT * (2. + aP.w * 4.) + aP.w * 300., 400.) - 200.; p.x += sin(uT * .2 + aP.w * 30.) * 4.;
  vec4 w = uCamM * vec4(p, 1.);
  vec4 c = projectionMatrix * viewMatrix * w;
  vec2 s = c.xy / c.w; vec2 dd = s - uPtr.xy; float r2 = dot(dd, dd);
  // the cursor parts the motes and lights them, like a hand in the light
  vec2 push = dd / max(sqrt(r2), 1e-3) * .05 * exp(-r2 * 30.) * uPtr.z;
  c.xy += push * c.w;
  gl_Position = c;
  float near = exp(-r2 * 18.) * uPtr.z;
  vA = (.25 + .75 * aP.w) * (1. + 2.5 * near) * uK;
  vCol = mix(vec3(1., .55, .25), vec3(1., .85, .6), near);
  gl_PointSize = clamp(uPx * (1. + 1.5 * aP.w) * 220. / c.w, 1., 9.);
}`;
const DOT_FS = `precision highp float; varying float vA; uniform vec3 uCol; void main(){ vec2 q = gl_PointCoord - .5; float k = exp(-dot(q, q) * 18.); gl_FragColor = vec4(uCol * vA * k, 1.); }`;
const MOTE_FS = `precision highp float; varying float vA; varying vec3 vCol; void main(){ vec2 q = gl_PointCoord - .5; float k = exp(-dot(q, q) * 16.); gl_FragColor = vec4(vCol * vA * k * 2., 1.); }`;

/* the orbits the organizations travel: thin circles round the Sun, in front of it */
const ORB_VS = `attribute float aA; varying float vA; void main(){ vA = aA; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`;
const ORB_FS = `precision highp float; varying float vA; uniform float uK, uT, uR; uniform vec4 uHi; uniform vec3 uCol;
void main(){
  float d = abs(mod(vA - uHi.x + 3.14159, 6.28318) - 3.14159);
  float hi = smoothstep(uHi.y, uHi.y * .4, d) * uHi.z * step(abs(uHi.w - uR), .5);
  float dash = .55 + .45 * step(.5, fract(vA * 90. - uT * .05));
  gl_FragColor = vec4(uCol * (.6 * dash + 5. * hi) * uK, 1.);
}`;

const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(1717);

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
  const surfU = { tNoise: { value: S.noise }, uGain: { value: 3.4 }, tAct: { value: tAct }, uT: { value: 0 }, uFlare: { value: 0 }, uQ: { value: S.narrow ? 0 : 1 }, uFlareAt: { value: new THREE.Vector3(0, 1, 0) }, uSpots: { value: spots }, uSpotR: { value: new THREE.Vector4(.012, .007, .009, .006) } };
  const disc = new THREE.Mesh(new THREE.SphereGeometry(R, 320, 160), new THREE.ShaderMaterial({ vertexShader: SURF_VS, fragmentShader: SURF_FS, uniforms: surfU }));
  group.add(disc);
  const rimU = { tNoise: surfU.tNoise, uT: surfU.uT, uC: { value: C }, uR: { value: R } };
  const rim = new THREE.Mesh(new THREE.SphereGeometry(R * 1.0045, 256, 128), new THREE.ShaderMaterial({ vertexShader: RIM_VS, fragmentShader: RIM_FS, uniforms: rimU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  group.add(rim);
  const corU = { tNoise: surfU.tNoise, uT: surfU.uT, uRs: { value: R } };
  const corona = new THREE.Mesh(new THREE.PlaneGeometry(R * 7, R * 7), new THREE.ShaderMaterial({ vertexShader: COR_VS, fragmentShader: COR_FS, uniforms: corU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  corona.frustumCulled = false; group.add(corona);

  /* where the limb is, seen from the camera at rest: prominences stand on it */
  const camRest = C.clone().addScaledVector(basis.f, -1).multiplyScalar(0);    // filled by layout()
  const threads = [];
  function strandBundle({ a, b, h, n, width, col, gain, twist = 1, segs = 72 }) {
    const geos = [];
    for (let k = 0; k < n; k++) {
      const oA = new THREE.Vector3((rnd() - .5), (rnd() - .5), (rnd() - .5)).multiplyScalar(width);
      const oB = new THREE.Vector3((rnd() - .5), (rnd() - .5), (rnd() - .5)).multiplyScalar(width);
      const hk = h * (.7 + .5 * rnd()), ph = rnd() * 6.28, amp = width * (1.5 + rnd() * 2) * twist;
      const da = a.clone().add(oA).normalize(), db = b.clone().add(oB).normalize();
      const side = new THREE.Vector3().crossVectors(da, db).normalize();
      const pts = [];
      for (let i = 0; i <= 24; i++) {
        const t = i / 24, d = da.clone().lerp(db, t).normalize();
        const lift = Math.pow(Math.sin(Math.PI * t), .75) * hk + Math.sin(t * 9 + ph) * hk * .05;
        pts.push(C.clone().addScaledVector(d, R * (.995 + lift)).addScaledVector(side, Math.sin(t * 3.1 + ph) * amp * R));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const g = new THREE.TubeGeometry(curve, segs, R * (.0012 + rnd() * .0022), 5, false);
      const s = new Float32Array(g.attributes.position.count).fill(rnd());
      g.setAttribute('aS', new THREE.BufferAttribute(s, 1));
      geos.push(g);
    }
    const merged = mergeGeos(geos);
    const U = { tNoise: surfU.tNoise, uT: surfU.uT, uGain: { value: gain }, uCol: { value: new THREE.Color(...col) }, uC: { value: C }, uR: { value: R }, uRise: { value: 0 }, uHot: { value: 0 } };
    const m = new THREE.Mesh(merged, new THREE.ShaderMaterial({ vertexShader: PL_VS, fragmentShader: PL_FS, uniforms: U, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
    group.add(m); threads.push({ mesh: m, U });
    return { mesh: m, U };
  }
  // the limb as seen from where the camera rests: d0 toward the camera, e1/e2 across the view
  const limb = (camPos) => {
    const d0 = camPos.clone().sub(C), D = d0.length(); d0.normalize();
    const e2 = basis.u.clone().addScaledVector(d0, -basis.u.dot(d0)).normalize(), e1 = new THREE.Vector3().crossVectors(e2, d0).normalize();
    const c = R / D, s = Math.sqrt(1 - c * c);
    return (theta, back = 0) => d0.clone().multiplyScalar(c - back).addScaledVector(e1, Math.cos(theta) * s).addScaledVector(e2, Math.sin(theta) * s).normalize();
  };
  let built = false, erupt = null, loops = null, flareAt = new THREE.Vector3();
  function build(camPos) {
    if (built) return; built = true;
    const L = limb(camPos), deg = Math.PI / 180;
    const PROM = [[14, 9, .16, 'quiet'], [34, 6, .09, 'quiet'], [60, 12, .26, 'erupt'], [104, 5, .07, 'quiet'], [128, 10, .17, 'quiet'], [158, 7, .1, 'quiet']];
    for (const [th, span, h, kind] of PROM) {
      const a = L((th - span / 2) * deg, .05), b = L((th + span / 2) * deg, .05);
      const p = strandBundle({ a, b, h, n: kind === 'erupt' ? 110 : 70, width: .008 + h * .09, col: [1, .24, .06], gain: kind === 'erupt' ? .26 : .22, twist: 1.6 });
      if (kind === 'erupt') erupt = p;
    }
    // an active region just this side of the limb: tight bright loops arching over it, a flare ribbon at their feet
    const ar = L(86 * deg, .16);
    flareAt.copy(ar);
    const t1 = new THREE.Vector3().crossVectors(ar, basis.u).normalize(), t2 = new THREE.Vector3().crossVectors(ar, t1).normalize();
    const lg = [];
    for (let i = 0; i < 26; i++) {
      const along = (rnd() - .5) * .05, sep = .012 + rnd() * .03;
      const m = ar.clone().addScaledVector(t1, along);
      lg.push(strandBundle({ a: m.clone().addScaledVector(t2, -sep).normalize(), b: m.clone().addScaledVector(t2, sep).normalize(), h: sep * (.9 + rnd() * .8), n: 3, width: .002, col: [1, .62, .3], gain: .7, twist: .4, segs: 48 }));
    }
    loops = lg;
    surfU.uFlareAt.value.copy(ar);
    // sunspots in the active region's following part
    spots[0].copy(ar.clone().addScaledVector(t1, -.04).addScaledVector(t2, .05).normalize());
    spots[1].copy(ar.clone().addScaledVector(t1, -.06).addScaledVector(t2, .06).normalize());
    spots[2].copy(L(40 * deg, .5)); spots[3].copy(L(120 * deg, .7));
  }

  /* the solar wind */
  const NW = S.narrow ? 1200 : 3000, wp = new Float32Array(NW * 4);
  for (let i = 0; i < NW; i++) { const v = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize(); wp.set([v.x, v.y, v.z, rnd()], i * 4); }
  const wg = new THREE.BufferGeometry(); wg.setAttribute('aP', new THREE.BufferAttribute(wp, 4)); wg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NW * 3), 3));
  const windU = { uT: surfU.uT, uPx: { value: 1 }, uC: { value: C }, uR: { value: R }, uCol: { value: new THREE.Color(1, .7, .45).multiplyScalar(2) } };
  const wind = new THREE.Points(wg, new THREE.ShaderMaterial({ vertexShader: WIND_VS, fragmentShader: DOT_FS, uniforms: windU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  wind.frustumCulled = false; group.add(wind);

  /* motes near the camera */
  const NM = S.narrow ? 700 : 1600, mp = new Float32Array(NM * 4);
  for (let i = 0; i < NM; i++) { const z = -(60 + Math.pow(rnd(), 1.4) * 1800); mp.set([(rnd() - .5) * -z * 1.9, (rnd() - .5) * -z * 1.2, z, rnd()], i * 4); }
  const mg = new THREE.BufferGeometry(); mg.setAttribute('aP', new THREE.BufferAttribute(mp, 4)); mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NM * 3), 3));
  const moteU = { uT: surfU.uT, uPx: windU.uPx, uK: { value: 1 }, uPtr: { value: new THREE.Vector3() }, uCamM: { value: new THREE.Matrix4() } };
  const motes = new THREE.Points(mg, new THREE.ShaderMaterial({ vertexShader: MOTE_VS, fragmentShader: MOTE_FS, uniforms: moteU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  motes.frustumCulled = false; group.add(motes);

  /* orbits: drawn in a plane square to the view at rest, centred on the line to the Sun */
  const orbU = { uK: { value: 1 }, uT: surfU.uT, uHi: { value: new THREE.Vector4(0, .3, 0, 0) }, uCol: { value: new THREE.Color(1, .78, .55) } };
  const orbits = [0, 1, 2].map((ri) => {
    const N = 720, pts = new Float32Array((N + 1) * 3), a = new Float32Array(N + 1);
    for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2; pts.set([Math.cos(t), Math.sin(t), 0], i * 3); a[i] = t; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pts, 3)); g.setAttribute('aA', new THREE.BufferAttribute(a, 1));
    const l = new THREE.Line(g, new THREE.ShaderMaterial({ vertexShader: ORB_VS, fragmentShader: ORB_FS, uniforms: { ...orbU, uR: { value: ri } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); l.frustumCulled = false; group.add(l); return l;
  });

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
    lay.rings = portrait ? [1.17, 1.36, 1.55] : [1.12, 1.27, 1.42];
    const toC = C.clone().sub(out.pos).normalize();
    orbits.forEach((o, i) => {
      const P = out.pos.clone().addScaledVector(toC, lay.depth / toC.dot(B.f));
      o.position.copy(P);
      o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(B.r, B.u, B.f.clone().negate()));
      o.scale.setScalar(lay.rings[i] * rpx * lay.depth / projH);
      o.updateMatrixWorld();
    });
    build(out.pos);
    return lay;
  }
  /** a point on an orbit, by screen angle (0 = right, π/2 = up): where an organization is shown */
  function slot(ring, theta, out = new THREE.Vector3()) {
    const o = orbits[ring];
    return out.set(Math.cos(theta), Math.sin(theta), 0).applyMatrix4(o.matrixWorld);
  }

  const state = { flare: 0, flareT: -99, hot: 0, hi: -1, hiK: 0, erupt: 0 };
  return {
    group, R, C, layout, slot, orbits, state,
    pose(u, ctx, out, view) {
      const L = layout(ctx), B = L.basis;
      // at rest a slow drift along the horizon; the pointer tilts the view a little
      out.pos.copy(L.cam).addScaledVector(B.r, (u - .5) * R * .035 + ctx.look2.x * R * .012).addScaledVector(B.u, ctx.look2.y * R * .008);
      out.tgt.copy(out.pos).addScaledVector(B.f, 100).addScaledVector(B.r, ctx.look2.x * 1.2).addScaledVector(B.u, ctx.look2.y * .8);
      view.fov = 40; view.near = R * .002; view.far = R * 40; view.dof = 0; view.exposure = .3; view.sat = 0; view.bloom = .06; view.bloomT = 2.5;
      return out;
    },
    /** a flare, from the visitor's hand or on its own every half minute */
    flare(k = 1) { state.flareT = performance.now() / 1000; state.flareK = k; },
    highlight(theta, ring, k) { state.hi = theta; state.hiRing = ring; state.hiK = k; },
    update(dt, t, st) {
      surfU.uT.value = t;
      S.skyU.uGain.value = .5; S.skyU.uSat.value = .4; S.skyU.uBlur.value = 1.5; S.skyU.uRes.value = .4; S.skyU.uTint.value.setRGB(1, 1, 1); S.starU.uGain.value = .8;
      windU.uPx.value = st.px || 1;
      if (t - (state.flareT || -99) > 32 && !st.reduced) state.flareT = t;
      const ft = t - state.flareT, fk = state.flareK || 1;
      surfU.uFlare.value = ft >= 0 && ft < 14 ? fk * Math.exp(-ft * .45) * Math.min(1, ft * 3) : 0;
      if (loops) loops.forEach((l) => { l.U.uHot.value = surfU.uFlare.value * 1.6; });
      // the big prominence rises and lets go over a long slow cycle
      if (erupt) { const c = (t % 90) / 90; erupt.U.uRise.value = st.reduced ? 0 : Math.pow(Math.max(0, (c - .55) / .45), 2.2); }
      moteU.uCamM.value.copy(st.camera.matrixWorld);
      if (st.pointer) moteU.uPtr.value.set(st.pointer.x, st.pointer.y, st.pointer.k ?? 1); else moteU.uPtr.value.z = 0;
      orbU.uHi.value.set(state.hi, .12, state.hiK, state.hiRing || 0);
      corona.position.copy(C);
    },
  };
}

export function mergeGeos(geos) {
  let nv = 0, ni = 0; for (const g of geos) { nv += g.attributes.position.count; ni += g.index ? g.index.count : 0; }
  const out = new THREE.BufferGeometry(), names = Object.keys(geos[0].attributes);
  for (const k of names) {
    const sz = geos[0].attributes[k].itemSize, arr = new Float32Array(nv * sz); let o = 0;
    for (const g of geos) { arr.set(g.attributes[k].array, o); o += g.attributes[k].array.length; }
    out.setAttribute(k, new THREE.BufferAttribute(arr, sz));
  }
  const idx = new Uint32Array(ni); let io = 0, vo = 0;
  for (const g of geos) { const a = g.index.array; for (let i = 0; i < a.length; i++) idx[io++] = a[i] + vo; vo += g.attributes.position.count; }
  out.setIndex(new THREE.BufferAttribute(idx, 1));
  return out;
}
