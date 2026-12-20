// Low lunar orbit (Education). A flight 20-odd km above the southern shore of Mare Imbrium, over terrain built from
// LRO's laser altimetry (LOLA, NASA SVS CGI Moon Kit) and coloured from its camera (LROC): Copernicus, Eratosthenes,
// the Apennine mountains and Archimedes, one for each course, in the order they were taken. The sun stands seven
// degrees above the horizon, so every crater rim and mountain throws a long shadow, raymarched over the real heights.
import * as THREE from 'three';
import { NOISE } from './deep.js?v=337';

const DIR = new URL('./deep/', import.meta.url).href;
export const MOON_R = 1737.4;
const EXAG = 2.4;                                                 // relief exaggerated, as in most orbital imagery renders                                       // km: the Moon's units are kilometres
export const M0 = new THREE.Vector3(260000, -60000, 1500000);      // the Moon's centre, out past the galaxy view
const D2R = Math.PI / 180;
// the landmarks, west to east: lon, lat (deg), the ring's radius (km)
const panelRight = (W) => Math.min(Math.max(.071 * W, 22), 120) + Math.min(.32 * W, 460);
export const MARKS = [[-20.08, 9.62, 50], [-11.32, 14.47, 31], [-3.6, 19.6, 48], [-4.0, 29.7, 44]];

