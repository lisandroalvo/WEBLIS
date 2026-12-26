# Dek Noi Dashboard showcase — production notes

Preview for approval: `dek-noi-v1.html` (noindex), branch `feature/dek-noi-showcase`.
Built 2026-12-25 with the shared engine, after Volindo was approved ("Approve, next project"). Stops here for
visual approval before any full-quality film render.

## Sources
- The owner's captures of the live dashboard in `assets/dek-noi/` (585 px wide: viewports 585×1266; long pages
  overview 3728, categories 3798, category detail and product 2532), already on the live case study. No Figma file,
  wireframes or research were found; nothing is invented. The 585 px captures are upscaled about 1.9× onto the phone,
  so close-ups are softer than projects with 2x/3x exports. The captures have no status bar: the dark band and island
  at the top of the phone are presentation only.
- Brand files from `~/Downloads` (copied to `~/Projects/.weblis-prod/src/dek-noi/brand/`) with the owner's approval
  ("Logo and character"): the logo (`LOGO DEK NOI.png`, its white background and the D/O counters keyed out →
  `logo-keyed.png`) and the jumping Dek Noi girl (`char-jump.png`) as a small sign-off. The illustration with another
  company's snack box is not used.
- Every title and caption is the owner's own copy from `dek-noi-case-study.html`. Role: "Product Designer & Full-stack
  Developer". Live product: https://dek-noi-dashboard.vercel.app/
- Third-party product names and packaging appear on the captures (wholesaler, drinks, snacks, toiletries). They stay
  on screen as designed, but no row or card carrying them is ever lifted or shown close up; the Ordering step that
  names the wholesaler is not lifted.
- Footage: 8 Pexels clips downloaded with the owner's approval ("Yes, download all 8"); 7 are used. Records in
  `~/Projects/.weblis-prod/src/dek-noi/footage/LICENCES.md` and the page's licence list. Not used: 10161763 (the
  shopkeeper: a soft-drink brand is readable beside him, plus a flag and a face mask). Stock people and places are
  context only, never Dek Noi's shop, staff or suppliers.

## Identity — "After hours at the minimart"
- Set (`tools/showcase/blender/minimartset.py`): a charcoal speckled-laminate counter, one cool fluorescent tube
  overhead (its stripe soft in the glass), a wall of shop shelving far behind with plain unlabelled packs thrown out of
  focus, a low red glow from behind-right in the dashboard's red, three plain taped cartons. No product, brand or label.
- Device: phone2 in black metal (the dashboard is dark).
- Motion "stocked": parts rise straight off the glass in 14 frames on an exponential ease-out and stop dead, each on its
  own level with a thin red ledge under it, like stock placed on a shelf; they go back down the same way. The hole each
  part leaves opens on the frame it lifts (`ui_d.py LIFT1/LIFT2`). Camera: steady straight dollies, hard cuts.
- Signature transition "roller shutter" (`dcomp.shutter`): corrugated steel slats roll down over the shot, a red rail
  leading, and roll up off the next one. Over all three cuts in each film and out of each footage opening.
- Type: Inter (OFL) 500/600/700; white headlines, red eyebrows; a soft dark pool behind each title. Grade: deep cool
  blacks, reds at full strength and everything else held back, heavy vignette, fine grain.

## Film 01 "Know where the shop stands" — 500 frames + 7.4 s opening + 1.2 s held end, 25 fps
| Frames | Shot |
|---|---|
| opening | Empty shelves, a sale keyed in at a till, the Overview tracked onto a phone in someone's hands. "Sales, stock, and ordering. / In one pocket dashboard." |
| 1–170 | Phone lying on the counter; the Overview scrolls to its cards; OpEx, Gross Profit, COGS, Revenue stack up off it. "01 / Overview — Know where / the shop stands." |
| 171–330 | Upright in front of the shelves: Inventory; the search-and-scan bar and the missed-sales header come forward. "02 / Inventory — Catch what is missing / from the shelf." |
| 331–440 | Lying, low camera: Categories; Gross Profit and Top Category rise to two levels. "Sales and catalog — From the whole shop down / to a single product." |
| 441–530 | End card: logo, the Dek Noi girl hops in, "Track profit, catch empty shelves, / and turn low stock into the next order." |

