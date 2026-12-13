/* Inside the asteroid: the space each case study is shown in.
   One small full-screen shader, shared by the end of the dive on the homepage and the backdrop of every case study,
   so the visitor arrives in the same rock they flew into. A passage through layered stone, lit by a lamp that
   travels with the visitor and by the project's own light somewhere ahead. Scrolling moves the lamp deeper;
   the cursor turns it a little. Each project has its own rock: the tilt and rhythm of its layers, the width of
   its passage and the mineral that catches its light.
   Rendered at reduced resolution (the rock is soft-focus by design), at most 30 times a second, and not at all
   when nothing moves or the page is hidden. */

const VS = `attribute vec2 p; varying vec2 vU; void main(){ vU = p; gl_Position = vec4(p, 0., 1.); }`;
const FS = `precision highp float;
varying vec2 vU;
uniform vec2 uRes; uniform float uZ, uT, uLight, uSeed; uniform vec2 uLook; uniform vec3 uAcc;
float h31(vec3 p){ p = fract(p * vec3(.1031, .1030, .0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
float vn(vec3 p){ vec3 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(mix(h31(i), h31(i + vec3(1,0,0)), f.x), mix(h31(i + vec3(0,1,0)), h31(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(h31(i + vec3(0,0,1)), h31(i + vec3(1,0,1)), f.x), mix(h31(i + vec3(0,1,1)), h31(i + vec3(1,1,1)), f.x), f.y), f.z); }
float fb(vec3 p){ return vn(p) * .55 + vn(p * 2.03 + 7.1) * .3 + vn(p * 4.1 + 3.3) * .15; }
// the passage: a bore through the rock whose width wanders with depth and angle
float rad(vec3 p){ float a = atan(p.y, p.x);
  return 1.75 * (1. + .2 * (vn(vec3(cos(a) * 1.3, sin(a) * 1.3, p.z * .32 + uSeed)) - .5) * 2. + .08 * (vn(vec3(cos(a) * 4., sin(a) * 4., p.z * 1.1)) - .5)); }
// the layers: tilted bedding planes, gently folded
vec3 AX;
float bed(vec3 p){ return dot(p, AX) * (.85 + fract(uSeed * .37) * .6) + fb(p * .35 + uSeed) * .7; }
float hgt(vec3 p){ float b = bed(p); return smoothstep(.0, .3, fract(b)) * .25 + fb(p * 2.6) * .55 + vn(p * 9.) * .2; }
void main(){
  vec2 uv = vU * vec2(uRes.x / uRes.y, 1.);
  AX = normalize(vec3(sin(uSeed * 2.1) * .7, 1., cos(uSeed * 1.3) * .5));
  vec3 cam = vec3(sin(uZ * .21 + uSeed) * .18, cos(uZ * .17) * .12 - .1, uZ);
  vec3 dir = normalize(vec3(uv * .78 + uLook * vec2(.12, .08), 1.));
  // find the wall along the ray
  float l = max(length(dir.xy), 1e-3), t = 1.75 / l;
  for (int i = 0; i < 3; i++) { vec3 q = cam + dir * t; t = min(rad(q) / l, 40.); }
  vec3 p = cam + dir * t;
  // the wall's own relief: inward normal bent by the layers' ledges and the grain
  vec3 Nn = -normalize(vec3(p.xy, 0.));
  float e = .04, h0 = hgt(p);
  vec3 g = vec3(hgt(p + vec3(e, 0, 0)) - h0, hgt(p + vec3(0, e, 0)) - h0, hgt(p + vec3(0, 0, e)) - h0) / e;
  vec3 N = normalize(Nn - (g - Nn * dot(g, Nn)) * .22);
  float b = bed(p), band = fract(b), id = floor(b);
  float layer = h31(vec3(id, uSeed, 3.));
  vec3 alb = vec3(.36, .335, .31) * (.7 + .45 * layer) * (.8 + .4 * fb(p * 1.7));
  alb *= .9 + .1 * smoothstep(.0, .08, band);                                                                          // a faint parting between beds
  alb = mix(alb, uAcc * .4 + alb * .5, step(.88, layer) * .22);                                                       // now and then, a bed of the project's mineral
  // the lamp that travels with the visitor, and the project's light further in
  vec3 lp = cam + vec3(uLook.x * .5, .25 + uLook.y * .3, -.2);
  vec3 Lv = lp - p; float d = length(Lv); Lv /= d;
  vec3 V = -dir;
  float lamp = max(dot(N, Lv) * .8 + .2, 0.) / (1. + .1 * d * d);
  vec3 ap = vec3(0., -.2, cam.z + 7.5);
  vec3 La = ap - p; float da = length(La); La /= da;
  float acc = max(dot(N, La), 0.) / (1. + .05 * da * da);
  vec3 col = alb * (vec3(1., .9, .78) * lamp * 1.05 + mix(vec3(1., .86, .7), uAcc, .5) * acc * .45) * uLight;
  // mineral flecks catching the lamp
  vec3 c = floor(p * 26.); float s = h31(c + uSeed);
  if (s > .965) { vec3 R = reflect(-Lv, N); col += mix(vec3(1., .92, .8), uAcc, .5) * pow(max(dot(R, V), 0.), 18.) * 2.2 * lamp * uLight * smoothstep(.45, .1, length(fract(p * 26.) - .5)); }
  // the dark ahead, and a little of the project's light hanging in it
  float fog = exp(-t * .06);
  col *= fog;
  col += uAcc * .016 * uLight * (1. - fog) * smoothstep(.0, .6, 1. - length(uv * vec2(.8, 1.2)));
  // dust in the lamp's beam, drifting slowly past
  for (int k = 0; k < 3; k++) {
    float fk = float(k), sc = 7. + fk * 6.;
    vec2 q = uv * sc + vec2(uT * (.04 + fk * .02), -uT * .03 + uZ * (1.2 + fk * .9));
    vec2 ci = floor(q); float r = h31(vec3(ci, fk + uSeed));
    if (r > .9) { vec2 o = vec2(h31(vec3(ci, 4.)), h31(vec3(ci, 9.))) * .8 + .1;
      float m = smoothstep(.07, 0., length(fract(q) - o)); col += vec3(.9, .82, .7) * m * .12 * uLight * (1. - fk * .25) * smoothstep(1.4, .2, length(uv - uLook * .2)); }
  }
  // the edges of the view fall away, and a fine grain keeps the dark from banding
  col *= 1. - .35 * dot(vU * .7, vU * .7);
  col = col / (1. + col);
  col = pow(col, vec3(.85)) + (h31(vec3(gl_FragCoord.xy, uT)) - .5) / 255.;
  gl_FragColor = vec4(col, 1.);
}`;

