// The Milky Way (Reviews). Out in the disc of the galaxy, looking toward its core: the real sky (Gaia) behind, and in
// front of it a volume of stars, glowing gas and dark dust that the camera drifts through, so the galaxy has depth.
// Seven stars stand nearer than the rest: the seven people who wrote a recommendation, the oldest the farthest.
import * as THREE from 'three';
import { NOISE, galToWorld } from './deep.js?v=296';

export const G0 = new THREE.Vector3(0, 0, 900000);          // where this place is, well away from the Sun

const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(4242);
const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(6.2831853 * v); };

const STAR_VS = `
attribute vec4 aC; uniform float uPx, uT; uniform vec3 uPtr; varying vec3 vC; varying float vK;
void main(){
  vec4 v = viewMatrix * modelMatrix * vec4(position, 1.); vec4 c = projectionMatrix * v;
  vec2 s = c.xy / c.w, dd = s - uPtr.xy; float r2 = dot(dd, dd);
  // near the cursor stars brighten and lean away a touch, as if the light bent round it
  float near = uPtr.z * exp(-r2 * 40.);
  c.xy += dd / max(sqrt(r2), 1e-3) * .012 * near * c.w;
  gl_Position = c;
  float dist = -v.z;
  float b = aC.w * 9e6 / (dist * dist + 4e6);
  vK = clamp(b, 0., 3.) * (1. + 2.2 * near);
  vC = aC.rgb;
  gl_PointSize = clamp(uPx * (1. + 2.4 * sqrt(b)) * (1. + .6 * near), 1., 7.);
}`;
const STAR_FS = `precision highp float; varying vec3 vC; varying float vK; void main(){ vec2 q = gl_PointCoord - .5; float r = dot(q, q) * 4.; gl_FragColor = vec4(vC * vK * (exp(-r * 6.) + .15 * exp(-r * 1.5) * step(r, 1.)), 1.); }`;

/* gas and dust: camera-facing sprites. Emission takes the colour of the real galaxy behind it; dust takes light away */
const CLOUD_VS = `
attribute vec4 aP; attribute vec3 aQ; uniform vec3 uPtr; uniform vec2 uVel; uniform float uT; varying vec2 vUv; varying vec3 vDir; varying float vA, vSeed, vNear;
void main(){
  vUv = uv; vSeed = aQ.x;
  vec3 c = aP.xyz; vDir = normalize(c - vec3(${G0.x.toFixed(1)}, ${G0.y.toFixed(1)}, ${G0.z.toFixed(1)}));
  vec4 v = viewMatrix * vec4(c, 1.);
  float d = -v.z;
  // close clouds thin out so the camera passes through rather than into a wall
  vA = smoothstep(aP.w * .4, aP.w * 1.6, d) * smoothstep(90000., 40000., d) * aQ.y;
  v.xy += (position.xy * aP.w) * mat2(cos(aQ.z), -sin(aQ.z), sin(aQ.z), cos(aQ.z));
  vec4 p = projectionMatrix * v;
  // the cursor parts the gas a little
  vec2 s = p.xy / p.w, dd = s - uPtr.xy; float r2 = dot(dd, dd);
  // the cursor is a lantern in the gas: the dust parts before it and the glowing gas brightens round it
  vNear = uPtr.z * exp(-r2 * 6.);
  p.xy += dd / max(sqrt(r2), 1e-3) * .085 * vNear * p.w + uVel * .035 * vNear * p.w;
  gl_Position = p;
}`;
const CLOUD_FS = `
precision highp float; varying vec2 vUv; varying vec3 vDir; varying float vA, vSeed, vNear;
uniform sampler2D tGal; uniform mat3 uWG; uniform float uT, uGain, uMode; uniform vec3 uTint;
${NOISE}
void main(){
  vec2 q = vUv - .5; float r = length(q) * 2.;
  if (r > 1.) discard;
  float n = nz(vUv * .7 + vSeed * 3.1 + vec2(uT * .0008, 0.)).a, n2 = nz(vUv * 2.1 + vSeed * 7.3 - vec2(0., uT * .0011)).a;
  float shape = smoothstep(1., .15, r + (n - .5) * .9) * smoothstep(.28, .62, n * .65 + n2 * .5);
  vec3 g = uWG * vDir; float l = atan(g.y, g.x), b = asin(clamp(g.z, -1., 1.));
  vec3 col = texture2D(tGal, vec2(.5 - l / 6.2831853, .5 + b / 3.1415927), 2.).rgb;
  col = col * col * 1.4 + .02;
  if (uMode < .5) gl_FragColor = vec4(col * uTint * shape * vA * uGain * (1. + 1.6 * vNear), 1.);
  else gl_FragColor = vec4(0., 0., 0., shape * vA * uGain * (1. - .7 * vNear));
}`;

