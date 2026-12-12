/* Meet Lisandro, as a projection: a small emitter on the ground sends up a soft beam in the site's warm light, and
   the original portrait forms in it line by line, then settles into a clear, true-colour image with only faint
   scanlines and soft projected edges, so it reads as light in the scene rather than a card laid over it.
   One small WebGL1 canvas; it draws only while the record is open or changing. */
const VS = `attribute vec2 p; varying vec2 v; void main(){ v = p * .5 + .5; gl_Position = vec4(p, 0., 1.); }`;
const FS = `precision highp float;
varying vec2 v; uniform sampler2D uTex; uniform float uT, uForm, uImgH, uStill; uniform vec2 uRes, uImgAR; uniform vec3 uWarm;
float h1(float x){ return fract(sin(x * 91.17) * 43758.55); }
float h2(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.55); }
void main(){
  // the canvas: the image above, the beam and its emitter below
  float base = 1. - uImgH;                                  // where the image's lower edge sits (from the bottom)
  vec2 iuv = vec2(v.x, (v.y - base) / uImgH);
  vec3 col = vec3(0.); float a = 0.;
  float F = uForm;
  // --- the beam: from a point on the ground, widening to the image's lower edge
  { float y = v.y / max(base, .001);                        // 0 at the emitter .. 1 at the image
    float halfW = mix(.015, .5, smoothstep(0., 1., y));
    float d = abs(v.x - .5) / halfW;
    float beam = (1. - smoothstep(.35, 1., d)) * (1. - smoothstep(base - .02, base + .25, v.y)) * (.3 + .7 * y);
    vec2 dc = vec2(v.x * uRes.x / 7., (v.y * uRes.y - uT * 22. - h1(floor(v.x * uRes.x / 7.)) * 400.) / 7.);
    float dust = step(.992, h2(floor(dc))) * (1. - d) * smoothstep(.5, .2, length(fract(dc) - .5));
    float on = smoothstep(0., .25, F) * (1. - .55 * smoothstep(.7, 1., F) * uStill);
    col += uWarm * (beam * .45 + dust * .6) * on; a += (beam * .32 + dust * .4) * on;
    float em = exp(-pow((v.x - .5) * 34., 2.) - pow(v.y * 60., 2.));  // the emitter on the sand
    col += uWarm * em * 1.4 * smoothstep(0., .15, F); a += em * .9 * smoothstep(0., .15, F);
  }
  // --- the portrait: formed from the bottom up
  if (iuv.y >= 0. && iuv.y <= 1.) {
    float row = floor(iuv.y * uRes.y * uImgH / 2.);
    float line = F * 1.18 - .09;                             // the forming edge
    float rag = (h1(row + floor(uT * 9.)) - .5) * .05 * (1. - F);
    float shown = step(iuv.y, line + rag);
    float edge = exp(-abs(iuv.y - line) * 60.) * step(F, .995);
    float jit = (h1(row * 1.7 + floor(uT * 24.)) - .5) * .03 * (1. - smoothstep(.6, 1., F)) * step(.86, h1(row + floor(uT * 7.)));
    vec2 u = vec2(iuv.x + jit, iuv.y);
    // cover-fit the photo into the frame, held slightly toward the face
    // framed on the person, not the room
    vec2 tuv = (u - .5) * uImgAR * .74 + vec2(.36, .5); tuv.y = 1. - (tuv.y + .04);
    float ca = .0012 + .016 * edge;
    vec3 img = vec3(texture2D(uTex, tuv + vec2(ca, 0.)).r, texture2D(uTex, tuv).g, texture2D(uTex, tuv - vec2(ca, 0.)).b);
    float scan = 1. - .07 * (.5 + .5 * sin((iuv.y * uRes.y * uImgH) * 1.6 - uT * 2.));
    float sheen = .06 * exp(-pow((iuv.y - fract(uT * .09) * 1.4 + .2) * 9., 2.));
    // soft projected borders, never a hard rectangle
    vec2 e = (iuv - vec2(.47, .46)) / vec2(.48, .52);
    float m = 1. - smoothstep(.38, 1., length(e));          // held on the person; the room around fades to nothing          // an oval falloff, like light thrown onto the air
    m *= smoothstep(0., .3, iuv.y);                           // the lower part melts into the beam
    vec3 c = img * scan * (.96 + sheen) + uWarm * edge * 1.2;
    c = mix(c, c * vec3(1.02, 1., .97), .4);
    float lum = dot(img, vec3(.3, .55, .15));
    img /= 1. + 1.6 * max(0., lum - .42);                  // bright walls step back
    float al = shown * m * mix(.5, 1., smoothstep(.04, .45, lum)) * (.95 - .03 * h1(floor(uT * 30.))) + edge * m * .8;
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
  let ready = false, iw = 1, ih = 1;
  const src = new Image(); src.decoding = 'async'; src.src = img.currentSrc || img.src;
  src.onload = () => { gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, src); iw = src.naturalWidth; ih = src.naturalHeight; ready = true; draw(); };
  fig.append(cv);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const IMG_H = .78;                       // the image's share of the canvas height; the rest is the beam
  let form = 0, target = 0, raf = 0, last = 0, t0 = performance.now();
  function size() {
    const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
    return [w, h];
  }
  function draw() {
    if (!ready) return;
    const [w, h] = size(); gl.viewport(0, 0, w, h);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    // the photo's aspect against the frame's, for a cover fit
    const frameAR = w / (h * IMG_H), imgAR = iw / ih;
    const s = frameAR > imgAR ? [1, frameAR / imgAR] : [imgAR / frameAR, 1];
    gl.uniform1i(U('uTex'), 0); gl.uniform1f(U('uT'), (performance.now() - t0) / 1000); gl.uniform1f(U('uForm'), form);
    gl.uniform1f(U('uImgH'), IMG_H); gl.uniform1f(U('uStill'), 1); gl.uniform2f(U('uRes'), w, h); gl.uniform2f(U('uImgAR'), 1 / s[0], 1 / s[1]);
    gl.uniform3f(U('uWarm'), .85, .7, .52);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  }
  function tick(now) {
    raf = 0;
    const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
    const rate = target > form ? 1 / 1.7 : 1 / .55;
    form = target > form ? Math.min(target, form + dt * rate) : Math.max(target, form - dt * rate);
    draw();
    // once formed, keep the faint scan alive at a low rate; stop entirely when gone
    if (form !== target) raf = requestAnimationFrame(tick);
    else if (form > 0 && !reduced) raf = setTimeout(() => requestAnimationFrame(tick), 66);
  }
  const kick = () => { if (!raf) { last = 0; raf = requestAnimationFrame(tick); } };
  addEventListener('resize', () => { if (form > 0) draw(); }, { passive: true });
  return {
    canvas: cv,
    show() { target = 1; if (reduced) { form = 1; draw(); } else kick(); },
    hide() { target = 0; if (reduced) { form = 0; draw(); } else kick(); },
    /** draw one frame at a given formation (0 gone .. 1 formed), for stills and checks */
    set(f) { form = target = f; draw(); },
  };
}
