# BankShift showcase — production notes

Status: animatics approved ("Approve, render both", 2026-12-23). Both films **rendered at full quality (1600×1080,
Cycles, SPP 64)** on 2026-12-24 and swapped into the preview page; **approved 2026-12-24 ("Approve, next project")**,
tag `approved/bankshift-showcase-v1`. Nothing is live. Branch `feature/bankshift-showcase`. Preview page: `bankshift-v1.html` (noindex).
Masters: `~/Projects/.weblis-prod/masters/bank/`; review copies in `~/Desktop/BankShift showcase review/05-final-films/`.

## Sources
- The owner's 12 HD exports in `assets/bankshift/*-hd.png` (1080×2400; deposit-entry is 1128 wide and is cropped
  to 1080 for the films). No Figma link, wireframes or research were found on the Mac; ask the owner.
- Logo: the raster embedded in `Trust by/Frame 8948596.svg` (466×310, white on transparent). Only used tinted ink
  on the end cards. A vector original would be sharper.
- Verified copy: `bankshift-case-study.html` (role "Designer & Front-end Developer", credit union project, the
  chapter headlines and paragraphs, the screen-gallery labels). Every line in the films and slides comes from there.
  No year, no metrics. Balances and institution names in the UI are the design's own sample content.
- The cheque in Film 02 is a generic sample prop (`layers_b.py`: "YOUR NAME / YOUR FINANCIAL INSTITUTION",
  placeholder numbers), not a real document.
- Footage (added 2026-12-24 at the owner's request, "add some videos of people using it, a bank or a fintech environment";
  download approved "Yes, download all 9"): Pexels clips, licences in `~/Projects/.weblis-prod/src/bankshift/footage/LICENSES.md`
  and project.json. 7 are used; the advisor meeting (fashion sketches, not finance) and the payment terminal (tap-to-pay
  is not in the design) are left out.

## Identity — "Monochrome precision"
- A pale cool-grey seamless studio (the app's own white-to-grey gradients), one narrow collimated bar of cool
  daylight (an area light with a small spread, `tools/showcase/blender/bankset.py`), a graphite anodised Android
  phone at 20:9 (`bankset.ANDROID`).
- The UI's black account cards become machined black slabs that lift out of the screen and seat back (exploded UI).
- The only colour is the app's periwinkle send key.
- Motion "machined": straight rails, dead stops, no overshoot, no floating. Signature transition: the **shift**,
  horizontal bands sliding like cards on a rail (`bcomp.shift`).
- Type: Inter Tight 300/400 (OFL). Neutral-cool grade, light vignette and grain.
- Distinct from Travelers (dark warm studio), Mediary (clinic daylight), Waste Connections (kerbside dawn) and
  Gifts for Good (linen and kraft).

## Film 01 "Connected accounts" — animatic 19 s, 25 fps, 800×540 (Eevee)
| Frames | Shot |
|---|---|
| 1–137 | Phone lying on the sweep, overview; the three account cards rise out as slabs and seat back. "Connected accounts." / "See the bigger picture." |
| 138–271 | BankShift card expands into Accounts; the card lifts out in four stepped strips (institution + three accounts). "Move from institution / to account." |
| 266–277 | Shift |
| 272–389 | Phone upright; Checking 3654 opens; the spend chart draws in. "A closer look at / everyday banking." |
| 384–395 | Shift |
| 390–475 | From above: phone beside the BankShift card; logo and "Connected accounts. Clear next steps." |

## Film 02 "Move money, deposit a check" — animatic 19 s
| Frames | Shot |
|---|---|
| 1–229 | Phone upright at three-quarters on Transfer; keyboard rises; the source and destination cards and the arrow stand out of the screen, the arrow turns once while 1,020 is typed; they seat back; Transfer; verification. "Keep the transfer / in context." / "From amount entry to a waiting state." |
| 224–236 | Shift |
| 230–399 | Over a sample cheque: the phone glides in, shutter, flash, the cheque flies into the deposit screen's thumbnail. "Capture a check and / prepare the deposit." |
| 394–406 | Shift |
| 400–475 | From above: phone with both cards and the arrow in a row; logo end card |

## Gallery (bankshift-v1.html)
Film 01 · 02 The journey (four stages on a rendered phone plate, the owner's screens mapped in with a matrix3d) ·
Film 02 · 04 Transfer states (type 1,020 on the original keypad, then Transfer → verification) · 05 the eight
additional screens · 06 role · three style frames.

## Scripts
`tools/showcase/blender/bankset.py`, `tools/showcase/bankshift/` (layers_b, bui, ui_b1/2, anim_b1/2, compose_b1/2,
bcomp, still_b, type_b.json). Renders in `~/Projects/.weblis-prod/renders/bank/`.

## Lessons
- Coplanar faces shadow each other in Cycles and render black: offset 40 µm.
- A sun with a huge gobo plane gave a hard false horizontal edge at full size only; a narrow area light with
  small spread gives the light bar cleanly. Eevee ignores spread, so previews show a softer bar.
- Standard view transform (not AgX) keeps the UI colours exact.

## Final render (2026-12-24)
- `render_frames.py ... --env FINAL=1 SPP=64 NOMB=1`, chunk 15: Film 01 475 frames in 1 h 45 min, Film 02 475 in 1 h 42 min,
  no faults or retries. Composite: `SCALE=2 compose_b1.py / compose_b2.py <f1F|f2F> <type> <logo.png> <out.mp4>`.
- No Cycles motion blur in the finals: Cycles on Metal page-faults with motion blur whenever the card slabs are in
  frame (per-object blur off did not help). The moves are slow, so they read cleanly without it.
- The slot light's spread is 2.5° in the films (env SPREAD; the stills keep 0.35°): the hard bar edge read as a glitch
  line in close-ups.
- Type fixes made at full size: Film 01 "Move from / institution / to account." and Film 02 "Capture a check / and
  prepare / the deposit." are set in three rows (same word files) so they clear the phone; Film 02's line fades out
  (from frame 304) before the check lifts off.

## Footage openings (2026-12-24)
- `prologue_b.py <1|2> <footage> <screens> <work> <out>` builds 1600x1080 opening frames; the compositors take them with
  `PRE=<out>` and leave on the film's own shift into frame 1 (film frame numbers unchanged).
- Film 01 (26.6 s): towers → glass office → a woman checking her phone → first-person hands with the owner's Overview
  screen on the phone ("From an overview / to the next action.", owner copy) → shift into the 3D overview.
- Film 02 (25.8 s): a woman on her sofa → first-person hands at a desk, Transfer screen on the phone → close-up thumb
  on it ("Choose an amount / Source and destination remain visible.", owner copy) → shift into the 3D transfer.
- Screens on the stock phones: `common/screen_track.py` (edge-line tracking of the blank white screen, homography,
  luminance key so thumbs, notch and case stay in front). Clips shot from across the table are turned 180° so they read
  as the user's own view. The Android camera dot in the exports is painted out on copies used only for these iPhone
  shots (the phones have their own notch). Stock people are shown as context, never as BankShift's actual users.

## Limitations / open
- No Figma source, wireframes or research found; slides use only the shipped exports and verified copy.
- Logo is a 466 px raster; fine at end-card size, not for close-ups.
