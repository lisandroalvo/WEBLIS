// Low lunar orbit (Education). A flight 20-odd km above the southern shore of Mare Imbrium, over terrain built from
// LRO's laser altimetry (LOLA, NASA SVS CGI Moon Kit) and coloured from its camera (LROC): Copernicus, Eratosthenes,
// the Apennine mountains and Archimedes, one for each course, in the order they were taken. The sun stands seven
// degrees above the horizon, so every crater rim and mountain throws a long shadow, raymarched over the real heights.
import * as THREE from 'three';
import { NOISE } from './deep.js?v=257';

const DIR = new URL('./deep/', import.meta.url).href;
export const MOON_R = 1737.4;
const EXAG = 2.4;                                                 // relief exaggerated, as in most orbital imagery renders                                       // km: the Moon's units are kilometres
export const M0 = new THREE.Vector3(260000, -60000, 1500000);      // the Moon's centre, out past the galaxy view
const D2R = Math.PI / 180;
// the landmarks, west to east: lon, lat (deg), the ring's radius (km)
const panelRight = (W) => Math.min(Math.max(.071 * W, 22), 120) + Math.min(.32 * W, 460);
export const MARKS = [[-20.08, 9.62, 50], [-11.32, 14.47, 31], [-3.6, 19.6, 48], [-4.0, 29.7, 44]];

const TER_VS = `
attribute vec2 aLL; uniform sampler2D tH; uniform vec4 uBox; uniform float uR;
varying vec2 vT; varying vec3 vW; varying vec3 vL;
vec3 dirOf(vec2 ll){ return vec3(cos(ll.y) * sin(ll.x), sin(ll.y), cos(ll.y) * cos(ll.x)); }
void main(){
  vT = vec2((aLL.x - uBox.x) / (uBox.y - uBox.x), (aLL.y - uBox.z) / (uBox.w - uBox.z));
  float h = texture2D(tH, vT).r;
  vec3 d = dirOf(aLL * ${D2R});
  vL = d;
  vec4 w = modelMatrix * vec4(d * (uR + h), 1.); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const TER_FS = `
