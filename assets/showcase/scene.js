/* ProductScene — one posed device with floating UI layers, rendered with three.js.
   Renders only while its canvas is on screen and the tab is visible. */
import * as THREE from 'three';
import { createPhone, studioEnvironment, shadowTexture, PHONE } from './device.js';

const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const outExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
const outCubic = (t) => 1 - Math.pow(1 - t, 3);
const inOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

function pinGeometry() {
  const c = 1.25, R = 0.55, a = Math.acos(R / c), pts = [new THREE.Vector2(0.0001, 0)];
  for (let i = 0; i <= 28; i++) { const t = a + (Math.PI - a) * (i / 28); pts.push(new THREE.Vector2(Math.max(0.0001, R * Math.sin(t)), c - R * Math.cos(t))); }
  const g = new THREE.LatheGeometry(pts, 48);
  g.translate(0, -c * 0.62, 0);
  return { g, head: c - c * 0.62, R };
}

export async function createScene(canvas, def, opts = {}) {
  const reduced = opts.reduced ?? matchMedia('(prefers-reduced-motion: reduce)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: !!opts.still });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(def.camera.fov, 1, 1, 200);

  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const load = (src) => new Promise((ok, no) => loader.load(src, (t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAniso; ok(t); }, undefined, no));
  const [screenTex, ...layerTex] = await Promise.all([load(def.screen), ...def.layers.map((l) => load(l.src))]);

  const rig = new THREE.Group();
  scene.add(rig);
  const phone = createPhone({ screen: screenTex });
  rig.add(phone);
  const sZ = phone.userData.screenZ;

  // soft shadow of the whole device on the backdrop
  const sh = shadowTexture(PHONE.w / PHONE.h, 0.09, 0.2);
  const backShadow = new THREE.Mesh(new THREE.PlaneGeometry(PHONE.w * sh.scale[0], PHONE.h * sh.scale[1]),
    new THREE.MeshBasicMaterial({ map: sh.tex, transparent: true, opacity: 0.34, depthWrite: false, color: 0x2b1400 }));
  scene.add(backShadow);

  // shadows the floating layers cast onto the display, drawn into a small canvas laid over the screen
  const sc = document.createElement('canvas'); sc.width = 260; sc.height = 562;
  const sctx = sc.getContext('2d');
  const scTex = new THREE.CanvasTexture(sc); scTex.colorSpace = THREE.SRGBColorSpace;
  const scMesh = new THREE.Mesh(phone.userData.screenMesh.geometry, new THREE.MeshBasicMaterial({ map: scTex, transparent: true, depthWrite: false, toneMapped: false }));
  scMesh.position.z = sZ + 0.003;
  phone.add(scMesh);

  const cardShadow = shadowTexture(1, 0.08, 0.18);
  const layers = def.layers.map((l, i) => {
    const t = layerTex[i], h = l.w * t.image.height / t.image.width;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(l.w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false, depthWrite: true, alphaTest: 0.02 }));
    const s = new THREE.Mesh(new THREE.PlaneGeometry(l.w * cardShadow.scale[0], h * cardShadow.scale[1]), new THREE.MeshBasicMaterial({ map: cardShadow.tex, transparent: true, depthWrite: false, color: 0x2b1400 }));
    s.position.set(0.22, -0.42, -0.35); s.renderOrder = -1;
    const g = new THREE.Group(); g.add(s, m); rig.add(g);
    return { def: l, g, m, s, w: l.w, h, phase: i * 1.7 };
  });

  const { g: pinGeo, head, R } = pinGeometry();
  const pinMat = new THREE.MeshPhysicalMaterial({ color: def.pinColor ?? 0xfffaf2, roughness: 0.26, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.08, emissive: def.pinColor ?? 0xfffaf2, emissiveIntensity: 0.32 });
  const ringMat = new THREE.MeshStandardMaterial({ color: def.pinRing ?? 0xf8a800, roughness: 0.35, emissive: def.pinRing ?? 0xf8a800, emissiveIntensity: 0.35 });
  const pins = (def.pins || []).map((p, i) => {
    const g = new THREE.Group();
    g.add(new THREE.Mesh(pinGeo, pinMat));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(R * 0.5, R * 0.13, 16, 48), ringMat);
    ring.position.set(0, head, R * 0.9); g.add(ring);
    const ps = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.4), new THREE.MeshBasicMaterial({ map: cardShadow.tex, transparent: true, opacity: 0.3, depthWrite: false, color: 0x2b1400 }));
    ps.position.set(0.25, -0.2, -0.8); g.add(ps);
    rig.add(g);
    return { def: p, g, phase: 0.8 + i * 2.1 };
  });

  // ---------- layout ----------
  let W = 1, H = 1, portrait = false;
  function resize() {
    const r = canvas.getBoundingClientRect(); W = Math.max(1, r.width); H = Math.max(1, r.height);
    renderer.setSize(W, H, false);
    camera.aspect = W / H; portrait = W / H < 1.05;
    camera.updateProjectionMatrix();
    dirty = true;
  }

  // ---------- state ----------
  let started = !!opts.still || reduced, t0 = -1, progress = 0, pointer = { x: 0, y: 0 }, pp = { x: 0, y: 0 }, dirty = true, visible = true, raf = 0, last = 0;
  const frameTimes = [];

  function pose(t) {
    const P = def.pose, C = def.camera;
    const intro = reduced ? 1 : clamp(t / 1.5);
    const e = outExpo(intro);
    const k = portrait ? 1 : 1;
    const px = portrait ? (P.mx ?? 2.0) : P.x;
    const amb = reduced ? 0 : Math.sin(t * 2 * Math.PI / 10) * 0.018;
    pp.x = lerp(pp.x, reduced ? 0 : pointer.x, 0.06); pp.y = lerp(pp.y, reduced ? 0 : pointer.y, 0.06);
    rig.position.set(px - progress * 1.2, lerp(P.y - 4.2, P.y, e) + Math.sin(t * 2 * Math.PI / 8) * (reduced ? 0 : 0.06), 0);
    rig.rotation.set(lerp(P.rx + 0.3, P.rx, e) - pp.y * 0.06, lerp(P.ry - 0.55, P.ry, e) + amb + pp.x * 0.09 - progress * 0.32, P.rz * k);
    const push = reduced ? 1 : inOutCubic(clamp(t / 2.2));
    const baseZ = lerp(C.fromZ, C.z, push) * (portrait ? (C.mz ?? 1.06) * Math.max(1, 0.8 / (W / H)) : 1);
    camera.position.set(pp.x * 0.35, -pp.y * 0.25, baseZ + progress * 9);
    camera.lookAt(portrait ? -0.3 : 1.2, 0, 0);

    backShadow.position.set(rig.position.x + 1.5, rig.position.y - 1.3, -7.5);
    backShadow.rotation.z = rig.rotation.z;
    backShadow.material.opacity = 0.34 * e;

    // layers
    sctx.clearRect(0, 0, sc.width, sc.height);
    for (const L of layers) {
      const d = L.def, a = reduced ? 1 : outCubic(clamp((t - d.at) / 0.95));
      const f = d.from, to = d.to;
      const bob = reduced ? 0 : Math.sin(t * 2 * Math.PI / 9 + L.phase) * 0.09 * a;
      const spread = progress * (to.x < 0 ? -1.4 : 1.4);
      L.g.position.set(lerp(f.x, to.x, a) + spread, lerp(f.y, to.y, a) + bob, sZ + lerp(f.z ?? 0, to.z, a) + progress * 1.2); // z is height above the display
      L.g.rotation.set(0, lerp(0, to.ry || 0, a), 0);
      L.g.scale.setScalar(lerp(f.s ?? 1, to.s ?? 1, a));
      const o = f.o === 0 ? clamp(a * 1.6) : 1;
      L.m.material.opacity = o; L.s.material.opacity = 0.26 * o * clamp((L.g.position.z - sZ) / 1.2);
      L.g.visible = o > 0.001;
      // shadow on the display
      const hgt = L.g.position.z - sZ;
      if (!d.behind && hgt > 0.02 && o > 0) {
        const sx = L.g.position.x + hgt * 0.28, sy = L.g.position.y - hgt * 0.42;
        const u = (sx / PHONE.sw + 0.5) * sc.width, v = (0.5 - sy / PHONE.sh) * sc.height;
        const ww = L.w * L.g.scale.x / PHONE.sw * sc.width, hh = L.h * L.g.scale.y / PHONE.sh * sc.height;
        const blur = 3 + hgt * 5;
        sctx.filter = `blur(${blur.toFixed(1)}px)`;
        sctx.fillStyle = `rgba(40,20,0,${(d.shadow * o * clamp(1 - hgt / 9)).toFixed(3)})`;
        sctx.beginPath(); sctx.roundRect(u - ww / 2, v - hh / 2, ww, hh, 10); sctx.fill();
      }
    }
    sctx.filter = 'none';
    scTex.needsUpdate = true;

    for (const p of pins) {
      const d = p.def, a = reduced ? 1 : outCubic(clamp((t - d.at) / 0.8));
      p.g.position.set(d.x * (portrait ? 0.7 : 1), d.y + (1 - a) * -0.8 + (reduced ? 0 : Math.sin(t * 2 * Math.PI / 7 + p.phase) * 0.12), d.z);
      p.g.scale.setScalar(Math.max(0.0001, d.s * a));
      p.g.visible = !(portrait && d.wide);
      p.g.rotation.set(0.05, -rig.rotation.y * 0.6 + (reduced ? 0 : Math.sin(t * 2 * Math.PI / 12 + p.phase) * 0.25), 0);
    }
  }

  function frame(now) {
    raf = 0;
    if (!visible || document.hidden) return;
    if (!started) { pose(0); renderer.render(scene, camera); return; } // hold the first frame until the scene is in view
    if (t0 < 0) t0 = now;
    if (last) { frameTimes.push(now - last); if (frameTimes.length > 600) frameTimes.shift(); }
    last = now;
    const t = (now - t0) / 1000;
    pose(t);
    renderer.render(scene, camera);
    dirty = false;
    if (!opts.still) raf = requestAnimationFrame(frame);
  }
  const kick = () => { if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(frame); } };

  new ResizeObserver(() => { resize(); kick(); }).observe(canvas);
  new IntersectionObserver((es) => { const e = es[es.length - 1]; visible = e.isIntersecting; if (e.intersectionRatio >= 0.6) started = true; if (visible) kick(); }, { rootMargin: '10%', threshold: [0, 0.2, 0.4, 0.6, 0.8] }).observe(canvas);
  document.addEventListener('visibilitychange', kick);
  resize();
  canvas.classList.add('ready');
  if (opts.still) { pose(opts.stillTime ?? 6); renderer.render(scene, camera); }
  else kick();

  return {
    setPointer(x, y) { pointer.x = x; pointer.y = y; },
    setProgress(p) { progress = clamp(p, 0, 1); },
    stats() { const s = [...frameTimes].sort((a, b) => a - b); return { frames: s.length, median: s[s.length >> 1], p95: s[Math.floor(s.length * 0.95)], over33: s.filter((x) => x > 33.4).length }; },
    restart() { t0 = -1; kick(); },
    dispose() { cancelAnimationFrame(raf); renderer.dispose(); },
  };
}
