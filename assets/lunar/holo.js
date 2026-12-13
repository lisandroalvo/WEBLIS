/* Meet Lisandro, as a projection: a small emitter on the ground sends up a soft beam in the site's warm light, and
   the original portrait forms in it line by line, then settles into a clear, true-colour image held on the person:
   the room behind falls away, the face stays sharp and nearly solid, and the air around it bends the scene a little,
   as a real projection in a dusty beam would. It turns with the cursor like a volume (the face holds, the edges move),
   and a faint echo a fraction behind gives it thickness.
   One small WebGL1 canvas; it draws only while the record is open or changing. */
const VS = `attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FS = `precision highp float;
varying vec2 v; uniform sampler2D uTex; uniform float uT, uForm, uImgH; uniform vec2 uRes, uImgAR, uTilt, uTexel; uniform vec3 uWarm;
float h1(float x){ return fract(sin(x * 91.17) * 43758.55); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.55); }
vec3 tx(vec2 t){ return texture2D(uTex, clamp(t, vec2(.001), vec2(.999))).rgb; }
void main(){
  float base = 1. - uImgH;                                  // where the image's lower edge sits (from the bottom)
  vec2 iuv = vec2(v.x, (v.y - base) / uImgH);
  vec3 col = vec3(0.); float a = 0.;
  float F = uForm * uForm * (3. - 2. * uForm);              // eased formation
  // --- the beam: from a point on the ground, widening into the image
  { float y = v.y / max(base + .18, .001);
    float halfW = mix(.012, .46, smoothstep(0., 1., y));
    float d = abs(v.x - .5) / halfW;
    float beam = (1. - smoothstep(.3, 1., d)) * (1. - smoothstep(base, base + .32, v.y)) * (.25 + .75 * y);
    // light sheets: the beam is made of faint vertical veils that drift
    float sheets = .75 + .25 * sin(v.x * 70. + uT * .7) * sin(v.x * 23. - uT * .4);
    vec2 dc = vec2(v.x * uRes.x / 6., (v.y * uRes.y - uT * 16. - h1(floor(v.x * uRes.x / 6.)) * 400.) / 6.);
    float dust = step(.994, h2(floor(dc))) * (1. - d) * smoothstep(.5, .15, length(fract(dc) - .5));
    float on = smoothstep(0., .25, F) * (1. - .3 * smoothstep(.7, 1., F));
    col += uWarm * (beam * sheets * .42 + dust * .55) * on; a += (beam * sheets * .3 + dust * .35) * on;
    float em = exp(-pow((v.x - .5) * 30., 2.) - pow(v.y * 55., 2.));  // the emitter on the sand
    col += uWarm * em * 1.3 * smoothstep(0., .15, F); a += em * .85 * smoothstep(0., .15, F);
  }
  // --- the portrait, formed from the bottom up
  if (iuv.y >= 0. && iuv.y <= 1.) {
    float row = floor(iuv.y * uRes.y * uImgH / 2.);
    float line = F * 1.16 - .08;                             // the forming edge
    float rag = (h1(row + floor(uT * 9.)) - .5) * .04 * (1. - F);
    float shown = smoothstep(line + rag + .012, line + rag - .012, iuv.y);
    float edge = exp(-abs(iuv.y - line) * 70.) * step(F, .995);
    float jit = (h1(row * 1.7 + floor(uT * 24.)) - .5) * .025 * (1. - smoothstep(.55, .95, F)) * step(.88, h1(row + floor(uT * 7.)));
    // where the person is: an oval held on head and shoulders
    vec2 e = (iuv - vec2(.5, .45)) / vec2(.4, .45);
    float r = length(e);
    float core = 1. - smoothstep(.15, .62, r);
    // volume: the face holds still while the edges turn with the cursor
    vec2 par = uTilt * vec2(.035, .025) * smoothstep(.1, 1., r);
    vec2 u = vec2(iuv.x + jit, iuv.y) + par;
    vec2 tuv = (u - .5) * uImgAR * .66 + vec2(.375, .47); tuv.y = 1. - (tuv.y + .02);
    // a crisp image: a light unsharp mask, and colour fringing only on the forming edge and the very rim
    float ca = .0006 + .012 * edge + .003 * smoothstep(.6, 1., r);
    vec3 img = vec3(tx(tuv + vec2(ca, 0.)).r, tx(tuv).g, tx(tuv - vec2(ca, 0.)).b);
    vec3 bl = (tx(tuv + vec2(uTexel.x, 0.)) + tx(tuv - vec2(uTexel.x, 0.)) + tx(tuv + vec2(0., uTexel.y)) + tx(tuv - vec2(0., uTexel.y))) * .25;
    img = max(img + (img - bl) * .55, 0.);
    float lum = dot(img, vec3(.3, .55, .15));
    float sat = max(max(img.r, img.g), img.b) - min(min(img.r, img.g), img.b);
    // the room steps back: bright, colourless walls away from the face fall off
    float wall = smoothstep(.42, .72, lum) * (1. - smoothstep(.06, .2, sat)) * (1. - core);
    img /= 1. + 1.2 * max(0., lum - .5) * (1. - core);
    float scan = 1. - .035 * (.5 + .5 * sin((iuv.y * uRes.y * uImgH) * 1.6 - uT * 2.));
    float sheen = .05 * exp(-pow((iuv.y - fract(uT * .08) * 1.4 + .2) * 10., 2.));
    vec3 c = img * scan * (.98 + sheen) + uWarm * edge * 1.1;
    c = mix(c, c * vec3(1.02, 1., .97), .35);
    float m = 1. - smoothstep(.42, .96, r);                    // soft projected borders, never a rectangle
    m *= smoothstep(0., .22, iuv.y);                          // the lower part melts into the beam
    m *= 1. - .85 * wall;
    float al = shown * m * mix(.8, 1., smoothstep(.04, .4, lum)) * (.97 - .02 * h1(floor(uT * 30.))) + edge * m * .7;
    // a faint echo a fraction behind: thickness, as light hanging in dust has
    vec2 eu = tuv + vec2(.006 + uTilt.x * .004, .003);
    float echo = shown * m * (1. - core * .7) * .14;
    col = col * (1. - echo) + tx(eu) * uWarm * echo;
    a = a * (1. - echo) + echo;
    col = col * (1. - al) + c * al; a = a * (1. - al) + al;
  }
  gl_FragColor = vec4(col, clamp(a, 0., 1.));
}`;

export function createHolo(fig, img) {
  const cv = document.createElement('canvas');
  cv.className = 'l-holo-cv'; cv.setAttribute('aria-hidden', 'true');
  const gl = cv.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false });
  if (!gl) return null;
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  try { gl.attachShader(pr, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FS)); } catch { return null; }
  gl.linkProgram(pr); gl.useProgram(pr);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(pr, n);
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.disable(gl.BLEND);                  // one full-canvas draw of premultiplied light
  // the air the projection hangs in bends the scene behind it a little
  const air = document.createElement('div'); air.className = 'l-holo-air'; air.setAttribute('aria-hidden', 'true');
  fig.append(air, cv);
  let ready = false, iw = 1, ih = 1, upW = 0;
  const src = new Image(); src.decoding = 'async'; src.src = img.currentSrc || img.src;
  // upload the photo resampled (high quality) to about the size it is shown at, so it stays crisp, not shimmering
  function upload() {
    const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    const want = Math.min(src.naturalWidth, Math.round(r.width * d / .66 * 1.25));
    if (!want || Math.abs(want - upW) < 24) return;
    upW = want;
    const c2 = document.createElement('canvas'); c2.width = want; c2.height = Math.round(want * src.naturalHeight / src.naturalWidth);
    const x = c2.getContext('2d'); x.imageSmoothingEnabled = true; x.imageSmoothingQuality = 'high'; x.drawImage(src, 0, 0, c2.width, c2.height);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, c2);
    iw = c2.width; ih = c2.height;
  }
  src.onload = () => { ready = true; upload(); draw(); };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IMG_H = .78;                       // the image's share of the canvas height; the rest is the beam
  let form = 0, target = 0, raf = 0, last = 0, t0 = performance.now();
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };
  function size() {
    const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; upload(); }
    return [w, h];
  }
  function draw() {
    if (!ready) return;
    const [w, h] = size(); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    const frameAR = w / (h * IMG_H), imgAR = iw / ih;
    const s = frameAR > imgAR ? [1, frameAR / imgAR] : [imgAR / frameAR, 1];
    gl.uniform1i(U('uTex'), 0); gl.uniform1f(U('uT'), (performance.now() - t0) / 1000); gl.uniform1f(U('uForm'), form);
    gl.uniform1f(U('uImgH'), IMG_H); gl.uniform2f(U('uRes'), w, h); gl.uniform2f(U('uImgAR'), 1 / s[0], 1 / s[1]);
    gl.uniform2f(U('uTilt'), tilt.x, tilt.y); gl.uniform2f(U('uTexel'), 1.2 / iw, 1.2 / ih);
    gl.uniform3f(U('uWarm'), .85, .7, .52);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    const f = form * form * (3 - 2 * form);
    air.style.opacity = (f * .9).toFixed(3);
  }
  function tick(now) {
    raf = 0;
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    const rate = target > form ? 1 / 1.8 : 1 / .8;
    form = target > form ? Math.min(target, form + dt * rate) : Math.max(target, form - dt * rate);
    tilt.x += (tilt.tx - tilt.x) * Math.min(1, dt * 6); tilt.y += (tilt.ty - tilt.y) * Math.min(1, dt * 6);
    draw();
    const turning = Math.abs(tilt.tx - tilt.x) + Math.abs(tilt.ty - tilt.y) > .002;
    // formed and still: keep the faint scan alive at a low rate; stop entirely when gone
    if (form !== target || (turning && form > 0)) raf = requestAnimationFrame(tick);
    else if (form > 0 && !reduced) raf = setTimeout(() => { raf = 0; kick(); }, 66);
  }
  const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
  addEventListener('resize', () => { if (form > 0) draw(); }, { passive: true });
  return {
    canvas: cv,
    show() { target = 1; if (reduced) { form = 1; draw(); } else kick(); },
    hide() { target = 0; if (reduced) { form = 0; draw(); } else kick(); },
    /** the cursor, -1..1 each way: the projection turns with it like a volume */
    tilt(x, y) { if (reduced) return; tilt.tx = x; tilt.ty = y; if (form > 0) kick(); },
    /** draw one frame at a given formation (0 gone .. 1 formed), for stills and checks */
    set(f) { form = target = f; draw(); },
  };
}