precision highp float;
varying vec2 vT; varying vec3 vW; varying vec3 vL;
uniform sampler2D tH, tAlb; uniform vec4 uBox; uniform vec2 uTex; uniform float uR, uT, uQ;
uniform vec3 uSunL; uniform float uDet;          // the sun, in the Moon's own frame
uniform vec4 uMarks[4]; uniform float uOn[4]; uniform vec4 uCur;     // cursor: lon, lat (deg), on, -
${NOISE}
float H(vec2 t){ return texture2D(tH, t).r; }
void main(){
  float lat = mix(uBox.z, uBox.w, vT.y) * ${D2R}, lon = mix(uBox.x, uBox.y, vT.x) * ${D2R};
  vec3 up = vL, east = normalize(vec3(cos(lon), 0., -sin(lon))), north = cross(up, east);
  // km per texel, east and north
  float kx = (uBox.y - uBox.x) * ${D2R} * uR * cos(lat) / uTex.x, ky = (uBox.w - uBox.z) * ${D2R} * uR / uTex.y;
  vec2 e = 1. / uTex;
  float h = H(vT), hx = (H(vT + vec2(e.x, 0.)) - H(vT - vec2(e.x, 0.))) / (2. * kx), hy = (H(vT + vec2(0., e.y)) - H(vT - vec2(0., e.y))) / (2. * ky);
  // small craters and regolith texture below the altimeter's resolution
  vec2 km = vec2(lon * uR * cos(lat), lat * uR);
  // hummocky ground below the altimeter's resolution: three octaves of baked fbm, as slopes
  float cx = 0., cy = 0.;
  for (int k = 0; k < 3; k++) {
    float fq = k == 0 ? .05 : k == 1 ? .17 : .6, amp = k == 0 ? .45 : k == 1 ? .12 : .035, e = .0015;
    vec2 p = km * fq + float(k) * 7.3;
    float a = nz(p).a, bx = nz(p + vec2(e, 0.)).a, by = nz(p + vec2(0., e)).a;
    cx += (bx - a) / (e / fq) * amp; cy += (by - a) / (e / fq) * amp;
  }
  float rough = nz(km * .08).a + nz(km * .31).a * .5;
  vec3 n = normalize(up - east * (hx + cx * uDet) - north * (hy + cy * uDet));
  // long shadows: march toward the sun over the real heights
  vec3 sl = normalize(uSunL);
  float se = dot(sl, up);
  vec2 sdir = normalize(vec2(dot(sl, east) / kx, dot(sl, north) / ky));
  float tanE = se / max(length(vec2(dot(sl, east), dot(sl, north))), 1e-3);
  float vis = 1.;
  float stepKm = .7;
  float dist = 0.;
  for (int i = 0; i < 40; i++) {
    if (float(i) >= 18. + 22. * uQ) break;
    float s = stepKm * (1. + float(i) * .22); dist += s;
    vec2 tq = vT + normalize(sdir * vec2(kx, ky)) * dist * vec2(1. / (kx * uTex.x), 1. / (ky * uTex.y));
    float rayH = h + dist * tanE - dist * dist / (2. * uR);
    float d = rayH - H(tq);
    vis = min(vis, clamp(d / (dist * .035) + .5, 0., 1.));
    if (vis <= 0.) break;
  }
  float mu0 = max(dot(n, sl), 0.);
  vec3 V = normalize(cameraPosition - vW);
  float mu = max(dot(n, V), 0.);
  // the Moon's surface: between Lambert and Lommel-Seeliger, a touch of the opposition surge
  float lom = mu0 / (mu0 + mu + 1e-3);
  float shade = mu0 * (.75 + .5 * lom) * vis;
  float alb = texture2D(tAlb, vT).r;
  alb = (.018 + .2 * pow(smoothstep(.26, .66, alb), 1.4)) * (.85 + .3 * rough);
  vec3 col = vec3(alb) * vec3(1., .97, .93);
  vec3 c = col * shade * 4.2 + col * (.04 + .05 * max(dot(n, -sl), 0.));               // earthshine and scattered light: barely there
  // the milestones: survey rings drawn on the ground round each landmark
  for (int i = 0; i < 4; i++) {
    vec4 m = uMarks[i];
    vec2 dk = vec2((lon / ${D2R} - m.x) * ${D2R} * uR * cos(lat), (lat / ${D2R} - m.y) * ${D2R} * uR);
    float r = length(dk), w = .35 + .25 * uOn[i];
    float ring = exp(-pow((r - m.z) / w, 2.));
    float ang = atan(dk.y, dk.x);
    float ticks = step(.82, fract(ang * 18. / 6.2831853)) * exp(-pow((r - m.z - 2.2) / .5, 2.));
    float inner = exp(-pow((r - m.z * .985) / 3., 2.)) * .15;
    c += vec3(1., .82, .55) * (ring * (.06 + .5 * uOn[i]) + ticks * (.05 + .4 * uOn[i]) + inner * .5 * uOn[i]) * .6;
  }
  // the cursor: contour lines of the real elevation, close round the point under it
  if (uCur.z > 0.) {
    vec2 dk = vec2((lon / ${D2R} - uCur.x) * ${D2R} * uR * cos(lat), (lat / ${D2R} - uCur.y) * ${D2R} * uR);
    float r = length(dk), fall = exp(-r * r / 90.) * uCur.z;
    float hm = h * 1000. / 150.;
    float line = 1. - smoothstep(.0, fwidth(hm) * 1.2, abs(fract(hm) - .5) * 2. - 1. + fwidth(hm) * 1.2);
    line = smoothstep(.85, 1., 1. - abs(fract(hm) - .5) * 2.);
    c += vec3(.75, .88, 1.) * line * fall * .7;
    c += vec3(.75, .88, 1.) * exp(-pow((r - 1.2) / .25, 2.)) * uCur.z * .8;
  }
  gl_FragColor = vec4(c, 1.);
}`;
const GLOBE_VS = `varying vec3 vL, vW; void main(){ vL = normalize(position); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GLOBE_FS = `
precision highp float; varying vec3 vL, vW; uniform sampler2D tA, tGH; uniform vec3 uSunL; uniform vec4 uBox;
void main(){
  vec3 d = normalize(vL);
  float lat = asin(d.y), lon = atan(d.x, d.z);
  vec2 uv = vec2(lon / 6.2831853 + .5, lat / 3.1415927 + .5);
  // where the detailed terrain covers it, the globe stays out of the way
  float lonD = lon / ${D2R}, latD = lat / ${D2R};
  if (lonD > uBox.x + .3 && lonD < uBox.y - .3 && latD > uBox.z + .3 && latD < uBox.w - .3) discard;
  vec2 e = vec2(1. / 1440., 1. / 720.);
  float hx = texture2D(tGH, uv + vec2(e.x, 0.)).r - texture2D(tGH, uv - vec2(e.x, 0.)).r, hy = texture2D(tGH, uv + vec2(0., e.y)).r - texture2D(tGH, uv - vec2(0., e.y)).r;
  vec3 east = normalize(vec3(cos(lon), 0., -sin(lon))), north = cross(d, east);
  vec3 n = normalize(d - (east * hx + north * hy) * 1.6);
  float mu0 = max(dot(n, normalize(uSunL)), 0.);
  float alb = texture2D(tA, uv).r;
  // the same light as the detailed terrain: Lambert with a Lommel-Seeliger lift, so the two meet without a seam
  float mu = max(dot(n, normalize(cameraPosition - vW)), .05), lom = mu0 / (mu0 + mu);
  gl_FragColor = vec4(vec3(.018 + .2 * pow(smoothstep(.26, .66, alb), 1.4)) * vec3(1., .97, .93) * mu0 * (.75 + .5 * lom) * 4.2, 1.);
}`;

export async function createOrbit(S) {
  const group = new THREE.Group();
  const R = MOON_R;
  const [buf, tAlb, tGA, tGH] = await Promise.all([S.fetchBin(DIR + 'moon-h.bin?v=200'), S.texDecoded(DIR + 'moon-albedo.webp?v=200', false), S.texDecoded(DIR + 'moon-global.webp?v=200', false), S.texDecoded(DIR + 'moon-global-h.webp?v=200', false)]);
  const hdr = new Int16Array(buf, 0, 4), dims = new Uint16Array(buf, 8, 2);
  const [LON0, LON1, LAT0, LAT1] = hdr, TW = dims[0], TH = dims[1];
  const raw = new Uint16Array(buf, 12, TW * TH);
  // heights in km, south row first so texture v runs with latitude
  const hk = new Float32Array(TW * TH), half = new Uint16Array(TW * TH);
  for (let y = 0; y < TH; y++) for (let x = 0; x < TW; x++) { const v = (raw[(TH - 1 - y) * TW + x] / 2000 - 10 + 2.2) * EXAG; hk[y * TW + x] = v; half[y * TW + x] = THREE.DataUtils.toHalfFloat(v); }
  const tH = new THREE.DataTexture(half, TW, TH, THREE.RedFormat, THREE.HalfFloatType);
  tH.minFilter = tH.magFilter = THREE.LinearFilter; tH.wrapS = tH.wrapT = THREE.ClampToEdgeWrapping; tH.needsUpdate = true;
  tAlb.wrapS = tAlb.wrapT = THREE.ClampToEdgeWrapping;
  const heightAt = (lon, lat) => {
    const x = (lon - LON0) / (LON1 - LON0) * (TW - 1), y = (lat - LAT0) / (LAT1 - LAT0) * (TH - 1);
    const x0 = Math.max(0, Math.min(TW - 2, Math.floor(x))), y0 = Math.max(0, Math.min(TH - 2, Math.floor(y))), fx = x - x0, fy = y - y0;
    const a = hk[y0 * TW + x0], b = hk[y0 * TW + x0 + 1], c = hk[(y0 + 1) * TW + x0], d = hk[(y0 + 1) * TW + x0 + 1];
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy;
  };

  /* the terrain: a lon/lat grid displaced on the GPU */
  const GX = S.narrow ? 260 : 460, GY = Math.round(GX * (LAT1 - LAT0) / (LON1 - LON0) * 1.05);
  const ll = new Float32Array((GX + 1) * (GY + 1) * 2), idx = [];
  for (let j = 0; j <= GY; j++) for (let i = 0; i <= GX; i++) ll.set([LON0 + (LON1 - LON0) * i / GX, LAT0 + (LAT1 - LAT0) * j / GY], (j * (GX + 1) + i) * 2);
  for (let j = 0; j < GY; j++) for (let i = 0; i < GX; i++) { const a = j * (GX + 1) + i, b = a + 1, c = a + GX + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
  const tg = new THREE.BufferGeometry(); tg.setAttribute('aLL', new THREE.BufferAttribute(ll, 2)); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((GX + 1) * (GY + 1) * 3), 3)); tg.setIndex(idx);
  const sunL = new THREE.Vector3();
  const marks = MARKS.map(([a, b, r]) => new THREE.Vector4(a, b, r, 0));
  const terU = { tNoise: { value: S.noise }, tH: { value: tH }, tAlb: { value: tAlb }, uBox: { value: new THREE.Vector4(LON0, LON1, LAT0, LAT1) }, uTex: { value: new THREE.Vector2(TW, TH) }, uR: { value: R }, uT: { value: 0 }, uQ: { value: S.narrow ? 0 : 1 }, uSunL: { value: sunL }, uMarks: { value: marks }, uDet: { value: 1 }, uOn: { value: [0, 0, 0, 0] }, uCur: { value: new THREE.Vector4() } };
  const terrain = new THREE.Mesh(tg, new THREE.ShaderMaterial({ vertexShader: TER_VS, fragmentShader: TER_FS, uniforms: terU, extensions: { derivatives: true } }));
  terrain.frustumCulled = false; group.add(terrain);
  const globeU = { tA: { value: tGA }, tGH: { value: tGH }, uSunL: { value: sunL }, uBox: terU.uBox };
  const globe = new THREE.Mesh(new THREE.SphereGeometry(R - .6, 256, 128), new THREE.ShaderMaterial({ vertexShader: GLOBE_VS, fragmentShader: GLOBE_FS, uniforms: globeU }));
  group.add(globe);

  /* orient the Moon: the sun 7 degrees above the horizon in the west-south-west of the region, as the flight heads
     north-east, so the shadows fall ahead and to the right */
  const dirOf = (lon, lat) => new THREE.Vector3(Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R), Math.cos(lat * D2R) * Math.cos(lon * D2R));
  const c0 = dirOf(-12, 20), e0 = new THREE.Vector3(Math.cos(-12 * D2R), 0, -Math.sin(-12 * D2R)).normalize(), n0 = new THREE.Vector3().crossVectors(c0, e0);
  const az = 245 * D2R, el = 13 * D2R;
  // the sun is kept low over whatever ground the flight is looking at, so the shadows stay long all the way
  const sunFor = (lon, lat, o) => {
    const c = dirOf(lon, lat), e = new THREE.Vector3(Math.cos(lon * D2R), 0, -Math.sin(lon * D2R)), n = new THREE.Vector3().crossVectors(c, e);
    return o.copy(n).multiplyScalar(Math.cos(az) * Math.cos(el)).addScaledVector(e, Math.sin(az) * Math.cos(el)).addScaledVector(c, Math.sin(el)).normalize();
  };
  sunL.copy(n0).multiplyScalar(Math.cos(az) * Math.cos(el)).addScaledVector(e0, Math.sin(az) * Math.cos(el)).addScaledVector(c0, Math.sin(el)).normalize();
  const sunW = M0.clone().negate().normalize();                       // from the Moon toward the Sun, in the world
  // world frame: the region's up → world up-ish, the sun's direction → its real direction
  const a1 = sunL.clone(), a2 = c0.clone().addScaledVector(sunL, -c0.dot(sunL)).normalize();
  const b1 = sunW.clone(), b2 = new THREE.Vector3(0, 1, 0).addScaledVector(sunW, -sunW.y).normalize();
  const A = new THREE.Matrix4().makeBasis(a1, a2, new THREE.Vector3().crossVectors(a1, a2));
  const B = new THREE.Matrix4().makeBasis(b1, b2, new THREE.Vector3().crossVectors(b1, b2));
  group.quaternion.setFromRotationMatrix(B.multiply(A.transpose()));
  group.position.copy(M0); group.updateMatrixWorld(true);
  const toW = (lon, lat, alt) => dirOf(lon, lat).multiplyScalar(R + heightAt(lon, lat) + alt).applyMatrix4(group.matrixWorld);
  const upAt = (lon, lat) => dirOf(lon, lat).applyQuaternion(group.quaternion);

  /* the flight: south-west to north-east over the four landmarks */
  const route = [[-24.6, 5.4], [-22.6, 7.2], [-18.4, 10.6], [-14.8, 12.4], [-10.2, 14.8], [-6.6, 17.2], [-5.6, 22.4], [-5.2, 27.4]];
  const curve = new THREE.CatmullRomCurve3(route.map(([a, b]) => new THREE.Vector3(a, b, 0)));
  const at = (s) => { const p = curve.getPoint(Math.max(0, Math.min(1, s))); return [p.x, p.y]; };

  const state = { focus: -1, on: [0, 0, 0, 0], cur: null, s: 0 };
  return {
    group, R, centre: M0, heightAt, toW, upAt, MARKS, state,
    /** a landmark's anchor in the world, a few km above its rim */
    anchor(i, out = new THREE.Vector3()) { const [lon, lat, r] = MARKS[i]; return out.copy(toW(lon, lat + r / (R * D2R) * .0, 6)); },
    pose(u, ctx, out, view) {
      const { W, H } = ctx, portrait = W / H < .9;
      // the flight passes each landmark in turn: k runs 0..3 across the chapter, dwelling a little at each
      const kk = Math.max(0, Math.min(3, u * 3.4 - .2)), i0 = Math.min(2, Math.floor(kk)), fq = Math.max(0, Math.min(1, (kk - i0 - .3) / .4)), f = fq * fq * (3 - 2 * fq);
      state.s = [.12, .38, .62, .9][i0] + ([.38, .62, .9, .9][i0] - [.12, .38, .62, .9][i0]) * f;
      const A = MARKS[i0], B = MARKS[i0 + 1];
      const lon = A[0] + (B[0] - A[0]) * f, lat = A[1] + (B[1] - A[1]) * f, rad = A[2] + (B[2] - A[2]) * f;
      const cl = Math.cos(lat * D2R);
      // heading: from this landmark toward the next, on the ground (km east, north)
      let he = (B[0] - A[0]) * cl, hn = B[1] - A[1]; const hl = Math.hypot(he, hn); he /= hl; hn /= hl;
      // the camera stands back and above, a little to the left, so the landmark sits in the open part of the frame
      // each leg has its own move: a sweeping pass that banks, a climb over the Apennines, a turn round Archimedes
      const arc = Math.sin(Math.PI * f), back = 1.45 * rad + 22;
      const sideK = i0 === 0 ? .9 * arc : 0, altK = i0 === 1 ? 1.5 * arc : 0, orb = i0 === 2 ? 1.05 * f : 0, bank = i0 === 0 ? .1 * arc : i0 === 2 ? -.06 * arc : 0;
      const side = (portrait ? 0 : -.3 * back) + sideK * back * (portrait ? .5 : 1), alt = .62 * back * (1 + altK);
      let de = -he * back + hn * side, dn = -hn * back - he * side;
      if (orb) { const c = Math.cos(orb), s = Math.sin(orb); [de, dn] = [de * c - dn * s, de * s + dn * c]; }
      const clon = lon + de / (R * cl * D2R), clat = lat + dn / (R * D2R);
      const hT = heightAt(lon, lat);
      out.pos.copy(dirOf(clon, clat).multiplyScalar(R + Math.max(hT, heightAt(clon, clat)) + alt).applyMatrix4(group.matrixWorld));
      const up = upAt(clon, clat), tgtW = toW(lon, lat, 0);
      sunFor(lon + he * .8, lat + hn * .8, sunL);
      // a fixed pitch, so the horizon stays high and steady; turned so the landmark is right of centre
      const toT = tgtW.clone().sub(out.pos).normalize(), dep = Math.asin(Math.max(-1, Math.min(1, -toT.dot(up))));
      const fw = tgtW.sub(out.pos); fw.addScaledVector(up, -fw.dot(up)).normalize();
      const projH = (H / 2) / Math.tan(ctx.fov * Math.PI / 360);
      const yaw = portrait ? 0 : Math.atan(((panelRight(W) + (W - panelRight(W)) * .5) - W / 2) / ((H / 2) / Math.tan(ctx.fov * Math.PI / 360)));
      fw.applyAxisAngle(up, yaw);
      // pitched so the landmark sits a little below centre, wherever the ground actually is
      const pitch = dep - Math.atan((portrait ? .1 : .06) * H / projH);
      const rgt = new THREE.Vector3().crossVectors(fw, up).normalize();
      const look = fw.clone().multiplyScalar(Math.cos(pitch)).addScaledVector(up, -Math.sin(pitch)).addScaledVector(rgt, ctx.look2.x * .05).addScaledVector(up, ctx.look2.y * .035).normalize();
      out.tgt.copy(out.pos).addScaledVector(look, 100);
      out.up = bank ? up.clone().applyAxisAngle(look, bank) : up;
      view.fov = 40; view.near = .05; view.far = 6000; view.dof = 0; view.exposure = .95; view.sat = .1; view.bloom = .02; view.bloomT = 2;
      return out;
    },
    focus(i) { state.focus = i; },
    cursor(c) { state.cur = c; },
    update(dt, t, st) {
      S.skyU.uGain.value = .35; S.skyU.uSat.value = .3; S.skyU.uBlur.value = 1.5; S.skyU.uRes.value = .6; S.skyU.uTint.value.setRGB(1, 1, 1); S.starU.uGain.value = 1.1;
      terU.uT.value = t;
      // the milestone nearest the flight lights up as it passes below
      const s = state.s, pts = [.12, .38, .62, .9];
      for (let i = 0; i < 4; i++) {
        const want = state.focus >= 0 ? (state.focus === i ? 1 : .15) : Math.exp(-Math.pow((s - pts[i]) / .12, 2));
        state.on[i] += (want - state.on[i]) * Math.min(1, dt * 4);
        terU.uOn.value[i] = state.on[i];
      }
      if (state.cur) terU.uCur.value.set(state.cur.lon, state.cur.lat, Math.min(1, (terU.uCur.value.z || 0) + dt * 3), 0);
      else terU.uCur.value.z = Math.max(0, terU.uCur.value.z - dt * 3);
    },
    /** where a ray from the camera meets the ground: lon, lat, height (km), or null */
    pick(ray) {
      const inv = group.matrixWorld.clone().invert(), o = ray.origin.clone().applyMatrix4(inv), d = ray.direction.clone().transformDirection(inv);
      let t = 0;
      for (let i = 0; i < 200; i++) {
        const p = o.clone().addScaledVector(d, t), r = p.length(), lat = Math.asin(p.y / r) / D2R, lon = Math.atan2(p.x, p.z) / D2R;
        if (lon < LON0 || lon > LON1 || lat < LAT0 || lat > LAT1) { if (t > 3000) return null; }
        const hgt = r - R - heightAt(lon, lat);
        if (hgt < .05) return { lon, lat, h: heightAt(lon, lat) };
        t += Math.max(.2, hgt * .6);
        if (t > 3000) return null;
      }
      return null;
    },
  };
}
