# Kitchen Tune-Up showcase — production notes

Preview for approval: `kitchen-tune-up-v1.html` (noindex), branch `feature/kitchen-tune-up-showcase`.
Started 2026-12-26 after DEK NOI Rewards was approved ("Approve, next project"). Stops here for visual approval
before any full-quality film render.

## Brief
"From kitchen inspiration. To the first conversation." A responsive website for a kitchen renovation company: the
offer, a before-and-after gallery, homeowner reviews, a four-step process and an enquiry form, designed at 1440, 768
and 430 px. Role: UX/UI Designer & Developer. Chosen next because its desktop page exists as a vector PDF.

## Sources
- Desktop: the owner's vector PDF export `~/Downloads/icon/Quick Benefits Section/Large Desktop - 1440PX.pdf`, copied to
  `~/Projects/.weblis-prod/src/kitchen-tune-up/desktop-1440.pdf` and rasterised at 2x with `sips` (2880×12148). The
  site's `assets/recovered/Large Desktop - 1440PX.png` is only drawn down to about y=830, so it is not used.
- Tablet: `assets/recovered/Medium Tablet - 768PX.png` (1536×11222, 2x). Phone: `assets/recovered/Large Phone - 430PX.png`
  (430×5779, 1x: phone close-ups are a little softer).
- No Figma file, live URL, wireframes or research were found; nothing is invented. Reviewer names, the Roanoke address
  and phone number are as designed.
- Wordmark: keyed from the white "kitchen tune·up" in the desktop header at 2x and recoloured to the design's orange
  (233,151,62) (`src/kitchen-tune-up/brand/wordmark-orange.png`, `wordmark-white.png`, 422×75), with the owner's
  approval ("Yes, use the wordmark"). The large orange wordmarks in the page are all cropped at the page edge, so
  they could not be used whole.
- Copy: every title and caption is the owner's own, from `kitchen-tune-up-case-study.html` (via
  `assets/recovered/case-study.js`) and the portfolio list ("Responsive website", "UX/UI · Development",
  "From renovation inspiration to the first conversation.").
- Footage: 7 Pexels clips downloaded with the owner's approval ("Yes, download all 7"), all used. Records in
  `~/Projects/.weblis-prod/src/kitchen-tune-up/footage/LICENCES.md` and the page's licence list. Checked at full size:
  no readable brand (the sander pad and the drawer contents are blurred and tiny). The kitchens and people are context
  only, never shown as Kitchen Tune-Up's work, staff or customers, and never as a before/after.

## Identity — "Under the pendants"
- Set (`tools/showcase/blender/islandset.py`): a white veined quartz island, three warm black-dome pendants with brass
  insides, a soft window from the left, warm-grey shaker cabinets (upper and lower) out of focus behind, a pale warm
  wall; door samples, a brass bar pull and countertop chips as props.
- Devices, all three on the island at once: laptop (`laptop.py`, the 1440 design with a browser bar), tablet on an oak
  stand (`tablet.py`, new, the 768 design), phone on a small stand (`phone2`, the 430 design with an orange status band).
- Motion "swing": a part of the page opens out of the glass like a cabinet door on its left or right hinge, with a
  springy back ease-out over 18 frames, holds, and closes with a quick ease-in; the button "lift" parts come straight
  forward. The hole a part leaves is the soft grey inside of an opened cabinet. Camera: slow arcs from device to
  device, hard cuts.
- Signature transition "cabinet doors" (`kcomp.doors`): two warm-grey shaker doors with brass bar pulls swing shut
  over the shot in perspective, meet in the middle, and swing open on the next. Over all three cuts in each film and
  out of each footage opening.
- Type: Figtree (OFL) 700, dark ink titles, orange eyebrows, a soft warm-white pool behind each title. Grade: warm
  pendant highlights, warm shade, the brand's orange kept rich, light warm vignette, fine grain.

