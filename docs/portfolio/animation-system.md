# Animation system

Every film runs on one deterministic master timeline (frames at 25 fps) with independent layers:
**A camera** (position, tilt, keyed focus distance and f-stop) · **B device** (position, rotation, entrance/exit,
resting poses) · **C interface** (frames rendered by `ui_anim_*.py`, mapped to the screen as an image sequence) ·
**D graphics** (cards lifted from real exports, 3D objects) · **E environment** (studio, footage, spill light) ·
**F typography** (word-by-word reveals in the compositor) · **G compositing** (shadow, masks, grade, grain).
Principles: ease in/out (Bezier auto-clamped; EXPO for snaps), every key state holds 1.2–2 s, far/close shots
alternate every 2–5 s, no idle floating, every move resolves to a composed rest.

## Library — what exists and where
| Technique | Status | Where / parameters |
|---|---|---|
| Device entrances: yaw whip-in, tilt-up from lying flat | ✔ | `anim_v3.py`, `anim_v4.py` PH keys (x, z, rx, ry, rz) |
| Camera push-in / pull-back / macro with focus pull | ✔ | CAM keys (x, y, z, tilt, f-stop) + focus overrides |
| "Table" angle for maps | ✔ | `anim_v4.py` S5 |
| Camera dive through the screen into footage | ✔ | `anim_v3.py` + `compose_v3.py` |
| Lifted UI cards (grid sheet, single photo, post fills frame) | ✔ | `anim_v4.py` LIFTS (start, up, hold, down) from `ui_anim_v4.py` |
| Interface: feed scroll, story open, iOS push, modal/alert, keyboard, typing reveal, search, map zoom, pin tap, spinner, banner | ✔ | `ui_anim_v3.py`, `ui_anim_v4.py` helpers (`push`, `alert`, `keyboard`, `typing`, `zoom_cross`, `spinner`, `banner`, `tap`) |
| 3D pins and globe from the app's shapes | ✔ | `blender/graphics3d.py` |
| Kinetic type (word stagger, rise, exit) | ✔ | `compose_v3.py` / `compose_v4.py` `LINES` (in, out, x, y, size, weight) |
| Screen-lit studio (spill takes the screen's colour) | ✔ | `compose_v4.py` `spill()` |
| Procedural topographic contours | ✔ | `compose_v4.py` (float isolines) |
| Radial masked dissolve post → landscape | ✔ | `compose_v4.py` payoff |
| Website: media entrance, WebGL bend, intro parallax/fade, interactive skew | ✔ | `gallery3.js` + motion presets |
| Laptop (aluminium, keys, hinge, 16:9 display) | ✔ | `blender/laptop.py` `build_laptop()`; textures via `common/laptop_screen.py` (trims export shadows, neutral browser bar) |
| Window-light sweep (moving sun occluder) | ✔ | `mediary/anim_m1.py` (window panes keyed over the shot) |
| Data becomes object: waveform bars lift off a screen, fly (Bezier) and assemble into rings | ✔ | `mediary/anim_m1.py` S3–S5 (bar count, ring radii/arcs, wave stagger) |
| Live HTML screens inside a rendered device plate (perspective-correct) | ✔ | `mediary/still_devices.py` writes holdout plate + screen quads; `assets/showcase/mediary/mediary.js` `homography()` → CSS matrix3d |
| Route track: low kerb-height camera dolly along a sidewalk, blue hour → sunrise sky/sun keyed over the shot | ✔ | `waste/anim_w1.py` (`sky_cols`, `sun_at`, camera-ray sky vs dim ambient via Light Path) |
| Pick-up / carry / set-down with weight (no float) for lifted UI; cards stood up along a kerb | ✔ | `waste/anim_w1.py` S2 bar, S6 tiles (lift +10, carry +24, land +33, settle) |
| Word layers rendered with the project's web font (exact type, transparent PNG per word) | ✔ | `common/type_layers.mjs <spec.json> <out>` (PW_EXE, PW_MODULE); spec e.g. `waste/type_w1.json` |
| Multi-device choreography, layer separation/exploded UI, data-viz animation, dashboard updates | proposed | build with the first project that needs it (BankShift, Dek Noi, Gifts for Good) |

| Footage push-through (footage zooms past and dissolves into the 3D set) | `tools/showcase/waste/compose_w2.py` `base()` | Waste Connections Film 02 |
| Product-scale wheelie carts with a hinged lid (`build_cart`) | `tools/showcase/blender/cart3d.py` | Waste Connections Film 02 |
| Licensed footage segments as 25 fps sequences | `tools/showcase/waste/foot_w.py` | Waste Connections |

## Generalisation rule
The Travelers scripts hold project content (frame numbers, screen coordinates, copy). When a second project
needs the same move, lift the helper into `tools/showcase/common/` with parameters, and leave the
project-specific timeline in the project's folder. Do not pre-abstract moves no project has used yet.