export function createStrata(canvas, { acc = '#d9b48a', seed = 0, scale = .5 } = {}) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, depth: false, powerPreference: 'low-power' });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) return null;
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = (n) => gl.getUniformLocation(pr, n);
  const U = { res: u('uRes'), z: u('uZ'), t: u('uT'), light: u('uLight'), seed: u('uSeed'), look: u('uLook'), acc: u('uAcc') };
  const hex = (h) => { const n = parseInt(h.replace('#', ''), 16); return [(n >> 16 & 255) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
  const S = { z: 0, light: 1, lx: 0, ly: 0, tz: 0, tlx: 0, tly: 0, acc: hex(acc), seed };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let raf = 0, last = 0, t0 = performance.now(), dirty = true, running = false, w = 0, h = 0;
  const size = () => {
    const r = canvas.getBoundingClientRect();
    const nw = Math.max(2, Math.round(r.width * scale)), nh = Math.max(2, Math.round(r.height * scale));
    if (nw !== w || nh !== h) { w = canvas.width = nw; h = canvas.height = nh; gl.viewport(0, 0, w, h); dirty = true; }
  };
  const draw = (now) => {
    size();
    gl.uniform2f(U.res, w, h); gl.uniform1f(U.z, S.z); gl.uniform1f(U.t, (now - t0) / 1000); gl.uniform1f(U.light, S.light);
    gl.uniform1f(U.seed, S.seed); gl.uniform2f(U.look, S.lx, S.ly); gl.uniform3fv(U.acc, S.acc);
    gl.drawArrays(gl.TRIANGLES, 0, 3); dirty = false;
  };
  const loop = (now) => {
    raf = 0;
    if (!running || document.hidden) return;
    // ease toward the targets: scroll and cursor move the lamp, never jump it
    const k = reduced ? 1 : .12;
    S.z += (S.tz - S.z) * k; S.lx += (S.tlx - S.lx) * k; S.ly += (S.tly - S.ly) * k;
    const moving = Math.abs(S.tz - S.z) > 1e-3 || Math.abs(S.tlx - S.lx) > 1e-3 || Math.abs(S.tly - S.ly) > 1e-3;
    if ((dirty || moving || !reduced) && now - last > 31) { last = now; draw(now); }
    raf = requestAnimationFrame(loop);
  };
  const wake = () => { if (running && !raf) raf = requestAnimationFrame(loop); };
  document.addEventListener('visibilitychange', wake);
  addEventListener('resize', () => { dirty = true; wake(); });
  return {
    canvas,
    /** z: depth along the passage; light 0..1; look: -1..1 */
    set({ z, light, lx, ly, now } = {}) {
      if (z !== undefined) { S.tz = z; if (now) S.z = z; }
      if (lx !== undefined) S.tlx = lx; if (ly !== undefined) S.tly = ly;
      if (light !== undefined) S.light = light;
      dirty = true; wake();
    },
    start() { running = true; dirty = true; wake(); },
    stop() { running = false; },
    draw() { draw(performance.now()); },
    get light() { return S.light; },
  };
}

/** a stable number per project, so each one's rock is its own */
export const seedOf = (slug) => [...slug].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 9973, 7) / 997;
