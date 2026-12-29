# Riddara showcase — production notes

Branch `feature/riddara-showcase`. Approved 2026-12-28 ("Approve Riddara"), tag `approved/riddara-showcase-v1`. Preview page `riddara-v1.html` (noindex). Scripts in `tools/showcase/riddara/`,
the set in `tools/showcase/blender/showroomset.py`, devices `display.py` and `phone2.py`. Frames, masters and
sources stay in `~/Projects/.weblis-prod/` (`src/riddara/`, `renders/rid/`, `masters/rid/`).

## Brief
A Thai-language website for Pinpat Auto Chonburi, the dealership presenting the Riddara RD6 electric pickup. The
owner's case study (`riddara-case-study.html`, `assets/recovered/case-study.js` under `studies.riddara`) is "An
electric pickup. In every colour." with five stages: Arrival, Colour, Features, Services, Enquiry. Role "Website
development"; tags Electric vehicles, Dealership website, Thai and English. The case study embeds the live site.

## Sources
- The live site https://riddara-archive-la-7d4c.enthusiasticopal128.chatgpt.site/ (ChatGPT-hosted, opened by the
  owner to anyone with the link, 2026-12-27). Captured with Playwright (`~/Projects/.weblis-qa/ridcap*.mjs`) into
  `src/riddara/cap/`: the full desktop page at 1440×776 css, 2x (`d-page.png`), the hero UI without its video,
  the RD6 section in all seven colours with and without the pickup, a matte of the fixed header and badge, and
  phone views at 390 css, 3x. `meta.json` holds the DOM boxes.
- `src/riddara/site/hero.mp4`: the site's own opening film (4080×2160, 31.5 s), downloaded with the owner's OK
  ("Yes, on screen only"). Shown only inside the display, never full-frame.
- `src/riddara/footage/`: 9 Pexels clips ("Yes, download all 9"), licences in `LICENCES.md`. 8 are used.
- Never on screen: the dealership's contact details (address, phones, email, QR, LINE). Every view stops above
  them (contact section at scroll 5436 css shows the form only); `m-view-contact.png` contains them and is never used.
- The colour change is the site's own: `.rd6-background` (skewX(-25deg)) transitions over 0.5 s; the pickup leaves
  left (translateX(-200vw) rotate(-5deg), 1 s cubic-bezier(.4,0,.2,1), opacity .4 s) and the next enters from the
  right after 400 ms. `ui_rd.py colour_view` reproduces it frame by frame.

## Identity — "In every colour"
- Set: a showroom after hours. A dark honed-concrete plinth on polished concrete, a graphite wall, and the site's
  slanted RD6 blade as a wall of light whose colour follows the paint on screen (`set_blade_colour`, brightness
  compensated so white and yellow do not flood the room). Cool softbox upper left, rim right. Props: a fan of seven
  painted chips in the site's colours, a black phone stand.
