# Homepage direction: the lunar plain, refined

Branch `redesign/homepage-direction`. The earlier experiment is kept on `experiment/beyond-the-interface`. Production (`main`) is untouched.

## Why the renderer changed

The first version ray-marched the whole scene in a single shader. That approach limited the work in three ways:

- **Speed.** Every pixel cost hundreds of steps, so motion had to render at about 40% resolution.
- **Detail.** Rocks could only be blobs.
- **Material.** There was no way to use real textures or scanned geometry.

The scene is now **real geometry**, rendered with Three.js:

- **The plain.** A baked terrain of about 360,000 vertices on a polar grid centred on the visitor, so detail is even across the screen. It carries soft sun-visibility baked into every vertex. The surface is **Poly Haven's Moon Dusted 02** PBR set, blended at two scales with a large-scale albedo variation.
- **Rocks.** Four **photogrammetry scans of real moon rocks** (Poly Haven, CC0), instanced at varied scale and burial depth.
- **The sculpture.** A carved stele modelled as a signed-distance form and meshed offline. Its void is precise and chamfered; its outline is weathered, chipped and cracked. It is surfaced with a triplanar honed dark stone (Poly Haven Dark Rock) and baked occlusion.
- **Light.** One sun, a 4K shadow map for the near field, and earthshine and regolith bounce as fill. Exponential fog provides atmospheric perspective.
- **Image quality.** Moving frames render at full resolution with 4× MSAA. At rest, 24 jittered frames accumulate into a supersampled still, so edges are clean and stable. The motion-blur softness of the previous version is gone.
- **The last pass.** It adds the sky, the planet, the sun's glare (which only appears where the sun is actually visible), the project image inside the void, the tonal grade and the grain. The sky and grain stay alive without re-rendering the world.

Licences and sources are listed in `assets/env/LICENSES.md`.

## Quality gate: three compositions

The renders are in `concepts/previews/v2/`. The live versions are at `concepts/v2.html?c=threshold|procession|eclipse`.

| | Realism | Composition | Identity | Type | Restraint |
|---|---|---|---|---|---|
| I · Threshold: a carved stele in raking side light | Strongest daylight ground | Calm, but the stele reads frontal and flat | Medium | Clean left column | Good |
| II · Procession: a voussoir ring in three-quarter view | Good | Weak; the dark ring vanishes against the sky | Low | Scattered | Fair |
| III · Eclipse: a stratified ring against a low sun | Strong contre-jour | Iconic; the sun burns inside the void | Highest | Busy over the ground | Strong |

**The chosen direction** combines III's light and staging with I's carved stele. The stratified ring still read as a torus in silhouette; the stele is architectural, and its void gives the composition one focal point.

## The homepage

- **Composition.**
  - The type lives in the dark sky on the left, on one column edge.
  - The stone stands in the right third with the sun inside its void.
  - Scanned rocks set the foreground scale.
  - On phones, the camera re-frames portrait around the stone and the type moves into the sky above it.
- **Discovering the work.** "Selected work" swaps the headline for the ten project names in place, with masked line transitions.
  - Hovering a name sets that project's image inside the void, eclipsing the sun. The glare recedes, the other names dim, and the project's number, name and field appear beside the stone, anchored to it in 3D.
  - Choosing a project flies the camera across the plain and through the void into the image, then opens the case study.
- **Movement.**
  - Pointer movement moves the camera itself, about a metre. Near rocks slide against the stone and the distant range, which shows real depth.
  - Drag turns the view, with inertia and a soft limit.
- **Fallback.** Without WebGL, the poster (`assets/lunar/poster.jpg`, rendered from this scene) stands in. Reduced motion removes parallax, drag and the flight.

## Sound

- **Design.** The architecture is unchanged: sound is off by default, there is no entrance screen, and the toggle persists. The individual sounds were reworked:
  - The hover sound is now a two-layer touch, a filtered grain plus a faint wooden knock, varied slightly each time.
  - The project note is a softer mallet.
  - The ambient bed has a slow filter drift.
- **Levels.** These were measured by rendering each sound offline through the same code, since the browser used for testing has no audio output:

  | Sound | Level |
  |---|---|
  | Hover tap | −39.5 dBFS peak |
  | Project note | −39.4 dBFS peak |
  | Press | −40.3 dBFS peak |
  | Breath | −41.9 dBFS peak |
  | Descend | −30.8 dBFS peak |
  | Ambient | −43 dBFS RMS |

- **Audition page.** `sound-lab.html` plays every sound on its own and has a level control for each, plus a hover test row. The levels save in the browser and the homepage uses them straight away; "Copy settings" exports them.
- **Not yet heard.** No one has listened to these sounds yet. They need a listening pass on headphones.

## Known limits

- **The sculpture is generated, not hand-sculpted.** Its weathering is procedural. A sculptor in ZBrush or Blender could add intentional carving marks and finer chipping. Of everything in the scene, this is now the weakest part next to the photogrammetry rocks.
- **No offline path tracing.** There is no global illumination beyond the fill approximation, and no baked lightmap from Blender. Unseen's scenes are baked offline. Blender isn't available in this environment.
- **The planet is procedural** and small by design.
- **The distant range** is procedural ridged noise, softened by fog. It holds up at that distance but would not hold up close.
- **Download size.** The homepage downloads about 7 MB of scene data. Draco or meshopt compression and KTX2 textures would roughly halve that.
- **Frame-rate testing.** The browser used for testing throttles animation frames, so smoothness on real devices still needs checking. GPU cost measured about 8 ms per full frame on an M2 Pro at 2160×1350.

## Out of scope this iteration

- The case studies, Lab, About and Contact pages are unchanged.
- The case pages no longer mount any 3D.
- About links to `classic.html#about`. Contact is a mailto link.
