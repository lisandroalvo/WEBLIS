# Captain showcase — production notes

Branch `feature/captain-showcase`. Preview page `captain-v1.html` (noindex). Scripts in `tools/showcase/captain/`,
devices in `tools/showcase/blender/display.py` and `vanityset.py`. Frames, masters and sources stay in
`~/Projects/.weblis-prod/` (`src/captain/`, `renders/cap/`, `masters/cap/`).

## Brief
Captain is a men's skincare e-commerce brand: a personalised routine from a skin quiz, curated Korean skincare,
a concierge team. The owner's case study (`captain-case-study.html`, content in `assets/recovered/case-study.js`
under `studies.captain`) is "A confident brand. A clearer skincare journey." with five stages: Research, Identity,
Structure, Experience, Commerce. The portfolio list calls it "Skincare commerce" in "Health & beauty".

## Sources
- The owner's case board `assets/recovered/Mask group (2).png` (1394 × 30141, 1x): cover, web inspiration, SWOT,
  isologo/logotype explorations, moodboard, theme, low-fi wireframes (waitlist page), the high-fi desktop home page
  ("H - Wireframes"), an iMac mockup of the shop page, "Thanks for watching".
- `src/captain/page-desktop.png`: the high-fi home page, board crop (5, 22787, 1394, 28331) → 1389 × 5544, 1x.
  The only screen source. The display texture is upsampled from it (preview 1280 × 720, final 2560 × 1440).
- `src/captain/brand/logo-white.png`: the half-moon 'C' and CAPTAIN wordmark keyed by brightness from the cover
  (`brand/cover-board.png`, board crop 0,0,1394,1133), exactly as designed, 626 × 221 px. The owner chose
  "Cut from the cover"; no vector exists. Shown at most ~440 px wide in a 1600 px frame.
- `src/captain/footage/`: 8 Pexels clips (owner approved "Yes, download all 8"), licences in `LICENCES.md`.
- No Figma file, vector logo, mobile designs, research data or prototype. captainformen.com is a link only (it may
  differ from the design and is not used as a source).
