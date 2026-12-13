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
| `metal/metal_plate/*` | [Metal Plate](https://polyhaven.com/a/metal_plate) (texture) | Rob Tuytel | CC0 | Diffuse made greyscale; WebP, 1K colour and ARM, 2K normal |
| `metal/blue_metal_plate/*` | [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) (texture) | Rob Tuytel | CC0 | As above |
| `metal/corrugated_iron_02/*` | [Corrugated Iron 02](https://polyhaven.com/a/corrugated_iron_02) (texture) | Jenelle van Heerden, Sergej Majboroda | CC0 | As above |

## NASA

| File(s) | Asset | Source | Terms | Changes |
|---|---|---|---|---|
| `astronaut/emu.bin`, `astronaut/emu-flag.webp`, `astronaut/emu-label.webp` | Extravehicular Mobility Unit (3D model), the fallback figure if the photographic one cannot load | [NASA 3D Resources](https://science.nasa.gov/3d-resources/) ([GitHub](https://github.com/nasa/NASA-3D-Resources)) | NASA media guidelines: free to use; NASA is credited as the source. Use here does not imply NASA endorsement. | Draco decoded offline (`tools/astronaut-emu-decode.mjs` and `-build.mjs`, Google draco3d, Apache-2.0); duplicate surfaces merged; SAFER jet pack, opaque visor and the astronaut-corps patch removed; helmet lamps simplified; ambient occlusion baked; re-oriented and quantised. The flag and control-module label are the model's own images |

## Earth

| File(s) | Asset | Source | Licence | Changes |
|---|---|---|---|---|
| `earth/day.webp`, `earth/night-clouds.webp` | Earth day map, night lights and clouds (8K) | [Solar System Scope textures](https://www.solarsystemscope.com/textures/), based on NASA imagery | [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/): Solar System Scope is credited here and on the page | Resized to 4096 × 2048; night lights and clouds packed into the red and green channels of one WebP |

## Original work (this repository)

| File(s) | What it is | Made with |
|---|---|---|
| `asteroids.bin` | The ten project bodies: fractured, cratered and bouldered forms, with baked cavity occlusion | `tools/asteroids.mjs`, a radial signed-distance model on a prefix-LOD icosphere (`icosphere.js`) |
| `terrain-plain.bin` | The plain: heights and soft sun visibility | `tools/bake-terrain.mjs`, from `terrain.js` |
| `sand.js`, `dust.js`, `pebbles.js`, `field.js` | Interactive regolith heightfield, dust, loose pebbles and the field of bodies | Original code |
| `world.js`, `terrain.js`, `compositions.js` | The renderer and the scene definitions | Three.js r187 (MIT, `assets/vendor/three/LICENSE`) |
| `astronaut/astro.webp`, `astronaut/astro.bin` | The astronaut: the site author, from an AI-generated astronaut image of themself supplied by the author for this use | Cut out of its backdrop and placed on a depth relief (`tools/astronaut-photo-*.py`): rounded volumes from the outline plus relative depth from Depth Anything V2 Small (Apache-2.0, run locally at build time; no model ships with the site) |
| `astronaut/face.webp` | The site author's own portrait inside the helmet of the fallback suit, from the same kind of image | Cropped; the source's baked visor glare filled from the mirrored face; oval alpha |
| `journey.js` | The scroll timeline: chapters, flights and their lengths | Original code |
| `astronaut.js` | The photographic figure's lighting, the fallback suit's materials and the gold-coated mirror visor, reflecting the sun, the planet, the stars and the station | Original code |
| `earth.js` | Earth's rotation, turning to a chosen place, and placing markers on screen | Original code |
| `station.js` | The orbital station (Lab), its sprung pod, and the relay dish (Contact) | Original code, procedural geometry |

## Deep space chapters (`deep/`, `deep*.js`)

Trusted by, Reviews, Education and the Channel. All imagery below is used without implying endorsement by NASA, ESA, CSA, STScI or Gaia/DPAC. Built by `tools/deep-assets.py` from the original downloads.

| File | What it is | Source and licence | Modification |
|---|---|---|---|
| `deep/sun.webp` | Activity map that modulates the Sun's procedural surface | Solar System Scope, 8k_sun.jpg, CC BY 4.0 | Luminance only, poles calmed, 2048×1024 |
| `deep/galaxy.webp`, `galaxy-2k.webp` | The Milky Way behind all four chapters | NASA/Goddard Space Flight Center Scientific Visualization Studio, Deep Star Maps 2020 (SVS 4851). Gaia DR2: ESA/Gaia/DPAC | Log tone-mapped from the EXR, galactic projection kept |
| `deep/stars.bin` | 9,000 brightest stars, drawn as points | Same, Hipparcos-Tycho star map (SVS 4851) | Positions, colours and magnitudes extracted |
| `deep/moon-h.bin`, `moon-hg.webp` | Real lunar elevation, Mare Imbrium region (16-bit) and global (8-bit, 2048 px) | NASA's Scientific Visualization Studio, CGI Moon Kit (SVS 4720), LRO LOLA (`ldem_16`) | Cropped / resized; relief exaggerated ×2.4 |
| `deep/moon-albedo.webp`, `moon-2k.webp`, `moon-4k.webp` | Lunar surface brightness; the global maps also carry slopes computed from LOLA (green, blue channels) | Same, LRO LROC colour mosaic (`lroc_color_poles_4k`) and LOLA | Greyscale, resized; slopes baked at the terrain's ×2.4 relief. Small craters (below about 2 km) are procedural, not measured |
| `deep/nebula.webp`, `nebula-stars.bin` | "Cosmic Cliffs" in the Carina Nebula (weic2205a) | NASA, ESA, CSA, and STScI. CC BY 4.0 | Stars removed and re-drawn in depth; resized |
| `deep/nebula-depth.webp` | An estimate of the nebula's depth, for its relief | Derived from weic2205a | **Generated with an AI model** (Depth Anything V2 Small, Apache-2.0, run locally at build time) |
| `deep/yt-*.webp` | The three videos' thumbnails, 1280×720 | The owner's YouTube channel | Resized |

Procedural, not data: the Sun's granulation, prominences and corona; the gas and dust volumes of the Milky Way; the lunar terrain's detail finer than about 2 km (the altimetry's resolution) and the survey rings; the observatory. All original code (`deep*.js`, `assets/lunar/deep-ui.js`).

## Rebuilding the generated files

```
node tools/asteroids.mjs
node tools/bake-terrain.mjs plain
```

## Page imagery (`assets/lunar/`)

| Folder | What it is | Source |
|---|---|---|
| `photos/` | The owner's own photographs (office, Washington DC, outdoors) | The original portfolio (`My picture/`), resized to WebP |
| `previews/` | Crops of each project's own interface designs for the Work previews | The case studies' original images (`assets/<project>/`, `assets/recovered/`) |
| `resources/` | Figma community covers and the three YouTube videos' own thumbnails | The original portfolio (`Reward /`) and the owner's YouTube channel (i.ytimg.com) |
| `tools/figma.svg`, `docker.svg`, `supabase.svg`, `vercel.svg`, `storybook.svg` | Brand icons | [Simple Icons](https://simpleicons.org) 16.40.0, CC0 1.0; trademarks belong to their owners |
| `tools/vscode.svg` | VS Code icon | [Devicon](https://devicon.dev), MIT (as used by the original portfolio) |
| `tools/*.webp` | The other tool icons | The original portfolio's own icon set (`Skills logos/`), extracted and resized |
