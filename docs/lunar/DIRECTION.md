# Homepage direction: the lunar plain

Branch `redesign/homepage-direction`. The previous immersive experiment is kept intact on `experiment/beyond-the-interface`.

## Concepts

Three compositions were rendered: `concepts/index.html?c=a|b|c`, with stills in `concepts/previews/`.

| | Concept | Verdict |
|---|---|---|
| **A** | **Monumental lunar landscape.** A raking sun, a black sky, one ring of dark stone, a pale planet. | **Chosen.** It's the most realistic of the three, with one clear focal point and room for type. |
| B | Orbital platform. Dark slabs frame a planet limb, with one sunlit column. | Dramatic, but the column is a weak focal point and the surfaces read as flat. |
| C | Abstract organic forms in mist. | Reads as clay in fog rather than eroded stone. Dropped. |

## The homepage

The page is one screen, structured as follows:

- **Top left:** the name.
- **Top right:** Work, About, Contact, and a "Sound Off/On" toggle.
- **Bottom left:** the real tagline ("Ideas in. *Working products out.*"), one line of identity, and "Selected work 10".

There is one way into the work: the index.

- **Hover** a project name: the ring's aperture shows that project's imagery, partly hidden by the plain, and the other names recede.
- **Choose** a project: the camera flies low across the plain, through the aperture and into the image, then the case study opens.

Other interaction is kept small:

- **Drag** turns the view within a soft limit, with inertia.
- **Pointer parallax** is a small shift of the rendered frame.

Nothing else moves.

**Rendering.** The scene is a raymarched shader (`assets/lunar/scene.glsl`). It renders only when something changes: a low-resolution preview while you drag or fly, then one full-quality frame at rest. Project previews are rendered once each and crossfaded.

**Fallbacks.** Without WebGL, `assets/lunar/poster.jpg` (rendered from the same scene) stands in. Reduced motion removes parallax, drag and the flight.

## Sound

Sound is off by default, and there is no entrance screen. The toggle sits in the navigation and the choice persists.

All sounds are synthesised live; there are no audio files:

| Sound | Character | Used for |
|---|---|---|
| Tap | A ~35 ms filtered-noise touch | Hovering links |
| Note | A muted wooden mallet, one pitch per project | Hovering a project |
| Press | A lower, rounder touch | Clicking |
| Breath | Air moving | Opening and closing the index |
| Descend | A slow low swell | Entering a project |

The ambient bed is near-silent: beating low partials and a faint noise floor, with no wind.

**Limitation:** I checked that each sound fires and that mute suspends the audio, but I have not heard them. They need a listening pass on headphones.

## Compared with Unseen

**What matches:**
- One place lit by one light, in one tonal family.
- The architecture is the subject.
- Large quiet areas.
- Small type in the same tones as the scene.
- One clear way into the work.
- A transition that travels into the work rather than cutting to it.

**Where it still falls short:**

- **Material richness.** Unseen's scenes are modelled and lit in Blender, then baked. This plain and ring are procedural. The ring reads as dark honed stone, but it has no hand-made detail, chips or weathering. That is the biggest gap.
- **Antialiasing.** The full-quality frame is rendered at 1.5× pixel density without supersampling. Fine regolith detail can look slightly crisp or noisy.
- **Fly-in preview.** The flight renders at reduced resolution, so it looks soft in motion.
- **Sound.** It has not been heard; see the limitation above.

## Out of scope this iteration

- **Case studies, the Lab, About and Contact** are not redesigned.
- **Case studies** no longer have a 3D backdrop and show their existing design.
- **About** links to `classic.html#about`, the previous site kept as-is.
- **Contact** is a mailto link.