- Never lifted out: the trusted-brands strip and the Shop all kits (other companies' packaging).

## Identity — "The morning mirror"
- Set: a black honed-slate vanity against a dark limewash wall; a large round mirror in a thin black frame that the
  display half covers, so the mirror reads as the half-moon of Captain's 'C'. One hard window light from the left
  throws an oval of light crossed by window bars across the wall; the mirror's shadow is a crescent inside it.
  Almost no fill. Props, all unbranded: a matte black pump bottle and jar, a white tube, a folded white towel,
  a stone dish.
- Device: a new slim 27-inch-class desktop display (`display.py`), black glass, satin aluminium arm and foot. No
  other project uses a desktop display.
- Palette: near-monochrome like the design's black-and-white photography, with the design's orange (#B0601C,
  sampled from the STEP labels) as the only colour.
- Motion — "turn to the light": a part of the page lifts off the glass and turns ~10–26° towards the window, like
  a product turned in the hand to read its label; measured ease-out, hold, quick ease-in back. No overshoot (the
  Kitchen hinge and the Dek Noi pop are not used).
- Transition — "the eclipse": two equal circles sweep across; the lead circle uncovers the next shot, the black
  crescent between them is the half-moon 'C'.
- Type: light serif headlines (the design's own serif feel), letterspaced sans eyebrows in orange.
- Footage graded black-and-white with a faint warm split; people are context only, never Captain's customers.

## Film 01 "A confident brand. A clearer skincare journey."
- Opening (footage): water over a face, a towel, cream, the arched mirror.
- A 1–170: the hero; 'Get a Personalized Routine' lifts and is pressed. "03 / STRUCTURE — Make the first
  interaction simple."
- B 171–330: through "What is a personalized routine?" to the benefits; the four benefits lift and turn.
  "04 / EXPERIENCE — Turn skincare into a guided routine."
- C 331–440: How it works; the three steps lift and turn. "Each section helps visitors understand what to do next."
- D 441–500: the display, the mirror, the logo.

## Film 02 "Give the experience a clear personality."
- Opening (footage): black jars by a basin, water on glass, a face close-up, a bearded man on black.
- A 1–170: What clients are saying; three reviews lift and turn. "A journey from discovery to a routine that feels
  understandable."
- B 171–330: the FAQ; the six questions lift one after another. "Questions? We're here to help."
- C 331–440: Shop all (camera only, kits never lift), then Ready when you are; 'Get started' lifts.
  "05 / COMMERCE — Connect the story to the products."
- D 441–500: the end card.

## Part boxes (page px, `ui_c.py`)
Hero CTA (590,553,798,597); benefits y 1685–1885; steps y 2194–2658; reviews y 3282–3613; FAQ rows x 418–980,
y 3866–4139 (~46 px each); 'Get started' (1000,5057,1098,5097). Scroll stops: hero 0, benefits 1300, how 1915,
reviews 3060, FAQ 3700, shop 4330, ready 4763.

## Limitations
- Desktop only, 1x source: close-ups are softer than projects with 2x/3x exports.
- The live site may have changed since the design.
- Third-party brand logos and packaging stay on screen as designed but never lift.

## Page (`captain-v1.html`)
- Film 01, "The case board" (the five stages from case-study.js, one scrollable frame per stage, with the owner's
  stage copy and the research note), Film 02, "Try the page" (the desktop page mapped onto the Cycles plate of the
  display with a matrix3d; it scrolls on the screen and section buttons jump to it; cropped in on phones), the role
  slide (case-study copy, the cover's "UX Researcher - UI Designer", a link to captainformen.com), three style frames.
- Assets in `assets/showcase/captain/` (`cp.css`, `cp.js`, `board/`, `pages/`, `plate.webp`, `logo.webp`, `media/`).

## Pipeline
1. `ui_c.py page-desktop.png renders/cap/ui` (preview, 1280×720) / `… renders/cap/uiF final` (2560×1440).
2. `prologue_c.py <1|2> src/captain/footage renders/cap/p<n>` (185 frames each, black and white).
3. `node common/type_layers.mjs captain/type_c.json renders/cap/type` (per-line `family` added to the shared renderer;
   other projects unchanged).
4. `Blender -b -P anim_c.py -- <1|2> renders/cap/ui renders/cap/f<n>` (Eevee 800×540); `FINAL=1 SPP=64 NOMB=1
   DEVICES=GPU` for Cycles; `PLATE=1` for the page slide's plate and quad.
5. `PRE=renders/cap/p<n> compose_c.py <1|2> renders/cap/f<n> renders/cap/type out.mp4` (`SCALE=2` for finals).
6. `encode_web.py`, then `build_gallery.py tools/showcase/projects/captain/project.json`; test with
   `~/Projects/.weblis-qa/captest.mjs`.

## Finals (2026-12-27)
Approved "Approve, render both". Six Cycles test frames first (f1 1/260/470, f2 260/380/438), all clean, so no
`SPOTK` scaling. `~/Projects/.weblis-prod/renders/cap/run_finals.sh`: `render_frames.py` with
`FINAL=1 SPP=64 NOMB=1 DEVICES=GPU`, 15-frame chunks, 1600×1080, about 11 s a frame on the M2 Pro (Film 01 5417 s,
Film 02 5486 s), Mac kept awake with `caffeinate -i -m -s -w <pid>`. No watchdog kills or retries. Composited with
`SCALE=2 PRE=<O>/p<n> compose_c.py`; masters in `~/Projects/.weblis-prod/masters/cap/` (119 and 110 MB, 28.6 s each).
Change from the previews: Film 02's `s` lines (Commerce) now end at 408, not 420, so the title is gone before the
Shop rows scroll under it. Web: Film 01 mp4 5.2 MB / webm 5.7 MB, poster frame 300; Film 02 mp4 3.3 MB / webm
3.5 MB, poster frame 260 (`?v=2`). No motion blur (Metal motion-blur crash, as before).

## Approval
Approved by the owner on 2026-12-27 ("Approve Captain"); tag `approved/captain-showcase-v1`.

## Review
`~/Desktop/Captain showcase review/`: style frames, animatics with timecode sheets, browser tests and walkthroughs,
sources and licences.
