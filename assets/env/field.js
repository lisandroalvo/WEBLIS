// The field: twelve bodies, one per project, hanging in the sky above the plain, with streams of debris.
// Each body has its own geology (baked by tools/asteroids.mjs), spin axis, period and drift. They have
// inertia: a passing cursor can turn them, and they ease back to their own rotation afterwards.
import * as THREE from 'three';
import { icosphere, vertsAt } from './icosphere.js?v=342';

/* the bodies in the order they are baked; ORDER then puts them in the order the work list shows them.
   screen-composed layout for a 16:10 frame: [nx, ny, depth z (toward the viewer), diameter m] */
const LAYOUT = [
  [-.47, .14, 60, 62],      // 01 Dek Noi Dashboard: a faceted shard
  null,                     // 02 Dek Noi Rewards: its moonlet, in orbit around it
  [.31, .5, -150, 48],      // 03 Gifts for Good: cratered
  [.66, -.22, 40, 56],      // 04 Volindo: a contact binary
  [.04, -.06, -40, 74],     // 05 Mediary: the largest, one great crater
  [-.2, -.58, 170, 34],     // 06 Bankshift: a spinning top, close by
  [-.8, -.44, -180, 50],    // 07 Second Servings: a rubble pile
  [.6, .4, 140, 44],        // 08 Captain: a long, bent cigar
  [.42, -.66, -260, 46],    // 09 Kitchen Tune-Up: an eroded block
  [-.28, .62, -320, 54],    // 10 Travelers: two flattened lobes touching
  [.02, .56, 20, 44],       // Riddara: a slab split along clean planes
  [.86, .1, -200, 44],      // Waste Connections: a squat, pitted lump
];
// Gifts for Good, Dek Noi, Riddara, Mediary, Dek Noi Rewards, Volindo, Bankshift, Second Servings, Captain, Kitchen Tune-Up, Travelers, Waste Connections
const ORDER = [2, 0, 10, 4, 1, 3, 5, 6, 7, 8, 9, 11];
const PORTRAIT = [[-.3, .3, 40], null, [.42, .72, -150], [.36, -.1, 40], [-.12, .02, -60], [.2, -.48, 170], [-.5, -.7, -180], [.5, .42, 140], [.46, -.82, -260], [-.42, .66, -320], [-.77, .53, 20], [-.62, -.22, -200]];
const CAM_D = 430, TAN = Math.tan(20 * Math.PI / 180);

const LIGHT = { uSunW: { value: null }, uPlanetW: { value: null } };
let seed = 7;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const randUnit = () => { const z = rnd() * 2 - 1, a = rnd() * 6.2832, s = Math.sqrt(1 - z * z); return new THREE.Vector3(s * Math.cos(a), z, s * Math.sin(a)); };

