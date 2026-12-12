// Dust, in three kinds, all under one set of physical rules:
// - kicked:  grains thrown up by a fast touch. No air on the Moon, so they fly in clean ballistic arcs
//            at 1.62 m/s² and land; nothing drifts or billows.
// - motes:   the faint, electrostatically levitated dust that hangs above the plain at low sun angles,
//            creeping along the surface.
// - space:   fine particles among the bodies of the field, drifting slowly, there to give depth.
import * as THREE from 'three';

const G = 1.62;
const VS = `
attribute float aSize; attribute float aLum;
varying float vLum;
uniform float uScale, uPhase; uniform vec3 uSun;
void main(){
  vec4 mv = modelViewMatrix * vec4(position, 1.);
  vec3 wp = (modelMatrix * vec4(position, 1.)).xyz;
  // dust scatters light forward: grains between the visitor and the sun glow
  float ph = mix(1., .35 + 3. * pow(max(0., dot(normalize(wp - cameraPosition), uSun)), 5.), uPhase);
  gl_Position = projectionMatrix * mv;
  float px = aSize * uScale / -mv.z;
  // sub-pixel motes keep their energy but never shrink below a pixel: no flicker
  gl_PointSize = max(px, 1.25);
  vLum = aLum * ph * min(1., px * px / 1.5625);
}`;
const FS = `
varying float vLum;
uniform vec3 uColor;
void main(){
  vec2 c = gl_PointCoord - .5; float r = dot(c, c) * 4.;
  float a = exp(-r * 3.2) * vLum;
  if (a < .002) discard;
  gl_FragColor = vec4(uColor * a, 0.);
}`;

function pointsMaterial(color) {
  return new THREE.ShaderMaterial({
    vertexShader: VS, fragmentShader: FS,
    uniforms: { uScale: { value: 400 }, uColor: { value: new THREE.Color(color) }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uPhase: { value: 1 } },
    transparent: true, depthWrite: false,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor,          // dust never changes what counts as sky
  });
}
function cloud(n, color) {
  const g = new THREE.BufferGeometry();
  const pos = new Float32Array(n * 3), size = new Float32Array(n), lum = new Float32Array(n);
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aSize', new THREE.BufferAttribute(size, 1).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('aLum', new THREE.BufferAttribute(lum, 1).setUsage(THREE.DynamicDrawUsage));
  const pts = new THREE.Points(g, pointsMaterial(color)); pts.frustumCulled = false;
  return { pts, pos, size, lum, n };
}