/* the reviewers: near stars, each with a halo and fine diffraction spikes; the chosen one sends out rings of light */
const SRC_VS = `
attribute vec4 aP; attribute float aI; uniform float uSel, uHov, uPx, uT; uniform float uScale; varying vec2 vQ; varying float vOn, vHv, vI;
void main(){
  vI = aI; vOn = 1. - step(.5, abs(aI - uSel)); vHv = 1. - step(.5, abs(aI - uHov));
  vec4 v = viewMatrix * vec4(aP.xyz, 1.);
  float s = (34. + 26. * vOn + 10. * vHv) * uScale * (-v.z) / 1000.;
  v.xy += position.xy * s;
  vQ = position.xy;
  gl_Position = projectionMatrix * v;
}`;
const SRC_FS = `
precision highp float; varying vec2 vQ; varying float vOn, vHv, vI; uniform float uT, uSelT;
void main(){
  float r = length(vQ);
  float core = exp(-r * r * 900.) * 6. + exp(-r * r * 90.) * .8 + exp(-r * 7.) * .12;
  float spikes = (exp(-abs(vQ.x) * 260.) + exp(-abs(vQ.y) * 260.)) * exp(-r * 4.) * .7;
  float k = .55 + .45 * vHv + 1.4 * vOn;
  // the chosen star: slow rings of light leaving it, the signal going out
  float ring = 0.;
  if (vOn > .5) { for (int i = 0; i < 3; i++) { float ph = fract((uT - uSelT) * .18 + float(i) / 3.); float rr = ph * .48; ring += exp(-pow((r - rr) * 90., 2.)) * (1. - ph) * .9; } }
  vec3 col = mix(vec3(.75, .85, 1.), vec3(1., .93, .82), .5 + .5 * sin(vI * 2.3));
  gl_FragColor = vec4(col * ((core + spikes) * k + ring), 1.);
}`;

