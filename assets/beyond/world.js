/* Beyond the Interface: the world.
   One persistent scene: a basalt-sand plain on a distant moon at the moment a
   star slips out from behind a giant planet. Projects stand in the sand as
   floating monoliths. Everything is generated here; there are no model files.

   Signature interaction: the sand sinks under the cursor like a gravity well,
   and a click sends a shockwave across the dunes that lifts the dust. */
import * as THREE from 'three';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (a, b, l, dt) => a + (b - a) * (1 - Math.exp(-l * dt));
const ease = (t) => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

/* ---------------------------------------------------------- noise (JS + GLSL) */
const fract = (x) => x - Math.floor(x);
function hash2(x, y) {
  let px = fract(x * 123.34), py = fract(y * 456.21);
  const d = px * (px + 45.32) + py * (py + 45.32);
  px += d; py += d;
  return fract(px * py);
}
function vnoise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash2(ix, iy), b = hash2(ix + 1, iy), c = hash2(ix, iy + 1), d = hash2(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function dunes(x, z) {
  // wind-stretched, domain-warped ridged noise: sharp crests, soft lee slopes
  let qx = x * .016, qz = z * .03;
  const wx = vnoise(qx * 1.7 + 3.1, qz * 1.7 + 1.3), wz = vnoise(qx * 1.7 + 9.7, qz * 1.7 + 4.2);
  qx += (wx - .5) * 1.8; qz += (wz - .5) * 1.8;
  let h = 0, a = 1, f = 1;
  for (let i = 0; i < 4; i++) {
    let n = vnoise(qx * f, qz * f); n = 1 - Math.abs(n * 2 - 1);
    h += a * n * n; a *= .45; f *= 2.07;
  }
  return h;
}
export function groundHeight(x, z) {
  const d = Math.hypot(x, z + 4);
  const k = clamp((d - 16) / 70, 0, 1), s = k * k * (3 - 2 * k);
  return dunes(x, z) * (.6 + s * 7.5) + (vnoise(x * .3, z * .3) - .5) * .22 - .9;
}

const GLSL_COMMON = /* glsl */`
  float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
  float vnoise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.-2.*f);
    float a=hash(i), b=hash(i+vec2(1,0)), c=hash(i+vec2(0,1)), d=hash(i+vec2(1,1));
    return a+(b-a)*u.x+(c-a)*u.y+(a-b-c+d)*u.x*u.y; }
  uniform vec3 uFogCol; uniform vec3 uSunDir; uniform vec3 uSunCol; uniform float uFogDen;
  vec3 applyFog(vec3 col, vec3 wpos, vec3 cam){
    vec3 v = wpos - cam; float dist = length(v); vec3 vd = v/dist;
    float h = exp(-max(wpos.y, 0.) * .045);
    float f = 1. - exp(-pow(dist * uFogDen * h, 2.1));
    float sun = pow(max(dot(vd, uSunDir), 0.), 6.);
    vec3 fc = uFogCol + uSunCol * sun * .28;
    return mix(col, fc, clamp(f, 0., 1.));
  }
`;

/* ------------------------------------------------------------------ shaders */
const SKY_VS = /* glsl */`
  varying vec3 vDir;
  void main(){ vDir = normalize(position); vec4 p = projectionMatrix * modelViewMatrix * vec4(position,1.); gl_Position = p.xyww; }`;
const SKY_FS = /* glsl */`
  ${GLSL_COMMON}
  varying vec3 vDir;
  uniform vec3 uPlanetDir; uniform float uPlanetR; uniform float uTime; uniform vec3 uZenith; uniform vec3 uHorizon;
  float hash3(vec3 p){ p = fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
  void main(){
    vec3 d = normalize(vDir); float y = d.y;
    float hz = exp(-max(y,0.)*7.);
    vec3 c = mix(uZenith, uZenith*2.2 + vec3(.004,.004,.008), exp(-max(y,0.)*2.2));
    c = mix(c, uHorizon, hz);
    float sd = max(dot(d,uSunDir),0.);
    c += uSunCol * (pow(sd,6.)*.18 + pow(sd,48.)*.45) * (.35+.65*hz);
    if (y < 0.) c = mix(uHorizon, uFogCol*.8, clamp(-y*5.,0.,1.));
    // stars: sparse, faint, slow twinkle, gone near the haze
    vec3 sp = d*280.; vec3 cell = floor(sp); float h = hash3(cell);
    if (h > .9975 && y > .03) {
      vec3 fc = fract(sp)-.5; float r = length(fc);
      float tw = .65+.35*sin(uTime*(.6+h*2.)+h*90.);
      c += vec3(.75,.8,1.) * smoothstep(.22,.0,r) * tw * (h-.9975)*260. * smoothstep(.03,.25,y) * .5;
    }
    // the planet: night side towards us, a burning crescent where the star emerges
    float pd = dot(d, uPlanetDir); float ang = acos(clamp(pd,-1.,1.));
    vec3 T = normalize(cross(uPlanetDir, vec3(0,1,0))); vec3 B = cross(T, uPlanetDir);
    float sinR = sin(uPlanetR);
    vec2 lp = vec2(dot(d,T), dot(d,B)) / sinR; float r2 = dot(lp,lp);
    vec3 sunSide = normalize(uSunDir - uPlanetDir*dot(uSunDir,uPlanetDir));
    float side = dot(normalize(d - uPlanetDir*pd + 1e-5), sunSide);
    if (r2 < 1.) {
      float z = sqrt(1.-r2);
      vec3 N = normalize(lp.x*T + lp.y*B - z*uPlanetDir);
      float lat = dot(N, normalize(vec3(.25,1.,.1)));
      float band = .82 + .18*vnoise(vec2(lat*18., lat*3.)) + .06*sin(lat*60. + vnoise(lp*4.)*3.);
      vec3 alb = vec3(.62,.56,.48)*band;
      float lit = max(dot(N, normalize(uSunDir + uPlanetDir*.92)), 0.);
      vec3 pc = alb * (uSunCol*pow(lit,1.5)*1.4 + vec3(.010,.012,.016));
      pc *= .55 + .45*z;                                  // limb darkening
      pc += vec3(.010,.016,.026) * pow(1.-z, 3.);         // thin atmosphere on the night side
      c = mix(pc, uHorizon, hz*.55);                      // the haze sits in front of it
    }
    // atmosphere rim + corona, strongest on the sun side
    float out_ = ang - uPlanetR;
    if (out_ > 0.) {
      float sideK = pow(max(side,0.),3.);
      c += uSunCol * exp(-out_*out_/(.0009)) * (.12 + .9*sideK) * .9;
      c += uSunCol * exp(-out_/.05) * sideK * .25;
    }
    // the star itself, a diamond at the limb
    float s = acos(clamp(dot(d,uSunDir),-1.,1.));
    c += uSunCol * (smoothstep(.006,.0,s)*6. + exp(-s*80.)*.6) * step(1., r2 + step(0., out_));
    gl_FragColor = vec4(c, 1.);
  }`;

const GROUND_VS = /* glsl */`
  attribute float aH; attribute vec3 aN;
  uniform float uTime; uniform vec4 uRip[6]; uniform vec3 uWell;
  varying vec3 vW; varying vec3 vN; varying float vRip;
  float rip(vec2 p){
    float s = 0.;
    for (int i=0;i<6;i++){ vec4 r=uRip[i]; float t=uTime-r.z; if (t<0. || t>7.) continue;
      float d=length(p-r.xy); float f=d-t*8.5; float env=exp(-f*f*.06)*exp(-t*.5)*r.w;
      s += sin(f*1.25)*env*.42/(1.+d*.04); }
    float dc=length(p-uWell.xy);
    s -= uWell.z*.62*exp(-dc*dc*.085);
    s += uWell.z*.16*exp(-(dc-4.6)*(dc-4.6)*.22);
    return s;
  }
  void main(){
    vec3 p = position; float r = rip(p.xz); p.y = aH + r;
    float e = .3;
    float rx = rip(p.xz+vec2(e,0.)) - rip(p.xz-vec2(e,0.));
    float rz = rip(p.xz+vec2(0.,e)) - rip(p.xz-vec2(0.,e));
    vN = normalize(aN + vec3(-rx, 0., -rz)/(2.*e));
    vRip = r; vW = p;
    gl_Position = projectionMatrix * viewMatrix * vec4(p,1.);
  }`;
const GROUND_FS = /* glsl */`
  ${GLSL_COMMON}
  uniform float uTime; uniform vec3 uCam; uniform vec4 uSlab[14]; uniform vec4 uGlow[12]; uniform vec3 uGlowCol[12];
  uniform vec3 uSand; uniform vec3 uSandDark; uniform vec3 uAmbient; uniform vec3 uWell; uniform vec4 uRip[6];
  varying vec3 vW; varying vec3 vN; varying float vRip;
  float shadowOf(vec4 s, vec2 p, vec2 sd, vec2 sp){
    vec2 q = p - s.xy; float along = dot(q, sd); float perp = abs(dot(q, sp));
    float len = s.w; if (along < -1. || along > len) return 0.;
    float w = s.z * (1. + along*.02);
    float edge = smoothstep(w, w*.55, perp);
    return edge * smoothstep(len, len*.55, along) * smoothstep(-1., .4, along);
  }
  void main(){
    vec2 p = vW.xz;
    // wind ripples on the sand, perpendicular to the wind, broken up by noise
    float wn = vnoise(p*.35);
    float ph = (p.x*.82 + p.y*.57)*3.1 + wn*5.;
    float rr = sin(ph) * smoothstep(.15,.6,wn) * .22;
    vec3 N = normalize(vN + vec3(.82,0.,.57)*rr*.35);
    vec3 L = uSunDir;
    float ndl = max(dot(N,L),0.); float wrap = max((dot(N,L)+.35)/1.35, 0.);
    // long shadows from monoliths and architecture
    vec2 sdir = -normalize(uSunDir.xz); vec2 sp = vec2(-sdir.y, sdir.x);
    float sh = 0.;
    for (int i=0;i<14;i++){ if (uSlab[i].w <= 0.) continue; sh = max(sh, shadowOf(uSlab[i], p, sdir, sp)); }
    float grain = vnoise(p*9.)*.5 + vnoise(p*31.)*.5;
    vec3 alb = mix(uSandDark, uSand, smoothstep(.2,.9,grain)*.35 + smoothstep(-1.,4.,vW.y)*.65);
    vec3 F = normalize(vec3(.25, .75, .6));                       // planetshine from behind the viewer
    float fill = max(dot(N, F), 0.);
    vec3 col = alb * (uSunCol * mix(ndl, wrap, .35) * (1.-sh*.9) * 1.25 + uAmbient * (.45 + .45*N.y) + vec3(.16,.17,.2) * pow(fill, 3.) * .9);
    // glints on crests that face the light
    float g = hash(floor(p*55.)); vec3 V = normalize(uCam - vW);
    float spec = pow(max(dot(reflect(-L,N), V),0.), 24.);
    col += uSunCol * step(.996, g) * spec * (1.-sh) * smoothstep(6., 18., length(uCam - vW)) * 1.4;
    // the gravity well darkens slightly, the ripples catch the light
    float dw = length(p-uWell.xy);
    col += vec3(1.,.78,.55) * uWell.z * (exp(-dw*dw*.05)*.05 + exp(-pow(dw-4.6,2.)*.6)*.045);
    for (int i=0;i<6;i++){ vec4 r=uRip[i]; float t=uTime-r.z; if (t<0. || t>7.) continue;
      float d=length(p-r.xy); float f=d-t*8.5; float ring=exp(-f*f*.18)*exp(-t*.42)*r.w;
      col += vec3(1.,.8,.6) * ring * .09 / (1.+d*.03); }
    // warm light spilled by lit monoliths
    for (int i=0;i<12;i++){ vec4 gl=uGlow[i]; if (gl.z <= 0.) continue;
      vec2 q = p - gl.xy; float k = exp(-dot(q,q)*.09); col += uGlowCol[i] * k * gl.z * .55; }
    col = applyFog(col, vW, uCam);
    gl_FragColor = vec4(col, 1.);
  }`;

const DUST_VS = /* glsl */`
  attribute vec4 aSeed; uniform float uTime; uniform vec3 uWell; uniform vec4 uRip[6]; uniform float uPx; uniform vec3 uBox;
  varying float vA; varying float vFwd; varying float vLift; uniform vec3 uCam; uniform vec3 uSunDir;
  void main(){
    vLift = 0.;
    vec3 p = position;
    float t = uTime*(.25+aSeed.x*.5);
    p.x = mod(p.x + t*1.4 + uBox.x, uBox.x*2.) - uBox.x;
    p.y += sin(t*.7+aSeed.y*20.)*.6 + aSeed.z*sin(t*.3)*.5;
    p.z += cos(t*.5+aSeed.w*20.)*.8;
    vec2 q = p.xz - uWell.xy; float d = length(q);
    float push = uWell.z*exp(-d*d*.05);
    p.xz += normalize(q+1e-4)*push*2.2; p.y += push*1.6; vLift = push;
    for (int i=0;i<6;i++){ vec4 r=uRip[i]; float tt=uTime-r.z; if (tt<0.||tt>7.) continue;
      float dd=length(p.xz-r.xy); float f=dd-tt*8.5; float k=exp(-f*f*.08)*exp(-tt*.45)*r.w; p.y += k*2.2; vLift += k; }
    vec4 mv = viewMatrix * vec4(p,1.);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = uPx * (.6+aSeed.y) * (14. / -mv.z) * (1. + vLift*.8);
    vFwd = pow(max(dot(normalize(p-uCam), uSunDir),0.),4.);
    vA = smoothstep(80.,10.,-mv.z) * smoothstep(.2,2.,-mv.z) * (.25+.75*aSeed.w);
  }`;
const DUST_FS = /* glsl */`
  uniform vec3 uSunCol; varying float vA; varying float vFwd; varying float vLift;
  void main(){ vec2 c=gl_PointCoord-.5; float r=length(c); float a=smoothstep(.5,.0,r);
    vec3 col = mix(vec3(.55,.5,.45)*.35, uSunCol*1.6, vFwd) + vec3(1.,.8,.6)*clamp(vLift,0.,1.)*1.2;
    gl_FragColor = vec4(col, a*vA*(.55 + clamp(vLift,0.,1.)*.8)); }`;

const PANEL_FS = /* glsl */`
  uniform sampler2D uMap; uniform float uOn; uniform float uLoaded; uniform vec2 uCover; uniform vec3 uAcc; uniform float uTime; uniform float uSweep;
  varying vec2 vUv;
  void main(){
    vec2 uv = (vUv-.5)*uCover+.5;
    vec3 img = texture2D(uMap, uv).rgb;
    float l = dot(img, vec3(.299,.587,.114));
    vec3 dormant = vec3(pow(l,1.4))*vec3(.016,.015,.014) + uAcc*.004;
    vec3 c = mix(dormant, img*1.05, uOn) * uLoaded + (1.-uLoaded)*uAcc*.04;
    // a light bar sweeps up once when it wakes
    float sw = exp(-pow((vUv.y - uSweep)*14.,2.)) * uOn * (1.-uSweep*.6);
    c += uAcc * sw * .5;
    // inner frame
    vec2 e = min(vUv, 1.-vUv); float fr = smoothstep(.012,.0,min(e.x*.6,e.y));
    c += uAcc * fr * (.15 + uOn*.85);
    float vig = smoothstep(.9,.25,length((vUv-.5)*vec2(1.2,.9)));
    gl_FragColor = vec4(c*mix(.55,1.,vig), 1.);
  }`;

const POST_FS = /* glsl */`
  uniform sampler2D tColor; uniform sampler2D tDepth; uniform vec2 uRes; uniform float uTime;
  uniform float uDof; uniform float uFocus; uniform float uDim; uniform float uFade; uniform vec2 uSun; uniform float uSunVis;
  uniform float uNear; uniform float uFar; uniform vec3 uSunCol; uniform float uChroma;
  varying vec2 vUv;
  float lin(float d){ float z=d*2.-1.; return 2.*uNear*uFar/(uFar+uNear-z*(uFar-uNear)); }
  float h12(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
  void main(){
    vec2 uv = vUv; vec3 c;
    if (uDof > .001) {
      float z = lin(texture2D(tDepth, uv).r);
      float coc = clamp(abs(z-uFocus)/max(uFocus,1.)*1.6, 0., 1.) * uDof;
      vec3 acc = vec3(0.); float w = 0.;
      for (int i=0;i<20;i++){ float fi=float(i); float r=sqrt(fi/20.); float a=fi*2.39996;
        vec2 o = vec2(cos(a),sin(a))*r*coc*14./uRes; acc += texture2D(tColor, uv+o).rgb; w += 1.; }
      c = acc/w;
    } else c = texture2D(tColor, uv).rgb;
    // slight chromatic fringe at the edges
    vec2 dc = uv-.5; float e = dot(dc,dc);
    c.r = mix(c.r, texture2D(tColor, uv - dc*e*.012).r, .6*uChroma);
    c.b = mix(c.b, texture2D(tColor, uv + dc*e*.012).b, .6*uChroma);
    // anamorphic streak and glare from the emerging star
    if (uSunVis > 0.) {
      vec2 s = uv - uSun; s.x *= uRes.x/uRes.y;
      float g = exp(-length(s)*22.)*.7 + exp(-abs(s.y)*260.)*exp(-abs(s.x)*2.2)*.22;
      c += uSunCol * g * uSunVis;
    }
    c *= 1. - uDim;
    c *= mix(1., smoothstep(1.05,.3,length(dc*vec2(1.,.8))), .55);
    c = mix(c, vec3(0.), uFade);
    gl_FragColor = vec4(c, 1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    gl_FragColor.rgb += (h12(uv*uRes + fract(uTime)*91.)-.5)*.035;
  }`;

/* -------------------------------------------------------------- utilities */
function noiseTexture(size, fn) {
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const v = fn(x / size, y / size), i = (y * size + x) * 4;
    data[i] = data[i + 1] = data[i + 2] = clamp(v * 255, 0, 255); data[i + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.needsUpdate = true; t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
}
function slabGeometry(w, h, d, r = .05) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y); s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  const g = new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelThickness: .03, bevelSize: .03, bevelSegments: 2, curveSegments: 4 });
  g.translate(0, 0, -d / 2); g.computeVertexNormals();
  return g;
}