export function createDust({ heightAt, area, field, counts, sun }) {
  const rnd = Math.random;
  /* kicked grains */
  const K = cloud(counts.kicked, 0xffdcb8);
  const kv = new Float32Array(counts.kicked * 3), klife = new Float32Array(counts.kicked), kg = new Float32Array(counts.kicked);
  let head = 0;
  const puff = new Uint8Array(counts.kicked);
  for (let i = 0; i < K.n; i++) { K.pos[i * 3 + 1] = -1e4; puff[i] = rnd() < .28 ? 1 : 0; K.size[i] = puff[i] ? .06 + rnd() * .12 : .006 + rnd() * .012; }
  /* levitating motes over the plain */
  const M = cloud(counts.motes, 0xffe2c4), mph = new Float32Array(counts.motes);
  const [ax, az, aw, ad] = area;            // centre x, centre z, width, depth
  const placeMote = (i, anywhere) => {
    const x = ax + (rnd() - .5) * aw, z = az + (rnd() - .5) * ad;
    M.pos[i * 3] = x; M.pos[i * 3 + 2] = z; M.pos[i * 3 + 1] = heightAt(x, z) + .02 + Math.pow(rnd(), 3) * 1.4;
    M.size[i] = .01 + rnd() * .02; mph[i] = rnd() * 100;
  };
  for (let i = 0; i < M.n; i++) placeMote(i, true);
  /* space dust among the bodies (field-local coordinates; added to the field group) */
  const S = cloud(counts.space, 0xf2f0ec);
  for (let i = 0; i < S.n; i++) {
    S.pos[i * 3] = (rnd() - .5) * 900; S.pos[i * 3 + 1] = (rnd() - .5) * 520; S.pos[i * 3 + 2] = -500 + rnd() * 920;
    S.size[i] = .05 + rnd() * .22; S.lum[i] = .05 + Math.pow(rnd(), 4) * .5;
  }
  S.pts.geometry.attributes.aLum.needsUpdate = true;
  field.add(S.pts);
  [K, M, S].forEach((c) => c.pts.material.uniforms.uSun.value.copy(sun));
  S.pts.material.uniforms.uPhase.value = .6;

  let wind = 0;
  return {
    objects: [K.pts, M.pts],
    /** throw grains from a point on the ground, along a horizontal direction, with a given energy (0..1) */
    kick(x, z, dx, dz, energy, n) {
      for (let k = 0; k < n; k++) {
        const i = head; head = (head + 1) % K.n;
        const y = heightAt(x, z);
        kg[i] = y; K.pos[i * 3] = x + (rnd() - .5) * .08; K.pos[i * 3 + 1] = y + .005; K.pos[i * 3 + 2] = z + (rnd() - .5) * .08;
        const up = (.2 + rnd() * (puff[i] ? .5 : .95)) * energy, side = (rnd() - .5) * .6 * energy, along = (.2 + rnd() * .8) * energy;
        kv[i * 3] = dx * along - dz * side; kv[i * 3 + 1] = up; kv[i * 3 + 2] = dz * along + dx * side;
        klife[i] = 1;
      }
    },
    update(dt, t, { scale, still, sunVis = 1 }) {
      [K, M, S].forEach((c) => { c.pts.material.uniforms.uScale.value = scale; });
      // kicked grains: ballistic, then they settle and fade where they land
      let any = false;
      for (let i = 0; i < K.n; i++) {
        if (klife[i] <= 0) continue;
        any = true;
        const p = i * 3;
        if (klife[i] > .5) {
          kv[p + 1] -= G * dt;
          K.pos[p] += kv[p] * dt; K.pos[p + 1] += kv[p + 1] * dt; K.pos[p + 2] += kv[p + 2] * dt;
          const g = kg[i];
          if (K.pos[p + 1] < g) { K.pos[p + 1] = g + .002; klife[i] = .5; }
          K.lum[i] = puff[i] ? .03 : .13;
          if (puff[i]) K.size[i] = Math.min(.5, K.size[i] * (1 + dt * .9));
        } else {
          klife[i] -= dt * (puff[i] ? .6 : .35); K.lum[i] = Math.max(0, klife[i]) * (puff[i] ? .08 : .3);
          if (klife[i] <= 0) K.pos[p + 1] = -1e4;
        }
      }
      if (any) { K.pts.geometry.attributes.position.needsUpdate = true; K.pts.geometry.attributes.aLum.needsUpdate = true; K.pts.geometry.attributes.aSize.needsUpdate = true; }
      // motes creep across the plain and fade in and out of visibility
      if (!still) {
        wind += dt;
        for (let i = 0; i < M.n; i++) {
          const p = i * 3, ph = mph[i];
          M.pos[p] += (.05 + .03 * Math.sin(ph + t * .07)) * dt;
          M.pos[p + 2] += .02 * Math.sin(ph * 1.7 + t * .05) * dt;
          M.pos[p + 1] += .01 * Math.sin(ph + t * .3) * dt;
          if (Math.abs(M.pos[p] - ax) > aw / 2 || Math.abs(M.pos[p + 2] - az) > ad / 2) placeMote(i);
          M.lum[i] = (.06 + .12 * Math.pow(.5 + .5 * Math.sin(t * .21 + ph), 4)) * sunVis;
        }
        M.pts.geometry.attributes.position.needsUpdate = true; M.pts.geometry.attributes.aLum.needsUpdate = true;
      }
      return any;
    },
  };
}
