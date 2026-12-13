// Earth, as the planet in the sky becomes it: real day, night-light and cloud maps (Solar System Scope, CC BY 4.0,
// from NASA imagery), turned by a rotation the page controls, so a chosen place can be brought to face the visitor.
// The planet is drawn at infinity by the composite pass; this module owns its rotation and puts places on screen.
import * as THREE from 'three';

const D2R = Math.PI / 180;
/** a point on the unit globe, earth-local: y north, lon 0 toward +z */
export const onGlobe = (lat, lon, out = new THREE.Vector3()) => out.set(Math.cos(lat * D2R) * Math.sin(lon * D2R), Math.sin(lat * D2R), Math.cos(lat * D2R) * Math.cos(lon * D2R));

export function createEarth({ tex, DIR, planetDir, planetSize }) {
  const U = {
    tDay: { value: null }, tNightCloud: { value: null }, uEarthRot: { value: new THREE.Matrix3() }, uEarth: { value: 0 }, uCloudT: { value: 0 },
    uHot: { value: new THREE.Vector4(0, 0, 1, 0) },                // a place lit on the surface: globe direction, strength
  };
  const hot = { dir: new THREE.Vector3(0, 0, 1), k: 0, want: 0 };
  let loading = null, ready = false;
  function load() {
    loading ||= Promise.all([tex(`${DIR}earth/day.webp`, true), tex(`${DIR}earth/night-clouds.webp`, false)]).then(([d, nc]) => {
      for (const t of [d, nc]) { t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.ClampToEdgeWrapping; t.anisotropy = 8; t.needsUpdate = true; }
      U.tDay.value = d; U.tNightCloud.value = nc; ready = true;
      return [d, nc];
    });
    return loading;
  }
  // the sky frame of the planet's disc, as the composite shader builds it
  const P = planetDir.clone().normalize();
  const up = new THREE.Vector3().crossVectors(new THREE.Vector3().crossVectors(P, new THREE.Vector3(0, 1, 0)), P).normalize();
  const rt = new THREE.Vector3().crossVectors(P, up).normalize();
  const R = Math.sin(planetSize);
  const toViewer = P.clone().negate();
  // view: the globe-local latitude and longitude at the centre of the disc
  const view = { lat: 18, lon: -60, tlat: 18, tlon: -60, spin: true, k: 0 };
  const M = new THREE.Matrix4(), B = new THREE.Matrix4(), W = new THREE.Matrix4(), e = new THREE.Vector3(), n = new THREE.Vector3(), p0 = new THREE.Vector3();
  function rotation() {
    onGlobe(view.lat, view.lon, p0);
    n.set(-Math.sin(view.lat * D2R) * Math.sin(view.lon * D2R), Math.cos(view.lat * D2R), -Math.sin(view.lat * D2R) * Math.cos(view.lon * D2R));
    e.crossVectors(n, p0);
    // world (rt, up, toward the viewer) -> globe (east, north, the point facing the viewer)
    B.makeBasis(e, n, p0); W.makeBasis(rt, up, toViewer).transpose();
    M.multiplyMatrices(B, W);
    U.uEarthRot.value.setFromMatrix4(M);
  }
  rotation();
  const inv = new THREE.Matrix4(), w = new THREE.Vector3();
  return {
    uniforms: U, load, get ready() { return ready; }, view,
    /** turn toward a place, or let the globe drift again */
    /** turn the globe by hand: degrees of longitude and latitude */
    nudge(dlon, dlat) { view.tlon += dlon; view.tlat = Math.max(-40, Math.min(55, view.tlat + dlat)); },
    /** light a place on the surface (null: let it fade) */
    light(lat, lon) { if (lat == null) { hot.want = 0; return; } onGlobe(lat, lon, hot.dir); hot.want = 1; },
    focus(lat, lon) {
      if (lat == null) { view.spin = true; return; }
      view.spin = false; view.tlat = Math.max(-40, Math.min(55, lat));
      let d = lon - view.lon; d = ((d + 540) % 360) - 180; view.tlon = view.lon + d;
    },
    update(dt, t, k) {
      view.k = k;
      hot.k += (hot.want - hot.k) * (1 - Math.exp(-dt / .35));
      U.uHot.value.set(hot.dir.x, hot.dir.y, hot.dir.z, hot.k);
      U.uEarth.value = k;
      U.uCloudT.value = t;
      if (view.spin) { view.tlon += dt * 1.6; view.tlat += (18 - view.tlat) * (1 - Math.exp(-dt * .5)); }
      const a = 1 - Math.exp(-dt * (view.spin ? 3 : 2.4));
      view.lat += (view.tlat - view.lat) * a; view.lon += (view.tlon - view.lon) * a;
      rotation();
    },
    /** where a place is in the sky: a world direction, and whether it faces the visitor (1 at the centre, 0 at the limb) */
    place(lat, lon, out = new THREE.Vector3()) {
      onGlobe(lat, lon, w);
      inv.copy(M).invert();                           // M is a rotation: its inverse takes globe to world
      w.applyMatrix4(inv);
      const facing = w.dot(toViewer);
      const qx = w.dot(rt), qy = w.dot(up);
      out.copy(P).multiplyScalar(Math.sqrt(Math.max(0, 1 - R * R * (qx * qx + qy * qy)))).addScaledVector(rt, R * qx).addScaledVector(up, R * qy).normalize();
      return facing;
    },
  };
}
