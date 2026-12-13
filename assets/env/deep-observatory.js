// The broadcast observatory (Channel): an illustration, built from primitives. A truss spine carries a turning
// habitat ring on four spokes, a counter-turning radiator ring, solar arrays and radiators, a high-gain dish that tracks,
// and at its head a projector array: three gimballed turrets, each aimed at its screen, their lenses lit from inside.
// Metals reflect the nebula itself (an environment rendered from its own image), so the station sits in its light.
import * as THREE from 'three';

const rnd = ((s) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646)(9091);

/* a solar array's face: blue-black cells in a silver grid */
function cellTexture() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#0b1220'; g.fillRect(0, 0, 256, 128);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 16; x++) {
    const v = 14 + Math.floor(rnd() * 10); g.fillStyle = `rgb(${v - 4},${v + 2},${v + 22})`; g.fillRect(x * 16 + 1, y * 16 + 1, 14, 14);
  }
  g.strokeStyle = 'rgba(190,200,215,.55)'; g.lineWidth = 1;
  for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x + .5, 0); g.lineTo(x + .5, 128); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/* crinkled foil, for the insulation round the hub */
function foilTexture() {
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  g.fillStyle = '#808080'; g.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 380; i++) { const v = 90 + Math.floor(rnd() * 90); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); const x = rnd() * 128, y = rnd() * 128, r = 2 + rnd() * 7; g.moveTo(x, y); for (let k = 0; k < 4; k++) g.lineTo(x + (rnd() - .5) * r * 2, y + (rnd() - .5) * r * 2); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 2); return t;
}

