// Pebbles on the interactive ground: scanned rock, a few centimetres across. A touch that passes them
// sweeps them aside; they slide and roll with lunar friction, knock into one another, plough their
// own little furrows in the regolith, and come to rest.
import * as THREE from 'three';

const MU_G = .62 * 1.62;          // sliding friction × lunar gravity: they travel further than on Earth

export function createPebbles({ rocks, heightAt, region, sand, count }) {
  let s = 99; const rnd = () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
  const P = [];
  const [ox, oz] = [region.origin.x, region.origin.y], size = region.size;
  for (let i = 0; i < count; i++) {
    // denser near the visitor, where they are large enough to read
    const u = rnd(), w = rnd();
    const x = ox + size * (.04 + .92 * u), z = oz + size * (.3 + .66 * Math.pow(w, .7));
    const r = .02 + Math.pow(rnd(), 2.6) * .11;
    P.push({ x, z, vx: 0, vz: 0, r, k: (rnd() * rocks.length) | 0, q: new THREE.Quaternion().setFromEuler(new THREE.Euler(rnd() * 6, rnd() * 6, rnd() * 6)), sink: .25 + rnd() * .2, y: 0, moving: false });
  }
  P.forEach((p) => { p.y = heightAt(p.x, p.z); });

  const meshes = rocks.map((R, k) => {
    const list = P.filter((p) => p.k === k);
    const im = new THREE.InstancedMesh(R.far, R.mat, Math.max(1, list.length));
    im.count = list.length; im.castShadow = true; im.receiveShadow = true; im.frustumCulled = false;
    const bb = R.far.boundingBox, w = Math.max(bb.max.x - bb.min.x, bb.max.z - bb.min.z), hgt = bb.max.y - bb.min.y;
    return { im, list, w, hgt, minY: bb.min.y };
  });
  const m4 = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3(), q = new THREE.Quaternion(), ax = new THREE.Vector3();
  function write() {
    meshes.forEach(({ im, list, w, hgt, minY }) => {
      list.forEach((p, j) => {
        const k = (2 * p.r) / w;
        v.set(p.x, p.y - minY * k - hgt * k * p.sink, p.z);
        m4.compose(v, p.q, sc.set(k, k, k)); im.setMatrixAt(j, m4);
      });
      im.instanceMatrix.needsUpdate = true;
    });
  }
  write();

  return {
    objects: meshes.map((m) => m.im),
    /** a touch sweeping from a to b (world x,z) at speed (m/s), radius r */
    sweep(a, b, r, speed) {
      const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1e-6, ux = dx / L, uz = dz / L;
      for (const p of P) {
        const t = Math.max(0, Math.min(1, ((p.x - a[0]) * dx + (p.z - a[1]) * dz) / (L * L)));
        const cx = a[0] + dx * t, cz = a[1] + dz * t, ex = p.x - cx, ez = p.z - cz, d = Math.hypot(ex, ez);
        if (d > r + p.r) continue;
        // pushed along the stroke and out to its side, lighter stones further
        const side = d > 1e-4 ? 1 / d : 0, push = Math.min(2.2, speed * .55) * (1 - d / (r + p.r) * .5) / (1 + p.r * 18);
        p.vx += (ux * .75 + ex * side * .45) * push; p.vz += (uz * .75 + ez * side * .45) * push;
        p.moving = true;
      }
    },
    update(dt) {
      let any = false;
      for (const p of P) {
        if (!p.moving) continue;
        any = true;
        const sp = Math.hypot(p.vx, p.vz);
        if (sp < .01) { p.vx = p.vz = 0; p.moving = false; continue; }
        const dec = Math.min(sp, MU_G * dt), f = (sp - dec) / sp;
        const nx = p.x + p.vx * dt, nz = p.z + p.vz * dt;
        // roll: rotation about the axis lying across the direction of travel
        ax.set(p.vz, 0, -p.vx).normalize(); q.setFromAxisAngle(ax, sp * dt / p.r * .6); p.q.premultiply(q);
        // a pebble leaves a faint furrow as it goes
        if (sand && sp > .05) sand.stroke([p.x, p.z], [nx, nz], p.r * .7, Math.min(.004, p.r * .12), .5);
        p.x = nx; p.z = nz; p.vx *= f; p.vz *= f; p.y = heightAt(p.x, p.z);
        if (p.x < ox + 1 || p.z < oz + 1 || p.x > ox + size - 1 || p.z > oz + size - 1) { p.vx = -p.vx * .3; p.vz = -p.vz * .3; }
      }
      if (any) {
        // knocks: separate overlapping stones and exchange momentum
        for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) {
          const a = P[i], b = P[j]; if (!a.moving && !b.moving) continue;
          const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz), m = a.r + b.r;
          if (d >= m || d < 1e-6) continue;
          const nx = dx / d, nz = dz / d, o = (m - d) / 2;
          a.x -= nx * o; a.z -= nz * o; b.x += nx * o; b.z += nz * o;
          const ma = a.r ** 3, mb = b.r ** 3, rel = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
          if (rel > 0) { const J = 1.6 * rel / (1 / ma + 1 / mb); a.vx -= J / ma * nx; a.vz -= J / ma * nz; b.vx += J / mb * nx; b.vz += J / mb * nz; a.moving = b.moving = true; }
        }
        write();
      }
      return any;
    },
  };
}
