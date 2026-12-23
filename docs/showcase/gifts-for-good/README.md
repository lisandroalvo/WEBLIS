# Gifts for Good (GIFTforward) showcase — production notes

Status: creative proposal, two film animatics and an interactive preview **waiting for the owner's visual approval**
(2026-12-23). Nothing is live. Branch `feature/gifts-for-good-showcase`. Preview page: `gifts-for-good-v1.html`
(noindex). No final Cycles render of either film until approved.

## Sources
- Figma `JdyxcHfbviDGPAlcIBEC0M` "Gift for good", view only. The owner approved a 2x export, but the Ready for Dev
  screens sit 6+ levels deep inside 28 000 px rows mixed with titles, so selecting them in view mode was not
  reliable, and the desktop Figma MCP refuses the file ("Dev Mode access"). Nothing in the file was changed.
  Used instead: the exports already in the repo, `assets/gifts-for-good/*-hd.png` (2x/3x: collections, product
  impact, dashboard, campaigns, mobile) and `assets/gifts-for-good/flows/*.webp` (49 screens at about 1x).
  2x exports of the flow and mobile screens would sharpen the phone close-ups; the owner would export them.
- Verified copy: `gifts-for-good-case-study.html` (role, the four stages, "The story is part of the gift.",
  "A clear view of the moving parts.", "Follow a gift from choice to delivery.", the contribution steps) and the
  flow labels in `assets/gifts-for-good/devices.js`. Every line in the films and slides comes from these or from
  the screens themselves. No year, no metrics.
- Footage: five Pexels clips (Pexels License, commercial use, no credit required), originals and licence record in
  `~/Projects/.weblis-prod/src/gifts-for-good/footage/LICENSES.md`. They only illustrate hand-made goods and gift
  wrapping; they are never presented as the client's makers, partners or recipients.

## Identity — "The gift, unwrapped"
- One world for both films: a linen tabletop in late-afternoon window light, the shadow of a six-pane window across
  it, a kraft gift box tied in cotton ribbon, a glazed mug and a coiled straw bowl (product types seen in the UI).
  Built in `tools/showcase/blender/giftset.py`.
- Signature transition: a kraft-paper wipe, a sheet pulled across the frame like wrapping over a box
  (`tools/showcase/gifts/gcomp.py paper_wipe`).
- Motion: like hands at a table. Slow glides and set-downs; interface pieces are lifted off the screen and held up
  in the light like a card being read, never thrown. Gallery preset `commerce`.
- Type: Crimson Pro Light (OFL), close to the UI's serif headings; Lato (OFL) eyebrows. Page theme: linen
  #EFE5D6, ink #2B2420, camel #A9784C, brick #9C3D2E (the UI's action icons).
- Distinct from Travelers (dark warm studio), Mediary (white clinic daylight) and Waste Connections (kerbside dawn).

## Film 01 "From choice to delivery" (sender, laptop) — animatic 22.4 s, 25 fps, 800×540 (Eevee)
| Frames | Time | Shot |
|---|---|---|
| 1–126 | 0–5 s | Hands weaving straw, then a potter's wheel; "Every gift / is made by someone." |
| 118–140 | 4.7–5.6 s | Kraft-paper wipe to the table |
| 140–196 | 5.6–7.8 s | Low glide past the open gift box to the laptop; Collections scrolls; "Find a thoughtful / starting point." |
| 196–250 | 7.8–10 s | The Urban Pack product panel slides in on the Impact tab; the camera leans in |
| 250–330 | 10–13.2 s | "Your Impact" lifts off the panel and is held in the window light; "The story is part / of the gift." |
| 330–420 | 13.2–16.8 s | Cut to a look from the right: My Campaigns; a campaign card lifts and hovers; "A clear view of / the moving parts." |
| 420–490 | 16.8–19.6 s | Kraft-paper wipe to hands folding kraft paper over a box; "From choice / to delivery." |
| 476–560 | 19–22.4 s | From above, the lid comes down on the box; GIFTforward wordmark + "A thoughtful gift. A connected experience." |

