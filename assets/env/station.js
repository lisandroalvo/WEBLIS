// The Lab: an orbital research station, and Contact: a relay dish. Built from real structure, not cards or screens:
// trusses, pressurised modules, solar wings and radiators, surfaced with scanned metal (Poly Haven, CC0) applied
// triplanar in object space, so texel density is even everywhere.
// The Lab's signature: a sample pod hangs from the truss on a real spring; drag it and let it go.
// Contact's: the dish tracks the cursor, and a transmission runs down its beam.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/* ---------- geometry helpers ---------- */
function merge(parts) {
  let nv = 0, ni = 0;
  for (const [g] of parts) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const P = new Float32Array(nv * 3), N = new Float32Array(nv * 3), I = new Uint32Array(ni);
  let vo = 0, io = 0;
  const nm = new THREE.Matrix3(), v = new THREE.Vector3();
  for (const [g, m] of parts) {
    const p = g.attributes.position, n = g.attributes.normal;
    nm.getNormalMatrix(m);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m); P.set([v.x, v.y, v.z], (vo + i) * 3);
      v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); N.set([v.x, v.y, v.z], (vo + i) * 3);
    }
    if (g.index) for (let i = 0; i < g.index.count; i++) I[io++] = g.index.array[i] + vo;
    else for (let i = 0; i < p.count; i++) I[io++] = vo + i;
    vo += p.count;
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(P, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  out.setIndex(new THREE.BufferAttribute(I, 1));
  out.computeBoundingSphere();
  return out;
}
const M = (pos = V(0, 0, 0), rot = new THREE.Euler(), scale = V(1, 1, 1)) => new THREE.Matrix4().compose(pos, new THREE.Quaternion().setFromEuler(rot), scale);
/** a cylinder between two points */
function rod(a, b, r, seg = 8) {
  const d = new THREE.Vector3().subVectors(b, a), L = d.length();
  const g = new THREE.CylinderGeometry(r, r, L, seg, 1, false);
  const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize());
  return [g, new THREE.Matrix4().compose(a.clone().addScaledVector(d, .5), q, V(1, 1, 1))];
}
/** a square truss along x from x0 to x1, side s, centred at (y, z) */
function truss(x0, x1, s, y, z, r = .035) {
  const parts = [], h = s / 2, bay = s;
  const cs = [[-h, -h], [h, -h], [h, h], [-h, h]];
  for (const [cy, cz] of cs) parts.push([new THREE.BoxGeometry(x1 - x0, r * 2.6, r * 2.6), M(V((x0 + x1) / 2, y + cy, z + cz))]);
  for (let x = x0; x < x1 - 1e-3; x += bay) {
    const xa = x, xb = Math.min(x1, x + bay);
    for (let k = 0; k < 4; k++) {
      const [ay, az] = cs[k], [by, bz] = cs[(k + 1) % 4];
      parts.push(rod(V(xa, y + ay, z + az), V(xa, y + by, z + bz), r));
      parts.push(rod(V(xa, y + ay, z + az), V(xb, y + by, z + bz), r * .8));
    }
  }
  for (let k = 0; k < 4; k++) { const [ay, az] = cs[k], [by, bz] = cs[(k + 1) % 4]; parts.push(rod(V(x1, y + ay, z + az), V(x1, y + by, z + bz), r)); }
  return parts;
}
/** a pressurised module along z: cylinder with flattened domes and raised ribs */
function module(len, r, ribEvery = 1.35) {
  const parts = [[new THREE.CylinderGeometry(r, r, len, 48, 1, true), M(V(0, 0, 0), new THREE.Euler(Math.PI / 2, 0, 0))]];
  for (const s of [-1, 1]) parts.push([new THREE.SphereGeometry(r, 48, 16, 0, Math.PI * 2, 0, Math.PI / 2), M(V(0, 0, s * len / 2), new THREE.Euler(s * Math.PI / 2, 0, 0), V(1, .42, 1))]);
  for (let z = -len / 2 + ribEvery / 2; z < len / 2; z += ribEvery) parts.push([new THREE.TorusGeometry(r + .012, .035, 6, 64), M(V(0, 0, z))]);
  for (const s of [-1, 1]) parts.push([new THREE.TorusGeometry(r * .5, .06, 8, 40), M(V(0, 0, s * (len / 2 + r * .42 - .02)))]);
  return parts;
}