/* triplanar geology in object space: exposed dark rock on convex faces, regolith dust settled in cavities */
function bodyMaterial(rock, dust, uniforms) {
  const m = new THREE.MeshStandardMaterial({ roughness: 1, metalness: 0, fog: false, side: THREE.DoubleSide });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms, LIGHT, { tRD: { value: rock[0] }, tRN: { value: rock[1] }, tRA: { value: rock[2] }, tDD: { value: dust[0] }, tDN: { value: dust[1] } });
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if (lcIn.x >= 0.) outgoingLight = lcIn;\n#include <opaque_fragment>');
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float ao; varying float vAO; varying vec3 vOP; varying vec3 vON; varying vec3 vNW; varying vec3 vWPos;')
      .replace('#include <fog_vertex>', '#include <fog_vertex>\nvAO = ao; vOP = position; vON = objectNormal;\n{ vec3 nI = objectNormal;\n#ifdef USE_INSTANCING\nnI = mat3(instanceMatrix) * nI;\n#endif\nvNW = normalize(mat3(modelMatrix) * nI); }\n{ vec4 wp = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwp = instanceMatrix * wp;\n#endif\nvWPos = (modelMatrix * wp).xyz; }');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying float vAO; varying vec3 vOP; varying vec3 vON; varying vec3 vNW; varying vec3 vWPos;
        uniform sampler2D tRD, tRN, tRA, tDD, tDN; uniform float uSize, uFocus, uTone, uDive; uniform vec3 uAcc; uniform mat4 modelMatrix; uniform vec3 uSunW, uPlanetW;
        float hh(vec3 p){ p = fract(p * .1031); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
        float vn3(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
          return mix(mix(mix(hh(i), hh(i + vec3(1,0,0)), f.x), mix(hh(i + vec3(0,1,0)), hh(i + vec3(1,1,0)), f.x), f.y),
                     mix(mix(hh(i + vec3(0,0,1)), hh(i + vec3(1,0,1)), f.x), mix(hh(i + vec3(0,1,1)), hh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace('#include <map_fragment>', `
        vec3 gN = normalize(vON), tw = pow(abs(gN), vec3(6.)); tw /= dot(tw, vec3(1.));
        vec3 q = vOP * uSize;                                   // metres on the body
        // the rock texture repeats every few metres; a gentle warp keeps its brightest grains from lining up in rows
        vec3 wq = (vec3(vn3(q / 3.1), vn3(q / 3.1 + 9.2), vn3(q / 3.1 + 17.7)) - .5) * .55;
        vec3 q1 = q / 7.5 + wq, q2 = q / 29. + wq * .4;
        #define TRI(t, p) (texture(t, (p).zy) * tw.x + texture(t, (p).xz) * tw.y + texture(t, (p).xy) * tw.z)
        vec3 rk = mix(TRI(tRD, q1).rgb, TRI(tRD, q2 + .37).rgb, .45);
        { float lr = dot(rk, vec3(.333)); rk /= 1. + 2.5 * max(0., lr - .3); }
        vec3 du = TRI(tDD, q / 3.2).rgb;
        // dust lies in hollows and on gentle ground; rock shows on ridges and fresh faces
        float macro = vn3(q / 18.) * .6 + vn3(q / 6.) * .4;
        float dustM = smoothstep(.55, .95, 1. - vAO + macro * .55);
        vec3 alb = mix(rk * 1.9, du * 1.1, dustM) * (.8 + .4 * macro) * uTone;
        diffuseColor.rgb *= alb;
        vec4 arm = TRI(tRA, q1);`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.55, .9, arm.g), .97, dustM);')
      .replace('#include <normal_fragment_maps>', `
        {
          vec3 s = sign(gN);
          vec3 nX = TRI(tRN, q1).xyz * 2. - 1.;
          vec3 nD = TRI(tDN, q / 3.2).xyz * 2. - 1.;
          vec2 t = mix(nX.xy * 1.5, nD.xy * .9, dustM);
          // build a world-space perturbation around the geometric normal
          vec3 nW = normalize(vNW);
          vec3 up = abs(nW.y) < .99 ? vec3(0., 1., 0.) : vec3(1., 0., 0.);
          vec3 T = normalize(cross(up, nW)), B = cross(nW, T);
          normal = normalize((viewMatrix * vec4(normalize(nW + T * t.x + B * t.y), 0.)).xyz);
        }`)
      .replace('#include <aomap_fragment>', `
        float ambientOcclusion = vAO;
        // entering a project: no portal and no glow. The view flies into the rock itself: the surface darkens as it
        // fills the frame (the visitor's own shadow), and once through the shell the inside is solid stone in beds,
        // lit only by a lamp travelling with the visitor, falling to darkness as the dive ends
        vec3 lcIn = vec3(-1.);
        // the inner faces exist only for the way in: seen from outside they would show through hairline gaps in the mesh
        if (!gl_FrontFacing && (uDive < .001 || length(cameraPosition - modelMatrix[3].xyz) > length(vWPos - modelMatrix[3].xyz) * .995)) discard;
        if (uDive > .001) {
          vec3 cW = modelMatrix[3].xyz;
          float rad = max(length(vWPos - cW), 1e-3);
          float dc = length(cameraPosition - vWPos) / rad;                 // distance from the eye, in radii
          if (!gl_FrontFacing) {
            vec3 ax = normalize(vec3(.35, 1., .2));
            float bd = dot(q, ax) / 2.4 + vn3(q / 7.) * .7;
            float lyr = fract(sin(floor(bd) * 91.7) * 43758.5);
            vec3 alb = vec3(.37, .33, .29) * (.6 + .6 * lyr) * (.7 + .6 * vn3(q / 1.3)) * (.9 + .1 * smoothstep(.0, .08, fract(bd)));
            alb = mix(alb, uAcc * .4 + alb * .5, step(.88, lyr) * .22);
            float lamp = 1. / (1. + 9. * dc * dc);
            float fall = 1. - smoothstep(.62, .96, uDive);
            lcIn = alb * vec3(1., .9, .78) * lamp * 1.6 * fall + uAcc * .006 * fall;
          } else {
            float near = smoothstep(1.3, .2, dc) * smoothstep(.04, .3, uDive);
            diffuseColor.rgb *= 1. - .96 * near;
          }
        }
        reflectedLight.indirectDiffuse *= ambientOcclusion;
        reflectedLight.directDiffuse *= mix(1., vAO, .35);
        // attention: a soft fill from the viewer's side, like a bounce card, when the cursor is near
        { vec3 vd = normalize(vViewPosition); float w = max(0., dot(normal, vd) * .6 + .4);
          reflectedLight.indirectDiffuse += diffuseColor.rgb * w * uFocus * .16 * ambientOcclusion; }
        // against the light: warm rims where the sun grazes the far side, and blue planetshine from above
        { vec3 nW = normalize((vec4(normal, 0.) * viewMatrix).xyz), vW = normalize(cameraPosition - vWPos);
          float fr = pow(1. - max(dot(nW, vW), 0.), 3.);
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., .78, .52) * (fr * 6. + .5) * smoothstep(-.25, .6, dot(nW, uSunW)) * vAO;
          reflectedLight.directDiffuse += diffuseColor.rgb * vec3(1., .86, .7) * max(0., dot(nW, uSunW) + .55) / 1.55 * .45 * vAO;    // soft wrap: the sun's spill around the body
          reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(.32, .42, .62) * max(0., dot(nW, uPlanetW)) * .07 * ambientOcclusion; }`);
  };
  m.customProgramCacheKey = () => 'body';
  return m;
}

export async function createField({ DIR, fetchBin, tex, rocks, narrow, sun, planet }) {
  LIGHT.uSunW.value = sun; LIGHT.uPlanetW.value = planet;
  const b = await fetchBin(`${DIR}asteroids.bin?v=3`), head = new Float32Array(b, 0, 2);
  const count = head[0], NV = head[1], ranges = new Float32Array(b, 8, count * 2);
  const LEVEL = narrow ? 5 : 6;
  const { P, faces } = icosphere(LEVEL);
  const nv = vertsAt(LEVEL);
  const fine = new THREE.BufferAttribute(faces[LEVEL], 1), coarse = new THREE.BufferAttribute(faces[narrow ? 4 : 3], 1);
  const [rock, dust] = await Promise.all([
    Promise.all(['diff', 'nor_gl', 'arm'].map((m, i) => tex(`${DIR}stone/dark_rock_${m}_1k.jpg`, i === 0))),
    Promise.all(['diff', 'nor_gl'].map((m, i) => tex(`${DIR}ground/moon_dusted_02_${m}_1k.jpg`, i === 0))),
  ]);

  const group = new THREE.Group();
  const bodies = [];
  let o = 8 + count * 8;
  for (let i = 0; i < count; i++) {
    const keep = seed; if (i === 10) seed = 4211; if (i === 11) seed = 5119;                 // the eleventh and twelfth draw their own numbers: the rest of the field stays as it was
    const Q = new Uint16Array(b, o, NV); o += NV * 2;
    const A = new Uint8Array(b, o, NV); o += NV;
    const lo = ranges[i * 2], hi = ranges[i * 2 + 1];
    const pos = new Float32Array(nv * 3);
    for (let v = 0; v < nv; v++) { const r = lo + Q[v] / 65535 * (hi - lo); pos[v * 3] = P[v * 3] * r; pos[v * 3 + 1] = P[v * 3 + 1] * r; pos[v * 3 + 2] = P[v * 3 + 2] * r; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('ao', new THREE.BufferAttribute(A.slice(0, nv), 1, true));
    g.setIndex(fine); g.computeVertexNormals(); g.computeBoundingSphere();
    const gc = new THREE.BufferGeometry();
    ['position', 'normal', 'ao'].forEach((k) => gc.setAttribute(k, g.getAttribute(k)));
    gc.setIndex(coarse); gc.boundingSphere = g.boundingSphere;
    const lay = LAYOUT[i] || [0, 0, 0, 16];
    const U = { uSize: { value: lay[3] / 2 }, uFocus: { value: 0 }, uTone: { value: (.9 + rnd() * .22) * 6.5 }, uDive: { value: 0 }, uAcc: { value: new THREE.Color(1, .8, .55) } };
    const mesh = new THREE.Mesh(g, bodyMaterial(rock, dust, U));
    mesh.scale.setScalar(lay[3] / 2);
    mesh.frustumCulled = false;
    const axis = randUnit(); axis.y += .6 * Math.sign(axis.y || 1); axis.normalize();
    const period = 90 + rnd() * 300;
    const body = {
      i, lay: i, mesh, fine: g, coarse: gc, U, size: lay[3], radius: lay[3] / 2 * hi,
      base: new THREE.Vector3(), home: new THREE.Vector3(), pos: new THREE.Vector3(), off: new THREE.Vector3(), offV: new THREE.Vector3(),
      w0: axis.clone().multiplyScalar(6.2832 / period * (rnd() < .5 ? -1 : 1)), w: new THREE.Vector3(),
      drift: { r: 3 + rnd() * 9, p: 160 + rnd() * 260, ph: rnd() * 6.28, bob: 1.5 + rnd() * 4, bp: 50 + rnd() * 90 },
      focus: 0, near: 0, push: new THREE.Vector3(),
    };
    body.w.copy(body.w0);
    mesh.quaternion.setFromEuler(new THREE.Euler(rnd() * 6.28, rnd() * 6.28, rnd() * 6.28));
    group.add(mesh); bodies.push(body);
    if (i >= 10) seed = keep;
  }
  // the moonlet: Dek Noi Rewards circles Dek Noi Dashboard
  const moon = bodies[1], parent = bodies[0];
  moon.orbit = { r: 58, p: 84, ph: 1.2, tilt: new THREE.Quaternion().setFromEuler(new THREE.Euler(.38, 0, .22)) };

  /* debris: fragments shaped like their parents (coarse meshes), and a few scanned rocks drifting close to the lens */
  const debris = [];
  const fragMat = bodyMaterial(rock, dust, { uSize: { value: 3 }, uFocus: { value: 0 }, uTone: { value: 5 }, uDive: { value: 0 }, uAcc: { value: new THREE.Color() } });
  const kinds = [0, 2, 6, 8].map((i) => ({ geo: bodies[i].coarse, mat: fragMat, list: [] }));
  const near = rocks.map((R) => ({ geo: R.far, mat: R.mat, list: [] }));
  const addDebris = (n, at, spread, sizeRange, stream, pool = kinds) => {
    for (let k = 0; k < n; k++) {
      const d = pool[(rnd() * pool.length) | 0];
      const p = stream ? stream(rnd()) : at.clone().add(randUnit().multiplyScalar(spread * Math.cbrt(rnd())));
      d.list.push({ p0: p, axis: randUnit(), w: (rnd() - .5) * .5, q0: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)),
        s: sizeRange[0] * Math.pow(sizeRange[1] / sizeRange[0], Math.pow(rnd(), 2.4)), drift: (rnd() - .5) * .6, ph: rnd() * 6.28, v: new THREE.Vector3(), off: new THREE.Vector3() });
    }
  };
  const lp = (nx, ny, z) => new THREE.Vector3(nx * (CAM_D - z) * TAN * 1.6, ny * (CAM_D - z) * TAN, z);
  addDebris(120, lp(-.47, .14, 60), 110, [.4, 3.5]);                                                        // around the shard and its moonlet
  addDebris(70, lp(-.8, -.44, -180), 110, [.5, 4.5]);                                                     // shed by the rubble pile
  addDebris(260, null, 0, [.4, 3.2], (t) => new THREE.Vector3(-620 + t * 1240, 260 - t * 420 + (rnd() - .5) * 70, -300 + (rnd() - .5) * 220));   // a long stream behind
  addDebris(22, null, 0, [.3, 1.8], () => new THREE.Vector3((rnd() - .5) * 240, (rnd() - .5) * 130, 260 + rnd() * 110), near);               // close by, past the lens
  [...kinds, ...near].forEach(({ geo, mat, list }) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    im.frustumCulled = false; group.add(im); debris.push({ im, list });
  });

  // each project keeps its own asteroid and place; only the index follows the work list
  const baked = bodies.slice(); ORDER.forEach((n, i) => { bodies[i] = baked[n]; bodies[i].i = i; });

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);
  let portrait = false;

  function layout(aspect) {
    portrait = aspect < .9;
    bodies.forEach((B) => {
      if (!LAYOUT[B.lay]) return;
      const [nx, ny, z] = portrait ? PORTRAIT[B.lay] : LAYOUT[B.lay];
      const ax = portrait ? Math.max(aspect, .5) : 1.6;
      B.home.set(nx * (CAM_D - z) * TAN * ax, ny * (CAM_D - z) * TAN * (portrait ? 1.25 : 1), z);
      if (!B.placed) { B.base.copy(B.home); B.placed = true; }
    });
  }

  /** dt seconds, t seconds; pick = { i, vx, vy } cursor velocity over a body in world units/s */
  const gRay = new THREE.Ray(), gInv = new THREE.Matrix4(), gCp = new THREE.Vector3(), gD = new THREE.Vector3(), gT = new THREE.Vector3();
  function update(dt, t, { touch, viewDir, select = -1, still = false, grav = null } = {}) {
    const k = 1 - Math.exp(-dt / 1.4);
    // the cursor as a small gravity well along its ray: everything below is in the field's own frame
    const gk = grav && !still ? grav.k : 0;
    if (gk > .001) { gInv.copy(group.matrixWorld).invert(); gRay.copy(grav.ray).applyMatrix4(gInv); gRay.direction.normalize(); }
    bodies.forEach((B) => {
      B.base.lerp(B.home, 1 - Math.exp(-dt / 1.2));
      // spring the offset (attention, making way) with a little overshoot: inertia, not tweening
      const want = v.copy(B.push);
      B.offV.addScaledVector(v.sub(B.off), dt * 3.2).multiplyScalar(Math.exp(-dt * 2.6));
      B.off.addScaledVector(B.offV, dt);
      if (B.orbit) {
        const a = (still ? 0 : t) / B.orbit.p * 6.2832 + B.orbit.ph;
        v.set(Math.cos(a) * B.orbit.r, 0, Math.sin(a) * B.orbit.r).applyQuaternion(B.orbit.tilt);
        B.pos.copy(parent.pos).add(v);
      } else {
        const d = B.drift, a = (still ? 0 : t) / d.p * 6.2832 + d.ph;
        B.pos.set(B.base.x + Math.cos(a) * d.r, B.base.y + Math.sin((still ? 0 : t) / d.bp * 6.2832 + d.ph) * d.bob, B.base.z + Math.sin(a) * d.r).add(B.off);
      }
      // rotation: ease back toward its own spin, slower while it has attention
      const target = v.copy(B.w0).multiplyScalar(1 - .8 * B.focus);
      B.w.lerp(target, k);
      if (touch && touch.i === B.i) { B.w.lerp(touch.omega, 1 - Math.exp(-dt / .5)); if (B.w.length() > 1.1) B.w.setLength(1.1); }
      if (!still) {
        const ang = B.w.length() * dt;
        if (ang > 1e-7) { q.setFromAxisAngle(v.copy(B.w).normalize(), ang); B.mesh.quaternion.premultiply(q); }
      }
      // a body the cursor passes close to feels it: a slight extra turn and a little more light, never a pull
      let near = 0;
      if (gk > .001) {
        const R = B.radius * (B.mesh.scale.x || 1);
        gRay.closestPointToPoint(B.pos, gCp);
        const dist = gCp.distanceTo(B.pos);
        near = gk * Math.max(0, 1 - Math.max(0, dist - R) / (R * 1.6));
        if (near > .01 && !B.focus) { gT.crossVectors(gRay.direction, gD.subVectors(B.pos, gCp)).normalize(); B.w.addScaledVector(gT, near * dt * .05); }
      }
      B.mesh.position.copy(B.pos);
      B.U.uFocus.value += (Math.max(B.focus, near * .16) - B.U.uFocus.value) * (1 - Math.exp(-dt / .35));
    });
    debris.forEach(({ im, list }) => {
      list.forEach((d, j) => {
        const tt = still ? 0 : t;
        if (gk > .001) {
          // drawn toward the ray and carried a little around it, more for the small pieces than the large
          v.copy(d.p0).add(d.off);
          gRay.closestPointToPoint(v, gCp);
          const dist = gCp.distanceTo(v), along = gCp.distanceTo(gRay.origin), rr = Math.max(14, along * .12);
          if (dist < rr && dist > .01) {
            const f = gk * (1 - dist / rr) ** 2 / (1 + d.s * .5) * 15;
            gD.subVectors(gCp, v).divideScalar(dist);
            gT.crossVectors(gRay.direction, gD);
            d.v.addScaledVector(gD, f * dt * Math.min(1, dist / (rr * .25))).addScaledVector(gT, f * .7 * dt);
            if (d.v.lengthSq() > 400) d.v.setLength(20);
          }
        }
        d.off.addScaledVector(d.v, dt); d.v.multiplyScalar(Math.exp(-dt * .7)); d.off.multiplyScalar(Math.exp(-dt * .12));
        v.copy(d.p0).add(d.off); v.x += Math.sin(tt * .01 + d.ph) * 4 * d.drift; v.y += Math.cos(tt * .013 + d.ph) * 2;
        q.setFromAxisAngle(d.axis, d.w * tt).multiply(d.q0);
        m4.compose(v, q, one.set(d.s, d.s * .8, d.s));
        im.setMatrixAt(j, m4);
      });
      im.instanceMatrix.needsUpdate = true;
    });
  }

  /** a gentle breath of air from the cursor through the debris: pieces near the ray drift aside */
  function stir(ray, vel, strength) {
    debris.forEach(({ list }) => list.forEach((d) => {
      v.copy(d.p0).add(d.off).applyMatrix4(group.matrixWorld);
      const dist = ray.distanceToPoint(v), dd = ray.origin.distanceTo(v);
      const rr = Math.max(6, dd * .03);
      if (dist < rr) d.v.addScaledVector(vel, strength * (1 - dist / rr) / (1 + d.s * .4));
    }));
  }

  /** LOD: the full meshes only when the camera is among them */
  function lod(near) { bodies.forEach((B) => { B.mesh.geometry = near ? B.fine : B.coarse; }); }

  layout(16 / 10);
  return { group, bodies, debris, update, layout, lod, stir, get portrait() { return portrait; } };
}