- Device: the slim display (shared with Captain, different set and grade) plus phone2 for the end card.
- Palette: graphite and concrete; the paint is the only colour; the brand green #4A613C as the accent.
- Motion — "the site's own curve": parts leave the glass on cubic-bezier(.4,0,.2,1), turned a few degrees with a
  5° roll (the pickup's exit), hold, return on the same curve. The camera glides low along the plinth.
- Transition — "the paint blade": the slanted blade (25°) sweeps right to left in the next paint colour, the next
  shot behind its trailing edge (`rcomp.blade`).
- Type: Archivo headlines, letterspaced Orbitron eyebrows (the face of 'RD6') in a light brand green. Lines are
  the owner's case-study copy only.

## Film 01 "An electric pickup. In every colour."
- Opening: a Thai highway, a pickup on an empty road (drone), a spray gun laying paint, a painter in the booth.
- A 1–170: the hero, its film playing; 'ติดต่อเรา' lifts 60–150, pressed 152–160. "01 / ARRIVAL — Open on the vehicle."
- B 171–330: RD6 white → black (186) → blue (222) → green (258) → yellow (294); the wall follows. "02 / COLOUR — Let the paint lead."
- C 331–440: scroll to the feature cards; the three cards lift. "03 / FEATURES — Show it at the showroom."
- D 441–500: display and phone, yellow → green at 452; end card "Riddara / An electric pickup. In every colour."

## Film 02 "Explain what comes after the sale."
- Opening: a charger leaving a car's port (reversed), a hand holding the plug, a mechanic, a handshake and keys.
- A 1–170: services, scrolled in from the title; the four service cards lift. "04 / SERVICES".
- B 171–330: news; the three cards lift. "NEWS — The people behind the dealership."
- C 331–440: to the contact form (it stops above the details); the form lifts. "05 / ENQUIRY — Finish with a conversation."
- D 441–500: end card "Pinpat Auto Chonburi / From first look to enquiry."

## Page (`riddara-v1.html`)
Film 01; "Let the paint lead" (seven stills of the set, one per paint; a swatch sweeps the slanted blade across in
the new colour); Film 02; "Walk the page" (the desktop page on the display plate, scrollable, section buttons, cut at
6210 css above the contact details, a link to the live site in the case study); role; three style frames.

## Pipeline
1. `ui_rd.py src/riddara/cap src/riddara/site/hero.mp4 renders/rid/ui` (preview 1280×720; `final` → 2560×1440).
2. `prologue_rd.py <1|2> src/riddara/footage renders/rid/pre<n>`.
3. `node common/type_layers.mjs riddara/type_rd.json renders/rid/type`.
4. `Blender -b -P anim_rd.py -- <1|2> renders/rid/ui renders/rid/f<n>` (Eevee 800×540); `FINAL=1 SPP=64 NOMB=1
   DEVICES=GPU` for Cycles; `PLATE=1` for the page plate; `STILL=<0-6>` for the colour stills.
5. `PRE=renders/rid/pre<n> compose_rd.py <1|2> renders/rid/f<n> renders/rid/type out.mp4` (`SCALE=2` for finals).
6. `encode_web.py`, then `build_gallery.py tools/showcase/projects/riddara/project.json`.

## Notes
- Eevee: the camera's near clip must stay at .04 m; at .005 m the screen and its glass z-fight in wide shots and a
  dark slanted band crosses the display.

## Finals (2026-12-28)
Cycles 1600×1080, SPP 64, GPU, no motion blur (the GPU faults with it on this Mac); `run_finals.sh` and
`resume_loop.sh` in `renders/rid/` (the loop waits for 7 GB free between attempts; `render_frames.py` stops below 5 GB).
`stillsF/` holds the Cycles plate (tex 2560×1440, bar 61, same quad as the preview) and colour stills (1600×1000).
`SCALE=2 PRE=renders/rid/pre<n> compose_rd.py` → `masters/rid/rid_film0<n>_master.mp4` (123 and 104 MB, 28.1 s each).
- `anim_rd.py corner_r()`: each lifted part's lacquer body takes its corner radius from the part's own transparent
  corners; with the fixed 10 px radius the pill-shaped button showed a dark square behind it in Cycles.

## Limitations
- The site is the owner's live build; if it changes, the films keep the captured state.
- Thai text is the site's own and is never re-set.

## Repository on iCloud Desktop
With the disk nearly full, iCloud Optimize Storage offloaded part of the repo (2026-12-28), including `.git/index`, which then would not download ("Operation timed out"). The index was rebuilt from HEAD (`GIT_INDEX_FILE=.git/index.rebuilt git read-tree HEAD`, nothing was staged); the stuck file is kept as `.git/index.icloud-stuck`.

## EV direction (v2, 2026-12-29)
The owner: "Riddara makes focus on the painting and not on the actuall Electric Pick up, please improve this for a much
better car presentation also orientared to technology, and electric vehicles"; then "Yes, use the brand film full-frame
for Riddara" and "Make the finals". The v1 films and colour slide stay in the repo and at tag `approved/riddara-showcase-v1`.
- **Film 01** (742 frames): `prologue_rd.py ev1` (the site's RD6 brand film full-frame: light bar, profile, door,
  tailgate, hairpin, water; cut points from scene detection; shots with its on-screen figures 4.5 s / 1,030 kg / 6 kW,
  which differ from the site, and shots with people left out) → the specification sequence (`spec/spec.html`, captured
  by `spec/capture_spec.mjs`; first 10 frames skipped) → 01 Arrival (Cycles render 1-170) → 02 Features (331-440) → end card.
- **Film 02** (529 frames): `prologue_rd.py ev2` (charger, the RD6 cockpit from the brand film, plug, steering wheel)
  → 03 Services (render 1-170) → 04 Enquiry (331-440) → end card. The colour section (171-330) and the paint, mechanic
  and handshake clips are no longer used.
- **Spec sequence**: the site's own cut-out `cap/d-car-3.png` (sage, like the brand film), cleaned of faint alpha by
  a threshold-dilate mask; wheels cut out and rotated so it rolls; edge map for the scan; only the site's figures
  (4x4, 500+ km, 0-100 km/h 5.9 s, 1,000 kg, 1,865 mm, 1,900 mm, track 1,600/1,620 mm). Accent mint #8CFFD6.
- **Type** `type_ev.json`: faithful English of the site's Thai ('อนาคตของรถกระบะไฟฟ้า 4x4', 'เทคโนโลยีแบตเตอรี่ขั้นสูงและระบบชาร์จที่รวดเร็ว').
- **Compositor** `compose_ev.py` (segments + blade cuts in the brand green and RD6 ink). Previews `SCALE=1 SPEC=renders/rid/spec_prev`;
  finals `SCALE=2` (spec at 1600×1080) → `masters/rid/rid_ev_film0<n>_master.mp4`; web `media/rid-ev-film0<n>.*`.
- **Page**: slide 02 is now the RD6 specification, live (`assets/showcase/riddara/spec/`, a copy of `spec/spec.html` in
  live mode: fits the frame, plays on `riddara:play` from rd.js when the slide is 60% in view, rests at 7.8 s;
  reduced motion shows the rest frame).
- The case study page (`riddara-case-study.html`) still has the v1 title and Colour chapter; unchanged.
