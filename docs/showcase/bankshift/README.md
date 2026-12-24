# BankShift showcase — production notes

Status: creative proposal, two film animatics and an interactive preview **waiting for the owner's visual approval**
(2026-12-23). Nothing is live. Branch `feature/bankshift-showcase`. Preview page: `bankshift-v1.html` (noindex).
No final Cycles render of either film until approved.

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
- No footage: both films are fully rendered.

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

## Limitations / open
- No Figma source, wireframes or research found; slides use only the shipped exports and verified copy.
- Logo is a 466 px raster; fine at end-card size, not for close-ups.
