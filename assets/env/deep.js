// Deep space: the four places past Earth, in a scene of their own that the renderer swaps in for the lunar one.
//   the Sun (Trusted by), the Milky Way (Reviews), low lunar orbit (Education), the nebula observatory (Channel).
// One sky is shared: the Gaia Milky Way (NASA/Goddard SVS Deep Star Maps 2020) and its 9000 brightest stars, placed
// on the real sphere of the sky, so each world sits somewhere in the same galaxy. Each world is built only when the
// visitor nears it, and only the worlds in view are drawn.
import * as THREE from 'three';

const DIR = new URL('./deep/', import.meta.url).href;
const V = '?v=200';

/* ---------- shared GLSL ---------- */
export const NOISE = `
float h31(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
vec3 h33(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fbm3(vec3 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * vn3(p); p = p * 2.07 + 1.3; a *= .5; } return s; }
float vn2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(i), h21(i + vec2(1,0)), f.x), mix(h21(i + vec2(0,1)), h21(i + vec2(1,1)), f.x), f.y); }
float fbm2(vec2 p){ float s = 0., a = .5; for (int i = 0; i < 5; i++){ s += a * vn2(p); p = p * 2.03 + 1.7; a *= .5; } return s; }
// the baked texture: r = F1, g = F2 (both x .8), b = cell id, a = fractal noise; triplanar on a sphere or a volume
uniform sampler2D tNoise;
vec4 nz(vec2 p){ return texture2D(tNoise, p); }
vec4 tri(vec3 p, vec3 n){ vec3 w = pow(abs(n), vec3(6.)); w /= w.x + w.y + w.z; return texture2D(tNoise, p.yz) * w.x + texture2D(tNoise, p.zx) * w.y + texture2D(tNoise, p.xy) * w.z; }
float fbmT(vec3 p, vec3 n){ return tri(p, n).a; }
// cellular noise: distance to the nearest and second-nearest feature point, and the nearest cell's id
vec3 worley(vec3 p){
  vec3 i = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
  for (int z = -1; z <= 1; z++) for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
    vec3 g = vec3(x, y, z), o = h33(i + g), r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = h31(i + g + 7.); } else if (d < d2) d2 = d;
  }
  return vec3(sqrt(d1), sqrt(d2), id);
}`;

/* the galaxy: galactic coordinates → world. Looking down -Z with +Y up, the galactic centre is ahead and a little to
   the right, the plane tilted, so the band crosses the Reviews view diagonally. */
const GAL = (() => {
  const base = new THREE.Matrix3().set(0, -1, 0, 0, 0, 1, -1, 0, 0);     // columns: x_g → -Z, y_g → -X, z_g → +Y
  const m4 = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(.16, -.42, -.36, 'YXZ'));
  const r = new THREE.Matrix3().setFromMatrix4(m4);
  return r.multiply(base);                                                 // galactic vector → world direction
})();
export const galToWorld = (l, b) => {
  const L = l * Math.PI / 180, B = b * Math.PI / 180;
  return new THREE.Vector3(Math.cos(B) * Math.cos(L), Math.cos(B) * Math.sin(L), Math.sin(B)).applyMatrix3(GAL).normalize();
};