## Film 02 "The recipient's side" (phone) — animatic 19.2 s
| Frames | Time | Shot |
|---|---|---|
| 1–84 | 0–3.4 s | Hands wrapping a kraft parcel; "You have a gift."; kraft-paper wipe |
| 84–150 | 3.4–6 s | A phone lies on the linen beside the wrapped box showing the gift email; it is picked up |
| 150–216 | 6–8.6 s | The email scrolls; CHOOSE A GIFT is pressed; the unboxing page pushes in |
| 216–306 | 8.6–12.2 s | The page's line illustration lifts off and hangs beside the phone; "Every option / does good in the world." |
| 306–404 | 12.2–16.2 s | The camera pushes into the screen, its white blooms into someone opening a gift box; "Open your gift and choose / the impact that matters most to you." |
| 404–480 | 16.2–19.2 s | Kraft-paper wipe to the box from above; the lid opens; end card |

Scripts: `ui_g1.py` / `ui_g2.py` (screen sequences and lifted layers from the owner's screens) → `anim_g1.py` /
`anim_g2.py` (Blender; `FINAL=1 SPP=` Cycles 1600×1080; `SAVE_BLEND`, `NO_RENDER`) → `compose_g1.py` /
`compose_g2.py` (footage from `waste/foot_w.py`, type from `common/type_layers.mjs` + `type_g*.json`, paper wipes,
grade; `SCALE=2` final) → `common/encode_web.py`. Stills and the slide plate: `still_g.py frame|plate`.

## Preview gallery (`tools/showcase/projects/gifts-for-good/project.json`)
1. Film 01 (animatic). 2. "Four stages. Your pace.": the HD screens live inside the rendered laptop plate
(Discover, Explore impact, Manage campaigns, Overview). 3. Film 02 (animatic). 4. "Every action, one step at a time.":
the 21 campaign-flow screens in seven flows (reminders, bounced emails, impact pledge, analytics, download, more,
search & status), step with the arrows or by clicking the screen. 5. "From the inbox to the unboxing.": three
phones (email, unwrap, choose a gift), scroll inside. 6. "From design system to production.": the four verified
contribution steps. 7–9. Cycles style frames. Next → Travelers.

## Final render notes (after approval)
- Lifted layers: Impact and Campaign are opaque card slabs (no alpha, safe on Metal); the Film 02 illustration is a
  dithered-alpha plane, so pass `--nomb` for frames 232–330 to `render_frames.py`.
- Film 01 frames 110–560, Film 02 62–480; expect roughly 2.5–3 h each at SPP 48 on the M2 Pro.

## QA (2026-12-23)
Chrome 1920/1440/1280, WebKit 1440, reduced motion, Chrome + WebKit 390 (emulated): every check passes, no console
errors. Laptop screen mapped within 2 px of the plate hole; tabs, arrow keys, campaign steps (next, previous, click
the screen, jump to a flow), phone scrolling, film play at rest / pause when left / resume all work. Frame time:
Chrome median 8.3 ms (p95 9.2), WebKit median 17 ms. WebKit 390 had a 21 px sideways overflow from the slides' entry
transforms; fixed (phone layout uses vertical entries and clips each slide). Not tested: real Safari, real phones,
Firefox. Review folder: `~/Desktop/Gifts for Good showcase review/`.

## Final films (approved animatics 2026-12-23, rendered the same day)
Cycles 1600×1080, 48 spp, Metal, via `common/render_frames.py` (10-frame chunks, watchdog). Film 01: frames 110–560,
8028 s, no faults, no motion-blur fallbacks. Film 02: frames 62–480, 6709 s, `--nomb 232-330` (the floating
illustration, dithered alpha) set in advance; no faults. Screens at full size (`ui_g1.py ... 3200`, `ui_g2.py ... 1170`),
footage at 2x (`waste/foot_w.py ... 2`), composited with `SCALE=2`.
Masters: `~/Projects/.weblis-prod/masters/gifts/film0{1,2}-final.mp4`. Web: `media/gfg-film01.*` (mp4 3.5 MB),
`media/gfg-film02.*` (mp4 2.7 MB), URLs cache-busted `?v=2`. Checked frame by frame and at 100 % crops.
Known limit: the floating line illustration's thinnest strokes break into short dashes at full size; a 160-spp test
showed the same gaps, so they come from the source line art, not sampling.
QA rerun on the final films: all seven runs pass, no console errors (Chrome median 8.2 ms, WebKit 17 ms).
