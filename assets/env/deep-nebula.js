// The nebula broadcast observatory (Channel). The Cosmic Cliffs of the Carina Nebula, as the James Webb Space Telescope
// saw them (NASA, ESA, CSA, STScI), given depth: the image is laid on a relief built from an estimate of its depth, with
// layers of gas drifting in front at their own pace and its stars set out in the space between. In the foreground a
// small observatory turns, and projects three screens: the three videos on the channel.
import * as THREE from 'three';
import { NOISE, galToWorld } from './deep.js?v=239';

const DIR = new URL('./deep/', import.meta.url).href;
export const N0 = new THREE.Vector3(-900000, 140000, 2600000);
export const VIDEOS = ['Brt41HgtBGI', '_WgMz5M90Ow', 'l3ZJYI_Pzn4'];
const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(9157);

const REL_VS = `
uniform sampler2D tDepth; uniform float uRelief; uniform vec3 uPtr; uniform float uT;
varying vec2 vUv; varying float vD; varying vec3 vW;
void main(){
  vUv = uv;
  float d = texture2D(tDepth, uv).r;
  vD = d;
  vec3 p = position; p.z += (d - .35) * uRelief;
  vec4 w = modelMatrix * vec4(p, 1.); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const REL_FS = `
precision highp float;
uniform sampler2D tNeb; uniform float uGain, uT; uniform vec3 uPtr; uniform vec2 uRes;
varying vec2 vUv; varying float vD; varying vec3 vW;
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
  // edges of the picture fade into the real sky
  float e = smoothstep(0., .08, uv.x) * smoothstep(1., .92, uv.x) * smoothstep(0., .1, uv.y) * smoothstep(1., .9, uv.y);
  gl_FragColor = vec4(c * uGain * e, e);
}`;
const GAS_FS = `
precision highp float;
uniform sampler2D tNeb, tDepth; uniform float uGain, uT, uSeed, uLo, uHi; uniform vec3 uPtr; uniform vec2 uRes;
varying vec2 vUv;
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
  float e = smoothstep(0., .1, uv.x) * smoothstep(1., .9, uv.x) * smoothstep(0., .12, uv.y) * smoothstep(1., .88, uv.y);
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
  const relU = { tNoise: { value: S.noise }, tNeb: { value: tNeb }, tDepth: { value: tDepth }, uRelief: { value: 2600 }, uGain: { value: 1 }, uT: { value: 0 }, uPtr: { value: new THREE.Vector3() }, uRes: { value: new THREE.Vector2(1, 1) } };
  const relief = new THREE.Mesh(new THREE.PlaneGeometry(RW, RH, S.narrow ? 160 : 320, S.narrow ? 92 : 186), new THREE.ShaderMaterial({ vertexShader: REL_VS, fragmentShader: REL_FS, uniforms: relU, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }));
  relief.position.copy(at(-600, 900, D)); relief.quaternion.copy(q); relief.frustumCulled = false; relief.renderOrder = 1; group.add(relief);

  /* gas in front: three sheets at their own depths, drifting and parting round the pointer */
  const PLAIN_VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.); }`;
  const sheets = [[6400, .55, .3, .7, .22], [4200, .4, .45, .85, .28], [2600, .28, .55, 1., .3]].map(([d, sc, lo, hi, g], i) => {
    const U = { tNoise: { value: S.noise }, tNeb: { value: tNeb }, tDepth: { value: tDepth }, uGain: { value: g }, uT: { value: 0 }, uSeed: { value: i * 3.7 }, uLo: { value: lo }, uHi: { value: hi }, uPtr: { value: new THREE.Vector3() }, uRes: relU.uRes };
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

  /* the observatory: a turning ring on a hub, its projectors aimed at the screens */
  const obs = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0x8d8a84, metalness: .55, roughness: .42 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x2b2c30, metalness: .7, roughness: .5 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xb48a4a, metalness: .9, roughness: .35 });
  const panelMat = new THREE.MeshStandardMaterial({ color: 0x1a2440, metalness: .3, roughness: .3, emissive: 0x0a1020, emissiveIntensity: .4 });
  const lamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(.8, .92, 1.6) });
  const ring = new THREE.Group();
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(60, 3.2, 20, 160), metal));
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(60, 1.1, 10, 160).translate(0, 0, 4.2), dark));
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(60, 1.1, 10, 160).translate(0, 0, -4.2), dark));
  // modules round the ring, and spokes to the hub
  const boxG = new THREE.BoxGeometry(1, 1, 1);
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, big = i % 3 === 0;
    const m = new THREE.Mesh(boxG, i % 6 === 0 ? gold : big ? metal : dark);
    m.scale.set(big ? 7 : 4, big ? 9 : 5, big ? 12 : 8); m.position.set(Math.cos(a) * 60, Math.sin(a) * 60, 0); m.rotation.z = a; ring.add(m);
    if (i % 2 === 0) { const l = new THREE.Mesh(new THREE.SphereGeometry(.7, 8, 6), lamp); l.position.set(Math.cos(a) * 65.5, Math.sin(a) * 65.5, 0); ring.add(l); }
  }
  for (let i = 0; i < 4; i++) { const a = i / 4 * Math.PI * 2 + .4; const s = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 54, 10), dark); s.position.set(Math.cos(a) * 31, Math.sin(a) * 31, 0); s.rotation.z = a - Math.PI / 2; ring.add(s); }
  obs.add(ring);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 46, 40), metal); hub.rotation.x = Math.PI / 2; obs.add(hub);
  for (const z of [-23, 23]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(10.5, 10.5, 2.4, 40), dark); c.rotation.x = Math.PI / 2; c.position.z = z; obs.add(c); }
  // solar wings
  for (const sgn of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, 60, 8), dark); arm.rotation.z = Math.PI / 2; arm.position.set(0, 0, sgn * 30); arm.position.x = 0; obs.add(arm);
    for (let k = 0; k < 2; k++) { const p = new THREE.Mesh(new THREE.BoxGeometry(26, .5, 14), panelMat); p.position.set((k ? 1 : -1) * 46, 0, sgn * 30); obs.add(p); }
  }
  // a dish
  const dish = new THREE.Mesh(new THREE.SphereGeometry(16, 40, 16, 0, Math.PI * 2, 0, .7), new THREE.MeshStandardMaterial({ color: 0xdcd8d0, metalness: .2, roughness: .5, side: THREE.DoubleSide }));
  dish.rotation.x = -Math.PI / 2; dish.position.set(0, 0, -36); obs.add(dish);
  const key = new THREE.DirectionalLight(0xffe6c8, 2.4); key.position.copy(basis.u.clone().multiplyScalar(.6).addScaledVector(basis.f, 1).addScaledVector(basis.r, -.3)); group.add(key); group.add(key.target);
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
    const emitter = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), lamp); obs.add(emitter);
    return { mesh: m, U, beam, BU, emitter, w: new THREE.Vector3(), on: 0, hov: 0 };
  });

  const lay = { key: '' };
  function layout(ctx) {
    const key = `${ctx.W}x${ctx.H}`; if (lay.key === key) return lay; lay.key = key;
    const { W, H } = ctx, portrait = W / H < .9;
    const projH = (H / 2) / Math.tan(ctx.fov * Math.PI / 360);
    const panelR = portrait ? 0 : Math.min(Math.max(.071 * W, 22), 120) + Math.min(.32 * W, 460);
    const place = (px, py, d) => { const x = (px - W / 2) / projH * d, y = -(py - H / 2) / projH * d; return at(x, y, d); };
    // the observatory low in the free area, the screens fanned above it
    const ox = portrait ? W * .72 : panelR + (W - panelR) * .86, oy = portrait ? H * .9 : H * .82;
    obs.position.copy(place(ox, oy, 520));
    obs.quaternion.copy(q).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.05, .35, .2)));
    const spots = portrait ? [[.5, .2, 320], [.3, .42, 300], [.72, .5, 300]] : [[.2, .2, 280], [.64, .13, 280], [.44, .5, 280]];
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
      const a = (i / 3) * Math.PI * 2 + .6;
      s.emitter.position.set(Math.cos(a) * 12, Math.sin(a) * 12, 24);
      s.emitter.updateMatrixWorld(true);
      const p = s.beam.geometry.attributes.position;
      s.emitter.getWorldPosition(tmp); p.setXYZ(0, tmp.x, tmp.y, tmp.z);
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
      ring.rotation.z = t * .05; dish.rotation.z = Math.sin(t * .2) * .3;
      screens.forEach((s, i) => {
        const want = state.hov < 0 ? .55 : state.hov === i ? 1 : .3;
        s.on += (want - s.on) * Math.min(1, dt * 5); s.hov += ((state.hov === i ? 1 : 0) - s.hov) * Math.min(1, dt * 6);
        s.U.uOn.value = s.on; s.U.uHov.value = s.hov; s.U.uT.value = t; s.BU.uOn.value = s.on; s.BU.uT.value = t;
      });
      beams();
    },
  };
}