const SKY_VS = `varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z *= .99999; }`;
const SKY_FS = `
precision highp float;
varying vec3 vD; uniform sampler2D tGal; uniform mat3 uWG; uniform float uGain, uSat, uBlur, uRes; uniform vec3 uTint;
${NOISE}
vec3 gal(vec2 uv, vec2 dx, vec2 dy){ vec3 c = textureGrad(tGal, uv, dx, dy).rgb; return c * c * 1.15; }
void main(){
  vec3 d = normalize(vD), g = uWG * d;
  float l = atan(g.y, g.x), b = asin(clamp(g.z, -1., 1.));
  vec2 uv = vec2(.5 - l / 6.2831853, .5 + b / 3.1415927);
  float ua = uv.x, ub = fract(uv.x + .5);
  vec2 dx = vec2(dFdx(ua), dFdx(uv.y)), dy = vec2(dFdy(ua), dFdy(uv.y));
  if (abs(dFdx(ub)) + abs(dFdy(ub)) < abs(dx.x) + abs(dy.x)) { dx.x = dFdx(ub); dy.x = dFdy(ub); }
  // the map is the galaxy's light at large scale; it is read soft, and its fine structure is drawn below
  vec3 c = gal(uv, dx * uBlur, dy * uBlur);
  float L = dot(c, vec3(.3, .55, .15));
  // grade: warm white where the galaxy is bright, silver-blue where it thins out
  vec3 cool = L * vec3(.74, .86, 1.12), warm = L * vec3(1.05, .97, .88);
  vec3 graded = mix(cool, warm, smoothstep(.02, .35, L));
  c = mix(graded, c, uSat);
  // resolved star clouds: countless faint stars, densest where the galaxy is brightest
  if (uRes > 0.) {
    vec4 s1 = tri(d * (900. / 32.), d), s2 = tri(d * (2300. / 32.) + 3.7, d);
    float dens = smoothstep(.0, .5, L);
    float st = smoothstep(.045, .0, s1.r) * step(1. - .55 * dens - .05, s1.b) * (.4 + 1.6 * s1.b)
             + smoothstep(.04, .0, s2.r) * step(1. - .75 * dens - .02, s2.b) * .55;
    c += st * uRes * mix(vec3(.85, .9, 1.), vec3(1., .92, .82), s1.b);
  }
  gl_FragColor = vec4(c * uGain * uTint, 1.);
}`;
const STAR_VS = `
attribute vec4 aC; uniform float uPx, uGain, uNear; uniform vec3 uPtr; varying vec3 vC; varying float vA;
void main(){
  vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.); gl_Position = p.xyww; gl_Position.z *= .99998;
  float m = aC.w;
  // near the cursor a star brightens a little, as if the eye had settled on it
  vec2 s = p.xy / p.w; float near = uPtr.z * exp(-dot(s - uPtr.xy, s - uPtr.xy) * 60.);
  float b = (.05 + 1.6 * m * m * m) * uGain * (1. + 1.5 * near);
  gl_PointSize = clamp((1.3 + 3.6 * m * m) * uPx * (1. + .5 * near), 1., 14.);
  vC = aC.rgb * b; vA = 1.;
}`;
const STAR_FS = `precision highp float; varying vec3 vC; void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q, q) * 4.; float k = exp(-r * 5.5) + .25 * exp(-r * 1.2) * step(r, 1.); gl_FragColor = vec4(vC * k, 1.); }`;

