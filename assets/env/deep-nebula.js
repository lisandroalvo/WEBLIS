// The nebula broadcast observatory (Channel). The Cosmic Cliffs of the Carina Nebula, as the James Webb Space Telescope
// saw them (NASA, ESA, CSA, STScI), given depth: the image is laid on a relief built from an estimate of its depth, with
// layers of gas drifting in front at their own pace and its stars set out in the space between. In the foreground a
// small observatory turns, and projects three screens: the three videos on the channel.
import * as THREE from 'three';
import { NOISE, galToWorld } from './deep.js?v=339';
import { createObservatory } from './deep-observatory.js?v=339';

const DIR = new URL('./deep/', import.meta.url).href;
export const N0 = new THREE.Vector3(-900000, 140000, 2600000);
export const VIDEOS = ['Brt41HgtBGI', '_WgMz5M90Ow', 'l3ZJYI_Pzn4'];
const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(9157);

const REL_VS = `
uniform sampler2D tDepth; uniform float uRelief; uniform vec3 uPtr; uniform float uT;
varying vec2 vUv; varying float vD; varying vec3 vW; varying float vFar;
void main(){
  vUv = uv;
  vFar = smoothstep(11000., 21000., length(cameraPosition - modelMatrix[3].xyz));   // 0 at rest, 1 from far off in a flight
  float d = texture2D(tDepth, uv).r;
  vD = d;
  vec3 p = position; p.z += (d - .35) * uRelief;
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const REL_FS = `
precision highp float;
uniform sampler2D tNeb; uniform float uGain, uT; uniform vec3 uPtr; uniform vec2 uRes; uniform vec4 uSpill;
varying vec2 vUv; varying float vD; varying vec3 vW; varying float vFar;
${NOISE}
void main(){
  vec2 uv = vUv;
  // the gas glows gently from within, the edge of the cliffs a little more
  float fl = nz(uv * 3. + vec2(uT * .004, -uT * .003)).a;
  vec3 c = texture2D(tNeb, uv).rgb;
  c = pow(c, vec3(1.7)) * (1.1 + .4 * (fl - .5));
  c = mix(vec3(dot(c, vec3(.3, .55, .15))), c, .8);
  // the pointer warms the gas under it
  vec2 s = gl_FragCoord.xy / uRes * 2. - 1.; vec2 dd = s - uPtr.xy; dd.x *= uRes.x / uRes.y;
  c *= 1. + uPtr.z * .7 * exp(-dot(dd, dd) * 7.);
  // the screen in focus throws its light back onto the gas round it: cool, soft, wide
  vec2 ds = s - uSpill.xy; ds.x *= uRes.x / uRes.y;
  c += c * vec3(.5, .75, 1.3) * uSpill.z * 1.1 * exp(-dot(ds, ds) * 3.5) + vec3(.02, .035, .07) * uSpill.z * exp(-dot(ds, ds) * 9.);
  // edges of the picture fade into the real sky; seen from far off in a flight, over a wider and ragged margin, so the
  // picture reads as a cloud and not as a rectangle (at rest the margin is as it always was)
  vec2 ew = vec2(.08, .1) + vec2(.24, .26) * vFar * (.55 + .9 * nz(uv * 2.1 + 3.7).a);
  float e = smoothstep(0., ew.x, uv.x) * smoothstep(1., 1. - ew.x, uv.x) * smoothstep(0., ew.y, uv.y) * smoothstep(1., 1. - ew.y, uv.y);
  gl_FragColor = vec4(c * uGain * e, e);
}`;
const GAS_FS = `
precision highp float;
uniform sampler2D tNeb, tDepth; uniform float uGain, uT, uSeed, uLo, uHi; uniform vec3 uPtr; uniform vec2 uRes;
varying vec2 vUv; varying float vFar;
${NOISE}
void main(){
  vec2 uv = vUv;
  float d = texture2D(tDepth, uv).r;
  float n = nz(uv * 1.7 + uSeed + vec2(uT * .006, uT * .002)).a, n2 = nz(uv * 4.3 - uSeed + vec2(-uT * .009, uT * .004)).a;
  float sheet = smoothstep(.42, .78, n * .7 + n2 * .45) * smoothstep(uLo, uHi, d);
  vec3 c = texture2D(tNeb, uv + (n2 - .5) * .02, 2.).rgb; c = pow(c, vec3(1.7)) * 1.1 + vec3(.01, .015, .03);
  vec2 s = gl_FragCoord.xy / uRes * 2. - 1.; vec2 dd = s - uPtr.xy; dd.x *= uRes.x / uRes.y;
  float r2 = dot(dd, dd);
  sheet *= 1. - uPtr.z * .7 * exp(-r2 * 30.);           // the pointer clears a hole in the nearest gas
  sheet += uPtr.z * .25 * exp(-(sqrt(r2) - .18) * (sqrt(r2) - .18) * 400.) * n;
  vec2 ew = vec2(.1, .12) + vec2(.24, .26) * vFar * (.55 + .9 * n);
  float e = smoothstep(0., ew.x, uv.x) * smoothstep(1., 1. - ew.x, uv.x) * smoothstep(0., ew.y, uv.y) * smoothstep(1., 1. - ew.y, uv.y);
  gl_FragColor = vec4(c * sheet * uGain * e, 1.);
}`;
const STAR_VS = `
attribute vec4 aC; attribute float aS; uniform float uPx, uT; uniform vec3 uPtr; varying vec3 vC; varying float vK;
void main(){
  vec4 c = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.);
  vec2 s = c.xy / c.w, dd = s - uPtr.xy; float near = uPtr.z * exp(-dot(dd, dd) * 30.);
  gl_Position = c;
  vC = aC.rgb; vK = aC.w * (1. + .15 * sin(uT * (1.3 + aS) + aS * 40.)) * (1. + near * 1.5);
  gl_PointSize = uPx * (6. + 60. * aC.w * aC.w) * (1. + near * .4);
}`;
// six long spikes and two short: the look of a star in a Webb image
const STAR_FS = `
precision highp float; varying vec3 vC; varying float vK;
void main(){
  vec2 q = (gl_PointCoord - .5) * 2.; float r = length(q);
  float a = atan(q.y, q.x);
  float core = exp(-r * r * 220.) * 3. + exp(-r * 22.) * .5;
  float sp = 0.;
  for (int i = 0; i < 3; i++) { float t = a - float(i) * 1.0471976 - 1.5707963; float w = abs(sin(t)) * r; sp += exp(-w * w * 9000.) * exp(-r * 3.2); }
  { float w = abs(cos(a)) * r; sp += exp(-w * w * 12000.) * exp(-r * 9.) * .5; }
  float halo = exp(-r * 6.) * .12;
  gl_FragColor = vec4(vC * vK * (core + sp * .9 + halo) * smoothstep(1., .85, r), 1.);
}`;
const SCR_VS = `varying vec2 vUv; varying vec3 vN, vV; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.); vN = normalize(mat3(modelMatrix) * normal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const SCR_FS = `
precision highp float;
uniform sampler2D tThumb; uniform float uOn, uHov, uT, uSeed;
varying vec2 vUv; varying vec3 vN, vV;
${NOISE}
void main(){
  vec2 uv = vUv;
  // a hard-light projection: a fine raster, a slow scan line, the edges catching more light than the middle
  vec3 c = texture2D(tThumb, uv).rgb;
  c = c * c;
  float line = 1.;
  float sy = fract(uv.y - uT * .07 - uSeed) - .5; float scan = exp(-sy * sy * 900.) * .25;
  vec2 b = min(uv, 1. - uv); float edge = min(b.x * 1.6, b.y);
  float frame = exp(-edge * 160.) * (.15 + .5 * uHov);
  float flick = .96 + .04 * nz(vec2(uT * .9 + uSeed, uSeed)).a;
  float k = (.5 + .5 * uOn) * (.75 + .35 * uHov) * flick;
  vec3 col = c * line * k * .8 + vec3(.55, .78, 1.) * (scan * (.4 + uHov) + frame) * .6;
  gl_FragColor = vec4(col, 1.);
}`;
const BEAM_VS = `attribute float aK; varying float vK; varying vec3 vW; void main(){ vK = aK; vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const BEAM_FS = `
precision highp float; varying float vK; varying vec3 vW; uniform float uOn, uT, uSeed;
${NOISE}
void main(){
  float n = nz(vW.xy * .004 + vec2(uT * .02, uSeed)).a;
  float kk = clamp(vK, 0., 1.), k = kk * kk * (.4 + .9 * n);
  gl_FragColor = vec4(vec3(.5, .72, 1.) * k * (.05 + .22 * uOn), 1.);
}`;

export async function createNebula(S) {
  const group = new THREE.Group();
  const [tNeb, tDepth, starBuf, ...thumbs] = await Promise.all([
    S.texDecoded(DIR + (S.narrow ? 'nebula.webp' : 'nebula.webp') + '?v=200', true),
    S.texDecoded(DIR + 'nebula-depth.webp?v=200', false),
    S.fetchBin(DIR + 'nebula-stars.bin?v=200'),
    ...VIDEOS.map((id) => S.texDecoded(DIR + `yt-${id}.webp?v=200`, true)),
  ]);
  for (const t of [tNeb, tDepth, ...thumbs]) { t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; t.needsUpdate = true; }

  // the view: toward Carina in the real sky, so the galaxy behind the cliffs is the one that is really there
  const f = galToWorld(287.6, -.6).normalize(), upW = new THREE.Vector3(0, 1, 0);
  const basis = { f, r: new THREE.Vector3().crossVectors(f, upW).normalize(), u: new THREE.Vector3() };
  basis.u.crossVectors(basis.r, f).normalize();
  const M = new THREE.Matrix4().makeBasis(basis.r, basis.u, basis.f.clone().negate());
  const q = new THREE.Quaternion().setFromRotationMatrix(M);       // local +z faces the camera
  const at = (x, y, d) => N0.clone().addScaledVector(basis.r, x).addScaledVector(basis.u, y).addScaledVector(basis.f, d);

  /* the cliffs: the image on a relief, far away */
  const D = 9000, RW = 14500, RH = RW * 1186 / 2048;
  const relU = { tNoise: { value: S.noise }, tNeb: { value: tNeb }, tDepth: { value: tDepth }, uRelief: { value: 2600 }, uGain: { value: 1 }, uT: { value: 0 }, uPtr: { value: new THREE.Vector3() }, uRes: { value: new THREE.Vector2(1, 1) }, uSpill: { value: new THREE.Vector4() } };
  const relief = new THREE.Mesh(new THREE.PlaneGeometry(RW, RH, S.narrow ? 160 : 320, S.narrow ? 92 : 186), new THREE.ShaderMaterial({ vertexShader: REL_VS, fragmentShader: REL_FS, uniforms: relU, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  relief.position.copy(at(-600, 900, D)); relief.quaternion.copy(q); relief.frustumCulled = false; relief.renderOrder = 1; group.add(relief);

  /* gas in front: three sheets at their own depths, drifting and parting round the pointer */
  const PLAIN_VS = `uniform float uD; varying vec2 vUv; varying float vFar; void main(){ vUv = uv; vFar = smoothstep(1.22, 2.3, length(cameraPosition - modelMatrix[3].xyz) / uD); gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`;
  const sheets = [[6400, .55, .3, .7, .22], [4200, .4, .45, .85, .28], [2600, .28, .55, 1., .3]].map(([d, sc, lo, hi, g], i) => {
    const U = { tNoise: { value: S.noise }, tNeb: { value: tNeb }, tDepth: { value: tDepth }, uGain: { value: g }, uT: { value: 0 }, uSeed: { value: i * 3.7 }, uD: { value: d }, uLo: { value: lo }, uHi: { value: hi }, uPtr: { value: new THREE.Vector3() }, uRes: relU.uRes };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(RW * d / D * 1.05, RH * d / D * 1.05), new THREE.ShaderMaterial({ vertexShader: PLAIN_VS, fragmentShader: GAS_FS, uniforms: U, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    m.position.copy(at(-600 * d / D, 900 * d / D, d)); m.quaternion.copy(q); m.frustumCulled = false; m.renderOrder = 2 + i; group.add(m);
    return U;
  });

  /* the stars of the image, set out in depth in front of the cliffs */
  const dv = new DataView(starBuf), NS = starBuf.byteLength / 8, sp = new Float32Array(NS * 3), sc = new Float32Array(NS * 4), ss = new Float32Array(NS);
  for (let i = 0; i < NS; i++) {
    const u = dv.getUint16(i * 8, true) / 65535, v = dv.getUint16(i * 8 + 2, true) / 65535, mag = dv.getUint8(i * 8 + 7) / 255;
    const d = 2400 + rnd() * 6000, k = d / D;
    const p = at((-600 + (u - .5) * RW) * k, (900 + (.5 - v) * RH) * k, d);
    sp.set([p.x, p.y, p.z], i * 3);
    sc.set([dv.getUint8(i * 8 + 4) / 255, dv.getUint8(i * 8 + 5) / 255, dv.getUint8(i * 8 + 6) / 255, .1 + Math.pow(mag, 2.2) * 1.4], i * 4); ss[i] = rnd();
  }
  const stg = new THREE.BufferGeometry(); stg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); stg.setAttribute('aC', new THREE.BufferAttribute(sc, 4)); stg.setAttribute('aS', new THREE.BufferAttribute(ss, 1));
  const starU = { uPx: { value: 1 }, uT: { value: 0 }, uPtr: { value: new THREE.Vector3() } };
  const stars = new THREE.Points(stg, new THREE.ShaderMaterial({ vertexShader: STAR_VS, fragmentShader: STAR_FS, uniforms: starU, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
  stars.frustumCulled = false; stars.renderOrder = 6; group.add(stars);

  /* the observatory (deep-observatory.js): its turrets aim at the screens */
  const O = createObservatory(S, { nebulaTex: tNeb }), obs = O.obs;
  const aimV = new THREE.Vector3();
  const key = new THREE.DirectionalLight(0xffd9b0, 1.5); key.position.copy(basis.u.clone().multiplyScalar(.6).addScaledVector(basis.f, 1).addScaledVector(basis.r, -.3)); group.add(key); group.add(key.target);
  const rim = new THREE.DirectionalLight(0x7fa6ff, 1.2); rim.position.copy(basis.f.clone().multiplyScalar(-1).addScaledVector(basis.u, -.4)); group.add(rim); group.add(rim.target);
  group.add(obs);

  /* three screens and their beams */
  const screens = thumbs.map((t, i) => {
    const U = { tNoise: { value: S.noise }, tThumb: { value: t }, uOn: { value: 0 }, uHov: { value: 0 }, uT: { value: 0 }, uSeed: { value: i * .31 } };
    const m = new THREE.Mesh(new THREE.PlaneGeometry(16, 9), new THREE.ShaderMaterial({ vertexShader: SCR_VS, fragmentShader: SCR_FS, uniforms: U, side: THREE.DoubleSide }));
    m.renderOrder = 8; group.add(m);
    const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(5 * 3), 3)); bg.setAttribute('aK', new THREE.BufferAttribute(new Float32Array([1, .0, .0, .0, .0]), 1));
    bg.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 1]);
    const BU = { tNoise: { value: S.noise }, uOn: { value: 0 }, uT: { value: 0 }, uSeed: { value: i * 1.7 } };
    const beam = new THREE.Mesh(bg, new THREE.ShaderMaterial({ vertexShader: BEAM_VS, fragmentShader: BEAM_FS, uniforms: BU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    beam.frustumCulled = false; beam.renderOrder = 7; group.add(beam);
    return { mesh: m, U, beam, BU, w: new THREE.Vector3(), on: 0, hov: 0 };
  });

  const lay = { key: '' };
  function layout(ctx) {
    const key = `${ctx.W}x${ctx.H}`; if (lay.key === key) return lay; lay.key = key;
    const { W, H } = ctx, portrait = W / H < .9;
    const projH = (H / 2) / Math.tan(ctx.fov * Math.PI / 360);
    const panelR = portrait ? 0 : Math.min(Math.max(.071 * W, 22), 120) + Math.min(.32 * W, 460);
    const place = (px, py, d) => { const x = (px - W / 2) / projH * d, y = -(py - H / 2) / projH * d; return at(x, y, d); };
    // the observatory low in the free area, the screens fanned above it
    const ox = portrait ? W * .8 : panelR + (W - panelR) * .8, oy = portrait ? H * .43 : H * .74;
    obs.position.copy(place(ox, oy, portrait ? 900 : 470));
    obs.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.05, .35, .2)));
    const spots = portrait ? [[.3, .15, W * .42], [.72, .21, W * .42], [.42, .32, W * .44]] : [[.2, .2, 280], [.64, .13, 280], [.44, .5, 280]];
    screens.forEach((s, i) => {
      const [fx, fy, wpx] = spots[i], d = 900 + i * 40;
      const px = portrait ? fx * W : panelR + fx * (W - panelR), py = fy * H;
      s.w.copy(place(px, py, d));
      const sw = wpx / projH * d / 16;
      s.mesh.position.copy(s.w); s.mesh.scale.setScalar(sw);
      // turned a little toward the observatory, as a projection would be
      const yaw = (fx - .86) * -.4;
      s.mesh.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, 0)));
      s.size = sw;
    });
    return lay;
  }
  const corners = [[-8, -4.5], [8, -4.5], [8, 4.5], [-8, 4.5]], tmp = new THREE.Vector3();
  function beams() {
    obs.updateMatrixWorld(true);
    screens.forEach((s, i) => {
      const p = s.beam.geometry.attributes.position;
      O.emitter(i, tmp); p.setXYZ(0, tmp.x, tmp.y, tmp.z);
      s.mesh.updateMatrixWorld(true);
      corners.forEach(([x, y], k) => { tmp.set(x, y, 0).applyMatrix4(s.mesh.matrixWorld); p.setXYZ(k + 1, tmp.x, tmp.y, tmp.z); });
      p.needsUpdate = true;
    });
  }

  const state = { hov: -1, sel: -1 };
  return {
    group, N0, basis, screens, state, layout,
    pose(u, ctx, out, view) {
      layout(ctx);
      out.pos.copy(N0).addScaledVector(basis.f, (u - .5) * 260).addScaledVector(basis.r, ctx.look2.x * 40 + (u - .5) * 60).addScaledVector(basis.u, ctx.look2.y * 26);
      out.tgt.copy(out.pos).addScaledVector(basis.f, 1000).addScaledVector(basis.r, ctx.look2.x * 14).addScaledVector(basis.u, ctx.look2.y * 10);
      view.fov = 40; view.near = 2; view.far = 4e6; view.dof = 0; view.exposure = .95; view.sat = 0; view.bloom = .06; view.bloomT = 1.2;
      return out;
    },
    hover(i) { state.hov = i; },
    update(dt, t, st) {
      S.skyU.uGain.value = .4; S.skyU.uSat.value = .5; S.skyU.uBlur.value = 1.5; S.skyU.uRes.value = .5; S.skyU.uTint.value.setRGB(.9, .95, 1.1); S.starU.uGain.value = .9;
      relU.uT.value = starU.uT.value = t; for (const U of sheets) U.uT.value = t;
      starU.uPx.value = st.px || 1;
      S.renderer.getDrawingBufferSize(relU.uRes.value);
      const ptr = st.pointer;
      for (const v of [relU.uPtr.value, starU.uPtr.value, ...sheets.map((U) => U.uPtr.value)]) if (ptr) v.set(ptr.x, ptr.y, ptr.k ?? 1); else v.z = 0;
      screens.forEach((s, i) => {
        const want = state.hov < 0 ? .55 : state.hov === i ? 1 : .3;
        s.on += (want - s.on) * Math.min(1, dt * 5); s.hov += ((state.hov === i ? 1 : 0) - s.hov) * Math.min(1, dt * 6);
        s.U.uOn.value = s.on; s.U.uHov.value = s.hov; s.U.uT.value = t; s.BU.uOn.value = s.on; s.BU.uT.value = t;
      });
      { // the light of the screen in focus, on the nebula behind it
        const h = Math.max(...screens.map((s) => s.hov)), i = screens.findIndex((s) => s.hov === h);
        if (i >= 0 && h > .01) { const p = screens[i].w.clone().project(st.camera); relU.uSpill.value.set(p.x, p.y, h, 0); } else relU.uSpill.value.z = 0;
      }
      // where the pointer is, out in the nebula: the station's dish turns to follow it
      let aimAt = null;
      if (ptr) { aimV.set(ptr.x, ptr.y, .5).unproject(st.camera).sub(st.camera.position).normalize(); aimAt = st.camera.position.clone().addScaledVector(aimV, 900); }
      O.update(dt, t, { targets: screens.map((s) => s.w), hov: state.hov, on: screens.map((s) => s.on), aim: aimAt, camera: st.camera, ptr, reduced: st.reduced });
      beams();
    },
  };
}
