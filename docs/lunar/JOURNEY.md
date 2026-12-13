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
| 5 | **About**: the encounter | approach + about | 360 + 220 (dwell) | Distance closes logarithmically on a curved path around the drifting astronaut, with the station and its relay mast in view beyond it. It ends at head and shoulders, the astronaut in the right third. The gold-coated visor stays closed: it mirrors the sun, the planet, the stars and the station, and warms slightly as the camera arrives | Pointer slides reflections across the visor. The owner's own photographs sit beside the text | Slow suit breathing |
| 6 | **Earth**: work without borders | toEarth + earth | 220 + 260 (dwell) | Over the astronaut's shoulder, the planet in the sky becomes Earth (real day, night-light and cloud maps) and slowly turns | A marker for each city in the original portfolio's verified company list. Hover shows the organizations there (logo, industry, location basis, case study where one exists). Select turns the planet to it | Suit breathing; taps and a mallet on select |
| 7 | **Trusted by**: constellations | toTrusted + trusted | 240 + 220 (dwell) | Up from the astronaut's shoulder to the first of four stations on a 300 m arc round the installation, each looking outward; the planet slides to the edge of the view | The 16 organizations of the original portfolio's Trusted By section, one constellation per field (its six groups), Winmill at the centre as the most recent work. Hover a star or a field to trace it and show its logos; at rest, the fields take turns | Markers on hover |
| 8 | **Reviews**: signals | toReviews + reviews | 200 + 240 (dwell) | Along the arc, turning further from the planet | The seven published recommendations. Each is a source in space, deeper the older it is; choosing a source or a name receives that message, threaded to its source | Faint comms carrier; a transmission on each message |
| 9 | **Education**: the path | toEducation + education | 200 + 240 (dwell) | Along the arc | The four courses on one path winding outward in date order; scrolling carries a probe along it, pointing at a course takes it there | A note at each course reached |
| 10 | **Channel**: broadcasts | toChannel + channel | 200 + 200 (dwell) | The last station of the arc, deep sky only | The three videos the original portfolio embedded, as screens above a transmitter; each opens on YouTube, as does the channel link | Faint comms carrier |
| 11 | **Lab**: the research station | toLab + lab | 320 + 230 (dwell) | Back across the arc to the station beside the astronaut | **The tools behind the work** (four categories); tabs for the experiments (the sprung pod, Compile a brand) and resources (Figma community files, YouTube) | A faint station hum |
| 12 | **Contact**: the relay | toContact + contact | 260 + 160 (dwell) | Up the relay's mast, which stands on the station's own truss, to the dish | The dish tracks the cursor. Hovering a contact method sends a pulse along the beam | Soft comms blips |

## Architecture

- **`assets/env/journey.js`**:
  - Holds the timeline (segments, scroll lengths and dwell flags) and the camera path for each segment, as Catmull-Rom splines through authored points with eased parameters.
  - Owns the near/far planes per segment, so close-ups stay precise.
  - Owns which places are drawn: the plain is hidden once it's far behind.
- **`world.js`**:
  - The renderer and passes stay as they are.
  - `st.j` replaces the old surface/orbit switch.
  - Destinations are added lazily: `astronaut.js` (the author from their photographic reference on a depth relief, turning to keep its front to the camera and a silhouette from behind; NASA EMU suit as fallback; mirrored visor), `earth.js`, `station.js` and `relay.js`. They load when the visitor nears them, or at once on a deep link.
- **`home.js`**:
  - Maps scroll to `j` with a critically damped follow, so wheel steps feel like camera inertia and never jump.
  - Turns each chapter's text on and off from its local progress.
  - Routes the pointer to the right interaction for the current chapter.
- **Chapters are real sections:** `#work`, `#about`, `#earth`, `#lab` and `#contact`. Links, the Back button and keyboard navigation work. A **Skip** control jumps to any chapter with a short veil instead of the flight.
- **Assets loaded per chapter:**
  - The plain and field: about 6 MB, on load.
  - Astronaut: about 2.6 MB, from Work onward.
  - Station and relay materials: about 1.4 MB, from Work onward (they are in view from the approach).
  - Earth maps: about 2.7 MB, from the approach onward.

## Rules carried forward

- **Grade, type and colour:** one colour grade, one typeface (Outfit) and one palette (charcoal, warm stone, muted blue).
- **Imagery:** no project images inside objects; previews are editorial panels beside the body.
- **Sound:** all sound is optional and off by default; the audition page lists every voice.
- **Fallbacks:**
  - Reduced motion: chapters cut with a veil instead of flying.
  - No WebGL: the chapters appear as a normal page over the poster.