export async function createDeep({ renderer, narrow, texDecoded, fetchBin }) {
  const scene = new THREE.Scene();
  const S = { renderer, narrow, texDecoded, fetchBin, scene, worlds: {}, loading: {} };

  /* ---------- the sky ---------- */
  const tGal = await texDecoded(DIR + (narrow ? 'galaxy-2k.webp' : 'galaxy.webp') + V, true);
  tGal.wrapS = THREE.RepeatWrapping; tGal.wrapT = THREE.ClampToEdgeWrapping; tGal.generateMipmaps = true; tGal.minFilter = THREE.LinearMipmapLinearFilter;
  const WG = new THREE.Matrix3().copy(GAL).transpose();
  const skyU = { tNoise: { value: null }, tGal: { value: tGal }, uWG: { value: WG }, uGain: { value: 1 }, uSat: { value: 1 }, uBlur: { value: 1 }, uRes: { value: 0 }, uTint: { value: new THREE.Color(1, 1, 1) } };
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({ vertexShader: SKY_VS, fragmentShader: SKY_FS, uniforms: skyU, side: THREE.BackSide, depthWrite: false, depthTest: false }));
  sky.renderOrder = -1000; sky.frustumCulled = false; scene.add(sky);

  const buf = await fetchBin(DIR + 'stars.bin' + V), n = buf.byteLength / 8, dv = new DataView(buf);
  const pos = new Float32Array(n * 3), col = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) {
    const u = dv.getUint16(i * 8, true) / 65535, v = dv.getUint16(i * 8 + 2, true) / 65535;
    const l = (.5 - u) * 360, b = (.5 - v) * 180;
    const d = galToWorld(l, b); pos.set([d.x, d.y, d.z], i * 3);
    col.set([dv.getUint8(i * 8 + 4) / 255, dv.getUint8(i * 8 + 5) / 255, dv.getUint8(i * 8 + 6) / 255, dv.getUint8(i * 8 + 7) / 255], i * 4);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(pos, 3)); sg.setAttribute('aC', new THREE.BufferAttribute(col, 4));
  const starU = { uPx: { value: 1 }, uGain: { value: 1 }, uNear: { value: 0 }, uPtr: { value: new THREE.Vector3() } };
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({ vertexShader: STAR_VS, fragmentShader: STAR_FS, uniforms: starU, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true }));
  stars.renderOrder = -999; stars.frustumCulled = false; scene.add(stars);

  /* one tileable noise texture, baked once on the GPU: cellular F1, F2 and cell id, and fractal noise. The worlds
     sample it instead of computing noise per pixel. 32 cells across a tile. */
  {
    const N = 1024, rt = new THREE.WebGLRenderTarget(N, N, { type: THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false });
    const m = new THREE.ShaderMaterial({ vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`, fragmentShader: `
precision highp float; varying vec2 vUv;
vec2 h22(vec2 p){ vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
float h21(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
float vnP(vec2 p, float P){ vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(h21(mod(i, P)), h21(mod(i + vec2(1,0), P)), f.x), mix(h21(mod(i + vec2(0,1), P)), h21(mod(i + vec2(1,1), P)), f.x), f.y); }
void main(){
  float C = 32.; vec2 p = vUv * C, i = floor(p), f = fract(p); float d1 = 9., d2 = 9., id = 0.;
  for (int y = -2; y <= 2; y++) for (int x = -2; x <= 2; x++) {
    vec2 g = vec2(x, y), c = mod(i + g, C), o = .1 + .8 * h22(c), r = g + o - f; float d = dot(r, r);
    if (d < d1) { d2 = d1; d1 = d; id = h21(c + 5.); } else if (d < d2) d2 = d;
  }
  float fb = 0., a = .5, P = 8.;
  for (int k = 0; k < 6; k++) { fb += a * vnP(vUv * P, P); P *= 2.; a *= .5; }
  gl_FragColor = vec4(sqrt(d1) * .8, sqrt(d2) * .8, id, fb);
}`, depthTest: false, depthWrite: false });
    const q = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), m), sc = new THREE.Scene(); sc.add(q);
    renderer.setRenderTarget(rt); renderer.render(sc, new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)); renderer.setRenderTarget(null);
    m.dispose(); q.geometry.dispose();
    S.noise = rt.texture; skyU.tNoise.value = rt.texture;
  }

  /* key light for anything solid out here; each world points it */
  const key = new THREE.DirectionalLight(0xffffff, 0); scene.add(key, key.target);
  const fill = new THREE.HemisphereLight(0x000000, 0x000000, 0); scene.add(fill);
  S.key = key; S.fill = fill; S.skyU = skyU; S.starU = starU;

  const builders = {
    sun: () => import('./deep-sun.js?v=342').then((m) => m.createSun(S)),
    galaxy: () => import('./deep-galaxy.js?v=342').then((m) => m.createGalaxy(S)),
    orbit: () => import('./deep-orbit.js?v=342').then((m) => m.createOrbit(S)),
    nebula: () => import('./deep-nebula.js?v=342').then((m) => m.createNebula(S)),
  };
  /* a world is made ready before it is seen: shaders compiled in parallel, then its textures uploaded one per idle
     moment and its geometry drawn a few objects at a time into a 1×1 target, so the first frame it appears in costs no
     more than any other. Each step runs inside one idle callback and puts everything back before it returns. */
  /* preparing a world is cut into small steps (one texture, or a few objects drawn into a 1×1 target) kept in a queue.
     The queue is worked through in idle moments and, so that a fast scroll never outruns it, for about two
     milliseconds of every frame as well. Texture uploads, the heavier steps, wait for a frame without a flight. */
  const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 250 }) : setTimeout(() => f({ timeRemaining: () => 8 }), 40));
  const primeRT = new THREE.WebGLRenderTarget(1, 1), primeCam = new THREE.PerspectiveCamera();
  const primeQ = [];
  function* primeSteps(name, w) {
    const texs = new Set(), objs = [];
    w.group.traverse((o) => {
      if (o.isMesh || o.isPoints || o.isLine) objs.push(o);
      for (const m of [o.material].flat().filter(Boolean)) {
        for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture) texs.add(u.value);
        for (const k of ['map', 'envMap', 'bumpMap']) if (m[k]?.isTexture) texs.add(m[k]);
      }
    });
    for (const t of texs) { if (S.worlds[name] !== w) return; yield 'tex'; try { renderer.initTexture(t); } catch { /* on first use */ } }
    for (let i = 0; i < objs.length; i += 8) {
      if (S.worlds[name] !== w || w.group.visible) return;            // released, or already on screen: nothing to gain
      yield 'obj';
      const batch = new Set(objs.slice(i, i + 8)), saved = objs.map((o) => [o, o.visible, o.frustumCulled]);
      for (const o of objs) { o.visible = batch.has(o); if (batch.has(o)) o.frustumCulled = false; }
      w.group.visible = true;
      const prev = renderer.getRenderTarget(), ac = renderer.autoClear;
      try { renderer.setRenderTarget(primeRT); renderer.autoClear = true; renderer.render(w.group, w.camera || primeCam); } catch { /* drawn on first use */ }
      renderer.setRenderTarget(prev); renderer.autoClear = ac;
      w.group.visible = false;
      for (const [o, v, f] of saved) { o.visible = v; o.frustumCulled = f; }
    }
  }
  // each queued job remembers which kind of step it will run next, so a frame can leave texture uploads for later
  function pump(ms, texOk) {
    const t0 = performance.now();
    while (primeQ.length && performance.now() - t0 < ms) {
      const q = primeQ[0];
      if (!q.next) { const r = q.it.next(); if (r.done) { primeQ.shift(); continue; } q.next = r.value; }
      if (q.next === 'tex' && !texOk) return;
      q.next = null; const r = q.it.next(); if (r.done) primeQ.shift(); else q.next = r.value;
    }
  }
  let idling = false;
  // the heavy, one-off moments (a large texture upload, building a world) are kept for when the visitor pauses:
  // a dropped frame while reading is not seen, one in the middle of a flight is
  S.movedAt = 0;
  const quietNow = () => performance.now() - S.movedAt > 300;
  const quiet = (most, name) => new Promise((res) => { const t0 = performance.now(); const chk = () => (quietNow() || S.rush.has(name) || performance.now() - t0 > most ? res() : setTimeout(chk, 90)); chk(); });
  S.quietNow = quietNow;
  const idleLoop = () => { if (idling) return; idling = true; idle(function run(dl) { pump(Math.max(2, Math.min(12, dl.timeRemaining() - 1)), quietNow() && !S.flying); if (primeQ.length) idle(run); else idling = false; }); };
  S.pump = pump;
  function prime(name, w) { primeQ.push({ it: primeSteps(name, w), next: null }); idleLoop(); }
  S.rush = new Set();
  async function ensure(name, { later = false } = {}) {
    if (S.worlds[name]) return S.worlds[name];
    // a world wanted only speculatively (the one after next) is built at the next pause, or within ten seconds;
    // if it is wanted outright meanwhile, it is started at once
    if (!later) S.rush.add(name);
    return (S.loading[name] ||= (later ? quiet(10000, name) : Promise.resolve()).then(() => builders[name]()).then(async (w) => {
      w.group.visible = false; scene.add(w.group);
      if (renderer.compileAsync) { w.group.visible = true; try { await renderer.compileAsync(scene, w.camera || new THREE.PerspectiveCamera()); } catch { /* compiled on first use */ } w.group.visible = false; }
      S.worlds[name] = w;
      prime(name, w);
      return w;
    }));
  }

  /** frame a world point so it lands on a given pixel at a given distance; basis = camera right, up, forward */
  function frame(P, px, py, dist, basis, ctx, out) {
    const { W, H } = ctx, projH = (H / 2) / Math.tan(ctx.fov * Math.PI / 360);
    const xc = (px - W / 2) / projH * dist, yc = -(py - H / 2) / projH * dist;
    out.pos.copy(P).addScaledVector(basis.f, -dist).addScaledVector(basis.r, -xc).addScaledVector(basis.u, -yc);
    out.tgt.copy(out.pos).addScaledVector(basis.f, 100);
    return out;
  }
  S.frame = frame;

  /* flight helpers: a camera frame as a position and an orientation */
  const V0 = new THREE.Vector3(), M4 = new THREE.Matrix4(), tP = new THREE.Vector3(), tV = new THREE.Vector3(), tQ = new THREE.Quaternion(), rq = new THREE.Quaternion();
  const sstep = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  const Q = (pos, tgt, up) => new THREE.Quaternion().setFromRotationMatrix(M4.lookAt(pos, tgt, up));
  const fwdOf = (q) => new THREE.Vector3(0, 0, -1).applyQuaternion(q), upOf = (q) => new THREE.Vector3(0, 1, 0).applyQuaternion(q), rightOf = (q) => new THREE.Vector3(1, 0, 0).applyQuaternion(q);
  const roll = (q, a) => q.multiply(rq.setFromAxisAngle(new THREE.Vector3(0, 0, 1), a));
  function frameOf(name, u, ctx) {
    const o = { pos: new THREE.Vector3(), tgt: new THREE.Vector3(), up: null }, v = {};
    S.worlds[name].pose(u, ctx, o, v);
    return { pos: o.pos.clone(), q: Q(o.pos, o.tgt, o.up ? o.up.clone() : new THREE.Vector3(0, 1, 0)), view: v };
  }
  function emit(pos, q, out) { out.pos.copy(pos); out.tgt.copy(pos).addScaledVector(fwdOf(q), 100); out.up = upOf(q); }
  const copyView = (view, v) => { for (const k of ['fov', 'near', 'far', 'dof', 'exposure', 'sat', 'bloom', 'bloomT']) if (v[k] !== undefined) view[k] = v[k]; };

  return {
    scene, ensure, worlds: S.worlds, S,
    ready: (name) => !!S.worlds[name],
    /** let a world go: its geometry, materials and textures are freed; ensure() builds it again when it is needed */
    release(name) {
      const w = S.worlds[name]; if (!w) return;
      scene.remove(w.group);
      const keep = new Set([S.noise, tGal]);
      w.group.traverse((o) => {
        o.geometry?.dispose();
        for (const m of [o.material].flat().filter(Boolean)) {
          for (const u of Object.values(m.uniforms || {})) if (u?.value?.isTexture && !keep.has(u.value)) u.value.dispose();
          for (const k of ['map', 'envMap', 'bumpMap']) if (m[k] && !keep.has(m[k])) m[k].dispose();
          m.dispose();
        }
      });
      w.dispose?.();
      delete S.worlds[name]; delete S.loading[name];
    },
    pose(name, u, ctx, out, view) { return S.worlds[name]?.pose(u, ctx, out, view); },
    /** the flights between worlds. One camera: its heading turns continuously from one place's view to the next, and it
        only changes place at the height of the speed, when nothing near is in view and the shared sky looks the same
        from both. Each flight moves in its own way. Returns the world to draw, or null while the lunar scene has it. */
    flight(id, e, ctx, out, view) {
      const W = S.worlds;
      const go = (a, b) => (W[a] ? a : null) && (W[b] ? b : a);
      if (id === 'toReviews') {                        // the Sun → the Milky Way: escape, rising off the limb
        if (!W.sun) return null;
        const A = frameOf('sun', 1, ctx), sun = W.sun, R = sun.R, B0 = sun.basis;
        const to = W.galaxy ? frameOf('galaxy', 0, ctx) : null, H = to ? fwdOf(to.q) : B0.u.clone();
        const qH = Q(V0, H, to ? upOf(to.q) : B0.u);
        if (e < .5 || !to) {
          const a = Math.min(1, e / .5), k = Math.pow(a, 2.2);
          // up and away: the horizon falls, the Sun drops beneath the frame, the head lifts toward the galaxy's core
          tP.copy(A.pos).addScaledVector(B0.u, R * (.04 * a + 1.6 * k)).addScaledVector(B0.f, -R * .5 * k).addScaledVector(H, R * 5 * Math.pow(a, 3.2));
          tQ.slerpQuaternions(A.q, qH, sstep(.08, .9, a));
          emit(tP, tQ, out); copyView(view, A.view);
          view.exposure = A.view.exposure * (1 + 2.2 * sstep(.25, 1, a)); view.bloom = A.view.bloom * (1 - .5 * a);
          view.warp = .6 * Math.pow(a, 2.6); view.heat = 1 - a;
          return 'sun';
        }
        const b = (e - .5) / .5, d = 52000 * Math.pow(1 - b, 2.4);
        // in among the stars of the disc, slowing as the galaxy's clouds come up around the camera
        tP.copy(to.pos).addScaledVector(H, -d);
        tQ.slerpQuaternions(qH, to.q, sstep(0, 1, b));
        emit(tP, tQ, out); copyView(view, to.view);
        view.warp = .55 * Math.pow(1 - b, 2.2);
        return 'galaxy';
      }
      if (id === 'toEducation') {                      // the Milky Way → the Moon: a spiral down to a world below
        if (!W.galaxy) return null;
        const A = frameOf('galaxy', 1, ctx), to = W.orbit ? frameOf('orbit', 0, ctx) : null;
        const M = W.orbit;
        // the approach: from far out, behind the track and above it, so the Moon is first a small lit disc ahead
        const restDir = to ? to.pos.clone().sub(M.centre).normalize() : null, fT = to ? fwdOf(to.q) : null;
        // from the night side: the Moon is first a crescent, the terminator runs through the land ahead, and the descent
        // crosses into the dawn there, where the sun is low and every crater throws its shadow
        const axis = to ? new THREE.Vector3().crossVectors(restDir, fT).normalize() : null;
        const sunW = to ? M.centre.clone().negate().normalize() : null, away = to ? new THREE.Vector3().crossVectors(sunW, restDir).normalize() : null;
        const dirAt = (b) => { const k = Math.pow(1 - b, 1.6); return restDir.clone().applyAxisAngle(away, .5 * k).applyAxisAngle(axis, -.4 * k); };
        const hAt = (b, hRest) => Math.exp(Math.log(42000) + (Math.log(hRest) - Math.log(42000)) * (1 - Math.pow(1 - b, 2.3)));
        const P0 = to ? M.centre.clone().addScaledVector(dirAt(0), M.R + hAt(0, to.pos.distanceTo(M.centre) - M.R)) : null;
        const qH = to ? Q(P0, M.centre.clone().addScaledVector(fT, M.R * .25), fT) : Q(V0, fwdOf(A.q), upOf(A.q));
        if (e < .5 || !to) {
          const a = Math.min(1, e / .5), fA = fwdOf(A.q);
          tP.copy(A.pos).addScaledVector(fA, 26000 * Math.pow(a, 2.4));
          tQ.slerpQuaternions(A.q, qH, sstep(.15, 1, a));
          roll(tQ, Math.sin(Math.PI * a) * .45);              // banking into the turn
          emit(tP, tQ, out); copyView(view, A.view);
          view.warp = .55 * Math.pow(a, 2.6);
          return 'galaxy';
        }
        const b = (e - .5) / .5, R = M.R;
        // the Moon grows from a disc to a world: the camera falls toward it along a curve, then levels out low over the
        // ground and the horizon rises into view; the look moves from the whole Moon to the land ahead
        const hRest = to.pos.distanceTo(M.centre) - R, h = hAt(b, hRest);
        tP.copy(M.centre).addScaledVector(dirAt(b), R + h);
        to.view.far = Math.max(to.view.far, (h + R * 2) * 1.2); to.view.near = Math.max(to.view.near, h * .0006);
        const lookAt = M.centre.clone().addScaledVector(fT, R * .25);
        tQ.copy(Q(tP, lookAt, fT)).slerp(to.q, sstep(.3, 1, b));
        roll(tQ, Math.sin(Math.PI * Math.min(1, b * 1.3)) * -.22 * (1 - b));
        emit(tP, tQ, out); copyView(view, to.view);
        view.exposure = to.view.exposure * (1 + .2 * Math.pow(1 - b, 2));
        view.warp = .45 * Math.pow(Math.max(0, 1 - b * 2.5), 2);
        return 'orbit';
      }
      if (id === 'toChannel') {                        // the Moon → the nebula: an ascent, the horizon curving away below
        if (!W.orbit) return null;
        const A = frameOf('orbit', 1, ctx), to = W.nebula ? frameOf('nebula', 0, ctx) : null, M = W.orbit;
        const H = to ? fwdOf(to.q) : upOf(A.q), qH = Q(V0, H, to ? upOf(to.q) : fwdOf(A.q));
        if (e < .5 || !to) {
          const a = Math.min(1, e / .5), upA = A.pos.clone().sub(M.centre).normalize(), fA = fwdOf(A.q);
          tP.copy(A.pos).addScaledVector(upA, 9000 * Math.pow(a, 2.3)).addScaledVector(fA, 1400 * a * a);
          const hh = tP.distanceTo(M.centre) - M.R; A.view.far = Math.max(A.view.far, (hh + M.R * 2) * 1.2); A.view.near = Math.max(A.view.near, hh * .0008);
          tQ.slerpQuaternions(A.q, qH, sstep(.1, .95, a));
          emit(tP, tQ, out); copyView(view, A.view);
          view.warp = .5 * Math.pow(a, 2.8);
          return 'orbit';
        }
        const b = (e - .5) / .5, nR = rightOf(to.q);
        // into the nebula's light from far off, sweeping in on a long curve
        tP.copy(to.pos).addScaledVector(H, -18000 * Math.pow(1 - b, 2.2)).addScaledVector(nR, 4200 * Math.pow(1 - b, 2) * Math.sin(Math.PI * (1 - b) * .8));
        tQ.slerpQuaternions(qH, to.q, sstep(0, 1, b));
        emit(tP, tQ, out); copyView(view, to.view);
        view.exposure = to.view.exposure * (1 + 1.2 * Math.pow(1 - b, 3));
        view.warp = .5 * Math.pow(1 - b, 2.4);
        return 'nebula';
      }
      if (id === 'toLab') {                            // the nebula → home: into the light of the cliffs, out at the station
        if (!W.nebula || e >= .45) return null;
        const A = frameOf('nebula', 1, ctx), a = Math.min(1, e / .45), fA = fwdOf(A.q);
        tP.copy(A.pos).addScaledVector(fA, 7000 * Math.pow(a, 2.3)).addScaledVector(upOf(A.q), 600 * a * a);
        tQ.copy(A.q); emit(tP, tQ, out); copyView(view, A.view);
        view.exposure = A.view.exposure * (1 + 7 * Math.pow(a, 3));
        view.bloom = A.view.bloom * (1 + 3 * a);
        view.warp = .55 * Math.pow(a, 2.2);
        view.glare = .86 * sstep(.45, 1, a) ** 2;      // into the light: it meets the station's side of the flight at the same white
        return 'nebula';
      }
      if (id === 'toTrusted') {                        // Earth → the Sun: out of its glare, the Sun grows to a horizon
        if (!W.sun || e < .42) return null;
        const sun = W.sun, R = sun.R, to = frameOf('sun', 0, ctx), b = Math.max(0, (e - .42) / .58);
        const dirRest = to.pos.clone().sub(sun.C), Drest = dirRest.length(); dirRest.normalize();
        const back = S.sunAxis ? S.sunAxis.clone().negate() : dirRest;          // where the camera met the Sun's light
        const eb = 1 - Math.pow(1 - b, 2.4), D = Math.exp(Math.log(90 * R) + (Math.log(Drest) - Math.log(90 * R)) * eb);
        tV.copy(back).lerp(dirRest, sstep(.35, 1, b)).normalize();
        tP.copy(sun.C).addScaledVector(tV, D);
        const q0 = Q(tP, sun.C, upOf(to.q));
        tQ.slerpQuaternions(q0, to.q, sstep(.3, 1, b));
        emit(tP, tQ, out); copyView(view, to.view);
        view.exposure = to.view.exposure * (1 + 1.2 * Math.pow(1 - b, 3)); view.bloom = to.view.bloom + .6 * Math.pow(1 - b, 2); view.bloomT = 1.6;
        view.warp = .5 * Math.pow(1 - b, 2.5); view.heat = b;
        return 'sun';
      }
      return null;
    },
    /** which worlds are drawn, and how the sky looks: called once per frame before rendering */
    update(dt, t, state) {
      const { camera, show = [], pointer } = state;
      S.flying = !!state.flying;
      if (state.j !== undefined && state.j !== S.lastJ) { S.lastJ = state.j; S.movedAt = performance.now(); }
      pump(2, !S.flying && quietNow());
      for (const [k, w] of Object.entries(S.worlds)) w.group.visible = show.includes(k);
      starU.uPx.value = Math.min(2, renderer.getPixelRatio() * (camera.userData.dpr || 1));
      if (pointer) starU.uPtr.value.set(pointer.x, pointer.y, pointer.k ?? 1); else starU.uPtr.value.z = 0;
      for (const k of show) S.worlds[k]?.update(dt, t, state);
    },
  };
}

/* ---------- bloom: a short mip chain over the HDR frame, only while a deep world is in view ---------- */
const BLOOM_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const DOWN_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tSrc; uniform vec2 uTexel; uniform float uThresh;
void main(){
  vec2 o = uTexel;
  vec3 c = texture2D(tSrc, vUv).rgb * .5 + (texture2D(tSrc, vUv + vec2(-o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, -o.y)).rgb + texture2D(tSrc, vUv + vec2(-o.x, o.y)).rgb + texture2D(tSrc, vUv + vec2(o.x, o.y)).rgb) * .125;
  if (uThresh > 0.) { float L = max(c.r, max(c.g, c.b)); c *= max(L - uThresh, 0.) / max(L, 1e-4); }
  gl_FragColor = vec4(min(c, vec3(200.)), 1.);
}`;
const UP_FS = `precision highp float; varying vec2 vUv; uniform sampler2D tSrc, tLow; uniform vec2 uTexel; uniform float uW;
void main(){
  vec2 o = uTexel; vec3 l = vec3(0.);
  l += texture2D(tLow, vUv + vec2(-o.x, 0.)).rgb + texture2D(tLow, vUv + vec2(o.x, 0.)).rgb + texture2D(tLow, vUv + vec2(0., -o.y)).rgb + texture2D(tLow, vUv + vec2(0., o.y)).rgb;
  l = l * .2 + texture2D(tLow, vUv).rgb * .2;
  gl_FragColor = vec4(texture2D(tSrc, vUv).rgb + l * uW, 1.);
}`;
export function createBloom(renderer, levels = 6) {
  const opts = { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter };
  const down = [], up = [];
  for (let i = 0; i < levels; i++) { down.push(new THREE.WebGLRenderTarget(1, 1, opts)); up.push(new THREE.WebGLRenderTarget(1, 1, opts)); }
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), sc = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  sc.add(quad); quad.frustumCulled = false;
  const dm = new THREE.ShaderMaterial({ vertexShader: BLOOM_VS, fragmentShader: DOWN_FS, uniforms: { tSrc: { value: null }, uTexel: { value: new THREE.Vector2() }, uThresh: { value: 0 } }, depthTest: false, depthWrite: false });
  const um = new THREE.ShaderMaterial({ vertexShader: BLOOM_VS, fragmentShader: UP_FS, uniforms: { tSrc: { value: null }, tLow: { value: null }, uTexel: { value: new THREE.Vector2() }, uW: { value: 1 } }, depthTest: false, depthWrite: false });
  let w = 0, h = 0;
  return {
    texture: () => up[0].texture,
    render(src, W, H, thresh = 1.) {
      if (W !== w || H !== h) { w = W; h = H; let a = W, b = H; for (let i = 0; i < levels; i++) { a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); down[i].setSize(a, b); up[i].setSize(a, b); } }
      let s = src, sw = W, sh = H;
      quad.material = dm;
      for (let i = 0; i < levels; i++) {
        dm.uniforms.tSrc.value = s; dm.uniforms.uTexel.value.set(1 / sw, 1 / sh); dm.uniforms.uThresh.value = i === 0 ? thresh : 0;
        renderer.setRenderTarget(down[i]); renderer.render(sc, cam);
        s = down[i].texture; sw = down[i].width; sh = down[i].height;
      }
      quad.material = um;
      let low = down[levels - 1].texture;
      for (let i = levels - 2; i >= 0; i--) {
        um.uniforms.tSrc.value = down[i].texture; um.uniforms.tLow.value = low; um.uniforms.uTexel.value.set(1 / down[i + 1].width, 1 / down[i + 1].height); um.uniforms.uW.value = 1;
        renderer.setRenderTarget(up[i]); renderer.render(sc, cam);
        low = up[i].texture;
      }
    },
  };
}