// Simple craters below the altimeter's resolution, procedural and labelled as such in the credits: bowls with raised
// rims, their ejecta and the shadow each rim throws into its own floor under the low sun. They sit on a fixed tangent
// plane at the region's centre (km), so the same craters are drawn by the globe far away and by the terrain up close.
const CRATERS = `
uniform vec3 uE0, uN0, uC0;
vec4 h44(vec2 p){ vec4 p4 = fract(vec4(p.xyxy) * vec4(.1031, .1030, .0973, .1099)); p4 += dot(p4, p4.wzxy + 33.33); return fract((p4.xxyz + p4.yzzw) * p4.zywx); }
void craterLayer(vec2 km, float cell, float dens, vec2 sd, float tanE, float amt, inout vec4 acc){
  if (amt <= .001) return;
  vec2 id = floor(km / cell);
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 c = id + vec2(float(i), float(j)); vec4 r = h44(c + cell * 17.31);
    if (r.w > dens) continue;
    float R = cell * (.14 + .36 * r.z * r.z);
    vec2 ctr = (c + .5 + (r.xy - .5) * .9) * cell;
    vec2 q = (km - ctr) / R; float q2 = dot(q, q);
    if (q2 > 7.) continue;
    float rr = sqrt(q2), fresh = fract(r.w * 13.7 + r.z * 5.3), f3 = fresh * fresh * fresh, D = .06 + .46 * f3, Hr = (.12 + .1 * fresh) * D;  // most are worn shallow, a few are fresh and deep
    float dh = rr < 1. ? 2. * D * rr : -3. * Hr / (q2 * q2) * smoothstep(2.65, 1.8, rr);
    acc.xy += (rr > 1e-4 ? q / rr : vec2(0.)) * dh * amt;
    if (rr < 1.) {
      float qs = dot(q, sd), t = -qs + sqrt(max(qs * qs - q2 + 1., 0.));
      acc.z = min(acc.z, 1. - amt * (1. - smoothstep(-.04, .04, t * tanE - D * (1. - q2))));
    }
    acc.w += amt * f3 * fresh * (exp(-pow((rr - 1.) / .22, 2.)) * .7 + (rr > 1. ? exp(-(rr - 1.) * 1.6) * .35 : .12));
  }
}
// all the populations, fading each in as it grows larger than a few pixels: the slope in the plane, the light, the brightness
vec4 craters(vec3 d, float R, vec3 sl, float pix, float highland, float q){
  vec2 km = vec2(dot(d, uE0), dot(d, uN0)) * R;
  float valid = smoothstep(.55, .8, dot(d, uC0));
  vec2 s2 = vec2(dot(sl, uE0), dot(sl, uN0)); float hl = max(length(s2), 1e-3);
  vec2 sd = s2 / hl; float tanE = dot(sl, d) / hl;
  vec4 acc = vec4(0., 0., 1., 0.);
  float dm = mix(.55, 1.6, highland);
  for (int k = 0; k < 5; k++) {
    if (float(k) > 1. + 2. * q) break;
    // a production function of sorts: each population three times smaller and several times more numerous
    float cell = k == 0 ? 7. : k == 1 ? 2.6 : k == 2 ? 1. : k == 3 ? .38 : .15;
    float dens = (k == 0 ? .05 : k == 1 ? .1 : k == 2 ? .17 : k == 3 ? .24 : .3) * dm;
    craterLayer(km + float(k) * 113.7, cell, dens, sd, tanE, valid * smoothstep(3., 9., cell / pix), acc);
  }
  return acc;
}
`;
const TER_VS = `
attribute vec2 aLL; uniform sampler2D tH; uniform vec4 uBox; uniform float uR;
varying vec2 vT; varying vec3 vW; varying vec3 vL;
vec3 dirOf(vec2 ll){ return vec3(cos(ll.y) * sin(ll.x), sin(ll.y), cos(ll.y) * cos(ll.x)); }
void main(){
  vT = vec2((aLL.x - uBox.x) / (uBox.y - uBox.x), (aLL.y - uBox.z) / (uBox.w - uBox.z));
  vec2 ed = min(vT, 1. - vT);
  float h = texture2D(tH, vT).r * smoothstep(0., .07, ed.x) * smoothstep(0., .07, ed.y);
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
uniform float uAlt;
${NOISE}
${CRATERS}
float H(vec2 t){ return texture2D(tH, t).r; }
// the heights for the shadows, as a smooth cubic B-spline (four bilinear taps): a texel here is ~1.8 km, and with the
// sun 7 degrees up the bilinear surface's facets cast straight-edged black shadows the size of a hill
float Hs(vec2 t){
  vec2 p = t * uTex - .5, i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (-f3 + 3. * f2 - 3. * f + 1.) / 6., w1 = (3. * f3 - 6. * f2 + 4.) / 6., w2 = (-3. * f3 + 3. * f2 + 3. * f + 1.) / 6., w3 = f3 / 6.;
  vec2 g0 = w0 + w1, g1 = w2 + w3, c0 = (i - .5 + w1 / g0) / uTex, c1 = (i + 1.5 + w3 / g1) / uTex;
  return g0.y * (g0.x * H(c0) + g1.x * H(vec2(c1.x, c0.y))) + g1.y * (g0.x * H(vec2(c0.x, c1.y)) + g1.x * H(c1));
}
void main(){
  float lat = mix(uBox.z, uBox.w, vT.y) * ${D2R}, lon = mix(uBox.x, uBox.y, vT.x) * ${D2R};
  vec3 up = vL, east = normalize(vec3(cos(lon), 0., -sin(lon))), north = cross(up, east);
  // km per texel, east and north
  float kx = (uBox.y - uBox.x) * ${D2R} * uR * cos(lat) / uTex.x, ky = (uBox.w - uBox.z) * ${D2R} * uR / uTex.y;
  vec2 e = 1. / uTex;
  float h = H(vT), hx = (H(vT + vec2(e.x, 0.)) - H(vT - vec2(e.x, 0.))) / (2. * kx), hy = (H(vT + vec2(0., e.y)) - H(vT - vec2(0., e.y))) / (2. * ky);
  // small craters and regolith texture below the altimeter's resolution
  vec2 km = vec2(dot(up, uE0), dot(up, uN0)) * uR;
  float pix = max(length(fwidth(vW)), 1e-4);
  // hummocky ground below the altimeter's resolution: three octaves of baked fbm, as slopes
  float cx = 0., cy = 0.;
  for (int k = 0; k < 3; k++) {
    float fq = k == 0 ? .05 : k == 1 ? .17 : .6, amp = k == 0 ? .45 : k == 1 ? .12 : .035, e = .0015;
    vec2 p = km * fq + float(k) * 7.3;
    float a = nz(p).a, bx = nz(p + vec2(e, 0.)).a, by = nz(p + vec2(0., e)).a;
    cx += (bx - a) / (e / fq) * amp; cy += (by - a) / (e / fq) * amp;
  }
  float rough = nz(km * .08).a + nz(km * .31).a * .5;
  float alb0 = texture2D(tAlb, vT).r;
  vec3 sl = normalize(uSunL);
  vec4 cr = craters(up, uR, sl, pix, smoothstep(.36, .56, alb0), uQ);
  vec3 g3 = cr.x * uE0 + cr.y * uN0; g3 -= up * dot(g3, up);
  vec3 n = normalize(up - east * (hx + cx * uDet) - north * (hy + cy * uDet) - g3);
  // long shadows: march toward the sun over the real heights
  float se = dot(sl, up);
  vec2 sdir = normalize(vec2(dot(sl, east) / kx, dot(sl, north) / ky));
  float tanE = se / max(length(vec2(dot(sl, east), dot(sl, north))), 1e-3);
  float vis = 1.;
  float stepKm = .7;
  float dist = 0., hs = Hs(vT);
  for (int i = 0; i < 40; i++) {
    if (float(i) >= 18. + 22. * uQ) break;
    float s = stepKm * (1. + float(i) * .22); dist += s;
    vec2 tq = vT + normalize(sdir * vec2(kx, ky)) * dist * vec2(1. / (kx * uTex.x), 1. / (ky * uTex.y));
    float rayH = hs + dist * tanE - dist * dist / (2. * uR);
    float d = rayH - (i < 10 ? Hs(tq) : H(tq));          // smooth where the facets would show; far off, one tap is enough
    vis = min(vis, clamp(d / (dist * .035) + .5, 0., 1.));
    if (vis <= 0.) break;
  }
  float mu0 = max(dot(n, sl), 0.);
  vec3 V = normalize(cameraPosition - vW);
  float mu = max(dot(n, V), 0.);
  // the Moon's surface: between Lambert and Lommel-Seeliger, a touch of the opposition surge
  float lom = mu0 / (mu0 + mu + 1e-3);
  float shade = mu0 * (.75 + .5 * lom) * vis * cr.z;
  float alb = alb0;
  alb = (.018 + .2 * pow(smoothstep(.26, .66, alb), 1.4)) * (.85 + .3 * rough);
  vec3 col = vec3(alb) * vec3(1., .97, .93) * (1. + .55 * cr.w);
  vec3 c = col * shade * 4.2 + col * (.06 + .05 * max(dot(n, -sl), 0.));               // earthshine and scattered light: barely there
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
    // and a lamp from the orbiter, low and turning, that rakes the ground under it and finds the relief in the shadows
    vec3 Lc = normalize(up * .32 + east * cos(uT * .35) + north * sin(uT * .35));
    c += col * vec3(.9, .95, 1.05) * max(dot(n, Lc), 0.) * exp(-r * r / 26.) * uCur.z * 3.2;
  }
  // depth: ground far beyond the camera's own height loses a little contrast, so the ranges stand one behind another
  float far = max(length(cameraPosition - vW) - uAlt * 1.3, 0.);
  c *= 1. - (1. - exp(-far / 700.)) * .3;
  gl_FragColor = vec4(c, 1.);
}`;
const GLOBE_VS = `varying vec3 vL, vW; void main(){ vL = normalize(position); vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
// the whole Moon: albedo and slopes from the same LRO data as the terrain (baked at the same relief), cast shadows over
// the global heights, and the same craters below them, so from afar to close by it is one surface
const GLOBE_FS = `
precision highp float; varying vec3 vL, vW; uniform sampler2D tG, tGH; uniform vec3 uSunL; uniform vec4 uBox; uniform float uR, uQ, uGW; uniform vec2 uGT;
${CRATERS}
float HG(vec2 uv){ return mix(-25., 27., texture2D(tGH, uv).r); }
// for the shadows, the same heights as a smooth cubic B-spline: they come in 8-bit steps of ~200 m, and under a sun
// 7 degrees up each step's edge would throw a hard terrace of shadow
float HGs(vec2 t){
  vec2 p = t * uGT - .5, i = floor(p), f = p - i, f2 = f * f, f3 = f2 * f;
  vec2 w0 = (-f3 + 3. * f2 - 3. * f + 1.) / 6., w1 = (3. * f3 - 6. * f2 + 4.) / 6., w2 = (-3. * f3 + 3. * f2 + 3. * f + 1.) / 6., w3 = f3 / 6.;
  vec2 g0 = w0 + w1, g1 = w2 + w3, c0 = (i - .5 + w1 / g0) / uGT, c1 = (i + 1.5 + w3 / g1) / uGT;
  return g0.y * (g0.x * HG(c0) + g1.x * HG(vec2(c1.x, c0.y))) + g1.y * (g0.x * HG(vec2(c0.x, c1.y)) + g1.x * HG(c1));
}
void main(){
  vec3 d = normalize(vL);
  float lat = asin(d.y), lon = atan(d.x, d.z);
  vec2 uv = vec2(lon / 6.2831853 + .5, lat / 3.1415927 + .5);
  float lonD = lon / ${D2R}, latD = lat / ${D2R};
  if (lonD > uBox.x + .05 && lonD < uBox.y - .05 && latD > uBox.z + .05 && latD < uBox.w - .05) discard;
  vec3 g = texture2D(tG, uv).rgb; vec2 sl2 = (g.gb - .5) * 3.;
  vec3 east = normalize(vec3(cos(lon), 0., -sin(lon))), north = cross(d, east);
  vec3 sl = normalize(uSunL);
  float pix = max(length(fwidth(vW)), 1e-3);
  vec4 cr = craters(d, uR, sl, pix, smoothstep(.36, .56, g.r), uQ);
  vec3 g3 = cr.x * uE0 + cr.y * uN0; g3 -= d * dot(g3, d);
  vec3 n = normalize(d - east * sl2.x - north * sl2.y - g3);
  // shadows over the global heights: a coarse march toward the sun
  float se = dot(sl, d), sh = length(vec2(dot(sl, east), dot(sl, north)));
  float vis = 1.;
  if (se > -.05 && se < .6) {
    vec2 sd = normalize(vec2(dot(sl, east), dot(sl, north))), tanE = vec2(se / max(sh, 1e-3));
    float h0 = HGs(uv), dist = 0., cl = max(cos(lat), .05);
    for (int i = 0; i < 22; i++) {
      dist += 1.6 * (1. + float(i) * .3);
      vec2 tq = uv + vec2(sd.x / (6.2831853 * uR * cl), sd.y / (3.1415927 * uR)) * dist;
      float dd = h0 + dist * tanE.x - dist * dist / (2. * uR) - HGs(tq);
      vis = min(vis, clamp(dd / (dist * .035) + .5, 0., 1.));
    }
  }
  float mu0 = max(dot(n, sl), 0.), mu = max(dot(n, normalize(cameraPosition - vW)), .05), lom = mu0 / (mu0 + mu);
  float alb = (.018 + .2 * pow(smoothstep(.26, .66, g.r), 1.4)) * (1. + .55 * cr.w);
  vec3 col = vec3(alb) * vec3(1., .97, .93);
  gl_FragColor = vec4(col * mu0 * (.75 + .5 * lom) * 4.2 * vis * cr.z + col * (.06 + .05 * max(dot(n, -sl), 0.)), 1.);
}`;

export async function createOrbit(S) {
  const group = new THREE.Group();
  const R = MOON_R;
  const [buf, tAlb, tGA, tGH] = await Promise.all([S.fetchBin(DIR + 'moon-h.bin?v=200'), S.texDecoded(DIR + 'moon-albedo.webp?v=200', false), S.texDecoded(DIR + 'moon-2k.webp?v=260', false), S.texDecoded(DIR + 'moon-hg.webp?v=260', false)]);
  for (const t of [tGA, tGH]) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true; }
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
  const terU = { tNoise: { value: S.noise }, tH: { value: tH }, tAlb: { value: tAlb }, uBox: { value: new THREE.Vector4(LON0, LON1, LAT0, LAT1) }, uTex: { value: new THREE.Vector2(TW, TH) }, uR: { value: R }, uT: { value: 0 }, uQ: { value: S.narrow ? 0 : 1 }, uSunL: { value: sunL }, uMarks: { value: marks }, uDet: { value: 1 }, uOn: { value: [0, 0, 0, 0] }, uCur: { value: new THREE.Vector4() }, uAlt: { value: 50 }, uE0: { value: new THREE.Vector3() }, uN0: { value: new THREE.Vector3() }, uC0: { value: new THREE.Vector3() } };
  const terrain = new THREE.Mesh(tg, new THREE.ShaderMaterial({ vertexShader: TER_VS, fragmentShader: TER_FS, uniforms: terU, extensions: { derivatives: true } }));
  terrain.frustumCulled = false; group.add(terrain);
  const globeU = { tG: { value: tGA }, tGH: { value: tGH }, uSunL: { value: sunL }, uBox: terU.uBox, uR: { value: R }, uQ: terU.uQ, uE0: terU.uE0, uN0: terU.uN0, uC0: terU.uC0, uGT: { value: new THREE.Vector2(tGH.image?.width || 2048, tGH.image?.height || 1024) } };
  const globe = new THREE.Mesh(new THREE.SphereGeometry(R - 2, 256, 128), new THREE.ShaderMaterial({ vertexShader: GLOBE_VS, fragmentShader: GLOBE_FS, uniforms: globeU, extensions: { derivatives: true } }));
  // the sharper map follows once the region is up: the descent starts with the 2k, the 4k takes over when it arrives
  // its upload is a heavy moment, so it waits until no flight is under way (or the Moon is out of sight) and is idle
  if (!S.narrow) S.texDecoded(DIR + 'moon-4k.webp?v=260', false).then((t) => {
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; t.needsUpdate = true;
    const swap = () => {
      if (!globe.parent?.parent) { t.dispose(); return; }                      // the Moon was let go meanwhile
      if ((S.flying && group.visible) || (S.quietNow && !S.quietNow())) { setTimeout(() => requestIdleCallback ? requestIdleCallback(swap, { timeout: 400 }) : swap(), 400); return; }
      try { S.renderer.initTexture(t); } catch { /* later */ }
      const old = globeU.tG.value; globeU.tG.value = t; old.dispose();
    };
    (window.requestIdleCallback || setTimeout)(swap);
  }).catch(() => {});
  group.add(globe);

  /* orient the Moon: the sun 7 degrees above the horizon in the west-south-west of the region, as the flight heads
     north-east, so the shadows fall ahead and to the right */
  const dirOf = (lon, lat) => new THREE.Vector3(Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R), Math.cos(lat * D2R) * Math.cos(lon * D2R));
  const c0 = dirOf(-12, 20), e0 = new THREE.Vector3(Math.cos(-12 * D2R), 0, -Math.sin(-12 * D2R)).normalize(), n0 = new THREE.Vector3().crossVectors(c0, e0);
  terU.uC0.value.copy(c0); terU.uE0.value.copy(e0); terU.uN0.value.copy(n0);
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
      // progress is continuous: the flight slows as it passes each landmark (to 40% speed) but never stops, and its
      // speed is the same on both sides of a landmark, so forward and back feel alike
      const kk = Math.max(0, Math.min(3, u * 3)), i0 = Math.min(2, Math.floor(kk)), x = kk - i0, f = x - .6 * Math.sin(2 * Math.PI * x) / (2 * Math.PI);
      // each leg's own move (bank, dip, climb, turn) fades in and out, so position and orientation join smoothly at a landmark
      const ss = (a) => { const t = Math.max(0, Math.min(1, a)); return t * t * (3 - 2 * t); }, win = ss(f / .22) * ss((1 - f) / .22);
      state.s = [.12, .38, .62, .9][i0] + ([.38, .62, .9, .9][i0] - [.12, .38, .62, .9][i0]) * f;
      const A = MARKS[i0], B = MARKS[i0 + 1];
      const lon = A[0] + (B[0] - A[0]) * f, lat = A[1] + (B[1] - A[1]) * f, rad = A[2] + (B[2] - A[2]) * f;
      const cl = Math.cos(lat * D2R);
      // heading: from this landmark toward the next, on the ground (km east, north)
      // the heading at a landmark is between the leg arriving and the leg leaving; along a leg it turns from one to the next
      const legDir = (j) => { const P = MARKS[j], Q = MARKS[j + 1], e = (Q[0] - P[0]) * cl, n = Q[1] - P[1], l = Math.hypot(e, n); return [e / l, n / l]; };
      const headAt = (j) => { const a = legDir(Math.max(0, Math.min(2, j - 1))), b = legDir(Math.max(0, Math.min(2, j))); const e = a[0] + b[0], n = a[1] + b[1], l = Math.hypot(e, n); return [e / l, n / l]; };
      const h0 = headAt(i0), h1 = headAt(i0 + 1);
      let he = h0[0] + (h1[0] - h0[0]) * f, hn = h0[1] + (h1[1] - h0[1]) * f; const hl = Math.hypot(he, hn); he /= hl; hn /= hl;
      // the camera stands back and above, a little to the left, so the landmark sits in the open part of the frame
      // each leg has its own move: a sweeping pass that banks, a climb over the Apennines, a turn round Archimedes
      const arc = Math.sin(Math.PI * f) * win, back = 1.45 * rad + 22;
      // between landmarks the flight drops low over the ground, then rises to frame the next one:
      // a banking pass over the mare, a dive that climbs over the Apennines, a low turn round Archimedes
      const sideK = i0 === 0 ? .9 * arc : 0, orb = i0 === 2 ? 1.05 * f * ss(f / .3) : 0, bank = i0 === 0 ? .13 * arc : i0 === 1 ? .05 * Math.sin(2 * Math.PI * f) * win : -.08 * arc;
      const altM = i0 === 0 ? 1 - .74 * arc : i0 === 1 ? 1 - (f < .5 ? .7 : .9) * Math.sin(2 * Math.PI * f) * win : 1 - .6 * arc;
      const backM = 1 - .35 * arc;
      const side = (portrait ? 0 : -.3 * back) + sideK * back * (portrait ? .5 : 1), alt = .62 * back * altM;
      let de = -he * back * backM + hn * side, dn = -hn * back * backM - he * side;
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
      terU.uT.value = t; terU.uAlt.value = Math.max(1, st.camera.position.distanceTo(M0) - R);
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
