# Volindo showcase — production notes

Preview for approval: `volindo-v1.html` (noindex), branch `feature/volindo-showcase`.
Built 2026-12-24/25 with the shared engine. Animatics approved 2026-12-25 ("Approve, render both"); both films rendered
in Cycles the same day and now on the page.

## Sources
- The owner's four 2x desktop exports in `assets/volindo/` (search 2880×4464, hotel 2852×4974, booking 2880×4974,
  reservations 2880×2854), already on the live case study, plus their 1440-wide previews. `~/Downloads/Volindo.zip`
  only holds a copy of a room screen. No Figma file, wireframes, research or logo were found; nothing is invented.
  The end cards set the project name "Volindo" in Montserrat; it is not a logo (trivto.com only shows a Trivto wordmark,
  which is not used).
- Every title and caption is the owner's own copy from `volindo-case-study.html`. Role: "UX/UI Designer & Developer".
  Prices, dates and contact details on screen are design content (the case study says so too).
- Footage: 9 Pexels clips downloaded with the owner's approval ("Yes, download all 9"); 7 are used. Records in
  `~/Projects/.weblis-prod/src/volindo/footage/LICENCES.md` and the page's licence list. Not used: 35331912 (a readable
  brand logo on the shirt and a printed mug) and 7820478 (face masks date the footage). 7820475 is used only before
  4.4 s (a masked face appears later). The lobby shot is cropped above a venue sign. Stock people and places are context
  only, never Volindo's agents, clients or hotels.

## Identity — "Evening at the concierge desk"
- Set (`tools/showcase/blender/conciergeset.py`): an oiled walnut desk, a charcoal wall, one warm lamp, a teal rim light
  (the app's sidebar), cool top fill, brass reflection cards so polished brass reads; props: a brass desk bell, a plain
  brass key on an oval tag (no hotel name), a pebbled leather wallet (no text).
- Device: laptop.py with dark metal and a matte black keyboard; 16:9 display with a neutral browser bar.
- Props from the UI: page parts lift out as charcoal slabs with a fine brass edge (search panel, three hotel cards
  dealt out like cards on a desk, a room card, the sales summary, the filter bar, five reservation rows cascading, the
  client card and travel history). The page under a lifted part darkens and softens (`ui_v.py slot()`).
- Motion: unhurried lift-present-return, camera dollies on soft beziers, two hard cuts in Film 01.
- Signature transition "brass sweep" (`vcomp.sweep`): a band of warm lamp light passes diagonally with a fine brass
  line on its leading edge, revealing the next shot. Used over both Film 01 cuts and from each footage opening.
- Type: Montserrat (OFL) 600/500, the typeface of the screens; white headlines, brass eyebrows; a soft dark pool behind
  each title (`vcomp.scrim`). Grade: teal shadows, brass highlights, heavy vignette to near-black, fine grain.

## Film 01 "Find a stay" — animatic 21 s + 7.4 s opening + 1.2 s held end, 25 fps, 800×540 (Eevee)
| Frames | Shot |
|---|---|
| opening | Cancún beach and resorts, the hotel zone, an agent at work, her hands on the keys. "From finding a stay / to managing the journey." |
| 1–170 | Low past the bell; the search panel lifts out of the page; the page scrolls to the results. "01 / Discovery — Start with / the destination." |
| 176–261 | Three hotel cards dealt out of the results. "Turn options / into a decision." |
| 254–268 | Brass sweep over the cut |
| 262–379 | Hotel page, scroll to rooms, a room card lifts. "02 / Hotel & room selection — Bring the details / into the decision." |
| 372–386 | Brass sweep over the cut |
| 380–498 | Booking: the sales summary stands out of the page. "03 / Booking details — Keep the booking / in context." |
| 482–555 | End card: "Volindo · Travel technology", "Volindo", "From finding the right stay to keeping / every reservation in view." Laptop framed right. |

## Film 02 "Keep the journey in view" — animatic 20 s + 7.4 s opening + 1.2 s held end, one continuous move
| Frames | Shot |
|---|---|
| opening | The brass bell, a hand rings it, the lobby chandelier, a room with a water view. "Keep the journey / in view." (gone before the chandelier) |
| 30–226 | Manage Reservations: the filter bar lifts; five rows cascade out and back. "04 / Reservation management — An overview with / room for detail." |
| 236–290 | The page scrolls to the client |
| 290–450 | The client card and travel history stand out of the page. "A connected travel workflow — Discovery meets / day-to-day management." |
| 460–530 | End card: "Volindo", "From finding a stay / to managing the journey." Bell moved right, wallet off the desk, so the card stays clear. |

## Preview page `volindo-v1.html`
Film 01 · Four stages (the owner's screens mapped into the rendered laptop plate, `anim_v.py PLATE=160`) · Film 02 ·
Take a trip (one booking through the screens' visible controls: Search → a hotel card → Booking → Manager reservation;
the status lines are the case study's step descriptions; the role slide says the linking is for the demo) · My
contribution · three Cycles style frames. Theme `assets/showcase/volindo/vol.css`, logic `vol.js`.

## Render notes
- Eevee previews about 0.5 s/frame; Cycles finals about 20 s/frame at 1600×1080, SPP 64, `NOMB=1` (motion blur faults
  the M2 Pro GPU, as on BankShift and Second Servings). Both films ≈ 1025 frames ≈ 5.5–6 h. Keep the Mac awake
  (`caffeinate -i -w <pid>`).
- Motion blur position START so no frame samples across a cut.
- Commands: `ui_v.py assets/volindo $O/ui 1600`; `anim_v.py -- <1|2> $O/ui <out>` (FINAL=1 SPP=64 NOMB=1 for finals,
  FRAMES=a,b for stills, PLATE=f for the page plate); `prologue_v.py <1|2> <footage> <work> $O/pre<n>`;
  `PRE=$O/pre<n> [SCALE=2] compose_v.py <1|2> <frames> $O/type <out.mp4>`; type via `common/type_layers.mjs type_v.json`.

## Final render (2026-12-25)
- 13 risky frames tested first at final settings (both cuts, cards, summary, rows, client, history, end shots): clean.
- `render_frames.py --script volindo/anim_v.py --args "<1|2> $O/ui $O/f<n>F" --range 1-525|1-500 --chunk 15 --spf 90
  --pattern 'v_{:04d}.png' --env FINAL=1 SPP=64 NOMB=1`, chained in `run_finals.sh` under `caffeinate -i`.
  Film 01: 525 frames in 2 h 52 min; Film 02: 500 frames in 2 h 37 min; no GPU faults, no retries, none missing.
- Composite: `SCALE=2 PRE=$O/pre<n> compose_v.py <n> $O/f<n>F $O/type <master.mp4>` (about 1.5 min each).
- Full-size check moved two titles (no re-render): Film 01 "Keep the booking in context." is now three rows
  (d1a/d1b/d2) so it clears the sales summary; Film 02 "Discovery meets day-to-day management." moved to the top left,
  off the travel history card.
- Masters (1600×1080, 29.6 s and 28.6 s, about 144 MB and 135 MB) in `~/Projects/.weblis-prod/masters/vol/`; web mp4
  5.4 MB / 4.4 MB, webm 6.7 MB / 4.8 MB.

## Limitations
- No Figma, wireframes, research or logo. The 2x exports are sharp enough for every close-up used.
- The screens are static exports: scrolling and lifting parts is the only added motion; no states were invented.
