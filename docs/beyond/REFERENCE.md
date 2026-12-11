# Beyond the Interface: reference study (unseen.co)

Studied live on 2026-12-11 in the in-app browser (desktop, 1728-wide screen).
Nothing from Unseen is reused: no code, models, textures, audio, type or compositions.

## How their world is built (observed, not copied)

| Finding | Evidence |
|---|---|
| Three.js r143 on a single WebGL2 canvas | `window.__THREE__ = "143"`, one canvas, `webgl2` context |
| Scenes are authored in a DCC tool (Blender-style) with **baked lighting** | `room-1.glb` + `room-1.ktx2`, `ao.ktx2`, `pearl-matcap.ktx2`: geometry and pre-lit textures are separate files |
| Textures are GPU-compressed (KTX2 / Basis) | every image, project thumbnails included, is `.ktx2` |
| Audio is one compressed sprite | a single `audio.webm`; no per-sound files |
| Type: one serif display face plus one grotesk | Saol Display + Neue Montreal |

## Interaction inventory and our equivalent

| Behaviour on unseen.co | How it works there | Our equivalent in Beyond the Interface |
|---|---|---|
| **Entrance** | Solid pastel screen, mascot, one-line pitch, `Enter` pill plus a small `Enter without audio` link | Name set in the world's type, two equal choices: *Enter with sound* / *Enter silently*. The world loads behind the gate and the gate lifts into a camera descent. Returning visitors and deep links skip it |
| **Loading** | Gate doubles as the loader, so no progress bar is needed | Same idea: the gate is shown instantly, and a hairline progress rule fills as the world loads |
| **Environment** | Sunlit pastel courtyard flooded with rippling reflective water, arches, stairs, rocks | A dark basalt-sand plain on a distant moon at the moment of an eclipse: a giant planet low on the horizon with a burning rim, a hovering obsidian vessel, floating project monoliths |
| **Camera** | Pointer parallax only on home: small yaw/pitch toward the cursor with heavy damping | Pointer parallax plus **click-drag orbit with inertia** and soft limits; scroll flies the camera along a path between chapters |
| **Drag** | `/world`: drag a sphere of floating images, with inertia, and the cursor turns into a 3D grab hand | Drag the landscape; cursor reads *Drag to explore* / *Open*; momentum and damping |
| **Cursor** | Small ring that grows on links | Ring cursor with contextual labels, inherited from the motion system |
| **Environmental reaction** | Water surface ripples continuously; reflections distort | **Signature:** the sand dips under the cursor like a gravity well; a click sends a shockwave rolling across the dunes and the dust lifts away from it |
| **Navigation** | Index / Projects / Contact, plus a full-screen serif menu with numbered items and a globe icon for World | Existing nav and numbered menu, restyled; menu opening has its own sound |
| **Button hover** | Pill buttons with slide-up label duplicate (two stacked `Enter` spans) | Bracketed mono buttons with the same double-label slide, plus a hover tick |
| **Sound** | One sprite: ambient bed plus UI hits, enabled only by the gate choice, plus a persistent sound toggle bottom-left | Procedural Web Audio (no files): ambient wind/drone bed, interface ticks, environmental thumps and chimes, transition whooshes on four buses; persistent toggle; preference saved |
| **Project discovery** | `/projects`: camera flies into a white arcade; project cards are WebGL planes that **bend with scroll velocity** | Projects are luminous monoliths standing in the landscape. Hover lights the panel and spills warm light onto the sand; the conventional index stays one scroll below |
| **Filtering** | Pills with counts (All 20 / Branding 5 / Digital 20 …) | Index / Exhibition modes kept; the 10 projects don't need category filters yet (noted as a gap) |
| **Page transitions** | Camera move into the next scene while HTML cross-fades | Camera dollies into the chosen monolith, depth of field narrows, a whoosh plays, then the case study opens through a View Transition |
| **Menu transition** | Full-screen paper overlay, big serif items, dimmed current item | Full-screen ink overlay, display-face numbered items |
| **Responsive** | Same scene on mobile at lower resolution | Lower render scale, fewer particles and dune segments; touch-drag; tap to select |

## Principles to match (the quality bar)

1. One environment with one light story. Every object belongs to the same place.
2. Sound is consented, quiet, and immediate (hover sounds start in under 10 ms).
3. Interaction is optional. Everything is reachable through ordinary links.
4. Motion is slow and heavy. Nothing snaps; everything eases with inertia.

## Honest gap versus the reference

Their scenes are modelled and light-baked offline. No 3D authoring tool (Blender etc.) is available in this environment, so our geometry, materials and sound are generated in code. That works for a minimal, architectural world (dunes, monoliths, sky, planet), but it cannot match hand-modelled organic detail like their rocks, stairs and furniture.
