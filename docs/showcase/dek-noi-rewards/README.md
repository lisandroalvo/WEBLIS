# DEK NOI Rewards showcase — production notes

Preview for approval: `dek-noi-rewards-v1.html` (noindex), branch `feature/dek-noi-rewards-showcase`.
Started 2026-12-26 after Dek Noi Dashboard was approved ("Approve, next project"). Stops here for visual approval
before any full-quality film render.

## Brief
Receipts in, rewards out: a loyalty programme for a neighbourhood minimart. Members photograph their receipts to earn
points and swap them for snacks and drinks; the admin panel reviews every bill, manages members and keeps the rewards
affordable. Same client as Dek Noi Dashboard, so the logo and character are shared; the art direction is not.

## Sources
- The owner's captures of the live admin panel in `assets/dek-noi-rewards/` (585 px wide: viewports 585×1266, long
  pages dashboard 2037, bills 3138, customers 2404, rewards 2008, redemptions 1982, activity 1648; tab bar 112 px),
  already on the live case study. No Figma file, wireframes or research were found; nothing is invented. Upscaled
  about 1.9× onto the phone, so close-ups are softer than projects with 2x/3x exports. No status bar in the captures:
  the white band and island at the top of the phone are presentation only.
- Brand files shared with the Dashboard (`~/Projects/.weblis-prod/src/dek-noi-rewards/brand/`), reused with the
  owner's approval ("Logo and character"): the keyed logo and the jumping Dek Noi girl.
- Every title and caption is the owner's own copy from `dek-noi-rewards-case-study.html`. Role: "Product Designer &
  Full-stack Developer". Live product: https://dek-noi-4a39d.web.app/
- Member names, emails, phones and IDs on the captures are the owner's demo data. Third-party product names appear on
  the redemption history (drinks, snacks, chocolate). They stay on screen as designed, but no row carrying them is ever
  lifted or shown close up.
- Footage: 9 Pexels clips downloaded with the owner's approval ("Yes, download all 9"); 6 are used. Records in
  `~/Projects/.weblis-prod/src/dek-noi-rewards/footage/LICENCES.md` and the page's licence list. Not used: 28827282 (an
  emblem on the cashier's shirt shows at the frame edge), 6539945 (brand packaging readable on the shop shelves),
  36118616 (handheld, a child, packaging close to camera). Stock people, hands and sweets are context only, never
  DEK NOI's shop, staff or members.

## Identity — "Noon at the corner shop"
Distinct from the Dashboard's night-time minimart: day instead of night, light instead of dark, paper instead of steel.
- Set (`tools/showcase/blender/cornershopset.py`): a warm-white speckled laminate counter in hard midday sun. The sun
  comes through an invisible shop window (six panes, thin mullions), so it lands as one framed patch of light with the
  phone inside it and clean cool shade around. A cream wall behind. A roll of till receipt unspools across the counter
  (blank print rows only: no text, numbers or logo). A glass jar of plain twist-wrapped sweets in red, yellow and white.
  No product, brand or label anywhere.
- Device: phone2 in silver metal (the panel is white).
- Motion "peel": a part of the screen hinges up from its bottom edge and lifts, its face turning to the camera, with a
  small springy overshoot (back ease-out, 16 frames) that settles, like a receipt torn off the roll; parts come off
  one after another and go back with a quick ease-in. The hole each part leaves opens on the frame it lifts
  (`ui_r.py LIFT1/LIFT2`). Camera: soft arcs round the phone, hard cuts.
- Signature transition "receipt feed" (`rcomp.feed`): a frame-wide strip of receipt prints down over the shot, its
  zigzag torn edge leading, then is torn off and falls away, the next shot appearing above its torn edge. Over all
  three cuts in each film and out of each footage opening.
- Type: Bricolage Grotesque (OFL) 700, dark ink titles, red eyebrows, a soft warm-white pool behind each title. Grade:
  warm sunlit whites, red and yellow kept rich, clean cool shade, light warm vignette, fine grain.

