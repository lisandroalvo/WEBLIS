# Beyond the Interface: assets, sources and licences

Every asset in the experience is listed here. Nothing comes from unseen.co or any other studio.

## Code libraries

| Asset | Source | Licence |
|---|---|---|
| Three.js r187 (`assets/vendor/three/three.module.min.js`) | npm `three`, minified locally with esbuild | MIT, copy at `assets/vendor/three/LICENSE` |

There are no other runtime dependencies.

## 3D geometry and materials: procedural, original

All of it is generated in code at load time in `assets/beyond/world.js`:

- **Dune field:** domain-warped ridged value noise. The same function runs in JS (for the heights) and in GLSL (for detail), on a grid that gets denser near the plaza.
- **Monoliths:** extruded slabs with an inset shader panel that wakes from greyscale into the project's colour.
- **Other structures:** the vessel, portal frame, buried ruins and mesa ring are primitives shaped by code.
- **Sky:** a shader draws the eclipsed planet, corona, star, stars and haze. The PMREM environment map is rendered from that same sky.
- **Materials:** PBR `MeshStandardMaterial` for stone, with custom fog injected. Custom shaders handle the ground (long fake shadows, ripples, the gravity well, glow spill) and the dust.
- **Post-processing:** depth of field, glare and streak, vignette, ACES tonemapping and grain.

**Limitation:** Blender and other DCC tools aren't available in this environment. The scene therefore has no hand-sculpted or photogrammetry GLB models and no baked lightmaps or KTX2 textures. Organic detail like eroded rock or fabric is approximated with noise and lighting rather than modelled. This is the largest visual gap compared with studio work built in Blender.

## Imagery

The monolith panels show the portfolio's own project screenshots, already in the repository and authored by the site owner. No stock or third-party imagery is used.

## Audio: procedural, original

There are no audio files. Every sound is synthesised live with the Web Audio API in `assets/beyond/audio.js`:

- **Ambient bed:** filtered-noise wind and air layers, a four-partial drone that retunes to a chord per page area, and rare FM bells.
- **Space:** reverb from a convolver whose impulse response is generated in code.
- **Interface voices:** hover is a ~90 ms sine tick; there are also nav, click, menu open and close, project (an FM bell on a pentatonic note per project), select, back, pulse, enter and whoosh.
- **Routing:** four buses (ambient, interface, environment, transitions) feed a compressor and master gain.
- **Consent:** sound is off until the visitor chooses "Enter with sound" or the toggle. The choice is saved under `localStorage` key `bti:sound`.

**Limitation:** the sound design was checked by inspecting the audio graph (context state, voices fired, mute suspending the context), not by listening. It still needs a listening pass on real headphones and speakers.

## Fonts

Inter, Bricolage Grotesque and JetBrains Mono are served by Google Fonts under the SIL Open Font License 1.1.
