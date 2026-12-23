# Waste Connections showcase — production notes

**Approved 2026-12-23** by the owner ("Approved, proceed to the next project"); tag `approved/waste-connections-showcase-v1`.

Status: creative proposal, animatic and interactive preview **waiting for the owner's visual approval** (2026-12-22).
Nothing is live. Branch `feature/waste-connections-showcase`. Preview page: `waste-connections-v1.html` (noindex).
No final Cycles render of the film until approved.

## Sources
- Figma `dFm78lmjcVJNrZDUSa24G3` "Waste Connections" (locked team, view only; the desktop Figma MCP refuses it with
  "Dev Mode access"). The owner approved one download: all 79 top-level Page 1 frames exported at 2x PNG through
  Figma Export in the browser pane. Copy kept outside the repo: `~/Projects/.weblis-prod/src/waste-connections/figma-2x/`
  (+ the 155 MB zip). Page 2 holds only an empty section.
- What the file is: a **desktop home page redesign** (MacBook Pro 14" frames 1512×982), prototype "Flow 1" with
  After delay 2500 ms → Smart animate (MB1 → MB2 the cart character pops up and says "Hi!" → MB3), long pages
  Test 01–8 (hero, find bar, home/commercial cards, account manager, contact, app band, footer, Commercial Service,
  municipal page), Component 2 (nav hover), Frame 6 (Commercial mega-menu), Component 6 (container row: closed +
  each container opened), banner municipal 1–5, FLOAT BUTTON CAN, Group 21 (logo mark).
- Case-study text and the 31 Behance boards on the live page (`assets/recovered/waste-*.webp`,
  `assets/recovered/case-study.js`): research, trends, competition, usability (WM 8 / Republic 7 / WC 5 steps),
  personas, UI kit (Roboto), components, character, mobile screens (each ~150 px wide: too small for close-ups).
- wasteconnections.com today is the company's own later redesign: brand context only, never shown as the owner's
  work or as a "before".
- Source typos are kept as designed (COMERCIAL, RESIDENTAL, SUATAINTABILITY, "Pay y Bill", "More then").

## Identity — "First light on the route"
- Collection starts before sunrise. The film runs from blue hour to first sun on a concrete sidewalk at the kerb.
- A space-grey laptop stands on the sidewalk; the camera rides low along the kerb like a truck on its route.
- Motion: UI is picked up, carried and set down with weight (no float); only the cart character bounces.
  The three container cards are set down along the kerb like bins on collection day. Gallery preset `precise`.
- Type: Roboto Light (the UI kit face), white over the sky, navy #0B2D4F at the end. Page theme: blue-hour navy
  with a dawn accent #F2B48C; brand blue #00568C and the Find green on the interactive slide.
- Distinct from Travelers (warm dark studio, orange, phone) and Mediary (white clinic daylight, calm).

## Film 01 — animatic 20 s, 25 fps, 800×540 (Eevee)
| Frames | Time | Shot |
|---|---|---|
| 1–80 | 0–3.2 s | Blue hour at the kerb, low push to the laptop; eyebrow + "Waste collection, made easier to understand." |
| 80–150 | 3.2–6 s | The find bar lifts off the screen toward camera; "The search starts on the first screen." |
| 150–226 | 6–9 s | Close on the bar: caret blinks, Find pressed; the bar goes back into its slot |
| 226–300 | 9–12 s | Close on the hero: the cart character pops up, "Hi!"; "A cart that says hello." |
| 300–404 | 12–16 s | Cut wide; the page scrolls to Commercial Service; "Commercial service, by container." |
| 404–460 | 16–18.4 s | The three container cards are picked up off the screen and set down along the kerb |
| 460–500 | 18.4–20 s | Pull back at sunrise; logo chip + closing line |

Scripts: `tools/showcase/waste/ui_w1.py` (screen sequences + lifted layers; `LW` 1600 preview / 3200 final) →
`anim_w1.py` (Blender; `FINAL=1 SPP=` Cycles 1600×1080; `SAVE_BLEND`, `NO_RENDER`) → `compose_w1.py` (word layers
from `common/type_layers.mjs` + `type_w1.json`, logo chip, grade; `SCALE=2` final) → `common/encode_web.py`.
Stills: `still_w.py frame` (Cycles style frames) and `still_w.py plate` (slide plate + screen quad).
Web screens: `prep_w.py` (hero states, mega-menu over the header, Commercial Service with each Component 6 variant).

## Preview gallery (`tools/showcase/projects/waste-connections/project.json`)
1. Film preview (animatic). 2. "The search starts on the first screen": the prototype's home page inside the rendered
laptop plate — Search, Hello (plays the 2.5 s prototype sequence), Menu, Containers (open each container card).
3. "Count the steps": the usability step counts and the six review findings, from the case study. 4–6. Cycles style
frames (search, hello, kerb). Next → Travelers.

## QA (2026-12-22)
Chrome 1920/1440/1280, WebKit 1440, reduced motion, Chrome + WebKit 390: all checks pass, no console errors,
screen mapped within 2 px of the plate hole. Desktop Chrome median 8.3 ms/frame (p95 9.2). Not tested: real Safari,
real phones, Firefox. Review folder: `~/Desktop/Waste Connections showcase review/`.

## Revision 2 (2026-12-22, after the owner's review)
Owner: use more of the Behance material, make the films Travelers quality, and make them read as a city
trash-collection service; asked to rebuild the mobile screens ("could you make it ?").
- **Footage:** six Pexels clips (Pexels License, record in `~/Projects/.weblis-prod/src/waste-connections/footage/LICENSES.md`,
  per-clip records in project.json). Branded trucks avoided; the front-loader door seal stays tiny and unreadable.
  Segments are cut by `tools/showcase/waste/foot_w.py` (25 fps, height 600×K).
- **Film 01 v2:** `compose_w1.py` with `FOOT=<dir>`: aerial truck at the carts under the title (1–90), front-loader
  lifting a dumpster under "Commercial service, by container." (300–352). 3D unchanged.
- **Film 02 "Start service in five steps"** (`ui_w2.py`, `anim_w2.py`, `compose_w2.py`, `type_w2.json`): Richmond at
  dusk → top-down cart lift, push through into a clear-morning kerb; blue/green/brown carts (`blender/cart3d.py`)
  roll in; a graphite phone tilts up and runs the rebuilt flow; three cards lift out; the trash lid opens at
  Update total; trash and recycling step forward at My Cart (yard waste stays: Quantity 0); Thank You; sunrise aerial.
- **Mobile screens:** rebuilt in HTML/CSS from waste-28/29/31 (`~/Projects/.weblis-prod/src/waste-connections/mobile-rebuild/screens.html`,
  rendered at 3x by `~/Projects/.weblis-qa/mobshot.mjs`). Copy and typos as designed. Comparison in the review folder.
  Nothing invented: no state that is not on a board.
- **New slides:** 03 research numbers, 05 personas (cards cropped from waste-18), 06 components (atoms → molecules →
  organisms → collection flow, waste-26..29), 07 mobile flow on a CSS phone (scrolls inside; wheel passes to the
  gallery at the screen's ends). No low-fidelity wireframes exist in the Behance project; slide 06 says so.
- **QA:** wctest.mjs all green (Chrome 1920/1440/1280, WebKit 1440, reduced motion, 390 Chrome/WebKit; Chrome median
  8.3 ms); wcslides.mjs: new slides' tabs, keys, count-up and phone steps work in Chrome/WebKit, no console errors.

## Final films (owner: "Approve, render both", 2026-12-22)
- Cycles Metal, 1600×1080, SPP 48, OIDN, via `common/render_frames.py`. Film 02 (frames 80–520) 36 min;
  Film 01 (1–500) 85 min plus restarts. Masters: `~/Projects/.weblis-prod/masters/waste/film0{1,2}-final.mp4` (CRF 14).
- **GPU faults:** image planes with dithered alpha + motion blur hang Metal (Film 02 card lifts 180–240, 330–339;
  Film 01 81–100). Rendered with `NOMB` there: `--nomb 330-380,400-460` (Film 02) and `--nomb 81-500` (Film 01, mostly
  under footage). Record for the rendering pipeline: plan `--nomb` for any range with lifted UI planes.
- Film 02 skyline: tilt-shift blur over the tower tops (company signs unreadable). The dawn clip is native 1080p,
  scaled ×1.11 for the 1200 px working height.
- Web: waste-film01 mp4 3.5 MB / webm 4.2 MB; waste-film02 mp4 4.3 MB / webm 5.3 MB. wctest + wcslides green, Chrome
  median 8.2 ms.

## Open
- Final render after approval (~2–3 h Cycles at 64 spp, plus composite).
- Year and exact role wording not verified (left as "UX/UI case study", no year).
- Not yet used: municipal page/banners, nav hover states, mobile screens (too small), research boards beyond step counts.