/* ---------- materials: triplanar scanned metal in object space ---------- */
const TRI_HEAD = `varying vec3 vObj; varying vec3 vObjN; varying mat3 vN2V;`;
function triMaterial(set, { tint = 0xffffff, scale = 2, metal = 0, rough = 1, normalScale = 1, seams = 0, dark = 0 } = {}) {
  const m = new THREE.MeshStandardMaterial({ color: tint, metalness: 1, roughness: 1 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { tD: { value: set.diff }, tN: { value: set.nor }, tA: { value: set.arm }, uS: { value: 1 / scale }, uMet: { value: metal }, uRough: { value: rough }, uNS: { value: normalScale }, uSeams: { value: seams }, uDark: { value: dark } });
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${TRI_HEAD}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvObj = position; vObjN = normal; vN2V = normalMatrix;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${TRI_HEAD}
      uniform sampler2D tD, tN, tA; uniform float uS, uMet, uRough, uNS, uSeams, uDark;
      vec3 triW(vec3 n){ vec3 w = pow(abs(n), vec3(4.)); return w / (w.x + w.y + w.z); }
      vec4 tri(sampler2D t, vec3 p, vec3 w){ return texture2D(t, p.zy) * w.x + texture2D(t, p.xz) * w.y + texture2D(t, p.xy) * w.z; }`)
      .replace('#include <map_fragment>', `
        vec3 tw = triW(normalize(vObjN)); vec3 tp = vObj * uS;
        vec4 arm = tri(tA, tp, tw);
        float dif = tri(tD, tp, tw).r;
        diffuseColor.rgb *= mix(1., .55 + .9 * dif, .8) * (1. - uDark);
        // panel seams: thin darker lines on a metre-scale grid in object space
        if (uSeams > 0.) { vec3 g = abs(fract(vObj / uSeams + .5) - .5) * uSeams; float l = min(min(g.x + 9. * tw.x, g.y + 9. * tw.y), g.z + 9. * tw.z); diffuseColor.rgb *= mix(.55, 1., smoothstep(.004, .014, l)); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(arm.g * uRough, .04, 1.);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = uMet * mix(.6, 1., arm.b);')
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 n0 = normalize(vObjN);
          vec3 tx = texture2D(tN, tp.zy).xyz * 2. - 1., ty = texture2D(tN, tp.xz).xyz * 2. - 1., tz = texture2D(tN, tp.xy).xyz * 2. - 1.;
          // whiteout blend of the three projections into an object-space normal
          vec3 nx = vec3(tx.xy * uNS + n0.zy, abs(n0.x)).zyx; nx.x *= sign(n0.x);
          vec3 ny = vec3(ty.xy * uNS + n0.xz, abs(n0.y)).xzy; ny.y *= sign(n0.y);
          vec3 nz = vec3(tz.xy * uNS + n0.xy, abs(n0.z));      nz.z *= sign(n0.z);
          vec3 on = normalize(nx * tw.x + ny * tw.y + nz * tw.z);
          normal = normalize(vN2V * on);
          if (!gl_FrontFacing) normal = -normal;
        }`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>\nreflectedLight.indirectDiffuse *= mix(1., arm.r, .7);`);
  };
  return m;
}
/** solar blanket: dark cells with fine silver lines, and a strong sun glint */
function solarMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: .55, roughness: .3, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvC = position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vC;')
      .replace('#include <map_fragment>', `
        vec2 c = vC / vec2(.42, .62); vec2 f = abs(fract(c) - .5);
        float line = 1. - smoothstep(.43, .47, max(f.x, f.y));
        vec2 big = abs(fract(vC / vec2(3.4, 4.96)) - .5);
        float gap = smoothstep(.485, .495, max(big.x, big.y));
        float var = fract(sin(dot(floor(c), vec2(12.9898, 78.233))) * 43758.5453);
        vec3 cell = mix(vec3(.02, .028, .055), vec3(.035, .045, .08), var);
        diffuseColor.rgb = mix(vec3(.55, .53, .5), cell, line) ;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.75, .62, .38), gap);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.45, .16, line);');
  };
  return m;
}

export async function loadMetals(DIR, tex) {
  const set = async (id) => {
    const [diff, nor, arm] = await Promise.all([tex(`${DIR}metal/${id}/${id}_diff_1k.webp`), tex(`${DIR}metal/${id}/${id}_nor_gl_2k.webp`), tex(`${DIR}metal/${id}/${id}_arm_1k.webp`)]);
    return { diff, nor, arm };
  };
  const [plate, paint, corr] = await Promise.all([set('metal_plate'), set('blue_metal_plate'), set('corrugated_iron_02')]);
  return { plate, paint, corr };
}

/* ======================= the station ======================= */
export function createStation(MET, { sunDir }) {
  const group = new THREE.Group();
  const trussMat = triMaterial(MET.plate, { tint: 0xb9b6b0, scale: 1.4, metal: .75, rough: 1.05, normalScale: .7 });
  const paintMat = triMaterial(MET.paint, { tint: 0xe4ded3, scale: 2.2, metal: 0, rough: 1.1, normalScale: .35, seams: 1.1 });
  const darkMat = triMaterial(MET.plate, { tint: 0x5c5a57, scale: 1, metal: .6, rough: .9, normalScale: .6 });
  const radMat = triMaterial(MET.corr, { tint: 0xeeeae2, scale: .9, metal: .1, rough: .9, normalScale: .8 });
  const goldMat = triMaterial(MET.corr, { tint: 0xc49a5a, scale: .5, metal: .9, rough: .55, normalScale: 1.4 });   // MLI-wrapped fittings

  // the spine
  const spine = merge([...truss(-27, 27, 1.5, 3.4, 0, .04),
    ...[-8, 6].map((x) => rod(V(x, 2.65, 0), V(x, 1.7, 0), .16, 12)),
    rod(V(12, 2.65, 0), V(12, 1.4, 0), .14, 12)]);
  // pressurised volume: a long lab module, a node, a second module across, and a small cupola
  const vol = merge([
    ...module(11, 2.05).map(([g, m]) => [g, M(V(-6, -.4, 0)).multiply(m)]),
    [new THREE.SphereGeometry(2.25, 48, 32), M(V(5.2, -.4, 0))],
    ...module(8, 1.75).map(([g, m]) => [g, M(V(11.4, -.4, 0), new THREE.Euler(0, Math.PI / 2, 0)).multiply(m)]),
    [new THREE.CylinderGeometry(.85, .85, 1.1, 32), M(V(5.2, -.4, 2.6), new THREE.Euler(Math.PI / 2, 0, 0))],
    [new THREE.TorusGeometry(.92, .09, 10, 40), M(V(5.2, -.4, 3.15))],
    [new THREE.CylinderGeometry(.9, 1.15, .8, 8), M(V(-9, 1.9, 0))],
  ]);
  // windows: dark glass with a warm interior
  const onA = (a, z, r = 2.05) => { const n = V(Math.cos(a), Math.sin(a), 0); return [V(-6, -.4, z).addScaledVector(n, r), n]; };
  const winGeo = merge([...[-3.6, -1.2, 1.2, 3.6].map((z) => { const [p, n] = onA(.3, z, 2.04); return [new THREE.CylinderGeometry(.17, .17, .07, 24), new THREE.Matrix4().compose(p, new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), n), V(1, 1, 1))]; }),
    [new THREE.CylinderGeometry(.5, .5, .06, 8), M(V(-9, 2.32, 0))]]);
  const winMat = new THREE.MeshStandardMaterial({ color: 0x060708, roughness: .08, metalness: .2, emissive: 0xffb070, emissiveIntensity: .35 });
  // fittings: handrails, MLI boxes, antennas
  const fit = [];
  for (const a of [.85, -.55, Math.PI - .55, Math.PI + .7]) {
    const [p0] = onA(a, -4.6, 2.2), [p1] = onA(a, 4.6, 2.2);
    fit.push(rod(p0, p1, .022, 6));
    for (let z = -4.5; z <= 4.5; z += 1.5) { const [q0] = onA(a, z, 2.06), [q1] = onA(a, z, 2.2); fit.push(rod(q0, q1, .018, 5)); }
  }
  const gold = merge([
    [new THREE.BoxGeometry(1.1, .7, .9), M(V(-2.6, 3.4, 1.15))], [new THREE.BoxGeometry(.8, .6, .8), M(V(9, 3.4, -1.1))],
    [new THREE.BoxGeometry(1.4, .5, .7), M(V(-14, 3.4, 1.05))], [new THREE.CylinderGeometry(.35, .35, 1.2, 16), M(V(15.5, 3.4, 1), new THREE.Euler(0, 0, Math.PI / 2))],
  ]);
  const fittings = merge([...fit,
    rod(V(-18, 4.15, 0), V(-18, 7.2, 0), .05, 8),
    rod(V(19, 4.15, .4), V(19, 6.2, .4), .03, 6), rod(V(-23, 4.15, -.5), V(-23, 5.3, -.5), .03, 6)]);
  // radiators, edge-on to the sun
  const rad = merge([-16, 17].flatMap((x) => [[new THREE.BoxGeometry(2.6, 9, .07), M(V(x, -2, 0), new THREE.Euler(0, .9, 0))], rod(V(x, 2.65, 0), V(x, 2.5, 0), .08, 8)]));
  // solar wings at both ends: two blankets either side of a mast, turned to the sun
  const wings = new THREE.Group();
  const blanket = new THREE.PlaneGeometry(3.4, 24.8, 1, 1);
  const solar = solarMaterial();
  for (const x of [-28.5, 28.5]) {
    const w = new THREE.Group(); w.position.set(x, 3.4, 0);
    for (const s of [-1, 1]) {
      const m1 = new THREE.Mesh(blanket, solar); m1.position.set(s * 2.05, s * 13.4, 0); w.add(m1);
      const m2 = new THREE.Mesh(blanket, solar); m2.position.set(s * 2.05 * -1, s * 13.4, 0); w.add(m2);
    }
    w.add(new THREE.Mesh(merge([rod(V(0, -26, 0), V(0, 26, 0), .06, 8), [new THREE.BoxGeometry(.5, .5, .5), M()], ...[-1, 1].flatMap((s) => [[new THREE.BoxGeometry(8.2, .18, .3), M(V(0, s * 26, 0))], [new THREE.BoxGeometry(8.2, .18, .3), M(V(0, s * .9, 0))]])]), trussMat));
    wings.add(w);
  }
  const meshes = [[spine, trussMat], [vol, paintMat], [winGeo, winMat], [gold, goldMat], [fittings, darkMat], [rad, radMat]].map(([g, m]) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; return o; });
  group.add(...meshes, wings);
  // the small dish on its mast, on a two-axis gimbal: it slews like a real drive, at a limited rate
  const gimbal = new THREE.Group(); gimbal.position.set(-18, 7.2, 0);
  const dishM = new THREE.Mesh(merge([[new THREE.SphereGeometry(.9, 24, 8, 0, Math.PI * 2, 0, .9), M(V(0, 0, 0))], rod(V(0, 0, 0), V(0, .75, 0), .025, 6)]), darkMat);
  dishM.castShadow = true; const tilt = new THREE.Group(); tilt.add(dishM); gimbal.add(tilt); group.add(gimbal);
  const DISH0 = { az: .3, el: .5 }, dish = { az: .3, el: .5, vaz: 0, vel: 0 };
  // the cursor, and short light patterns for each tool family
  const inp = { aim: new THREE.Vector2(), near: 0, glow: 0, sig: -1, sigT: 0 };
  wings.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });

  /* ---- the sample pod on its spring ---- */
  const anchor = V(.6, 2.65, 1.6);
  const rest = V(.6, -1.1, 2.6);
  const pod = new THREE.Group();
  const podBody = new THREE.Mesh(merge([
    [new THREE.CylinderGeometry(.38, .38, .9, 40), M()], [new THREE.SphereGeometry(.38, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), M(V(0, .45, 0))],
    [new THREE.SphereGeometry(.38, 40, 16, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2), M(V(0, -.45, 0))],
    [new THREE.TorusGeometry(.39, .035, 8, 48), M(V(0, .18, 0), new THREE.Euler(Math.PI / 2, 0, 0))], [new THREE.TorusGeometry(.39, .035, 8, 48), M(V(0, -.18, 0), new THREE.Euler(Math.PI / 2, 0, 0))],
    [new THREE.CylinderGeometry(.12, .16, .14, 16), M(V(0, .86, 0))],
  ]), paintMat);
  const podBand = new THREE.Mesh(new THREE.CylinderGeometry(.392, .392, .32, 40, 1, true), goldMat);
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(.05, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffc58a }));
  lamp.position.set(0, -.1, .4);
  podBody.castShadow = podBody.receiveShadow = true;
  pod.add(podBody, podBand, lamp);
  // the spring: a helix along +y of unit length, stretched in the vertex shader between anchor and pod
  const turns = 14, pts = [];
  for (let i = 0; i <= turns * 24; i++) { const a = i / 24 * Math.PI * 2, t = i / (turns * 24); pts.push(V(Math.cos(a) * .13, t, Math.sin(a) * .13)); }
  const helix = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), turns * 24, .014, 6, false);
  const springMat = new THREE.MeshStandardMaterial({ color: 0xbfbab2, metalness: .95, roughness: .28 });
  const spring = new THREE.Mesh(helix, springMat);
  spring.castShadow = true;
  group.add(pod, spring);

  const P = { k: 170, d: 18, pos: rest.clone(), vel: V(0, 0, 0), held: false, target: rest.clone(), energy: 0 };
  const q = new THREE.Quaternion(), dirv = new THREE.Vector3();
  function placeSpring() {
    const top = anchor, bot = P.pos.clone().add(V(0, .86, 0).applyQuaternion(pod.quaternion));
    dirv.subVectors(bot, top); const L = dirv.length();
    q.setFromUnitVectors(V(0, 1, 0), dirv.clone().normalize());
    spring.position.copy(top); spring.quaternion.copy(q); spring.scale.set(1, L, 1);
  }
  placeSpring(); pod.position.copy(P.pos);

  return {
    group, pod, podBody, anchor, rest, spring: P,
    /** the visitor's pointer (-1..1) and how close it is to the pod (0..1) */
    setInput(aim, near) { inp.aim.copy(aim); inp.near = near; },
    /** a short light pattern for a tool family: 0 design, 1 AI, 2 engineering, 3 productivity */
    signal(i) { inp.sig = i; inp.sigT = 0; },
    /** turn the solar wings to the sun, given in station-local space (about the truss axis, x) */
    orient(sunLocal) { const sl = V(0, sunLocal.y, sunLocal.z).normalize(); wings.children.forEach((w) => { w.rotation.x = Math.atan2(-sl.y, sl.z); }); },
    /** time scale: the experiment's spring at a weight the station can carry */
    update(dt, t) {
      const ts = .38, h = Math.min(dt, .05) * ts, n = 4;
      for (let i = 0; i < n; i++) {
        const goal = P.held ? P.target : rest;
        const k = P.held ? 60 : P.k, d = P.held ? 14 : P.d;
        const ax = -k * (P.pos.x - goal.x) - d * P.vel.x, ay = -k * (P.pos.y - goal.y) - d * P.vel.y, az = -k * (P.pos.z - goal.z) - d * P.vel.z;
        P.vel.x += ax * h / n; P.vel.y += ay * h / n; P.vel.z += az * h / n;
        P.pos.addScaledVector(P.vel, h / n);
      }
      P.energy = P.vel.length();
      pod.position.copy(P.pos);
      // the pod swings: it leans along its velocity and slowly turns
      const lean = new THREE.Euler(P.vel.z * .08, t * .1, -P.vel.x * .08);
      pod.quaternion.setFromEuler(lean);
      // the cursor near the pod warms its lamp; the station's interior lights answer it, and each tool family
      inp.glow += (inp.near - inp.glow) * (1 - Math.exp(-dt / .4));
      lamp.material.color.setRGB(1, .77, .54).multiplyScalar(.6 + .4 * Math.sin(t * 2.1) ** 2 + .7 * inp.glow);
      placeSpring();
      let sig = 0;
      if (inp.sig >= 0) {
        inp.sigT += dt; const u = inp.sigT;
        // design: one slow swell; AI: quick paired flickers; engineering: three even steps; productivity: a single blink
        sig = [Math.sin(Math.min(1, u / 1.2) * Math.PI), (u < .9 ? (Math.sin(u * 22) > .3 ? 1 : 0) * (1 - u / .9) : 0),
               (u < 1.2 ? (u % .4 < .2 ? 1 : 0) : 0), (u < .35 ? 1 : 0)][inp.sig] || 0;
        if (u > 1.6) inp.sig = -1;
      }
      winMat.emissiveIntensity = .35 + .25 * inp.glow + .55 * sig;
      // the dish: a target from the cursor, within the drive's limits, reached at a capped slew rate
      const taz = DISH0.az + Math.max(-.6, Math.min(.6, inp.aim.x * .6)), tel = DISH0.el + Math.max(-.25, Math.min(.3, inp.aim.y * .3));
      const drive = (cur, v, tgt) => { const a = (tgt - cur) * 6 - v * 4.2; v += a * dt; v = Math.max(-.35, Math.min(.35, v)); return [cur + v * dt, v]; };
      [dish.az, dish.vaz] = drive(dish.az, dish.vaz, taz); [dish.el, dish.vel] = drive(dish.el, dish.vel, tel);
      gimbal.rotation.set(0, dish.az, 0); tilt.rotation.set(dish.el, 0, 0);
    },
  };
}

/* ======================= the relay ======================= */
export function createRelay(MET, { sunDir }) {
  const group = new THREE.Group();
  const paint = triMaterial(MET.paint, { tint: 0xe6e1d8, scale: 2.6, metal: 0, rough: 1, normalScale: .3 });
  const metal = triMaterial(MET.plate, { tint: 0xa9a6a0, scale: 1.2, metal: .8, rough: 1, normalScale: .7 });
  const dark = triMaterial(MET.plate, { tint: 0x55534f, scale: 1, metal: .5, rough: .9 });
  const R = 6.6, f = 3.9;
  // mast: a triangular truss column under the gimbal
  const mast = [];
  const tri = [0, 2.094, 4.189].map((a) => V(Math.cos(a) * .9, 0, Math.sin(a) * .9));
  for (const p of tri) mast.push(rod(V(p.x, -18, p.z), V(p.x, -1.2, p.z), .07, 8));
  for (let y = -18; y < -1.2; y += 1.4) for (let i = 0; i < 3; i++) { const a = tri[i], b = tri[(i + 1) % 3]; mast.push(rod(V(a.x, y, a.z), V(b.x, y + 1.4, b.z), .035, 5)); mast.push(rod(V(a.x, y, a.z), V(b.x, y, b.z), .035, 5)); }
  mast.push([new THREE.CylinderGeometry(1.3, 1.5, .9, 32), M(V(0, -.75, 0))]);
  const base = new THREE.Mesh(merge(mast), metal);
  // the yoke turns in azimuth; the dish tilts inside it
  const az = new THREE.Group(), el = new THREE.Group();
  // a pedestal yoke: two arms rising either side of the hub, the elevation axle through them, behind the reflector
  const yoke = new THREE.Mesh(merge([[new THREE.BoxGeometry(.45, 6.6, .9), M(V(-1.75, 3.2, 0))], [new THREE.BoxGeometry(.45, 6.6, .9), M(V(1.75, 3.2, 0))], [new THREE.BoxGeometry(4, .55, 1.3), M(V(0, -.05, 0))],
    [new THREE.CylinderGeometry(.32, .32, 4.3, 24), M(V(0, 6.3, 0), new THREE.Euler(0, 0, Math.PI / 2))]]), metal);
  el.position.set(0, 6.3, 0);
  const dishG = new THREE.Group(); dishG.position.z = 3.15;
  // the reflector: a paraboloid, its back ribs, hoops and hub, and the feed on three struts
  const prof = [];
  for (let i = 0; i <= 40; i++) { const r = i / 40 * R; prof.push(new THREE.Vector2(Math.max(r, .001), r * r / (4 * f))); }
  const dishGeo = new THREE.LatheGeometry(prof, 96); dishGeo.rotateX(Math.PI / 2); dishGeo.translate(0, 0, -R * R / (4 * f) * .5);
  const dishMat = triMaterial(MET.paint, { tint: 0xe9e5dc, scale: 3, metal: .05, rough: .85, normalScale: .25 });
  dishMat.side = THREE.DoubleSide; dishMat.shadowSide = THREE.DoubleSide;
  // petals: radial seams and two rings, in the shader
  dishMat.onBeforeCompile = ((prev) => (s) => {
    prev(s);
    s.fragmentShader = s.fragmentShader.replace('diffuseColor.rgb *= mix(1., .55 + .9 * dif, .8) * (1. - uDark);', `diffuseColor.rgb *= mix(1., .55 + .9 * dif, .8) * (1. - uDark);
      { float rr = length(vObj.xy), an = atan(vObj.y, vObj.x) / 6.2831853 * 24.;
        float seam = min(abs(fract(an) - .5) * 2. * rr * .26, min(abs(rr - 2.6), abs(rr - 4.9)));
        diffuseColor.rgb *= mix(.62, 1., smoothstep(.006, .02, seam)); }`);
  })(dishMat.onBeforeCompile);
  const dish = new THREE.Mesh(dishGeo, dishMat);
  const back = [];
  const zOf = (r) => r * r / (4 * f) - R * R / (4 * f) * .5;
  for (let i = 0; i < 16; i++) {
    const a = i / 16 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    for (let k = 0; k < 6; k++) { const r0 = 1 + k / 6 * (R - 1), r1 = 1 + (k + 1) / 6 * (R - 1); back.push(rod(V(ca * r0, sa * r0, zOf(r0) - .25), V(ca * r1, sa * r1, zOf(r1) - .25), .06, 5)); }
  }
  for (const rr of [2.6, 4.9, R - .1]) back.push([new THREE.TorusGeometry(rr, .05, 6, 96), M(V(0, 0, zOf(rr) - .25))]);
  back.push([new THREE.CylinderGeometry(1.1, 1.3, 1.6, 32), M(V(0, 0, zOf(0) - .9), new THREE.Euler(Math.PI / 2, 0, 0))]);
  const feedZ = f - R * R / (4 * f) * .5;
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + Math.PI / 2; back.push(rod(V(Math.cos(a) * (R - .3), Math.sin(a) * (R - .3), zOf(R - .3)), V(0, 0, feedZ - .4), .045, 6)); }
  back.push([new THREE.CylinderGeometry(.32, .2, 1.1, 24), M(V(0, 0, feedZ - .1), new THREE.Euler(Math.PI / 2, 0, 0))]);
  const ribs = new THREE.Mesh(merge(back), metal);
  const beacon = new THREE.Mesh(new THREE.SphereGeometry(.07, 12, 8), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  beacon.position.set(0, 0, feedZ + .48);
  // the beam: a faint line out of the feed with a pulse travelling along it
  const beamU = { uPulse: { value: 0 }, uOn: { value: 0 }, uTime: { value: 0 } };
  const beamMat = new THREE.ShaderMaterial({
    uniforms: beamU, transparent: true, depthWrite: false,
    // additive in colour, but it leaves the scene's alpha alone, so the sky behind is not cut out
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `varying vec2 vU; uniform float uPulse, uOn, uTime;
      void main(){ float x = vU.y; float edge = 1.;
        float p = exp(-pow((x - uPulse) * 18., 2.)) * step(.001, uPulse) * step(uPulse, .999);
        float base = .05 * uOn * (1. - x) * (.85 + .15 * sin(x * 140. - uTime * 6.));
        vec3 c = vec3(1., .9, .78) * (base + p * 1.2 * (1. - x * .6)) * edge;
        gl_FragColor = vec4(c, 1.); }`,
  });
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(.5, .06, 60, 16, 1, true), beamMat);
  beam.geometry.rotateX(Math.PI / 2); beam.geometry.translate(0, 0, 30);
  beam.position.set(0, 0, feedZ + .5);
  beam.frustumCulled = false;
  dishG.add(dish, ribs, beacon, beam); el.add(dishG);
  az.add(yoke, el);
  group.add(base, az);
  // a small solar panel and a radiator on the mast
  const pan = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 6), solarMaterial()); pan.position.set(2.4, -9, 0); pan.rotation.y = -.9;
  const panArm = new THREE.Mesh(merge([rod(V(.8, -9, 0), V(1.6, -9, 0), .05, 6)]), dark);
  group.add(pan, panArm);
  group.traverse((o) => { if (o.isMesh && o !== beam) { o.castShadow = true; o.receiveShadow = true; } });
  dish.receiveShadow = false;                  // a thin shell: self-shadowing it only leaks light through its own seams

  const aim = { yaw: 0, pitch: 0, ty: 0, tp: 0, vy: 0, vp: 0, pulse: 0 };
  return {
    group, dish: el, feed: beacon,
    // soft end stops: the drive approaches its limits more and more reluctantly
    aimAt(nx, ny) { aim.ty = Math.tanh(nx * 1.1) * .34; aim.tp = Math.tanh(ny * 1.1) * .21; },
    transmit() { if (aim.pulse <= 0 || aim.pulse > .6) { aim.pulse = .001; aim.vp -= .08; aim.flash = 1; } },
    update(dt, t, { on = 0 } = {}) {
      // the mount is heavy: the aim follows on a soft spring
      // the mount is heavy: the aim follows on a soft spring, and its motors cap how fast it can slew
      for (const [k, v, tg] of [['yaw', 'vy', 'ty'], ['pitch', 'vp', 'tp']]) { aim[v] += (-(aim[k] - aim[tg]) * 6 - aim[v] * 4.2) * dt; aim[v] = Math.max(-.5, Math.min(.5, aim[v])); aim[k] += aim[v] * dt; }
      az.rotation.y = aim.yaw; el.rotation.x = -.32 - aim.pitch;
      if (aim.pulse > 0) { aim.pulse += dt / 1.6; if (aim.pulse >= 1) aim.pulse = 0; }
      beamU.uPulse.value = aim.pulse; beamU.uOn.value += (on - beamU.uOn.value) * Math.min(1, dt * 2); beamU.uTime.value = t;
      aim.flash = Math.max(0, (aim.flash || 0) - dt * 2.2);
      beacon.material.color.setScalar(Math.pow(Math.max(0, Math.sin(t * 1.4)), 40) * 3 + .15 + aim.flash * 2.5);
    },
  };
}