## Film 01 "Make the next step easy to find" — 185-frame opening + 500 frames + 1.2 s held end, 25 fps
| Frames | Shot |
|---|---|
| opening | A couple talking over their kitchen cabinets; a designer choosing between door samples; samples laid out. "From kitchen inspiration. / To the first conversation." |
| 1–170 | Laptop: the hero photo swings open on its right edge; the estimate button comes forward and is pressed. "01 / Discovery — Make the next step / easy to find." |
| 171–330 | Tablet: the four gallery photos swing open like a row of cabinet doors; the page scrolls on. "02 / Inspiration — Show what a transformation / can look like." |
| 331–440 | Phone: scrolls to the reviews; the first review swings out. "03 / Trust — Bring homeowner voices / into the journey." |
| 441–530 | The three devices, to the right; end card: the wordmark, "Responsive website / UX/UI · Development". |

## Film 02 "Turn interest into a clear next action" — 185-frame opening + 500 frames + 1.2 s held end
| Frames | Shot |
|---|---|
| opening | A cabinet door being sanded; a hinge screwed on; a hand opening a kitchen drawer; a bright kitchen. "A visible process helps / set expectations." |
| 1–170 | Tablet: the four process steps swing out one after another. "04 / Process — Explain what happens / after the first call." |
| 171–330 | Phone: scrolls to the enquiry form; the form swings out; the estimate button is pressed. "05 / Enquiry — Turn interest into / a clear next action." |
| 331–440 | All three devices at the enquiry section, the camera tracking across them. "Responsive website — Responsive layouts keep the form readable / and the action easy to locate." |
| 441–530 | End card: the wordmark, "From renovation inspiration / to the first conversation." |

## Page (`kitchen-tune-up-v1.html`)
1. Film 01. 2. "One page, three screens": the three designs on the rendered devices (`plate.webp` + matrix3d); five
stage tabs scroll all three pages to that section together, with the case study's text for each stage. 3. Film 02.
4. "Try every width": the full page at 1440, 768 and 430 in one frame; switching width keeps the reader's place by
section. Only scrolling and the width switch are interactive; nothing in the designs is made clickable. 5. Role.
6–8. Style frames.

## Pipeline
```
ui_k.py <assets/recovered> <desktop-2x.png> <ui_dir> [final]      # screen frames + swing layers + meta.json
Blender -b -P anim_k.py -- <1|2> <ui_dir> <out_dir>                # Eevee 800×540; FINAL=1 SPP NOMB=1 DEVICES=GPU for Cycles
PLATE=1 Blender -b -P anim_k.py -- 1 <ui_dir> <out_dir>            # plate.png + plate.json (three quads) for slide 02
prologue_k.py <1|2> <footage_dir> <out_dir>                        # footage openings
node common/type_layers.mjs type_k.json <type_dir>                 # film type
PRE=<opening> compose_k.py <1|2> <render_dir> <type_dir> <out>     # SCALE=2 for the final
```
Render dirs: `~/Projects/.weblis-prod/renders/ktu/`.

## Finals (2026-12-27)
Approved "Approve, render both". `~/Projects/.weblis-prod/renders/ktu/run_finals.sh`: `render_frames.py` with
`FINAL=1 SPP=64 NOMB=1 DEVICES=GPU`, 15-frame chunks, 1600×1080, about 17 s a frame on the M2 Pro (Film 01 8889 s).
Film 02 took 42855 s because the Mac slept overnight; frames are unaffected. Keep the Mac awake for long renders
(`caffeinate -i -m -s -w <pid>`, on mains power). No watchdog kills or retries. In Cycles the pendant spots are ×0.25
and the window ×0.8 (`SPOTK`, `WINK`) so the quartz matches the approved Eevee look. Composited with
`SCALE=2 PRE=<O>/pre<n> compose_k.py`; masters in `~/Projects/.weblis-prod/masters/ktu/` (96 and 97 MB, 28.6 s each).
Web: Film 01 mp4 3.7 MB / webm 3.4 MB, poster frame 295; Film 02 mp4 3.3 MB / webm 2.9 MB, poster frame 285.
No motion blur (Metal motion-blur crash, as before).
