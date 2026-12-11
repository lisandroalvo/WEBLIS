// Art-directed compositions. Each is one camera, one sun, one sculpture on the same plain.
import { makeTerrain } from './terrain.js?v=30';
const n3 = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };

export const COMPOSITIONS = {
  // I. THRESHOLD: a carved stele with a single precise void, raked by low side light.
  threshold: {
    sculpt: 'a', stone: 'dark_rock', tile: 19, stoneNS: .45, stoneRough: [.42, .8],
    site: { cam: [0, 0], sculpt: [52, -310], heading: .07, plinth: 30 },
    yaw: -.16, sink: 1.6,
    eye: 1.75, look: [40, 25, -310], fov: 26,
    sun: n3(-.9, .2, .4), sunI: 3.4, stoneTint: 2.1, exposure: 2.35,
    planet: { dir: n3(-.17, .25, -1), size: .028 },
    aperture: { c: [0, 33], r: 12.5, front: 3.4 },
  },
  // II. PROCESSION: a ring of dressed voussoirs seen in three-quarter, shadows running toward us.
  procession: {
    sculpt: 'b', stone: 'dark_rock', tile: 6,
    site: { cam: [0, 0], sculpt: [20, -205], heading: .06, plinth: 32 },
    yaw: .78, sink: 1.2,
    eye: 4.5, look: [12, 15, -205], fov: 30, exposure: 2.3,
    sun: n3(-.7, .3, -.55), sunI: 3.2,
    planet: { dir: n3(.3, .22, -1), size: .026 },
    aperture: { c: [0, 18.5], r: 17.6, front: 2.7 },
  },
  // III. ECLIPSE: a worn, stratified ring standing against a low sun. Contre-jour.
  eclipse: {
    sculpt: 'c', stone: 'dark_rock', tile: 21, stoneNS: .5, stoneTint: 1.8,
    site: { cam: [0, 0], sculpt: [-6, -340], heading: 0, plinth: 36 },
    yaw: .1, sink: 2.4,
    eye: 1.8, look: [-6, 18, -340], fov: 27,
    sun: n3(-.012, .066, -1), sunI: 3.8, exposure: 2.6, fill: .45,
    planet: { dir: n3(-.5, .2, -1), size: .03 },
    aperture: { c: [0, 19], r: 13, front: 4.5 },
  },
  // FINAL: the eclipse light, with the carved stele. The sun sits inside the void.
  stele: {
    sculpt: 'a', stone: 'dark_rock', tile: 19, stoneNS: .45, stoneRough: [.42, .8], stoneTint: 2.1,
    site: { cam: [0, 0], sculpt: [44, -330], heading: .06, plinth: 32 },
    yaw: .14, sink: 1.8,
    eye: 1.7, look: [8, 21, -330], fov: 27,
    sunAp: [-1.4, .55], sunI: 3.8, exposure: 2.5, fill: .85,
    planet: { dir: n3(.29, .19, -1), size: .013 },
    aperture: { c: [0, 33], r: 12.5, front: 3.4 },
  },
};

// aim the sun through a point inside the aperture, as seen from the visitor (offset in metres on the aperture plane)
for (const C of Object.values(COMPOSITIONS)) {
  if (!C.sunAp) continue;
  const T = makeTerrain(C.site), [sx, sz] = C.site.sculpt, [cx, cz] = C.site.cam;
  const cy = Math.cos(C.yaw), sy = Math.sin(C.yaw);
  const lx = C.aperture.c[0] + C.sunAp[0], ly = C.aperture.c[1] + C.sunAp[1];
  const ax = sx + lx * cy, ay = T.hS - C.sink + ly, az = sz - lx * sy;
  const ex = cx, ey = T.hC + 1.2 + C.eye, ez = cz;      // matches the plateau the visitor stands on
  C.sun = n3(ax - ex, ay - ey, az - ez);
}
