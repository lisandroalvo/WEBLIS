// The world's single composition, matched to the approved reference: a low sun behind and to the right,
// a massive planet rising over the horizon, a field of bodies drifting across the sky, the plain in front.
const n3 = (x, y, z) => { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; };
const dir = (az, el) => n3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
const H = .06;

export const COMPOSITIONS = {
  plain: {
    site: { cam: [0, 0], sculpt: [44, -330], heading: H, plinth: 32 },
    eye: 1.5, pitch: .045, fov: 42,
    // contre-jour from the right: rims on every rock, long shadows running toward the visitor
    sun: dir(H + .66, .15), sunI: 4.4, exposure: 1.4, fill: .75,
    planet: { dir: dir(H - .2, .5), size: .46 },
    field: { az: .2, el: .2, dist: 1400, scale: 1400 / 760 },
  },
};