/* ---------------------------------------------------------------- the world */
export class World extends EventTarget {
  constructor(canvas, opts = {}) {
    super();
    this.canvas = canvas;
    this.mode = opts.mode || 'home';            // home | backdrop
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const coarse = matchMedia('(pointer: coarse)').matches;
    this.mobile = coarse || innerWidth < 760;
    const low = this.mobile || (navigator.hardwareConcurrency || 8) <= 4;
    this.q = { seg: low ? 150 : 260, dust: low ? 1600 : 5200, msaa: low ? 0 : 4,
      maxDpr: this.mode === 'backdrop' ? .75 : (low ? 1.25 : 1.75), minDpr: .55 };
    this.dpr = Math.min(devicePixelRatio || 1, this.q.maxDpr);

    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
    r.setPixelRatio(1); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.08;
    r.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(this.mobile ? 58 : 44, 1, .1, 1600);
    this.clock = new THREE.Clock(); this.time = 0;

    // the light story
    this.sunCol = new THREE.Color('#ffd2a1').multiplyScalar(1.35);
    this.planetDir = new THREE.Vector3(-.42, .24, -1).normalize();
    this.planetR = .135;
    const axis = new THREE.Vector3().crossVectors(this.planetDir, new THREE.Vector3(0, 1, 0)).normalize().negate();
    const tilt = new THREE.Vector3(0, 1, 0).multiplyScalar(-.25).add(axis).normalize();
    this.sunDir = this.planetDir.clone().applyAxisAngle(new THREE.Vector3().crossVectors(this.planetDir, tilt).normalize(), this.planetR * 1.015).normalize();
    this.shared = {
      uSunDir: { value: this.sunDir }, uSunCol: { value: this.sunCol },
      uFogCol: { value: new THREE.Color('#2b2520') }, uFogDen: { value: .0105 },
      uTime: { value: 0 }, uCam: { value: new THREE.Vector3() },
      uRip: { value: Array.from({ length: 6 }, () => new THREE.Vector4(0, 0, -99, 0)) },
      uWell: { value: new THREE.Vector3(0, 0, 0) },
    };
    this.ripI = 0;

    this.#sky(); this.#ground(); this.#horizon(); this.#architecture(); this.#dust();
    this.slabs = []; this.hover = -1; this.focus = null;
    this.#post();

    // camera rig: a yaw the visitor drags, a pose the page chooses
    this.yaw = 0; this.yawV = 0; this.yawLimit = 1.25;
    this.pose = 'home';
    this.camPos = new THREE.Vector3(0, 30, 40); this.camTgt = new THREE.Vector3(0, 4, -20);
    this.pointer = new THREE.Vector2(0, 0); this.pSmooth = new THREE.Vector2();
    this.wellTarget = 0; this.wellPos = new THREE.Vector2(0, -8);
    this.dim = 0; this.dimTarget = 0; this.fade = 0; this.dof = this.mode === 'backdrop' ? .9 : 0; this.focusDist = 18;
    this.flight = null; this.focusI = -1;

    this.resize();
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(canvas);
    this.#bind();
    this.visible = !document.hidden;
    this.onVis = () => { this.visible = !document.hidden; if (this.visible) { this.clock.getDelta(); cancelAnimationFrame(this.raf); this.raf = requestAnimationFrame(this.loop); } };
    document.addEventListener('visibilitychange', this.onVis);
    this.frameMs = 16; this.lastTune = 0;
    this.loop = this._loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }

  /* ------------------------------------------------------------ building */
  #sky() {
    const m = new THREE.ShaderMaterial({
      vertexShader: SKY_VS, fragmentShader: SKY_FS, side: THREE.BackSide, depthWrite: false,
      uniforms: { ...this.shared, uPlanetDir: { value: this.planetDir }, uPlanetR: { value: this.planetR },
        uZenith: { value: new THREE.Color('#05070b') }, uHorizon: { value: new THREE.Color('#3a3029') } },
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1000, 48, 24), m);
    this.sky.frustumCulled = false; this.sky.renderOrder = -1;
    this.scene.add(this.sky);
    // reflections for the stone come from the same sky
    const pm = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(10, 32, 16), m));
    this.env = pm.fromScene(envScene, 0, .1, 100).texture; pm.dispose();
  }

  #ground() {
    const n = this.q.seg, R = 300;
    const pos = new Float32Array((n + 1) * (n + 1) * 3), aH = new Float32Array((n + 1) * (n + 1)), aN = new Float32Array((n + 1) * (n + 1) * 3);
    const map = (u) => Math.sign(u) * Math.pow(Math.abs(u), 1.75) * R;
    let k = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++, k++) {
      const x = map(i / n * 2 - 1), z = map(j / n * 2 - 1) - 4;
      const h = groundHeight(x, z), e = .5;
      const hx = groundHeight(x + e, z) - groundHeight(x - e, z), hz = groundHeight(x, z + e) - groundHeight(x, z - e);
      const nl = Math.hypot(hx, 2 * e, hz);
      pos[k * 3] = x; pos[k * 3 + 1] = 0; pos[k * 3 + 2] = z; aH[k] = h;
      aN[k * 3] = -hx / nl; aN[k * 3 + 1] = 2 * e / nl; aN[k * 3 + 2] = -hz / nl;
    }
    const idx = [];
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aH', new THREE.BufferAttribute(aH, 1));
    g.setAttribute('aN', new THREE.BufferAttribute(aN, 3));
    g.setIndex(idx);
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0, -4), R * 1.5);
    this.slabU = Array.from({ length: 14 }, () => new THREE.Vector4(0, 0, 0, 0));
    this.glowU = Array.from({ length: 12 }, () => new THREE.Vector4(0, 0, 0, 0));
    this.glowColU = Array.from({ length: 12 }, () => new THREE.Color(0));
    const m = new THREE.ShaderMaterial({
      vertexShader: GROUND_VS, fragmentShader: GROUND_FS,
      uniforms: { ...this.shared, uSlab: { value: this.slabU }, uGlow: { value: this.glowU }, uGlowCol: { value: this.glowColU },
        uSand: { value: new THREE.Color('#6f6253') }, uSandDark: { value: new THREE.Color('#2a2622') }, uAmbient: { value: new THREE.Color('#1b1e25') } },
    });
    this.ground = new THREE.Mesh(g, m);
    this.scene.add(this.ground);
  }

  #horizon() {
    // distant mesas: a ring of silhouettes dissolving into the haze
    const seg = 360, R = 560, pos = [], col = [], idx = [];
    const fog = new THREE.Color('#2b2520'), dark = new THREE.Color('#15120f');
    for (let i = 0; i <= seg; i++) {
      const a = i / seg * TAU, x = Math.sin(a) * R, z = -Math.cos(a) * R;
      const n = vnoise(i * .045, 1.3) * .6 + vnoise(i * .16, 7.1) * .3 + vnoise(i * .7, 3.3) * .1;
      const mesa = Math.pow(clamp((n - .35) * 2.4, 0, 1), .6);
      const h = 6 + mesa * 46;
      pos.push(x, -6, z, x, h, z);
      col.push(fog.r, fog.g, fog.b, dark.r, dark.g, dark.b);
      if (i < seg) { const b = i * 2; idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx);
    const m = new THREE.ShaderMaterial({
      vertexColors: true, uniforms: { ...this.shared },
      vertexShader: `varying vec3 vC; varying vec3 vW; void main(){ vC=color; vW=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.); }`,
      fragmentShader: `${GLSL_COMMON} varying vec3 vC; varying vec3 vW;
        void main(){ vec3 d=normalize(vW); float sun=pow(max(dot(normalize(vec3(d.x,0.,d.z)), normalize(vec3(uSunDir.x,0.,uSunDir.z))),0.),12.);
          vec3 c = mix(uFogCol*1.15, vC, .62) + uSunCol*sun*.06; gl_FragColor=vec4(c,1.); }`,
    });
    this.mesas = new THREE.Mesh(g, m); this.mesas.frustumCulled = false;
    this.scene.add(this.mesas);
  }

  #stone(tint = '#0f0e0d', rough = .42, metal = .05) {
    if (!this.stoneTex) {
      this.stoneTex = noiseTexture(256, (x, y) => .55 + (vnoise(x * 24, y * 24) - .5) * .5 + (vnoise(x * 96, y * 96) - .5) * .25);
    }
    const m = new THREE.MeshStandardMaterial({ color: tint, roughness: rough, metalness: metal, envMap: this.env, envMapIntensity: .45, roughnessMap: this.stoneTex });
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, this.shared);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;')
        .replace('#include <worldpos_vertex>', '#include <worldpos_vertex>\nvWp = (modelMatrix*vec4(transformed,1.)).xyz;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${GLSL_COMMON.replace(/uniform vec3 uSunDir; uniform vec3 uSunCol;/, 'uniform vec3 uSunDir; uniform vec3 uSunCol;')}\nuniform vec3 uCam;`)
        .replace('#include <fog_fragment>', 'gl_FragColor.rgb = applyFog(gl_FragColor.rgb, vWp, uCam);')
        .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '');
    };
    return m;
  }

  #architecture() {
    // key light and a cool fill for the PBR stone
    const key = new THREE.DirectionalLight(this.sunCol, 2.4); key.position.copy(this.sunDir).multiplyScalar(100);
    const fill = new THREE.HemisphereLight('#262b35', '#17130f', .32);
    this.scene.add(key, fill);

    this.archShadows = [];
    // the vessel: a vast lens hovering over the far dunes
    const vessel = new THREE.Mesh(new THREE.SphereGeometry(1, 96, 64), this.#stone('#121110', .28, .55));
    vessel.scale.set(20, 46, 4.6); vessel.position.set(-120, 44, -230); vessel.rotation.set(.04, .5, .14);
    this.vessel = vessel; this.scene.add(vessel);

    // the portal: a freestanding doorway with light inside it
    const frame = new THREE.Group(), st = this.#stone('#0e0d0c', 1, 0);
    const post = new THREE.BoxGeometry(1.1, 15, 1.4);
    const l = new THREE.Mesh(post, st), rr = new THREE.Mesh(post, st), lintel = new THREE.Mesh(new THREE.BoxGeometry(8.2, 1.2, 1.6), st);
    l.position.set(-3.55, 7.5, 0); rr.position.set(3.55, 7.5, 0); lintel.position.set(0, 15.4, 0);
    const glowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...this.shared, uOn: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `uniform vec3 uSunCol; uniform float uTime; uniform float uOn; varying vec2 vUv;
        void main(){ float x=abs(vUv.x-.5)*2.; float a=smoothstep(1.,.0,x)*smoothstep(0.,.25,vUv.y)*smoothstep(1.,.6,vUv.y);
          a *= .35 + .1*sin(uTime*.6+vUv.y*6.) + uOn*.5; gl_FragColor=vec4(uSunCol*vec3(.9,.95,1.05)*a*.16, a); }`,
    });
    this.portalGlow = new THREE.Mesh(new THREE.PlaneGeometry(6, 14.6), glowMat); this.portalGlow.position.set(0, 7.5, 0);
    frame.add(l, rr, lintel, this.portalGlow);
    frame.position.set(44, groundHeight(44, -58) - .6, -58); frame.rotation.y = -.62;
    this.portal = frame; this.scene.add(frame);
    this.archShadows.push([frame.position.x, frame.position.z, 4.2, 15]);

    // fallen architecture, half-buried
    const blocks = [[-30, -40, 9, 3, 3, .3, .2], [-46, -22, 5, 11, 4, -.5, .5], [26, -88, 14, 4, 4, .1, -.2], [-12, -74, 3, 9, 3, .9, -.4], [62, -24, 6, 3, 10, -.2, .1]];
    for (const [x, z, w, h, d, ry, rz] of blocks) {
      const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), st);
      b.position.set(x, groundHeight(x, z) + h * .22, z); b.rotation.set(rz * .3, ry, rz);
      this.scene.add(b); this.archShadows.push([x, z, Math.max(w, d) * .5, h * 3.5]);
    }
  }

  #dust() {
    const n = this.q.dust, pos = new Float32Array(n * 3), seed = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      pos[i * 3] = (Math.random() * 2 - 1) * 60; pos[i * 3 + 1] = Math.pow(Math.random(), 2.2) * 12 + .1; pos[i * 3 + 2] = -Math.random() * 70 + 14;
      for (let j = 0; j < 4; j++) seed[i * 4 + j] = Math.random();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 4));
    const m = new THREE.ShaderMaterial({
      vertexShader: DUST_VS, fragmentShader: DUST_FS, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { ...this.shared, uPx: { value: 1 }, uBox: { value: new THREE.Vector3(60, 0, 0) } },
    });
    this.dust = new THREE.Points(g, m); this.dust.frustumCulled = false;
    this.scene.add(this.dust);
  }

  #post() {
    const rt = this.rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: this.q.msaa });
    rt.depthTexture = new THREE.DepthTexture(4, 4); rt.depthTexture.type = THREE.UnsignedIntType;
    this.postMat = new THREE.ShaderMaterial({
      uniforms: { tColor: { value: rt.texture }, tDepth: { value: rt.depthTexture }, uRes: { value: new THREE.Vector2() },
        uTime: this.shared.uTime, uDof: { value: 0 }, uFocus: { value: 18 }, uDim: { value: 0 }, uFade: { value: 0 },
        uSun: { value: new THREE.Vector2() }, uSunVis: { value: 0 }, uNear: { value: .1 }, uFar: { value: 1600 }, uSunCol: { value: this.sunCol }, uChroma: { value: this.mode === 'backdrop' ? 0 : 1 } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }',
      fragmentShader: POST_FS, depthTest: false, depthWrite: false, toneMapped: true,
    });
    this.postScene = new THREE.Scene();
    const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.postMat); quad.frustumCulled = false;
    this.postScene.add(quad); this.postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  /* ------------------------------------------------------- the projects */
  setProjects(list) {
    const KIND = { phone: { w: 2.9, h: 8.4, pw: 2.2, ph: 4.7, py: .9 }, wide: { w: 5.3, h: 6.4, pw: 4.5, ph: 2.8, py: 1.2 } };
    const geos = {}, loader = new THREE.TextureLoader();
    const n = list.length, R = this.arcR = 20, span = this.mobile ? 2.8 : 3.1;
    const body = this.#stone('#060606', .62, 0);
    list.forEach((p, i) => {
      const k = KIND[p.kind] || KIND.phone;
      const key = p.kind || 'phone';
      geos[key] ||= { slab: slabGeometry(k.w, k.h, .55), panel: new THREE.PlaneGeometry(k.pw, k.ph) };
      const a = (i / Math.max(1, n - 1) - .5) * span;
      const x = Math.sin(a) * R, z = -Math.cos(a) * R;
      const g = new THREE.Group();
      const baseY = groundHeight(x, z) + k.h / 2 - .9;
      g.position.set(x, baseY, z); g.lookAt(0, baseY, 6);
      g.rotateZ((Math.random() - .5) * .025);
      const slab = new THREE.Mesh(geos[key].slab, body);
      const acc = new THREE.Color(p.acc || '#ff4f1a');
      const pm = new THREE.ShaderMaterial({
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
        fragmentShader: PANEL_FS,
        uniforms: { uMap: { value: null }, uOn: { value: 0 }, uLoaded: { value: 0 }, uCover: { value: new THREE.Vector2(1, 1) }, uAcc: { value: acc }, uTime: this.shared.uTime, uSweep: { value: 1 } },
      });
      const panel = new THREE.Mesh(geos[key].panel, pm); panel.position.set(0, k.py, .31);
      g.add(slab, panel); g.userData = { i, p, k, on: 0, onT: 0, baseY, phase: Math.random() * TAU, sweep: 1 };
      slab.userData.slab = panel.userData.slab = i;
      this.scene.add(g);
      if (p.img) loader.load(p.img, (t) => {
        t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
        const ia = t.image.width / t.image.height, pa = k.pw / k.ph;
        // cover the panel, anchored to the top of the screen (where the UI starts)
        pm.uniforms.uCover.value.set(ia > pa ? pa / ia : 1, ia > pa ? 1 : ia / pa);
        pm.uniforms.uMap.value = t; pm.uniforms.uLoaded.value = 1; this.dirty = true;
      });
      this.slabs.push(g);
      this.glowColU[i]?.copy(acc).multiplyScalar(.9);
    });
    this.pickables = this.slabs.flatMap((g) => g.children);
    this.yawLimit = span / 2 * .9;
    this.#shadowUniforms();
  }

  #shadowUniforms() {
    const sunXZ = Math.hypot(this.sunDir.x, this.sunDir.z), elev = Math.atan2(this.sunDir.y, sunXZ);
    const lenFor = (h) => Math.min(70, h / Math.tan(Math.max(elev, .05)));
    let k = 0;
    for (const g of this.slabs) { if (k >= 14) break; this.slabU[k++].set(g.position.x, g.position.z, g.userData.k.w * .45, lenFor(g.userData.k.h - .9)); }
    for (const s of this.archShadows) { if (k >= 14) break; this.slabU[k++].set(s[0], s[1], s[2], lenFor(s[3])); }
  }

  /* ------------------------------------------------------- interaction */
  #bind() {
    const c = this.canvas, host = this.mode === 'home' ? c : null;
    this.ray = new THREE.Raycaster();
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), .4), hit = new THREE.Vector3();
    this.groundAt = (nx, ny) => {
      this.ray.setFromCamera({ x: nx, y: ny }, this.camera);
      return this.ray.ray.intersectPlane(plane, hit) ? hit.clone() : null;
    };
    this.onMove = (e) => {
      const r = c.getBoundingClientRect();
      this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
      this.pointerIn = true;
      if (this.drag) {
        const dx = e.clientX - this.drag.x; this.drag.moved += Math.abs(dx) + Math.abs(e.clientY - this.drag.y0 - this.drag.dy);
        this.drag.dy = e.clientY - this.drag.y0;
        const v = -dx / r.width * 2.2; this.yaw += v; this.yawV = v / Math.max(1 / 120, this.dtLast || 1 / 60);
        this.drag.x = e.clientX;
      }
    };
    addEventListener('pointermove', this.onMove, { passive: true });
    if (!host) return;
    host.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.drag = { x: e.clientX, y0: e.clientY, dy: 0, moved: 0, t: performance.now() };
      host.setPointerCapture?.(e.pointerId); this.yawV = 0;
      this.dispatchEvent(new CustomEvent('grab', { detail: true }));
    });
    const up = (e) => {
      if (!this.drag) return;
      const d = this.drag; this.drag = null;
      this.dispatchEvent(new CustomEvent('grab', { detail: false }));
      if (d.moved < 8 && performance.now() - d.t < 450) {
        // pick right now: on touch there was no hover before the tap
        const r = c.getBoundingClientRect();
        const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -((e.clientY - r.top) / r.height) * 2 + 1;
        this.ray.setFromCamera({ x: nx, y: ny }, this.camera);
        const hit = this.pickables && this.ray.intersectObjects(this.pickables, false)[0];
        if (hit) { this.setHover(hit.object.userData.slab); this.dispatchEvent(new CustomEvent('select', { detail: hit.object.userData.slab })); }
        else this.pulseAt(nx, ny);
      }
    };
    host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up);
    host.addEventListener('pointerleave', () => { this.pointerIn = false; });
  }

  pulseAt(nx, ny, strength = 1) {
    const p = this.groundAt(nx, ny); if (!p) return;
    this.shared.uRip.value[this.ripI].set(p.x, p.z, this.time, strength);
    this.ripI = (this.ripI + 1) % 6;
    this.dispatchEvent(new CustomEvent('pulse', { detail: { x: nx, dist: p.distanceTo(this.camera.position) } }));
  }

  setHover(i) {
    if (i === this.hover) return;
    this.hover = i;
    this.slabs.forEach((g, k) => { g.userData.onT = k === i ? 1 : 0; if (k === i) g.userData.sweep = 0; });
    this.dispatchEvent(new CustomEvent('hover', { detail: i }));
  }

  /* camera poses: chapters of the page are places in the world */
  setPose(name) { this.pose = name; }
  POSES = {
    home: null,
    gate: { pos: [3, 9, 34], tgt: [-2, 5, -40] },
    work: { pos: [0, 3.2, 2], tgt: [0, 3.6, -22] },
    lab: { pos: [-14, 3.2, -10], tgt: [-120, 40, -230] },
    clients: { pos: [10, 7, 6], tgt: [-10, 2, -40] },
    reach: { pos: [0, 16, 14], tgt: [0, 0, -40] },
    about: { pos: [22, 2.4, -30], tgt: [44, 8, -58] },
    skills: { pos: [-20, 4, -8], tgt: [-30, 1, -40] },
    study: { pos: [-8, 9, 4], tgt: [-46, 3, -22] },
    voices: { pos: [6, 1.6, -6], tgt: [-6, 14, -80] },
    share: { pos: [-4, 5, 0], tgt: [26, 2, -88] },
    teach: { pos: [12, 3, -4], tgt: [62, 2, -24] },
    hello: { pos: [0, 1.4, 8], tgt: [-32, 38, -200] },
    next: { pos: [30, 3, -40], tgt: [44, 8, -62] },
    project: { pos: [0, 2.4, 4], tgt: [0, 3.4, -16] },
  };

  /* fly into a monolith; resolves when the camera arrives */
  flyTo(i, ms = 1500) {
    const g = this.slabs[i]; if (!g) return Promise.resolve();
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
    const kk = g.userData.k, fit = Math.max(kk.ph, kk.pw / Math.max(this.camera.aspect, .5)) / (2 * Math.tan(this.camera.fov * Math.PI / 360));
    const tgt = g.localToWorld(new THREE.Vector3(0, kk.py, .31));
    const end = tgt.clone().add(n.clone().multiplyScalar(fit * 1.02));
    if (this.reduced) ms = 10;
    return new Promise((res) => {
      this.flight = { t0: this.time, ms: ms / 1000, p0: this.camPos.clone(), t0v: this.camTgt.clone(), p1: end, t1: tgt, res };
      this.focusDist = this.camPos.distanceTo(tgt);
    });
  }

  #closeUp(i) {
    const g = this.slabs[i], kk = g.userData.k;
    const n = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
    const tgt = g.localToWorld(new THREE.Vector3(0, kk.py, .31));
    return { n, tgt };
  }
  homePose() {
    const s = Math.sin(this.yaw), co = Math.cos(this.yaw), R = this.arcR || 22;
    return { pos: new THREE.Vector3(s * -5, 1.75, co * 5), tgt: new THREE.Vector3(s * R, 4.4, -co * R) };
  }
  /* the entrance: a slow descent from the establishing shot to eye level */
  intro(ms = 3600) {
    this.pose = 'home';
    if (this.reduced) return;
    const h = this.homePose();
    this.flight = { t0: this.time, ms: ms / 1000, p0: this.camPos.clone(), t0v: this.camTgt.clone(), p1: h.pos, t1: h.tgt, res: () => {}, clear: true, keepDof: true };
  }
  /* the work index points the camera at a monolith */
  focusSlab(i) {
    this.focusI = i; this.focusSlabActive = i >= 0;
    this.setHover(i);
  }
  /* coming back from a case study: start inside the monolith, then pull back */
  startAt(i) {
    if (!this.slabs[i] || this.reduced) return;
    const { n, tgt } = this.#closeUp(i);
    this.camPos.copy(tgt).add(n.clone().multiplyScalar(3)); this.camTgt.copy(tgt);
    this.slabs[i].userData.on = 1; this.dof = .8; this.focusDist = 3;
  }

  /* ---------------------------------------------------------- frame loop */
  resize() {
    const w = this.canvas.clientWidth || innerWidth, h = this.canvas.clientHeight || innerHeight;
    this.w = w; this.h = h;
    const pw = Math.round(w * this.dpr), ph = Math.round(h * this.dpr);
    this.renderer.setSize(pw, ph, false); this.rt.setSize(pw, ph);
    this.postMat.uniforms.uRes.value.set(pw, ph);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < .8 ? 62 : (this.mobile ? 54 : 44);
    this.camera.updateProjectionMatrix();
    this.shared.uTime && (this.dust.material.uniforms.uPx.value = this.dpr * (h / 900) * 1.4);
    this.dirty = true;
  }

  #tune(dt) {
    // keep frames under budget: step resolution down, recover slowly
    this.frameMs = this.frameMs * .95 + dt * 1000 * .05;
    if (this.time - this.lastTune < 2) return;
    this.lastTune = this.time;
    if (this.frameMs > 21 && this.dpr > this.q.minDpr) { this.dpr = Math.max(this.q.minDpr, this.dpr - .15); this.resize(); }
    else if (this.frameMs < 12.5 && this.dpr < Math.min(devicePixelRatio || 1, this.q.maxDpr)) { this.dpr = Math.min(this.q.maxDpr, this.dpr + .1); this.resize(); }
  }

  _loop() {
    if (!this.visible || this.dead) return;
    this.raf = requestAnimationFrame(this.loop);
    let dt = Math.min(this.clock.getDelta(), 1 / 20);
    if (this.mode === 'backdrop') { this.acc = (this.acc || 0) + dt; if (this.acc < 1 / 30) return; dt = this.acc; this.acc = 0; }
    this.dtLast = dt;
    if (!this.reduced) this.time += dt;
    this.shared.uTime.value = this.time;
    this.#tune(dt);

    // yaw: inertia, soft limits, and an idle drift so the world breathes
    if (!this.drag) {
      this.yaw += this.yawV * dt; this.yawV *= Math.exp(-dt * 3.2);
      const over = Math.abs(this.yaw) - this.yawLimit;
      if (over > 0) this.yawV -= Math.sign(this.yaw) * over * 18 * dt;
    }
    this.pSmooth.x = damp(this.pSmooth.x, this.pointer.x, 3, dt); this.pSmooth.y = damp(this.pSmooth.y, this.pointer.y, 3, dt);

    let dp, dtg;
    let pose = this.POSES[this.pose];
    if (this.focusI >= 0 && this.slabs[this.focusI]) {
      const { n, tgt } = this.#closeUp(this.focusI);
      const right = new THREE.Vector3().crossVectors(n.clone().negate(), new THREE.Vector3(0, 1, 0)).normalize();
      const t2 = tgt.clone().addScaledVector(right, -(this.focusShift || 0));
      pose = { pos: tgt.clone().add(n.clone().multiplyScalar(this.focusDistance || (this.mobile ? 13 : 10.5))).add(new THREE.Vector3(0, -.6 + (this.rise || 0), 0)).toArray(), tgt: t2.toArray() };
    }
    if (!pose) {
      const s = Math.sin(this.yaw), co = Math.cos(this.yaw);
      const R = this.arcR || 22;
      dp = new THREE.Vector3(s * -5, 1.75, co * 5);
      dtg = new THREE.Vector3(s * R, 4.4, -co * R);
    } else {
      dp = new THREE.Vector3(...pose.pos); dtg = new THREE.Vector3(...pose.tgt);
    }
    const par = this.mobile ? .3 : 1;
    dp.x += this.pSmooth.x * .5 * par; dp.y += this.pSmooth.y * .25 * par;
    dtg.x += this.pSmooth.x * 1.6 * par; dtg.y += this.pSmooth.y * .9 * par;
    const lam = this.reduced ? 60 : (pose ? 1.4 : 4.5);
    if (this.flight) {
      const f = this.flight, k = clamp((this.time - f.t0) / f.ms, 0, 1), e = ease(k);
      this.camPos.lerpVectors(f.p0, f.p1, e); this.camTgt.lerpVectors(f.t0v, f.t1, e);
      if (!f.keepDof) { this.dof = damp(this.dof, .9, 3, dt); this.focusDist = this.camPos.distanceTo(f.t1); }
      else if (this.mode !== 'backdrop') this.dof = damp(this.dof, 0, 3, dt);
      if (k >= 1 && !f.done) { f.done = true; f.res(); if (f.clear) this.flight = null; }
    } else {
      this.camPos.x = damp(this.camPos.x, dp.x, lam, dt); this.camPos.y = damp(this.camPos.y, dp.y, lam, dt); this.camPos.z = damp(this.camPos.z, dp.z, lam, dt);
      this.camTgt.x = damp(this.camTgt.x, dtg.x, lam * 1.2, dt); this.camTgt.y = damp(this.camTgt.y, dtg.y, lam * 1.2, dt); this.camTgt.z = damp(this.camTgt.z, dtg.z, lam * 1.2, dt);
      if (this.mode !== 'backdrop') this.dof = damp(this.dof, 0, 3, dt);
    }
    this.camera.position.copy(this.camPos); this.camera.lookAt(this.camTgt);
    this.shared.uCam.value.copy(this.camPos);
    this.sky.position.copy(this.camPos);

    // the gravity well follows the cursor across the sand
    let hov = -1;
    if (this.mode === 'home' && this.pointerIn && !this.drag && !this.flight && !this.pose_locked) {
      this.ray.setFromCamera(this.pointer, this.camera);
      const hit = this.pickables && this.ray.intersectObjects(this.pickables, false)[0];
      hov = hit ? hit.object.userData.slab : -1;
      const gp = this.groundAt(this.pointer.x, this.pointer.y);
      if (gp && gp.distanceTo(this.camPos) < 60 && hov < 0) { this.wellPos.set(damp(this.wellPos.x, gp.x, 10, dt), damp(this.wellPos.y, gp.z, 10, dt)); this.wellTarget = 1; }
      else this.wellTarget = 0;
    } else this.wellTarget = 0;
    if (this.mode === 'home' && !this.flight && this.interactive !== false) this.setHover(hov);
    const w = this.shared.uWell.value;
    w.set(this.wellPos.x, this.wellPos.y, damp(w.z, this.wellTarget, this.wellTarget ? 3 : 1.6, dt));

    // monoliths: hover, levitation, light spill
    this.slabs.forEach((g, i) => {
      const u = g.userData; u.on = damp(u.on, u.onT, u.onT ? 6 : 3, dt);
      g.children[1].position.z = .31 + u.on * .06;
      const pm = g.children[1].material.uniforms; pm.uOn.value = u.on;
      u.sweep = Math.min(1, u.sweep + dt * .9); pm.uSweep.value = u.sweep;
      const n = new THREE.Vector3(0, 0, 1).applyQuaternion(g.quaternion);
      if (i < 12) this.glowU[i].set(g.position.x + n.x * 2.6, g.position.z + n.z * 2.6, .05 + u.on * 1.1, 0);
    });
    this.vessel.position.y = 44 + Math.sin(this.time * .18) * 1.6; this.vessel.rotation.y = .55 + Math.sin(this.time * .05) * .06;
    this.portalGlow.material.uniforms.uOn.value = damp(this.portalGlow.material.uniforms.uOn.value, this.pose === 'next' || this.pose === 'about' ? 1 : 0, 1.5, dt);

    // post
    this.dim = damp(this.dim, this.dimTarget, 2.2, dt);
    const pu = this.postMat.uniforms;
    pu.uDim.value = this.dim; pu.uFade.value = this.fade; pu.uDof.value = this.dof; pu.uFocus.value = this.focusDist;
    const sp = this.camPos.clone().add(this.sunDir.clone().multiplyScalar(500)).project(this.camera);
    pu.uSun.value.set(sp.x * .5 + .5, sp.y * .5 + .5);
    pu.uSunVis.value = sp.z < 1 && Math.abs(sp.x) < 1.2 && Math.abs(sp.y) < 1.2 ? (1 - this.dim) * .9 : 0;

    this.renderer.setRenderTarget(this.rt); this.renderer.render(this.scene, this.camera);
    this.renderer.setRenderTarget(null); this.renderer.render(this.postScene, this.postCam);
    this.dispatchEvent(new Event('frame'));
    if (!this.readySent) { this.readySent = true; setTimeout(() => this.dispatchEvent(new Event('ready')), 50); }
  }

  /* screen position of a monolith (for HTML labels) */
  screenOf(i, yOff = -3.3) {
    const g = this.slabs[i]; if (!g) return null;
    const v = g.position.clone(); v.y += yOff; v.project(this.camera);
    return { x: (v.x * .5 + .5) * this.w, y: (-v.y * .5 + .5) * this.h, z: v.z, on: g.userData.on };
  }

  destroy() {
    this.dead = true; cancelAnimationFrame(this.raf); this.ro.disconnect();
    removeEventListener('pointermove', this.onMove); document.removeEventListener('visibilitychange', this.onVis);
    this.scene.traverse((o) => { o.geometry?.dispose(); const m = o.material; if (m) { (Array.isArray(m) ? m : [m]).forEach((mm) => { mm.uniforms?.uMap?.value?.dispose?.(); mm.dispose(); }); } });
    this.rt.dispose(); this.env.dispose(); this.stoneTex?.dispose(); this.renderer.dispose(); this.renderer.forceContextLoss();
  }
}

export function webglOK() {
  if (/[?&]nogl\b/.test(location.search)) return false; // test switch for the fallback
  try { const c = document.createElement('canvas'); return !!c.getContext('webgl2'); } catch { return false; }
}
