# Homepage: the approved reference, as a living environment

Branch `redesign/living-galaxy`, built from `redesign/homepage-direction` (kept as the recovery point). Production (`main`) is untouched. Only the homepage has changed; the other pages wait for visual approval.

## What replaced what

- **Removed:** the stone arc and sculptures, and project imagery inside rock or portals (`tools/sculpt.mjs`, `sculpt-*.bin`, the four old terrain bakes, `concepts/v2.html`).
- **Scene, per the reference:**
  - The plain in low contre-jour sun, with large scanned rocks in the bottom corners.
  - A dark crescent planet with a blue limb.
  - Asteroids with warm rim light and a debris stream.
- **UI, per the reference:**
  - "Lisandro Alvo" top left. Nav: Work, About, Contact, and the sound bars.
  - Eyebrow, the two-line headline and the lede.
  - The "Explore work" ring button.
  - The three hints at the right, and "Selected work 10" at the bottom left.

## The ground

A GPU heightfield of the regolith in front of the visitor: 36 m at 1024² on desktop, 28 m at 512² on phones.

- **Cursor contact:** the cursor ray-marches to the terrain and draws a furrow with berms. Width, depth and spill follow cursor speed.
- **Pressing** digs deeper, and holding sinks further.
- **The trail itself:**
  - Slopes past the angle of repose slump.
  - Trails settle over about 40 s.
  - The terrain shader re-lights the furrows from the heightfield (normals, self-shadow, darker disturbed regolith).
- **Pebbles** are pushed, roll and collide.
- **Fast strokes** throw grains on ballistic lunar-gravity arcs, plus slow puffs.
- **Dragging the sky** turns the view, with inertia and soft limits.

## The bodies

Each project is one baked asteroid with its own form, size, spin and drift. They are lit by the sun, by planetshine, and by a warm rim.

- **Hover** makes the body turn and drift toward the viewer, raises its light, and leans the camera toward it. The name, field and a preview are set beside it, as a bottom caption on phones. A spatial stone knock plays.
- **Cursor speed over a body** spins it.
- **Choosing** flies the camera to it while the others make way. The typography enters, then a veil, then the case study.
- **Coming back** starts at the body and draws back.
- **Work, W or Explore work** rise into the orbital field. On repeat visits the rise is shorter, and `#work` loads straight in. Esc, Back or "Surface" brings you down again.
- **"Selected work"** opens a plain index of all ten projects.

## Sound (Web Audio, synthesised, off by default)

- **New voices:** granular sand (grain rate and brightness follow touch speed, over a sliding hiss), crunch (pressing), body (hover), select, rise and fall.
- **The ambient bed** opens slightly in orbit.
- All voices are on `/sound-lab.html` with level sliders.

## Fallbacks

- `?nogl` and browsers without WebGL2 show the poster with the index.
- Reduced motion renders a still scene and cuts transitions.
- `concepts/world.html` is a dev harness for frame-by-frame renders (noindex).