## Film 01 "Turn receipts into points" — 500 frames + 7.4 s opening + 1.2 s held end, 25 fps
| Frames | Shot |
|---|---|
| opening | A card terminal printing a receipt; Bill Review tracked onto a phone in someone's hand. "Receipts in, rewards out. / A loyalty programme for the corner shop." |
| 1–170 | Lying in the sun patch: the Dashboard's four counts peel up. "01 / Dashboard — See the programme / at a glance." |
| 171–330 | Upright: Bill Review; Review pressed, the Review Bill modal opens; the receipt photo peels up. "02 / Bill review — Turn receipts / into points." |
| 331–440 | Lying, low camera: the bill's actions; the amount and points peel up; Approve pressed. "Reviewing a bill — From the receipt photo / to the points." |
| 441–530 | End card: logo, the Dek Noi girl, "From a receipt / to a reward." |

## Film 02 "A catalogue the shop can afford" — 500 frames + 7.4 s opening + 1.2 s held end
| Frames | Shot |
|---|---|
| opening | Water from an ice cooler, wrapped sweets scooped into a bag, jelly sweets, hands full of sweets. "Members photograph their receipts to earn points / and swap them for snacks and drinks." |
| 1–170 | Upright: Customers; Nina C. and Arthit W. peel up; + Add pressed, Add Points opens. "03 / Customers — Know every member." |
| 171–330 | Lying: Rewards; Bottled Water and Sweet Treat peel up; + New Reward pressed, the form opens. "04 / Rewards — A catalogue the shop / can afford." |
| 331–440 | Upright: Redemptions scrolls down the history to the rejected redemptions and their reasons. "Rewards and records — What members redeem / and how every point / is traced." |
| 441–530 | End card: logo, the Dek Noi girl, "Receipts in, / rewards out." |

## Preview page `dek-noi-rewards-v1.html`
Film 01 · Four stages (the owner's screens on the rendered phone plate, `anim_r.py PLATE=1`) · Film 02 · The details
between the main steps (the captures linked through their own visible controls only: the tab bar, the menu, View all,
Review on a bill, + Add on a member, + New Reward, the modals' Cancel and close; scrolling the Review Bill modal moves
between its two captures) · My contribution · three style frames.

## Pipeline
```
python -I tools/showcase/deknoirewards/ui_r.py assets/dek-noi-rewards <O>/ui 540        # 1179 for finals
node tools/showcase/common/type_layers.mjs tools/showcase/deknoirewards/type_r.json <O>/type
python -I tools/showcase/deknoirewards/prologue_r.py <1|2> <footage> assets/dek-noi-rewards <O>/work <O>/pre<n>
Blender -b -P tools/showcase/deknoirewards/anim_r.py -- <1|2> <O>/ui <O>/f<n>          # FINAL=1 NOMB=1 for Cycles
PRE=<O>/pre<n> python -I tools/showcase/deknoirewards/compose_r.py <n> <O>/f<n> <O>/type <out.mp4>   # SCALE=2 final
```
`<O>` = `~/Projects/.weblis-prod/renders/dnr`.

## Status
See `docs/portfolio/production-status.md`.

## Render notes
- The window that frames the sun is one flat mesh invisible to the camera; an earlier version made of overlapping
  boxes rendered wrong shadows on the Metal GPU (see `docs/portfolio/rendering-pipeline.md`). A warm area light under
  the window ("WallWash") keeps the back wall beige, as the window also blocks the sky.
- Finals render on the GPU only (`DEVICES=GPU`); single stills run one frame per process with a time limit.

## Limitations
- No Figma file, wireframes or research; 585 px captures are soft in close-ups.
- Modal openings are cross-fades between the captured states; the panel's own animation was not captured.
- Redemptions are shown scrolled under a fixed tab bar; the header scrolls with the page as in the full-page capture.

## Finals (2026-12-26)
Approved "Approve, render both". `~/Projects/.weblis-prod/renders/dnr/run_finals.sh`: `render_frames.py` with
`FINAL=1 SPP=64 NOMB=1 DEVICES=GPU`, 15-frame chunks, 1600×1080, about 14 s a frame on the M2 Pro (Film 01 7275 s,
Film 02 7084 s); no watchdog kills or retries. Composited with `SCALE=2 PRE=<O>/pre<n> compose_r.py`; masters in
`~/Projects/.weblis-prod/masters/dnr/` (107 and 114 MB, 28.6 s each). Web: Film 01 mp4 3.3 MB / webm 3.4 MB, poster
frame 325; Film 02 mp4 4.0 MB / webm 4.0 MB, poster frame 447. No motion blur (Metal motion-blur crash, as before).
