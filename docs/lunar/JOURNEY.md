# The journey: storyboard and timeline

One continuous scene. Native scrolling drives a single position along an authored camera path, `j` from 0 to 1. The page never cuts or crossfades between backgrounds; every chapter is a real place in the same world, lit by the same sun and planet.

Branch `redesign/journey`, built from `redesign/living-galaxy`, which is kept as the recovery point. `main` and production are untouched.

## Timeline

Lengths are in viewport heights of scroll. *Dwell* means the camera barely moves, so the visitor can interact.

| # | Chapter | j | Scroll | Camera | Interaction | Sound |
|---|---|---|---|---|---|---|
| 1 | **Home**: the lunar plain | 0 → .04 | 100 (dwell) | Eye height 1.5 m, contre-jour sun, planet over the horizon | Cursor furrows the regolith; dust and pebbles answer its speed; drag the sky to look around | Air bed, granular sand |
| 2 | **Departure** | .04 → .20 | 300 | Skims forward at 2–3 m between the scanned boulders (fast parallax). Climbs and pitches up as the planet's limb rises. Leaves the plain and turns toward the field | None (the flight is the event) | A rising air swell that follows scroll speed |
| 3 | **Work**: the asteroid field | .20 → .30 | 200 (dwell) | The gallery viewpoint, with a slow drift and drag-to-orbit | Hover a body: it turns toward you, is lit, and its name, field and preview appear beside it. Select: the camera approaches, the composition opens, and "Open case study" leads to the page | Stone knocks placed in space; a low mallet on select |
| 4 | **Beyond the field** | .30 → .46 | 300 | Threads between two bodies and through the debris stream, then out into open space. A speck appears ahead | None | The field recedes; the bed thins |
| 5 | **About**: the encounter | .46 → .62 | 400 (approach, then dwell) | Distance closes logarithmically, from 160 m to 0.5 m, on a curved path around the drifting astronaut. Suit detail resolves, then the helmet. The gold sun visor lifts, the helmet lights warm up, and the face is revealed | Pointer turns the astronaut's head slightly and slides reflections across the visor | Slow suit breathing, rising as the camera nears |
| 6 | **Lab**: the research station | .62 → .82 | 450 | Pulls back from the astronaut, swings under a solar array, and arrives beside the station's truss | **Tune a spring:** a sample pod hangs on a real spring from the truss. Drag it and let go; stiffness and damping are set in the panel, and the result copies as CSS `linear()` easing. The station also holds the four open-source design resources | A faint station hum; spring creaks |
| 7 | **Contact**: the relay | .82 → 1 | 300 | Climbs past the station to a relay dish and comes round in front of it | The dish tracks the cursor. Hovering a contact method sends a short pulse along the beam. Email, LinkedIn and WhatsApp are plain links, with "Copy email" and "Back to the start" | Soft comms blips |

## Architecture

- **`assets/env/journey.js`**:
  - Holds the timeline (segments, scroll lengths and dwell flags) and the camera path for each segment, as Catmull-Rom splines through authored points with eased parameters.
  - Owns the near/far planes per segment, so close-ups stay precise.
  - Owns which places are drawn: the plain is hidden once it's far behind.
- **`world.js`**:
  - The renderer and passes stay as they are.
  - `st.j` replaces the old surface/orbit switch.
  - Destinations are added lazily: `astronaut.js` (NASA Z-2 suit, plus the face), `station.js` and `relay.js`. They load when the visitor nears them, or at once on a deep link.
- **`home.js`**:
  - Maps scroll to `j` with a critically damped follow, so wheel steps feel like camera inertia and never jump.
  - Turns each chapter's text on and off from its local progress.
  - Routes the pointer to the right interaction for the current chapter.
- **Chapters are real sections:** `#work`, `#about`, `#lab` and `#contact`. Links, the Back button and keyboard navigation work. A **Skip** control jumps to any chapter with a short veil instead of the flight.
- **Assets loaded per chapter:**
  - The plain and field: about 6 MB, on load.
  - Astronaut: about 2.6 MB, from Work onward.
  - Station and relay materials: about 1.4 MB, from About onward.

## Rules carried forward

- **Grade, type and colour:** one colour grade, one typeface (Outfit) and one palette (charcoal, warm stone, muted blue).
- **Imagery:** no project images inside objects; previews are editorial panels beside the body.
- **Sound:** all sound is optional and off by default; the audition page lists every voice.
- **Fallbacks:**
  - Reduced motion: chapters cut with a veil instead of flying.
  - No WebGL: the chapters appear as a normal page over the poster.
