# Second Servings showcase — production notes

Preview for approval: `second-servings-v1.html` (noindex), branch `feature/second-servings-showcase`.
Built 2026-12-24 with the shared engine. Final Cycles renders wait for the owner's approval.

## Sources
- The owner's 29 HD exports in `assets/second-servings/*-hd.png` (1179×2556, iPhone 14/15 Pro), already on the live
  case study. No Figma file, wireframes or research were found; nothing is invented. Every title and caption is the
  owner's own copy from `second-servings-case-study.html`. Role: "UX/UI Designer & Developer".
- The sample content in the owner's design includes a Walmart logo and branded product photos (home-35). They are the
  owner's UI and stay as designed; they are never lifted out or shown in close-up.
- Footage: 8 Pexels clips (Pexels License, commercial use, no credit required), downloaded with the owner's approval
  ("Yes, download all 8"). Records in `~/Projects/.weblis-prod/src/second-servings/footage/LICENSES.md` and the
  page's licence list. Shown as context around the product, never as Second Servings' users, donors or partners.

## Identity — "A second helping"
- Set: a seamless sweep in the app's page aqua and a low coral serving pedestal (the app's coral bar and round add
  button). Soft late-morning sun (warm, 7° angle) with an aqua bounce. The sweep casts no shadow on itself
  (`visible_shadow = False`) and is subdivided, so no hard band crosses the floor.
- Device: silver phone2 with iPhone proportions; a presentation-only Dynamic Island pill is drawn on the screens.
- Props: parts of the owner's screens cut out as thin die-cut pieces (stacked alpha planes follow each silhouette);
  the "Food listed!" check becomes a coin; the QR code stands up out of the screen.
- Motion "served": lift with a warm overshoot (116% at +12 frames, settle at +20), small tilts, soft arcs.
- Signature transition "serve": a coral disc grows from the tapped control, and the next shot opens through a ring.
  A shutter flash carries the capture cut.
- Type: Nunito (OFL) 700/600/400; ink #12474A. Grade: aqua shadows, warm highlights, teal vignette, fine grain.

## Film 01 "Share a food" — animatic 21 s + 7.4 s opening, 25 fps, 800×540 (Eevee)
| Frames | Shot |
|---|---|
| opening | Tomatoes, a produce bag, a phone photographing vegetables, hands tapping a phone with the donor dashboard composited on it. "Good food deserves / a second serving." |
| 1–140 | Dashboard lying on the pedestal; Pick-up list and Product list cards lift off. "Start sharing." |
| 135–147 | Serve from the add button |
| 141–275 | Upright: bulb, upload and camera lift; the capture screen; shutter. "Make the first / action tangible." |
| 268–282 | Shutter flash over the cut |
| 276–400 | Dairy chosen, confirm turns teal; pickup date and time icons lift. "Give the listing / useful context." |
| 395–407 | Serve |
| 401–465 | "Food listed!": the check stands up as a coin. "Make the commitment clear." |
| 460–472 | Serve from the coin |
| 466–525 | From above, 150 → 151 products; logo and "A clear path from / food to community." |

## Film 02 "Turn a listing into a pickup" — animatic 20 s + 7.4 s opening
| Frames | Shot |
|---|---|
| opening | Volunteers packing food, a food box handed out, green apples, hands holding a phone with the pick-up list composited on it. "Turn a listing / into a pickup." |
| 1–160 | Upright: the Pick-up list opens; both rows lift off. "Upcoming pickups" |
| 155–167 | Serve |
| 161–285 | The scheduled pickup: apple photo and time card lift. "Check what is being collected / and the pickup details." |
| 280–292 | Serve |
| 286–400 | The order: the QR code stands up. "Order and QR reference" |
| 395–407 | Serve |
| 401–500 | Product catalog; "Keep shared food organized." and copy; logo end card |

## Gallery (second-servings-v1.html)
Film 01 · 02 journey (six stages on the rendered phone plate, live screens mapped with matrix3d) · Film 02 ·
04 listing demo (category → pickup details → description → confirm, on the owner's screens) · 05 six more screens ·
06 role · three style frames. Tested in Chrome 1920/1440/1280, WebKit 1440, reduced motion, Chrome and WebKit 390:
all checks pass, no console or network errors, no horizontal overflow on phones (`~/Projects/.weblis-qa/sstest.mjs`).

## Scripts
`tools/showcase/blender/servingset.py`; `tools/showcase/secondservings/` — layers_s (cut-outs), sui (screen helpers),
ui_s1/ui_s2 (screen sequences), anim_s (both films), still_s (style frames and the page plate), stills_prep,
prologue_s (footage openings with tracked screens), scomp + compose_s1/s2 (titles, serves, grade), type_s.json.
Final: `render_frames.py --env FINAL=1 SPP=..` on anim_s, then compose with SCALE=2 and PRE=<opening>.

## Final render (2026-12-24, approved "Approve, render both")
- `render_frames.py ... --chunk 15 --env FINAL=1 SPP=64 NOMB=1 SUNSPEC=0` on screens built at 1080 px (`uiF/`).
- No Cycles motion blur: Metal page-faults with it (as with BankShift); the moves are slow and read cleanly.
- `SUNSPEC=0` turns off the sun's glint on glossy surfaces for the films: in the low Dairy close-up the glint on the
  phone glass bloomed through the shallow focus into a white smudge. Style frames keep it.
- The Dairy card is cut as a clean rounded rectangle (`rrect`); the keyed cut left the pale milk half transparent.
- Composite: `SCALE=2 PRE=<pre1|pre2> compose_s1.py / compose_s2.py <f1F|f2F> <type> <logo.png> <out.mp4>`.

## Limitations / open
- No Figma source, wireframes or research; the case study is built only from the 29 exports.
- The Dynamic Island on the phone is a presentation detail, not part of the owner's exports.
- Small text on some screens (pickup cards, catalog tiles) is only legible at full size.
- Year not verified: left off the page.

### Result (2026-12-24)
- Film 01: 525 frames in 3 h 46 min; Film 02: 500 frames in 5 h 44 min, including about 2 h 10 min the Mac slept (idle sleep paused
  the render; `caffeinate -i -w <render pid>` keeps it awake). No GPU faults, no watchdog retries, no missing frames.
- Compositing fixes after the full-size check (no re-render): the opening titles end before the hand-and-phone shot
  (Film 01 `PLINES` end 84, Film 02 end 94); "Start sharing." starts once the phone has landed (a1 50, a2 64, end 120);
  "Give the listing useful context." runs 284–330 so it is gone before the phone rises into it.
- Masters: `~/Projects/.weblis-prod/masters/ss/film0{1,2}-final.mp4`; web encodes (poster frame 262) in
  `assets/showcase/second-servings/media/`, page media `?v=3`. Browser tests: all 7 runs pass.
