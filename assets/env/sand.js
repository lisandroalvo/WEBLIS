// Interactive regolith: a GPU heightfield laid over the ground in front of the visitor.
// Each frame the cursor's path is stamped in as capsules: a furrow is pressed out, the material it
// displaces is piled into grainy berms beside it, slopes steeper than the angle of repose slump
// (mass-conserving), and the whole surface slowly settles back. The terrain shader reads the field
// for displacement, normals and self-shadowing in the low sun.
import * as THREE from 'three';

const MAX = 24;
const VS = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }`;
const STEP = `
precision highp float;
varying vec2 vUv;
uniform sampler2D tPrev;
uniform float uSize, uTexel, uDt, uSettle;
uniform int uN;
uniform vec4 uSeg[${MAX}];       // ax, az, bx, bz in metres, region-local
uniform vec4 uPar[${MAX}];       // radius, depth, berm, kind (0 graze, 1 press)
float hash(vec2 p){ p = fract(p * vec2(443.897, 441.423)); p += dot(p, p.yx + 19.19); return fract((p.x + p.y) * p.x); }
float H(vec2 o){ return texture2D(tPrev, vUv + o).r; }
void main(){
  vec4 s = texture2D(tPrev, vUv);
  float h = s.r, dist = s.g;
  float e = 1. / uSize * uTexel;            // one texel in uv
  // slump: material flows down any slope steeper than the angle of repose (~37 degrees)
  float T = .75 * uTexel, k = .18, flow = 0.;
  for (int i = 0; i < 4; i++) {
    vec2 o = i == 0 ? vec2(e, 0.) : i == 1 ? vec2(-e, 0.) : i == 2 ? vec2(0., e) : vec2(0., -e);
    float n = H(o), d = n - h;
    flow += max(0., d - T) - max(0., -d - T);
  }
  h += k * flow;
  // settling: the surface relaxes and evens out over tens of seconds
  float avg = (H(vec2(e, 0.)) + H(vec2(-e, 0.)) + H(vec2(0., e)) + H(vec2(0., -e))) * .25;
  h = mix(h, avg, uSettle * 4.) * (1. - uSettle);
  dist *= 1. - uSettle * .8;
  vec2 p = vUv * uSize;
  float g = hash(floor(p / uTexel));                      // per-grain variation
  for (int i = 0; i < ${MAX}; i++) {
    if (i >= uN) break;
    vec2 a = uSeg[i].xy, b = uSeg[i].zw, ab = b - a;
    float t = clamp(dot(p - a, ab) / max(dot(ab, ab), 1e-6), 0., 1.);
    float r = uPar[i].x, dep = uPar[i].y, berm = uPar[i].z;
    float q = length(p - (a + ab * t)) / r;
    if (q > 2.2) continue;
    // edges are broken by individual grains, not drawn with a compass
    float qe = q + (g - .5) * .16;
    if (qe < 1.) {
      float furrow = -dep * pow(1. - qe * qe, 1.4);
      h = min(h, mix(h, furrow, .9));
      dist = max(dist, 1. - qe * .4);
    } else {
      // displaced material piles beside and ahead of the touch, never behind where it began
      float pile = dep * berm * exp(-pow((qe - 1.22) / .3, 2.)) * (.75 + .5 * g) * (t > 1e-4 && t < .9999 ? 1. : .25);
      h = max(h, h * .5 + pile);
      dist = max(dist, .6 * exp(-pow((qe - 1.2) / .4, 2.)));
    }
  }
  // the field fades out toward its border so it meets the untouched plain seamlessly
  vec2 ed = min(vUv, 1. - vUv);
  float edge = smoothstep(0., .06, min(ed.x, ed.y));
  gl_FragColor = vec4(h * edge, clamp(dist, 0., 1.) * edge, 0., 1.);
}`;

export function createSand(renderer, { center, size = 36, res = 1024 }) {
  const opts = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping };
  const rt = [new THREE.WebGLRenderTarget(res, res, opts), new THREE.WebGLRenderTarget(res, res, opts)];
  const origin = new THREE.Vector2(center[0] - size / 2, center[1] - size / 2);
  const U = {
    tPrev: { value: null }, uSize: { value: size }, uTexel: { value: size / res }, uDt: { value: 0 }, uSettle: { value: 0 }, uN: { value: 0 },
    uSeg: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) }, uPar: { value: Array.from({ length: MAX }, () => new THREE.Vector4()) },
  };
  const mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: STEP, uniforms: U, depthTest: false, depthWrite: false });
  const scene = new THREE.Scene(), cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat));
  // clear both targets to flat ground
  const prev = renderer.getRenderTarget();
  rt.forEach((r) => { renderer.setRenderTarget(r); renderer.setClearColor(0x000000, 1); renderer.clear(); });
  renderer.setRenderTarget(prev); renderer.setClearColor(0x000000, 0);
  let cur = 0, queue = [], energy = 0;
  const local = (x, z) => [x - origin.x, z - origin.y];
  const inside = (x, z) => x > origin.x && z > origin.y && x < origin.x + size && z < origin.y + size;

  return {
    origin, size, res,
    get texture() { return rt[cur].texture; },
    /** is the world point on the interactive ground? */
    inside,
    /** a moving touch: a capsule from a to b (world x,z), radius and depth in metres */
    stroke(a, b, r, depth, berm = .6) {
      if (!inside(a[0], a[1]) && !inside(b[0], b[1])) return;
      if (queue.length >= MAX) queue.shift();
      queue.push([...local(...a), ...local(...b), r, depth, berm, 0]);
      energy = 1;
    },
    /** is the surface still changing? (lets the renderer rest when everything has settled) */
    get active() { return energy > .002; },
    step(dt) {
      if (!queue.length && energy <= .002) return false;
      U.uN.value = queue.length;
      queue.forEach((s, i) => { U.uSeg.value[i].set(s[0], s[1], s[2], s[3]); U.uPar.value[i].set(s[4], s[5], s[6], s[7]); });
      queue = [];
      U.uDt.value = dt;
      U.uSettle.value = 1 - Math.exp(-dt / 38);          // the plain smooths itself out over about half a minute
      energy *= Math.exp(-dt / 40);
      U.tPrev.value = rt[cur].texture;
      const prev = renderer.getRenderTarget();
      renderer.setRenderTarget(rt[1 - cur]); renderer.render(scene, cam);
      renderer.setRenderTarget(prev);
      cur = 1 - cur;
      return true;
    },
  };
}

/* terrain shader fragments that read the sand field */
export const SAND_VERTEX_HEAD = `uniform sampler2D tSand; uniform vec4 uSandR;`;   // origin x, z, size, texel
export const SAND_VERTEX = `
  { vec2 su = (transformed.xz - uSandR.xy) / uSandR.z;
    if (su.x > 0. && su.y > 0. && su.x < 1. && su.y < 1.) transformed.y += texture(tSand, su).r; }`;
export const SAND_FRAGMENT_HEAD = `uniform sampler2D tSand; uniform vec4 uSandR; uniform vec3 uSunDir;`;
// produces: sandN (world-space normal offset), sandSh (direct-light visibility), sandD (disturbance)
export const SAND_FRAGMENT = `
  vec2 sandN = vec2(0.); float sandSh = 1., sandD = 0.;
  {
    vec2 su = (vWP.xz - uSandR.xy) / uSandR.z;
    if (su.x > 0. && su.y > 0. && su.x < 1. && su.y < 1.) {
      float e = uSandR.w / uSandR.z;
      vec4 s0 = texture(tSand, su);
      float hx = texture(tSand, su + vec2(e, 0.)).r - texture(tSand, su - vec2(e, 0.)).r;
      float hz = texture(tSand, su + vec2(0., e)).r - texture(tSand, su - vec2(0., e)).r;
      sandN = -vec2(hx, hz) / (2. * uSandR.w);
      sandD = s0.g;
      // march the field toward the sun: grooves shade themselves in a low light
      vec2 L = normalize(uSunDir.xz);
      float tanE = uSunDir.y / length(uSunDir.xz);
      vec3 gn = normalize(vWN);
      float rise = tanE + (gn.x * L.x + gn.z * L.y) / max(gn.y, .2);
      float stepM = uSandR.w * 1.6;
      for (int i = 1; i <= 14; i++) {
        float d = stepM * float(i) * (1. + float(i) * .12);
        float hs = texture(tSand, su + L * d / uSandR.z).r;
        sandSh = min(sandSh, clamp(1. - (hs - s0.r - d * rise) / (.006 + d * .02), 0., 1.));
      }
    }
  }`;
