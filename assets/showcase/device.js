/* DeviceMockup — a real 3D phone for the case-study showcase.
   Units: 1 = 10 mm. Proportions follow a 6.1" phone (71.5 × 146.7 × 7.8 mm) with a 390 × 844 pt display,
   so a 390 × 844 @2x screen maps 1:1 onto the glass without stretching. The screen image keeps its own
   status bar and camera island; the model adds none. */
import * as THREE from 'three';

export function roundedRect(w, h, r) {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - r); s.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  s.lineTo(x + r, y + h); s.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + r); s.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return s;
}

/* Flat rounded plane whose UVs run 0..1 across its bounds, so a texture lands exactly in it. */
export function roundedPlane(w, h, r, segs = 20) {
  const g = new THREE.ShapeGeometry(roundedRect(w, h, r), segs);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / w + 0.5, p.getY(i) / h + 0.5);
  uv.needsUpdate = true;
  return g;
}

export const PHONE = { w: 7.15, h: 14.67, d: 0.78, r: 1.12, sw: 6.42, sh: 13.9, sr: 0.94 };

export function createPhone({ screen, frame = 0xc9c1b6 } = {}) {
  const g = new THREE.Group();
  const P = PHONE, bevel = 0.09, depth = P.d - bevel * 2;

  const frameMat = new THREE.MeshPhysicalMaterial({ color: frame, metalness: 1, roughness: 0.3, clearcoat: 0.4, clearcoatRoughness: 0.2 });
  const bodyGeo = new THREE.ExtrudeGeometry(roundedRect(P.w - bevel * 2, P.h - bevel * 2, P.r - bevel), {
    depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 8, curveSegments: 40,
  });
  bodyGeo.translate(0, 0, -depth / 2);
  const body = new THREE.Mesh(bodyGeo, frameMat);
  g.add(body);

  const front = P.d / 2;
  // black glass face (the bezel is the glass around the display)
  const faceMat = new THREE.MeshPhysicalMaterial({ color: 0x030304, roughness: 0.12, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05 });
  const face = new THREE.Mesh(roundedPlane(P.w - 0.16, P.h - 0.16, P.r - 0.08, 40), faceMat);
  face.position.z = front + 0.002;
  g.add(face);

  // the display: unlit, exact colours, no tone mapping
  const scrMat = new THREE.MeshBasicMaterial({ map: screen, toneMapped: false });
  const scr = new THREE.Mesh(roundedPlane(P.sw, P.sh, P.sr, 40), scrMat);
  scr.position.z = front + 0.006;
  g.add(scr);

  // glass reflections: additive, so only highlights are added and the design underneath is never covered
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.04, metalness: 0, transparent: true, opacity: 1, blending: THREE.AdditiveBlending, depthWrite: false, envMapIntensity: 1.1 });
  const glass = new THREE.Mesh(roundedPlane(P.w - 0.16, P.h - 0.16, P.r - 0.08, 40), glassMat);
  glass.position.z = front + 0.012;
  g.add(glass);

  // back glass
  const back = new THREE.Mesh(roundedPlane(P.w - 0.16, P.h - 0.16, P.r - 0.08, 40), new THREE.MeshPhysicalMaterial({ color: 0xd9d2c7, roughness: 0.45, metalness: 0.1 }));
  back.rotation.y = Math.PI; back.position.z = -front - 0.002;
  g.add(back);

  // side buttons
  const btn = (x, y, h) => {
    const b = new THREE.Mesh(new THREE.CapsuleGeometry(0.05, h, 4, 10), frameMat);
    b.rotation.z = 0; b.position.set(x, y, 0); b.scale.set(1, 1, 1.6);
    g.add(b);
  };
  btn(-P.w / 2 - 0.02, 4.1, 0.45); btn(-P.w / 2 - 0.02, 2.8, 0.85); btn(-P.w / 2 - 0.02, 1.55, 0.85); btn(P.w / 2 + 0.02, 2.6, 1.3);

  g.userData = { screenMesh: scr, screenZ: front + 0.006, glass };
  return g;
}

/* Environment for reflections: a warm studio sphere with three soft boxes. Built once, core three.js only. */
export function studioEnvironment(renderer, { top = 0xfff4e6, bottom = 0x2a1606 } = {}) {
  const scene = new THREE.Scene();
  const sph = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(bottom) } },
    vertexShader: 'varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'uniform vec3 a,b; varying vec3 v; void main(){ float t = smoothstep(-.6,.9,v.y); gl_FragColor = vec4(mix(b,a,t)*.55,1.); }',
  }));
  scene.add(sph);
  const box = (w, h, x, y, z, k) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 0.96), side: THREE.DoubleSide }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m);
  };
  box(30, 10, -18, 22, 20, 3.2);   // key: top left, long strip → the diagonal glint on the glass
  box(8, 34, 30, 4, 8, 1.6);       // rim: right
  box(26, 18, 0, -6, 32, 0.6);     // fill: front
  const pm = new THREE.PMREMGenerator(renderer);
  const env = pm.fromScene(scene, 0.03).texture;
  pm.dispose();
  scene.traverse((o) => { o.geometry?.dispose?.(); o.material?.dispose?.(); });
  return env;
}

/* Soft shadow sprite: a blurred rounded rectangle drawn once on a canvas. */
export function shadowTexture(aspect = 0.5, radius = 0.12, blur = 0.16) {
  const H = 256, W = Math.round(H * aspect), pad = Math.round(H * blur * 1.4);
  const c = document.createElement('canvas'); c.width = W + pad * 2; c.height = H + pad * 2;
  const x = c.getContext('2d');
  x.filter = `blur(${Math.round(H * blur * 0.5)}px)`;
  x.fillStyle = '#000';
  x.beginPath(); x.roundRect(pad, pad, W, H, H * radius); x.fill();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return { tex: t, scale: [(W + pad * 2) / W, (H + pad * 2) / H] };
}