## Film 02 "Turn low stock into an order" — 500 frames + 7.4 s opening + 1.2 s held end
| Frames | Shot |
|---|---|
| opening | A delivery unloaded, boxes onto a shelf, stock scanned, a phone scanning a carton. "From the day's numbers / to the next order." |
| 1–170 | Upright: Warehouse; Receive new stock and the three counts come forward as a row of tiles. "03 / Warehouse — Keep the back room / in view." |
| 171–330 | Lying: Ordering; steps 2 and 3 stack up off the checklist. "04 / Ordering — Turn low stock / into an order." |
| 331–440 | Upright: Flagged for reorder; "Order · 40 packs" is pressed; back to Ordering. "Stock and suppliers — Review what staff / flagged, then run / today's order." |
| 441–530 | End card: logo, the Dek Noi girl, "The dashboard links what sold, what it earned, / and what needs restocking." |

## Preview page `dek-noi-v1.html`
Film 01 · Four stages (the owner's screens on the rendered phone plate, `anim_d.py PLATE=1`) · Film 02 · Every section
within reach (the captures linked through their own visible controls only: the tab bar, the menu behind More, Open
flags and Back to Ordering; status lines are the case study's descriptions) · My contribution · three Cycles style
frames. Theme `assets/showcase/dek-noi/dn.css`, logic `dn.js`.

## Commands
`ui_d.py assets/dek-noi $O/ui2 540` · `anim_d.py -- <1|2> $O/ui2 <out>` (FINAL=1 SPP=64 NOMB=1 for finals, FRAMES=a,b
for stills, PLATE=1 for the page plate) · `prologue_d.py <1|2> <footage> assets/dek-noi $O/prework $O/pre<n>` ·
`PRE=$O/pre<n> [SCALE=2] compose_d.py <1|2> <frames> $O/type <out.mp4>` · type via `common/type_layers.mjs type_d.json`.
For finals build the screens at full size (`ui_d.py ... 1179`) into a new folder.

## Final render (2026-12-26)
- 12 risky frames tested first at final settings (overhead Overview, card stack, Inventory cut, Categories, Warehouse
  tiles, Ordering steps, Order press, both end shots): clean, about 20 s per frame. The shelf light showed as a faint
  band in the Inventory background; `ShelfTube` and `Tube` are now `visible_camera = False`.
- Screens rebuilt full size: `ui_d.py assets/dek-noi $O/uiF 1179`.
- `render_frames.py --script deknoi/anim_d.py --args "<1|2> $O/uiF $O/f<n>F" --range 1-500 --chunk 15 --spf 90
  --pattern 'd_{:04d}.png' --env FINAL=1 SPP=64 NOMB=1`, chained in `$O/run_finals.sh` under `caffeinate -i`.
  Both films: 500/500 frames, no GPU faults, no retries, none missing (Film 02: 9059 s).
- Film 01 opening rebuilt with the corrected crop (`cx .49`) before the composite.
- Composite: `SCALE=2 PRE=$O/pre<n> compose_d.py <n> $O/f<n>F $O/type <master.mp4>`; checked frame by frame at full
  size: no title collisions, no lifted card carrying a third-party name, shutter and end cards clean.
- Masters (1600×1080, 28.6 s each, 142 MB / 136 MB) in `~/Projects/.weblis-prod/masters/dek/`; web mp4 3.9 MB / 3.5 MB,
  webm 4.1 MB / 3.8 MB (media `?v=2`).
- Browser tests re-run on the final page: Chrome 1920/1440/1280, WebKit 1440, reduced motion, Chrome and WebKit 390:
  all pass, no errors, no sideways scroll on phones.

## Limitations
- No Figma, wireframes or research. 585 px captures: softer in close-ups.
- The screens are static captures: scrolling, lifting parts and one button press are the only added motion; no states
  were invented. The Overview's period switcher is shown as captured (30 days).
