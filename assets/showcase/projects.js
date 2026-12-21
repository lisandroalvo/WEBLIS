/* Showcase project definitions. One entry per project; the page picks it by body[data-project].
   Geometry is in device units (1 = 10 mm); "from" is where a layer starts, "to" where it settles. */
const A = 'assets/showcase/travelers/';

export const PROJECTS = {
  travelers: {
    name: 'Travelers',
    logo: A + 'logo.webp',
    palette: { brand: '#F8A800', deep: '#C96A00', ink: '#1d1307', page: '#100c08' },
    meta: [
      ['Role', 'Mobile Front-End Developer'],
      ['Industry', 'Travel'],
      ['Platform', 'iPhone'],
      ['Focus', 'Mobile front end · Travel community · Booking workflows'],
    ],
    intro: 'A mobile experience connecting travel inspiration, community, and the practical details of planning a stay.',
    next: { name: 'Waste Connections', href: 'waste-connections-case-study.html' },
    back: 'index.html#work',
    scenes: {
      hero: {
        screen: A + 'screen-1.webp',
        // rig = phone + layers, posed three-quarter
        pose: { x: 2.6, y: 0.1, rx: 0.1, ry: -0.42, rz: 0.035 },
        camera: { fov: 30, z: 31.5, fromZ: 40 },
        layers: [
          // the stories row lifts off its own place on the screen
          { src: A + 'ui-stories.webp', w: 6.55, from: { x: 0, y: 3.86, z: 0.02, s: 1 }, to: { x: -5.0, y: 4.3, z: 3.1, s: 1.06, ry: 0.16 }, at: 1.05, shadow: 0.5 },
          { src: A + 'ui-place.webp', w: 6.45, from: { x: 4.5, y: -0.6, z: 1.8, s: 0.96, o: 0 }, to: { x: 2.15, y: -0.9, z: 3.6, s: 1, ry: -0.06 }, at: 1.3, shadow: 0.45 },
          { src: A + 'ui-post.webp', w: 4.35, from: { x: -6.2, y: -3.4, z: -3.2, s: 0.94, o: 0 }, to: { x: -6.5, y: -2.0, z: -1.3, s: 1, ry: 0.2 }, at: 1.5, shadow: 0.35, behind: true },
          { src: A + 'ui-search.webp', w: 6.3, from: { x: -1, y: -8.6, z: 2.2, s: 0.96, o: 0 }, to: { x: -1.6, y: -6.15, z: 2.5, s: 1, ry: 0.1 }, at: 1.7, shadow: 0.4 },
        ],
        pins: [
          { x: 6.0, y: 5.0, z: -1.2, s: 1.0, at: 1.9 },
          { x: -9.4, y: 1.0, z: 1.8, s: 0.78, at: 2.05, wide: true },
          { x: 5.4, y: -5.6, z: 3.0, s: 0.62, at: 2.2, wide: true },
        ],
      },
      discovery: {
        screen: A + 'screen-14.webp',
        pose: { x: 0.6, y: -0.6, rx: -0.78, ry: -0.18, rz: -0.32 },
        camera: { fov: 30, z: 34, fromZ: 34 },
        pinColor: 0xf8a800, pinRing: 0xffffff,
        layers: [
          { src: A + 'ui-place.webp', w: 6.45, from: { x: 4.6, y: 1.4, z: 3.2, s: 1 }, to: { x: 4.6, y: 1.4, z: 3.2, s: 1, ry: -0.1 }, at: 0, shadow: 0.45 },
        ],
        pins: [
          { x: -5.6, y: 3.6, z: 2.4, s: 0.9, at: 0 }, { x: 5.2, y: -3.4, z: 3.0, s: 0.75, at: 0 }, { x: -4.4, y: -5.6, z: 1.6, s: 0.6, at: 0 },
        ],
      },
    },
  },
};
