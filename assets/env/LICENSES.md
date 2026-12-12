# Environment assets: sources and licences

All third-party assets here come from Poly Haven and are released under **CC0 1.0** (public domain dedication: https://polyhaven.com/license). Attribution is not required, but it is recorded here. Each licence was checked on the asset's Poly Haven page.

| File(s) | Asset | Authors | Licence | Changes |
|---|---|---|---|---|
| `ground/moon_dusted_02_*` | [Moon Dusted 02](https://polyhaven.com/a/moon_dusted_02) (texture) | Greg Zaal, Rico Cilliers, Jenelle van Heerden | CC0 | None (1K JPG set) |
| `stone/dark_rock_*` | [Dark Rock](https://polyhaven.com/a/dark_rock) (texture) | Amal Kumar | CC0 | Recompressed |
| `rocks/moon_rock_01` | [Moon Rock 01](https://polyhaven.com/a/moon_rock_01) (scanned model) | Greg Zaal, Rico Cilliers, Jenelle van Heerden, Dario Barresi | CC0 | Textures downscaled to 512 px; 2K set (`*_2k.jpg`, recompressed) for the foreground hero rock |
| `rocks/moon_rock_02` | [Moon Rock 02](https://polyhaven.com/a/moon_rock_02) | Rico Cilliers, Greg Zaal, Jenelle van Heerden | CC0 | Textures downscaled to 512 px |
| `rocks/moon_rock_04` | [Moon Rock 04](https://polyhaven.com/a/moon_rock_04) | Greg Zaal, Rico Cilliers, Jenelle van Heerden | CC0 | Textures downscaled to 512 px |
| `rocks/moon_rock_05` | [Moon Rock 05](https://polyhaven.com/a/moon_rock_05) | Greg Zaal, Rico Cilliers, Jenelle van Heerden | CC0 | Textures downscaled to 512 px; 2K set (`*_2k.jpg`, recompressed) for the foreground hero rock |

## Original work (this repository)

| File(s) | What it is | Made with |
|---|---|---|
| `asteroids.bin` | The ten project bodies: fractured, cratered and bouldered forms, with baked cavity occlusion | `tools/asteroids.mjs`, a radial signed-distance model on a prefix-LOD icosphere (`icosphere.js`) |
| `terrain-plain.bin` | The plain: heights and soft sun visibility | `tools/bake-terrain.mjs`, from `terrain.js` |
| `sand.js`, `dust.js`, `pebbles.js`, `field.js` | Interactive regolith heightfield, dust, loose pebbles and the field of bodies | Original code |
| `world.js`, `terrain.js`, `compositions.js` | The renderer and the scene definitions | Three.js r187 (MIT, `assets/vendor/three/LICENSE`) |

## Rebuilding the generated files

```
node tools/asteroids.mjs
node tools/bake-terrain.mjs plain
```