export function createObservatory(S, { nebulaTex }) {
  const obs = new THREE.Group();
  /* reflections: the nebula's own image on a sphere, blue above and rust below, pre-filtered for rough metal */
  let env = null;
  try {
    const pm = new THREE.PMREMGenerator(S.renderer), es = new THREE.Scene();
    const sm = new THREE.MeshBasicMaterial({ map: nebulaTex, side: THREE.BackSide, color: new THREE.Color(1.6, 1.4, 1.3) });
    es.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), sm));
    env = pm.fromScene(es, .02).texture; pm.dispose(); sm.dispose();
  } catch { env = null; }
  const M = (o) => new THREE.MeshStandardMaterial({ envMap: env, envMapIntensity: .55, ...o });
  const hull = M({ color: 0x8f8c87, metalness: .45, roughness: .5 });
  const white = M({ color: 0xa9a7a2, metalness: .05, roughness: .7 });
  const dark = M({ color: 0x2a2b2f, metalness: .75, roughness: .38 });
  const steel = M({ color: 0x6f7176, metalness: .85, roughness: .4 });
  const foil = M({ color: 0xa87c3c, metalness: 1, roughness: .34, bumpMap: foilTexture(), bumpScale: .6 });
  const cells = M({ map: cellTexture(), metalness: .55, roughness: .2, color: 0xffffff });
  const glass = new THREE.MeshBasicMaterial({ color: new THREE.Color(.55, .75, 1.4) });
  const windows = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.2, .8) });

  /* struts: one instanced mesh for every thin member, so a lot of structure costs one draw */
  const strutG = new THREE.CylinderGeometry(.35, .35, 1, 5); strutG.translate(0, .5, 0);
  const struts = []; const up = new THREE.Vector3(0, 1, 0);
  const strut = (a, b, r = 1) => struts.push([a.clone(), b.clone(), r]);
  // the spine: a square truss along the spin axis (z), braced in every bay
  const sq = [[-3, -3], [3, -3], [3, 3], [-3, 3]];
  for (let z = -84; z < 30; z += 6) {
    for (let k = 0; k < 4; k++) {
      const [x0, y0] = sq[k], [x1, y1] = sq[(k + 1) % 4];
      strut(new THREE.Vector3(x0, y0, z), new THREE.Vector3(x0, y0, z + 6), 1.3);
      strut(new THREE.Vector3(x0, y0, z), new THREE.Vector3(x1, y1, z), .8);
      strut(new THREE.Vector3(x0, y0, z), new THREE.Vector3(x1, y1, z + 6), .6);
    }
  }
  /* the habitat ring: a pressurized torus in 24 segments with docking collars and lit windows, four truss spokes */
  const ring = new THREE.Group();
  ring.add(new THREE.Mesh(new THREE.TorusGeometry(60, 3.4, 22, 192), hull));
  for (const z of [-4.4, 4.4]) ring.add(new THREE.Mesh(new THREE.TorusGeometry(60, .9, 8, 192).translate(0, 0, z), dark));
  const modG = new THREE.CapsuleGeometry(4.2, 9, 6, 16); modG.rotateX(Math.PI / 2);
  const winG = new THREE.BoxGeometry(.5, .5, 7.5);
  for (let i = 0; i < 24; i++) {
    const a = i / 24 * Math.PI * 2, ca = Math.cos(a), sa = Math.sin(a);
    if (i % 2 === 0) {
      const m = new THREE.Mesh(modG, i % 6 === 0 ? foil : white); m.position.set(ca * 60, sa * 60, 0); m.rotation.z = a; ring.add(m);
      const w = new THREE.Mesh(winG, windows); w.position.set(ca * 64.3, sa * 64.3, 0); w.rotation.z = a; ring.add(w);
    } else {
      const c = new THREE.Mesh(new THREE.CylinderGeometry(4.6, 4.6, 1.6, 20), dark); c.position.set(ca * 60, sa * 60, 0); c.rotation.z = a; ring.add(c);
    }
  }
  const spokeStruts = [];
  for (let s = 0; s < 4; s++) {
    const a = s / 4 * Math.PI * 2 + .4, d = new THREE.Vector3(Math.cos(a), Math.sin(a), 0), n = new THREE.Vector3(-d.y, d.x, 0);
    for (let r = 10; r < 57; r += 6) for (const o of [-1.6, 1.6]) {
      spokeStruts.push([d.clone().multiplyScalar(r).addScaledVector(n, o), d.clone().multiplyScalar(r + 6).addScaledVector(n, o), 1]);
      spokeStruts.push([d.clone().multiplyScalar(r).addScaledVector(n, o), d.clone().multiplyScalar(r + 6).addScaledVector(n, -o), .6]);
    }
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 47, 10), steel); tube.position.copy(d.clone().multiplyScalar(33.5)).add(new THREE.Vector3(0, 0, 2.4)); tube.rotation.z = a - Math.PI / 2; ring.add(tube);
  }
  ring.add(instanced(spokeStruts, steel));
  obs.add(ring);
  /* the hub: bearing, foil-wrapped core, a counter-turning ring of radiator fins */
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(9, 9, 30, 48), foil); hub.rotation.x = Math.PI / 2; obs.add(hub);
  for (const z of [-15, 15, -8, 8]) { const b = new THREE.Mesh(new THREE.CylinderGeometry(10.4, 10.4, 1.6, 48), Math.abs(z) > 10 ? steel : dark); b.rotation.x = Math.PI / 2; b.position.z = z; obs.add(b); }
  const fins = new THREE.Group();
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; const f = new THREE.Mesh(new THREE.BoxGeometry(14, .35, 7), white); f.position.set(Math.cos(a) * 19, Math.sin(a) * 19, -24); f.rotation.z = a; fins.add(f); }
  fins.add(new THREE.Mesh(new THREE.TorusGeometry(12, .8, 8, 64).translate(0, 0, -24), steel));
  obs.add(fins);
  /* solar arrays and radiators on the aft spine */
  for (const z of [-50, -72]) for (const sgn of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(.6, .6, 18, 8), steel); arm.rotation.z = Math.PI / 2; arm.position.set(sgn * 12, 0, z); obs.add(arm);
    const wing = new THREE.Group(); wing.position.set(sgn * 21, 0, z);
    for (let k = 0; k < 3; k++) {
      const p = new THREE.Mesh(new THREE.BoxGeometry(15, .3, 11), cells); p.position.x = sgn * (8 + k * 15.6); wing.add(p);
      const fr = new THREE.Mesh(new THREE.BoxGeometry(15.4, .5, .5), steel); fr.position.set(sgn * (8 + k * 15.6), 0, 5.6); wing.add(fr);
      const fr2 = fr.clone(); fr2.position.z = -5.6; wing.add(fr2);
    }
    wing.rotation.x = .35; obs.add(wing);
  }
  for (const sgn of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(.4, 22, 13), white); r.position.set(0, sgn * 15, -36); obs.add(r); const rb = new THREE.Mesh(new THREE.BoxGeometry(.6, 22.4, .6), steel); rb.position.set(0, sgn * 15, -29.5); obs.add(rb); }
  /* the high-gain dish on its boom, tracking slowly */
  const dishG = new THREE.Group(); dishG.position.set(0, -10, -84);
  const prof = []; for (let i = 0; i <= 16; i++) { const r = i / 16 * 13; prof.push(new THREE.Vector2(r, r * r / 26)); }
  const bowl = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), M({ color: 0xe6e3dc, metalness: .25, roughness: .4, side: THREE.DoubleSide })); bowl.rotation.x = Math.PI / 2; dishG.add(bowl);
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2; const l = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, 12, 5), steel); l.position.set(Math.cos(a) * 5, Math.sin(a) * 5, 7); l.lookAt(dishG.localToWorld(new THREE.Vector3(0, 0, 12))); l.rotateX(Math.PI / 2); dishG.add(l); }
  const horn = new THREE.Mesh(new THREE.ConeGeometry(1.2, 3, 12), dark); horn.rotation.x = -Math.PI / 2; horn.position.z = 11; dishG.add(horn);
  obs.add(dishG);
  strut(new THREE.Vector3(0, -3, -84), new THREE.Vector3(0, -10, -84), 1.6);

  /* the projector head: a flared barrel with baffle rings, and three gimballed turrets round it */
  const headP = []; [[0, 0], [7, 0], [7.5, 2], [8.5, 14], [11, 22], [11.6, 23]].forEach(([r, z]) => headP.push(new THREE.Vector2(r, z)));
  const head = new THREE.Mesh(new THREE.LatheGeometry(headP, 48), hull); head.rotation.x = Math.PI / 2; head.position.z = 30; obs.add(head);
  for (const z of [36, 42, 48]) { const b = new THREE.Mesh(new THREE.TorusGeometry(8.6 + (z - 36) * .2, .35, 6, 48).translate(0, 0, z), dark); obs.add(b); }
  const lensMain = new THREE.Mesh(new THREE.CircleGeometry(7.2, 48), glass); lensMain.position.z = 38; obs.add(lensMain);
  for (let k = 0; k < 4; k++) { const v = new THREE.Mesh(new THREE.BoxGeometry(14.5, .3, .3), dark); v.rotation.z = k * Math.PI / 4; v.position.z = 40; obs.add(v); }
  const turrets = [0, 1, 2].map((i) => {
    const a = (i / 3) * Math.PI * 2 + .6, base = new THREE.Group();
    base.position.set(Math.cos(a) * 15, Math.sin(a) * 15, 30); obs.add(base);
    const yoke = new THREE.Mesh(new THREE.TorusGeometry(3.2, .45, 8, 24, Math.PI), steel); yoke.rotation.y = Math.PI / 2; base.add(yoke);
    const gimbal = new THREE.Group(); base.add(gimbal);
    const bp = []; [[0, -4], [2.2, -4], [2.4, 3], [3.1, 5.5], [3.2, 6]].forEach(([r, z]) => bp.push(new THREE.Vector2(r, z)));
    const barrel = new THREE.Mesh(new THREE.LatheGeometry(bp, 24), i === 1 ? foil : hull); barrel.rotation.x = Math.PI / 2; gimbal.add(barrel);
    const lensMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(.6, .8, 1.5) });
    const lens = new THREE.Mesh(new THREE.CircleGeometry(2.6, 24), lensMat); lens.position.z = 5.4; gimbal.add(lens);
    const strutA = new THREE.Mesh(new THREE.CylinderGeometry(.4, .4, 15, 6), steel); strutA.position.set(-Math.cos(a) * 7.5, -Math.sin(a) * 7.5, 0); strutA.rotation.z = a + Math.PI / 2; base.add(strutA);
    return { base, gimbal, lens, lensMat, emit: new THREE.Vector3(0, 0, 5.6), recoil: 0 };
  });
  obs.add(instanced(struts, steel));
  /* navigation lights: red and green either side, a white strobe at the head */
  const navs = [[0xff2a1a, [-11.6, 0, 52]], [0x22ff66, [11.6, 0, 52]], [0xffffff, [0, 12, -84]]].map(([c, p]) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(3) }); const l = new THREE.Mesh(new THREE.SphereGeometry(.7, 8, 6), m); l.position.set(...p); obs.add(l); return m;
  });

  const aim = new THREE.Vector3(), inv = new THREE.Matrix4(), qT = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  const qD = new THREE.Quaternion(), qA = new THREE.Quaternion(), wp = new THREE.Vector3(); let wakeK = 0;
  return {
    obs, ring, turrets,
    /** where turret i's light leaves it, in the world */
    emitter(i, out) { return turrets[i].lens.getWorldPosition(out); },
    update(dt, t, { targets, hov, on, aim: aimAt, camera, ptr, reduced }) {
      ring.rotation.z = t * .05; fins.rotation.z = -t * .08;
      // the dish sweeps slowly on its own; given the pointer it slews to it, as a tracking antenna would, and holds
      qD.copy(dishG.quaternion);
      if (aimAt && !reduced) { dishG.lookAt(aimAt); qA.copy(dishG.quaternion); }
      else { dishG.rotation.set(Math.sin(t * .09) * .2, Math.sin(t * .13) * .35, 0); qA.copy(dishG.quaternion); }
      dishG.quaternion.copy(qD).slerp(qA, Math.min(1, dt * (aimAt ? 2.2 : .8)));
      // near the station itself the pointer wakes it: the windows warm and the lights come up
      let wake = 0;
      if (ptr && camera) { obs.getWorldPosition(wp).project(camera); const dx = (ptr.x - wp.x) * camera.aspect, dy = ptr.y - wp.y; wake = Math.exp(-(dx * dx + dy * dy) * 18); }
      wakeK += (wake - wakeK) * Math.min(1, dt * 4);
      windows.color.setRGB(1.5 + 1.4 * wakeK, 1.2 + .9 * wakeK, .8 + .3 * wakeK);
      obs.updateMatrixWorld(true);
      turrets.forEach((tr, i) => {
        // each turret turns on its gimbal to its screen; the one in focus settles on it exactly, kicks a little, glows
        inv.copy(tr.base.matrixWorld).invert(); aim.copy(targets[i]).applyMatrix4(inv);
        m4.lookAt(aim, new THREE.Vector3(), new THREE.Vector3(0, 1, 0)); qT.setFromRotationMatrix(m4);
        const wob = hov === i ? 0 : .04 * Math.sin(t * .7 + i * 2);
        tr.gimbal.quaternion.slerp(qT, Math.min(1, dt * (hov === i ? 6 : 2))); tr.gimbal.rotateY(wob * dt);
        tr.recoil += ((hov === i ? 1 : 0) - tr.recoil) * Math.min(1, dt * 5);
        tr.gimbal.position.z = -.6 * Math.sin(Math.min(1, tr.recoil) * Math.PI);
        const k = .5 + 1.6 * on[i] + .5 * wakeK; tr.lensMat.color.setRGB(.6 * k, .8 * k, 1.5 * k);
      });
      // lights blink: port and starboard steady, the strobe twice a second and a half
      navs[2].color.setScalar(((t * .66) % 1) < .06 ? 6 : .2);
      navs[0].color.setRGB(3 * (.7 + .3 * Math.sin(t * 2)), .3, .2); navs[1].color.setRGB(.2, 3 * (.7 + .3 * Math.sin(t * 2 + 1)), .5);
    },
  };
}

function instanced(list, mat) {
  const g = new THREE.CylinderGeometry(.35, .35, 1, 5); g.translate(0, .5, 0);
  const im = new THREE.InstancedMesh(g, mat, list.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), d = new THREE.Vector3(), sc = new THREE.Vector3();
  list.forEach(([a, b, r], i) => { d.subVectors(b, a); const L = d.length(); q.setFromUnitVectors(up, d.normalize()); sc.set(r, L, r); m.compose(a, q, sc); im.setMatrixAt(i, m); });
  im.instanceMatrix.needsUpdate = true; return im;
}
