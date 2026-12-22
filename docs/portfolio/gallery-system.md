# Gallery system (website side)

## Engine — implemented
`assets/showcase/gallery3.js` + `gallery3.css` (on top of `gallery.css`, `showcase.css`). One script per page, no
framework, no dependencies.
- **Desktop ≥ 900 px:** horizontal track. Wheel/trackpad/keys/touch-drag set a target; the track follows with
  frame-rate-independent exponential smoothing; wheel input is clamped per event.
- **MediaGL:** one shared WebGL canvas draws every `.video` and `.image` slide at its DOM position as a subdivided
  plane. Scroll velocity bends it; the bend decays to zero at rest, so media are pixel-exact when still. Rounded
  corners are masked in the shader. If WebGL is unavailable, the DOM media show instead.
- **Entrances:** each media slide scales in (enterFrom → 1 over enterSeconds, ease-out) when it comes into view,
  and resets once fully off screen so reverse scrolling replays it.
- **Intro text:** moves at its own speeds (`data-k`) and fades over the first `introFade` of a viewport.
- **Video lifecycle:** sources load when near (`data-src`), play muted inline while ≥ 50 % visible (the most
  visible one on phones), keep playing at rest, pause and keep their time when leaving. Play/pause and replay
  buttons. Autoplay refusal shows the play button.
- **Images:** `img[data-src]` loads lazily when near.
- **Interactive slides:** any element with `[data-skew]` (or `.pd-stagewrap`) gets a CSS skew from scroll speed.
- **Phones < 900 px:** native vertical scrolling, DOM media, CSS entrances, no WebGL.
- **Reduced motion** (OS setting or `?reduced`): no bend, no entrances, no autoplay, instant movement.
- **Test hook:** `window.__gallery` (`to`, `center(sel)`, `x`, `max`, `vel`, `gl`, `motion`).

## Motion personalities — implemented
`tools/showcase/presets/motion.json`: `explore` (approved, Travelers), `precise`, `calm`, `enterprise`,
`commerce`, `expressive` (starting points, tune visually). The page carries the merged values in
`<script type="application/json" id="sc-motion">`; missing keys fall back to the Travelers values.

## Pages are built from config — implemented
`python tools/showcase/common/build_gallery.py tools/showcase/projects/<id>/project.json` validates the config
and writes the page. Format: `project-configuration.md`. `travelers-v3.html` is now generated this way (its
output matched the hand-written page except the engine version and the motion block).

## Slide types
| Type | Markup | Use |
|---|---|---|
| `video` | `figure.sc-scene.video` | product films (1600×1080 frame) |
| `image` | `figure.sc-scene.image` (`.tall` = 1820×1456) | advertising graphics (standard 1820×1024) |
| `custom` | any fragment file with `section.sc-scene` | interactive demos (Travelers Slide 02), comparisons, design systems |

Inside custom slides, mark controls that need their own drag (sliders, steppers) with `data-nodrag`: the engine's touch-drag ignores them. Mediary Slide 02 shows the plate technique (rendered devices + live screens), Slide 03 the wireframe comparison.

## Other generations (kept, not used by new pages)
- Version A: `travelers-showcase.html` + `assets/showcase/showcase.js`, `scene.js`, `device.js`, `projects.js`
  (Three.js hero; `projects.js` is a runtime config for that hero only).
- Gallery v2: `gallery.js` (`travelers-c.html`).
- Live case studies use `assets/shared/case-gallery.js`, `walkthrough.js`, `case-motion.js` or
  `assets/recovered/case-study.js`; untouched by this system.

## Proposed, not implemented
- Project entry/exit transition from the space field into a showcase page (today: normal page navigation and
  the existing `transitions.js` on live pages).
- Reusable custom-slide components: wireframe/final drag comparison, design-system explorer, multi-device
  carousel. Build each the first time a project has real material for it, then promote it to shared.
- Responsive sources per breakpoint (`<source media>`), and an explicit WebGL texture release on page hide.