export async function createGalaxy(S) {
  const group = new THREE.Group();
  const gc = galToWorld(0, 0), upW = new THREE.Vector3(0, 1, 0);
  // the view at rest: the core a little right of centre and above, the band crossing diagonally
  const leftW = new THREE.Vector3().crossVectors(upW, gc).normalize();
  const f = gc.clone().multiplyScalar(Math.cos(.42)).addScaledVector(leftW, Math.sin(.42)).addScaledVector(upW, -.08).normalize();
  const basis = { f, r: new THREE.Vector3().crossVectors(f, upW).normalize(), u: new THREE.Vector3() };
  basis.u.crossVectors(basis.r, f).normalize();
  const plane = galToWorld(0, 90);                       // the galactic pole: the disc's 'up'

  /* stars of the disc, in depth: thick near the plane, thinning away from it */
  const NS = S.narrow ? 9000 : 24000, sp = new Float32Array(NS * 3), sc = new Float32Array(NS * 4);
  const e1 = gc.clone(), e2 = new THREE.Vector3().crossVectors(plane, gc).normalize();
  for (let i = 0; i < NS; i++) {
    const d = 1500 + Math.pow(rnd(), .6) * 60000, a = rnd() * 6.2831853;
    const p = G0.clone().addScaledVector(e1, Math.cos(a) * d).addScaledVector(e2, Math.sin(a) * d).addScaledVector(plane, gauss() * (1200 + d * .12));
    sp.set([p.x, p.y, p.z], i * 3);
    const t = rnd(), c = t < .55 ? [1, .86, .72] : t < .85 ? [1, .97, .93] : [.72, .82, 1];
    sc.set([...c, .15 + Math.pow(rnd(), 8) * 2.5], i * 4);
  }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('aC', new THREE.BufferAttribute(sc, 4));
  const starU = { uPx: { value: 1 }, uT: { value: 0 }, uPtr: { value: new THREE.Vector3() } };
  const stars = new THREE.Points(sg, new THREE.ShaderMaterial({ vertexShader: STAR_VS, fragmentShader: STAR_FS, uniforms: starU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  stars.frustumCulled = false; group.add(stars);

  /* clouds: glowing gas and dark lanes, laid out along the disc ahead of the camera */
  function clouds(n, mode, sizeA, sizeB, gain) {
    const g = new THREE.InstancedBufferGeometry(); const base = new THREE.PlaneGeometry(1, 1);
    g.index = base.index; g.attributes.position = base.attributes.position; g.attributes.uv = base.attributes.uv;
    const P = new Float32Array(n * 4), Q = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) {
      const d = 3000 + Math.pow(rnd(), .8) * 70000, a = (rnd() - .5) * 2.4;
      const dir = gc.clone().applyAxisAngle(plane, a);
      const p = G0.clone().addScaledVector(dir, d).addScaledVector(plane, gauss() * (500 + d * .06));
      P.set([p.x, p.y, p.z, sizeA + rnd() * (sizeB - sizeA) * (.4 + d / 70000)], i * 4);
      Q.set([rnd(), .4 + rnd() * .6, rnd() * 6.28], i * 3);
    }
    g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(Q, 3));
    g.instanceCount = n;
    const U = { tNoise: { value: S.noise }, tGal: S.skyU.tGal, uWG: S.skyU.uWG, uT: { value: 0 }, uGain: { value: gain }, uMode: { value: mode }, uTint: { value: new THREE.Color(.86, .92, 1.08) }, uPtr: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector2() } };
    const m = new THREE.ShaderMaterial({ vertexShader: CLOUD_VS, fragmentShader: CLOUD_FS, uniforms: U, transparent: true, depthWrite: false, depthTest: false });
    if (mode < .5) m.blending = THREE.AdditiveBlending;
    else { m.blending = THREE.CustomBlending; m.blendEquation = THREE.AddEquation; m.blendSrc = THREE.ZeroFactor; m.blendDst = THREE.OneMinusSrcAlphaFactor; }
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; group.add(mesh);
    return { mesh, U };
  }
  const vel = new THREE.Vector2();
  const glow = clouds(S.narrow ? 160 : 340, 0, 2500, 14000, .14);
  const dark = clouds(S.narrow ? 90 : 200, 1, 1800, 9000, .55);
  dark.mesh.renderOrder = 2; glow.mesh.renderOrder = 1;

  /* fine dust close to the camera, drifting */
  const ND = S.narrow ? 900 : 2200, dp = new Float32Array(ND * 4);
  for (let i = 0; i < ND; i++) { const z = -(30 + Math.pow(rnd(), 1.3) * 900); dp.set([(rnd() - .5) * -z * 1.9, (rnd() - .5) * -z * 1.2, z, rnd()], i * 4); }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('aP', new THREE.BufferAttribute(dp, 4)); dg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ND * 3), 3));
  const moteU = { uT: { value: 0 }, uPx: { value: 1 }, uPtr: { value: new THREE.Vector3() }, uVel: { value: new THREE.Vector2() }, uCamM: { value: new THREE.Matrix4() } };
  const motes = new THREE.Points(dg, new THREE.ShaderMaterial({ vertexShader: `
attribute vec4 aP; uniform float uT, uPx; uniform vec3 uPtr; uniform vec2 uVel; uniform mat4 uCamM; varying float vA;
void main(){
  vec3 p = aP.xyz; p.x += mod(uT * (3. + aP.w * 5.) + aP.w * 500., 600.) - 300.; p.y += sin(uT * .15 + aP.w * 20.) * 6.;
  vec4 c = projectionMatrix * viewMatrix * (uCamM * vec4(p, 1.));
  vec2 s = c.xy / c.w, dd = s - uPtr.xy; float r2 = dot(dd, dd);
  c.xy += dd / max(sqrt(r2), 1e-3) * .07 * exp(-r2 * 24.) * uPtr.z * c.w;
  // the cursor's wake: dust near it is swept along the way it moves and curls round behind it, the nearest the most
  float wk = exp(-r2 * 9.) * uPtr.z * (.4 + aP.w);
  c.xy += (uVel * .05 + vec2(-dd.y, dd.x) * length(uVel) * .22) * wk * c.w;
  gl_Position = c;
  vA = (.15 + .5 * aP.w) * (1. + 3. * exp(-r2 * 14.) * uPtr.z);
  gl_PointSize = clamp(uPx * 140. / c.w * (1. + aP.w), 1., 6.);
}`, fragmentShader: `precision highp float; varying float vA; void main(){ vec2 q = gl_PointCoord - .5; gl_FragColor = vec4(vec3(.8, .88, 1.) * vA * exp(-dot(q, q) * 16.), 1.); }`, uniforms: moteU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  motes.frustumCulled = false; group.add(motes);

  /* the seven reviewers: placed in the view at rest, nearer the newer the message */
  const srcU = { uSel: { value: 0 }, uHov: { value: -1 }, uPx: { value: 1 }, uT: { value: 0 }, uSelT: { value: 0 }, uScale: { value: 1 } };
  const srcG = new THREE.InstancedBufferGeometry(); { const b = new THREE.PlaneGeometry(1, 1); srcG.index = b.index; srcG.attributes.position = b.attributes.position; }
  const NSRC = 7, srcP = new Float32Array(NSRC * 4), srcI = new Float32Array(NSRC);
  for (let i = 0; i < NSRC; i++) srcI[i] = i;
  srcG.setAttribute('aP', new THREE.InstancedBufferAttribute(srcP, 4)); srcG.setAttribute('aI', new THREE.InstancedBufferAttribute(srcI, 1)); srcG.instanceCount = NSRC;
  const sources = new THREE.Mesh(srcG, new THREE.ShaderMaterial({ vertexShader: SRC_VS, fragmentShader: SRC_FS, uniforms: srcU, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false }));
  sources.frustumCulled = false; sources.renderOrder = 5; group.add(sources);
  const srcW = [...Array(NSRC)].map(() => new THREE.Vector3());

  const lay = { key: '', cam: new THREE.Vector3(), basis };
  function layout(ctx) {
    const key = `${ctx.W}x${ctx.H}`; if (lay.key === key) return lay; lay.key = key;
    const { W, H } = ctx, portrait = W / H < .9;
    const out = { pos: new THREE.Vector3(), tgt: new THREE.Vector3() };
    S.frame(G0, W / 2, H / 2, 0.0001, basis, ctx, out);
    lay.cam.copy(G0);
    // where the seven stand on screen (fractions of the free area) and how far: ordered newest to oldest
    const panelR = portrait ? 0 : Math.min(Math.max(.071 * W, 22), 120) + Math.min(.32 * W, 460);
    const spots = portrait
      ? [[.18, .16], [.42, .1], [.7, .17], [.86, .09], [.3, .27], [.58, .3], [.9, .28]]
      : [[.82, .22], [.84, .1], [.95, .27], [.8, .7], [.9, .56], [.96, .41], [.68, .79]];   // the nearest drifts most: it starts well clear of the message
    const projH = (H / 2) / Math.tan(ctx.fov * Math.PI / 360);
    spots.forEach(([fx, fy], i) => {
      const px = portrait ? fx * W : panelR + fx * (W - panelR), py = fy * H;
      const dist = 2200 * Math.pow(1.55, i);
      const xc = (px - W / 2) / projH * dist, yc = -(py - H / 2) / projH * dist;
      srcW[i].copy(G0).addScaledVector(basis.f, dist).addScaledVector(basis.r, xc).addScaledVector(basis.u, yc);
      srcP.set([srcW[i].x, srcW[i].y, srcW[i].z, dist], i * 4);
    });
    srcG.attributes.aP.needsUpdate = true;
    return lay;
  }

  const state = { sel: 0, hov: -1, selT: 0 };
  return {
    group, G0, basis, layout, sources: srcW, state,
    pose(u, ctx, out, view) {
      const L = layout(ctx);
      // the camera drifts slowly forward through the gas; the pointer turns the head a little
      const tt = ctx.still ? 0 : performance.now() / 1000;
      out.pos.copy(L.cam).addScaledVector(basis.f, (u - .5) * 5200 + Math.sin(tt * .045) * 700).addScaledVector(basis.u, Math.sin(tt * .031) * 160).addScaledVector(basis.r, ctx.look2.x * 60).addScaledVector(basis.u, ctx.look2.y * 40);
      out.tgt.copy(out.pos).addScaledVector(basis.f, 1000).addScaledVector(basis.r, ctx.look2.x * 20).addScaledVector(basis.u, ctx.look2.y * 14);
      view.fov = 40; view.near = 5; view.far = 2e6; view.dof = 0; view.exposure = 1.1; view.sat = .1; view.bloom = .05; view.bloomT = 1.4;
      return out;
    },
    select(i, t) { state.sel = i; state.selT = t; },
    hover(i) { state.hov = i; },
    update(dt, t, st) {
      S.skyU.uGain.value = .55; S.skyU.uSat.value = .25; S.skyU.uBlur.value = 2.5; S.skyU.uRes.value = .14; S.skyU.uTint.value.setRGB(1, 1, 1); S.starU.uGain.value = 1.4;
      starU.uPx.value = srcU.uPx.value = moteU.uPx.value = st.px || 1;
      starU.uT.value = srcU.uT.value = moteU.uT.value = glow.U.uT.value = dark.U.uT.value = t;
      const ptr = st.pointer;
      for (const v of [starU.uPtr.value, moteU.uPtr.value]) if (ptr) v.set(ptr.x, ptr.y, ptr.k ?? 1); else v.z = 0;
      moteU.uVel.value = vel; glow.U.uVel.value = vel; dark.U.uVel.value = vel;
      for (const U of [glow.U, dark.U]) if (ptr) U.uPtr.value.set(ptr.x, ptr.y, ptr.k ?? 1); else U.uPtr.value.z = 0;
      // the pointer's velocity on screen, eased and fading when it rests: the dust follows movement, not position
      if (ptr && state.pp) { const k = Math.min(1, dt * 7), vx = Math.max(-3, Math.min(3, (ptr.x - state.pp.x) / Math.max(dt, 1e-3))), vy = Math.max(-3, Math.min(3, (ptr.y - state.pp.y) / Math.max(dt, 1e-3))); vel.x += (vx - vel.x) * k; vel.y += (vy - vel.y) * k; }
      else vel.multiplyScalar(Math.max(0, 1 - dt * 3));
      state.pp = ptr ? { x: ptr.x, y: ptr.y } : null;
      if (st.reduced) vel.set(0, 0);
      moteU.uCamM.value.copy(st.camera.matrixWorld);
      srcU.uSel.value = state.sel; srcU.uHov.value = state.hov; srcU.uSelT.value = state.selT;
    },
  };
}
