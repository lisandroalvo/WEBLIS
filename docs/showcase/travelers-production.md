# Travelers showcase: production document

Living document for the Travelers cinematic case study. Read this first in any new session.
Earlier audit and v1 storyboard: [travelers.md](travelers.md).

## Version 3 (2026-12-21, motion review) — read this first

Brief: "Travelers — premium cinematic product experience, version 3.0". Versions A, B and C are unchanged; V3 adds
files only. Nothing pushed, merged or deployed. **Stop point: waiting for the owner's visual approval.**

| Deliverable | Where | State |
|---|---|---|
| Motion analysis of the six reference videos | [travelers-motion-analysis.md](travelers-motion-analysis.md) | Done |
| Asset inventory (98 files, flows, used/unused) | [travelers-asset-inventory.md](travelers-asset-inventory.md) | Done |
| Three style frames: A studio, B Miami footage, C 3D graphics | `tools/showcase/travelers/style_v3.py`, `style_prep_v3.py`, `style_comp_v3.py` | Done, Cycles 64 spp, 10–15 s each |
| Video 02 "From inspiration to discovery" animatic, 20 s, 800×540, 25 fps | `ui_anim_v3.py` → `anim_v3.py` (Eevee) → `compose_v3.py`; web copies `assets/showcase/travelers/media/travelers-v3-animatic.*` | Done, preview quality only |
| Three-slide gallery (film C, Slide 02, animatic) | `travelers-v3.html`, `assets/showcase/gallery3.js`, `gallery3.css` | Done, tested |
| 3D graphics from the app's own shapes | `tools/showcase/blender/graphics3d.py` (pin from App 14, globe from the app icon) | Animatic quality |
| Video 02 final render | see "Video 02 final" | **Done** |
| Video 04 "Share a moment" animatic, 22 s, 800×540, 25 fps (App 16–35, Patagonia) | [travelers-video04-storyboard.md](travelers-video04-storyboard.md); `ui_anim_v4.py` → `anim_v4.py` → `compose_v4.py` | Animatic approved 2026-12-21; **final rendered 2026-12-22**, awaiting review |
| Other videos, remaining slides | — | **Not started** (approval boundary) |

### Video 02 final (approved 2026-12-21, rendered)
- The owner approved the V3 motion and look ("Approve, render it").
- **Render:** `FINAL=1 Blender -b -P anim_v3.py -- <ui@780px> <out> 1 500`. Cycles, Metal GPU, 48 spp adaptive + OIDN, 1600×1080, 25 fps, motion blur. 500 frames took about 58 min (≈ 7 s/frame).
- **Screens:** `UIW=780 ui_anim_v3.py` renders them at native export width.
- **Composite:** `SCALE=2 compose_v3.py`, with Miami footage taken from the 2560×1440 source at native height.
- **Pin material:** deepened to linear (.46, .068, .003) with roughness .5, so lit faces read orange, not yellow.
- **Master:** `~/Projects/.weblis-prod/masters/travelers/v3/video02-final-1600x1080.mp4` (crf 12, 151 MB, not in the repo).
- **Web:** `assets/showcase/travelers/media/travelers-video02.webm` (6.1 MB), `.mp4` (crf 27, 4.4 MB), `-poster.jpg`. Slide 03 of `travelers-v3.html` now plays the final; the animatic files are kept for comparison.
- **Tests after the swap:** same Playwright suite, all green. Chrome 1920/1440/1280, WebKit 1440, reduced motion, Chrome and WebKit 390. No console errors. The in-app browser decodes it at 1600×1080 and it plays at rest.
- **Next, still needs approval:** Videos 01, 03, 04 ("Share a moment", posting flow), 05, 06, the remaining slides, and integration into the live portfolio.

### Gallery v3 (CaseStudyGallery, reusable)
- ScrollController: wheel → horizontal, trackpad X, keys, touch drag. Exponential smoothing at 12/s, frame-rate independent. Wheel clamped to 160 px per event.
- MediaGL: one shared WebGL canvas draws all video slides as 24×24 subdivided planes at their DOM positions. Smoothed scroll velocity bows the planes; it decays to exactly 0 at rest. Rounded corners come from a shader SDF and cover-fit happens in the shader. The DOM `<video>` stays as the texture source and keeps the buttons and labels.
- SceneTransition: about 1 s entrance (scale .6→1 and opacity, quartic ease-out) when a slide comes into view. It resets once the slide is fully off screen, so reverse scrolling replays it.
- The interactive Slide 02 can't be drawn by WebGL, so it gets the same velocity response as a CSS skew (≤ 2.2°, 0 at rest).
- Video: loads when near and plays muted inline while ≥ 50% visible. It keeps playing when the track stops and pauses (keeping its time) when it leaves. On phones only the most visible video plays. Play/pause and replay buttons.
- Breakpoint 900 px (not the reference's 768): the existing portfolio and Slide 02 already switch at 900. Below it: native vertical scroll, DOM video, no WebGL.
- Reduced motion: no WebGL, no entrance motion, no autoplay, instant movement.

### V3 measurements (real, local server, Playwright)
| Test | Result |
|---|---|
| Chrome 1920×1080, 1440×900, 1280×800 | WebGL on. Slow scroll velocity ≈ 12 px/s, fast flick ≈ 2200–2400 px/s, **0 at rest**. Film keeps playing at rest, pauses when left, resumes on return. Slide 02 tabs, arrow keys, map pin, keyboard paging and replay all work. Frames: median 8.3 ms, p95 10.1–10.3 ms, 1–3 frames > 33 ms in ~3300. JS heap 2.4–2.7 MB. No console errors |
| WebKit 1440×900 (Playwright, headless) | Same functional results, WebGL on. Frames median 17 ms (headless WebKit paces at ~60 Hz) |
| Chrome 1440×900, reduced motion | WebGL off, no autoplay, every control works |
| Chrome / WebKit 390×844 (emulated touch phone) | No sideways overflow. The most visible video plays, the other pauses. Slide 02 taps work |
| Not tested | Real Safari on the Mac for V3 (only Version C was checked there), real iPhone/Android, Firefox, 2560×1440 |

Media sizes: animatic WebM 3.4 MB, MP4 1.7 MB, poster 98 KB. Film C WebM 3.0 MB, MP4 5.6 MB. Videos load only near the viewport.
Render cost: animatic Eevee ≈ 0.3 s/frame at 800×540 (500 frames ≈ 2.5 min). UI frames 15 s. Composite 15 s.

### Estimated final production (after approval)
| Item | Estimate on this Mac |
|---|---|
| Video 02 final, 1600×1080, Cycles 40 spp (phone pass measured at 7.7 s/frame in film C) | 500 frames ≈ 65 min + graphics/compositing ≈ 75 min |
| Six videos, about 120 s in total | ≈ 3000 frames ≈ 6.5–7 h of Cycles (Eevee finals instead: ≈ 1–1.5 h) |
| Static graphics (8), 3200 px, Cycles 256 spp | ≈ 2–4 min each |

### Honest assessment against the reference
- **Closer than C:**
  - The phone is larger in frame, enters with the edge-on spin and moves with the camera.
  - The UI animates inside it, including a real scroll, a story expansion and the search.
  - The environment changes only when the app names Miami.
  - The gallery has its own motion.
- **Still behind the reference:**
  1. The animatic is Eevee at 800×540, so the materials, reflections and the 3D pins look flatter than a final render. The pins' lit faces read yellow-orange, which matches the app's pins but is brighter than the logo orange.
  2. Only one footage clip, Miami. The reference cuts between three or four locations.
  3. The type is set in Outfit, the portfolio's font. The app's own typeface was not identified.
  4. The 3D graphics (pin, globe) are simple builds and would need modelling polish for final renders.
- **Still missing:** wireframes, research and the original logo vector, so storyboard slides 03–07 can't be built honestly.

### Revised storyboard (V3, adapted to the material)
1. Cinematic introduction (film C).
2. Interactive product discovery (Slide 02, done).
3. **Video 02 Destination discovery** (animatic done).
4. Product overview and verified role (text only, from the portfolio).
5. *Problem, research, flows, wireframes, wireframe comparison:* **blocked**, as no source exists. Only possible if the owner supplies the material.
6. Design system: the 14 components plus the type and colour taken from screens.
7. **Video 04 "Share a moment"**: the unused posting flow (App 16–35), with matched Patagonia footage if properly licensed footage is found.
8. Video 03 map exploration (App 7–15, 24–31).
9. Premium destination detail graphic (style frame C direction).
10. Video 05 brand loop: app icons (Intro 2/4) and three phones.
11. Video 06 3D icons from the app (pin, heart, bookmark, comment, globe).
12. Travelers Agents (HOME 1–40), if the owner wants it shown.
13. Closing composition.

## Status (2026-12-21, Milestone 1 revision)

| Item | State |
|---|---|
| Version A: live Three.js hero (`travelers-showcase.html`) | Kept for comparison (commit 45bd7b8) |
| Version B: milestone 1 film, still and gallery (`travelers-preview.html`) | **Not approved** by the owner (logo soft, phone artificial, brown background, yellow pins, repeated stories row, Mixkit licence). Kept for comparison |
| Version C: revised milestone (`travelers-c.html`) | Done, waiting for visual approval |
| Version C Slide 02: interactive product discovery | Done: Discover, Stories, Places, Map with the real screens |
| Version C film (20 s) | See "Film, Version C" |
| Logo | **Proposal only**: traced vector from the largest raster. Needs the owner's approval or the original vector |
| Slides 03 onwards | Not started (approval boundary) |
| Branch | `feature/travelers-showcase`, local only. Not pushed, merged or deployed |

## Approval boundaries

- Stop after the revised milestone (Version C) until the owner approves the look. Do not produce the remaining slides before that.
- Preserve Versions A, B and C side by side for comparison.
- Do not push, merge, deploy or touch `release/immersive-portfolio`, `main` or `backup/original-portfolio`.
- Do not work on other portfolio projects.
- Do not redraw, invent or alter any app screen, logo or text. Only the owner's own screens are used.
- No new music or sound. The film is silent, and the page never plays audio.

## Approved decisions

- Concept: "Discover the world through the people who explore it."
- Palette taken from the app: Travelers orange `#F8A800` (logo and buttons), pin orange-red, warm dusk light, near-black studio.
- Production mix: Blender for devices and stills, Python (PIL) for UI animation and compositing, FFmpeg for encoding. The website only plays the finished media; no new runtime libraries.
- Remotion was evaluated and not adopted. Its licence is free for individuals and companies of up to 3 people, but it adds a large browser rendering toolchain that Blender, PIL and FFmpeg already cover.

## Source material

- **Travelers.zip** in `~/Downloads` (46.9 MB, 98 files): the owner's export of the Travelers Figma file. Every Version C screen and cut-out comes from it. Contact sheet with every file grouped and tagged: review package item 10.
  - App 1–36 (780×1688): the Travelers social app: feed, stories (2–6), world map and search for "Miami" (7–12), Miami map (13), map with places (14), place page (15), upload and post with a location (16–31), loading (32), feed with the new post (33–35).
  - HOME 1–9: splash screens. HOME 10–40: **Travelers Agents**, a hotel booking tool for agents (search, dates, guests, results, chat with clients, payment link, voucher). Not used anywhere yet.
  - Intro 1–4: iOS notification and App Clip. Components 1–75: icons, pins, progress, checkbox.
  - Frame 3 (244×100): the wordmark, the largest logo file. Frame / Frame-1: the globe mark.
- **Not found anywhere** (export, repository and its history, `~/Documents/Codex/…/repository`, Spotlight): wireframes, research, personas, user flows, information architecture, usability notes, and the five SVGs the old HTML referenced (`traveliso.svg`, `travelersbaner.svg`, `travelersimg1.svg`, `traveler2.svg`, `travel-suduy.svg`). The `Frame 8948606.svg` in the old repository is a vector, but it is a blue personal mark, not Travelers.
- **Figma access** (checked 2026-12-21):
  - Requested: file `qP9dBXhTGhRxRPinppFBlf` ("Travelers"), node `6:258`.
  - The Figma desktop MCP only reads the document that is the active tab in the Figma app. `get_metadata` for `6:258` returned "No node could be found for the provided nodeId: 6:258 … the document containing the node is the active tab". With no node it returned the current selection, which belongs to an unrelated payroll file (not inspected further).
  - Missing: the remote Figma MCP server (`plugin:figma:figma`), which can read a file by its key, needs to be authorised with `/mcp`. Until then, the export zip is the source.
- Version A/B used `assets/recovered/App 1, 4, 14, 15, 22, 33.png`; these are identical exports of the same frames.

## Asset inventory (Version C, `assets/showcase/travelers/c/`, made by `tools/showcase/travelers/prep_c.py`)

| Asset | From the export | Size | Used in |
|---|---|---|---|
| app-1 feed | App 1 | 780×1688 | Slide 02 Discover, Stories; film 3–7.7 s, 12–12.7 s |
| app-2…6 stories | App 2–6 | 780×1688 | Slide 02 Stories (cycle and tap); film uses 4 and 5 |
| app-7 world map, app-8/10/12 search typing "Miami" | App 7, 8, 10, 12 | 780×1688 | Slide 02 Map; film 12.7–15.7 s |
| app-13 Miami map, app-14 map with places | App 13, 14 | 780×1688 | Slide 02 Map; film 15.7–17 s |
| app-15 place page | App 15 | 780×1688 | Slide 02 Places; film 17–20 s |
| pin-0…7 | lifted from App 14 with a colour mask (only pixels that differ from App 13) | 86×114 each | Pins that drop onto App 13 and end pixel-identical to App 14 |
| cut-post, cut-stories, cut-place, cut-placepost | crops of App 1 and App 15 | see cuts.json | Lifted components in Slide 02 |
| body.webp, refl.webp, pose.json | Blender (`slide_render.py`), phone v2 | 2000×2400 | Slide 02 phone body, glass reflections, display pose |
| logo-proposal.svg | traced from Frame 3 (`trace_logo.py`) | vector | Page header, film title and end card. **Proposal** |

Tap rings are drawn on top; they are not part of the app. No app pixel is redrawn or generated.

### Version A/B assets (kept)

| Asset | Source | Size | Used in |
|---|---|---|---|
| Feed, story, map, place page | assets/recovered/App 1, 4, 14, 15 | 780×1688 | Version B film and still |
| Logo | assets/showcase/travelers/logo.webp | 228×78 | Version B (soft at title size) |

## Logo

- The largest logo source is the raster `Frame 3.png` (244×100, about 228×78 of artwork). No vector exists in any reachable source (see Source material).
- Version C uses a **reconstruction proposal**: `trace_logo.py` traces the raster's alpha at 10× with potrace (`potracer`), one path in the logo's own orange `#FFA800`, and resvg renders it at whatever size it is shown. It is sharp at 4K width (review item 1). Corners are slightly rounder than the original.
- It is not generated by AI and not an upscale. It still needs the owner's approval, or the original vector from the owner, before any public use.

## Footage and licences

| Asset | Source | Creator | Licence | Download | Status |
|---|---|---|---|---|---|
| "Aerial sunset view of Miami Beach skyline", Pexels 34587813, https://www.pexels.com/video/aerial-sunset-view-of-miami-beach-skyline-34587813/ | `https://videos.pexels.com/video-files/34587813/14656890_2560_1440_30fps.mp4` | Gene Telepov | Pexels License (free to use and modify, attribution not required; no selling unaltered copies) | 2560×1440, 29.97 fps, 14.1 s (native 3840×2160) | **Used** in the Version C film, downscaled to 1920×1080 and cropped to 1600×1080 |
| "Breathtaking aerial view of Miami Beach skyline", Pexels 38025867, https://www.pexels.com/video/breathtaking-aerial-view-of-miami-beach-skyline-38025867/ | `https://videos.pexels.com/video-files/38025867/16140025_2560_1440_30fps.mp4` | Adolax X (@adolaxfly) | Pexels License | 2560×1440, 29.97 fps, 16.3 s (native 3840×2160) | Downloaded, kept for later slides (daytime) |
| Mixkit 24550 and 24555 (720p) | mixkit.co | | Mixkit **Restricted** License: personal, non-commercial only | 1280×720 | **Removed from Version C.** Still inside Version B's film; Version B must not be published |
| Earth day, night and cloud textures | Solar System Scope (`assets/env/earth`) | | CC BY 4.0 | | Credit shown under the film |
| Studio HDRI (`studio.exr`, bundled with Blender) | Poly Haven, Greg Zaal | | CC0 | | Reflections on the phone |
| Outfit font | Google Fonts | | SIL OFL | | OK |

Pexels licence checked on pexels.com/license on 2026-12-21. Footage is not upscaled: 2560×1440 is downscaled to the film's 1600×1080 frame.
No reference footage or artwork from tarasmd.com is used in any output.

## Installed software (Mac: M2 Pro, 19-core GPU, 16 GB, macOS 14.5)

| Tool | How | Notes |
|---|---|---|
| Blender 5.3.0 | `brew install --cask blender` | Background rendering and Python API tested. Cycles on Metal GPU works |
| FFmpeg 7.1 (static) | `imageio-ffmpeg` in `~/Projects/.weblis-prod/venv`, linked at `~/Projects/.weblis-prod/bin/ffmpeg` | libx264, VideoToolbox H.264/HEVC/ProRes, VP9, AV1, WebP. No ffprobe (use `ffmpeg -i`) |
| Pillow, numpy, scipy | same venv | Replace ImageMagick for compositing, cut-outs and contact sheets |
| potracer, resvg-py | same venv (pip) | Logo tracing and vector rendering |
| ImageMagick | not installed | Homebrew 7 treats macOS 14 as Tier 3 with no bottles; it would compile 21 formulae from source. Pillow covers the need |
| Homebrew FFmpeg | not installed | Same reason |

Environment tests run: Blender Python, 3D scene with lights and materials, animated render, transparent PNG, FFmpeg encode from frames, playback decode, VideoToolbox encode, browser playback (Chrome and WebKit).

## Pipeline (all scripts in `tools/showcase/`)

Version C:
1. `travelers/prep_c.py <zip_src> assets/showcase/travelers/c`: web screens, cut-outs and pins from the export (`cuts.json` records every crop box).
2. `blender/phone2.py`: phone v2: flat titanium band with micro bevels (Bevel + WeightedNormal), separate front glass with coat, display, antenna lines, rounded buttons. `studio()` is a product-photography rig: a large soft key and fill that light but do not reflect, soft-gradient strip and sweep cards that only reflect, a faint warm rim. `studio_hdri()` puts the CC0 studio HDRI in glossy rays only, so the background stays the page's own.
3. `travelers/phone_test.py`: v1 vs v2 close-up test renders (review item 2).
4. `travelers/slide_render.py`: Slide 02 passes, Cycles on Metal: `body.png` (display as a holdout: a transparent hole with exact anti-aliased corners), `full.png` (black display: the glass reflections) and `pose.json` (the display's pose for the same camera). 2000×2400 at 128 samples.
5. `travelers/ui_anim_c.py`: the film's animated screen (510 frames) from the export, including the real "Miami" search and the pins dropping onto App 13.
6. `travelers/film_scene_c.py`: film passes. `phone` in Cycles with phone v2 (40 samples, denoised, about 7.7 s a frame at 1600×1080); `earth` in Eevee. Florida's spot on the globe is read from the sphere's own UVs and turned to face the camera before the dive.
7. `travelers/compose_c.py`: composite and encode; the logo SVG is rasterised at the exact size shown each frame.
8. `travelers/trace_logo.py`, `travelers/contact_sheet.py`.

Version B scripts (`ui_anim.py`, `film_scene.py`, `compose.py`, `graphic_b.py`, `blender/phone.py`) are unchanged.

Masters (not in the repo): `~/Projects/.weblis-prod/masters/travelers/`. Web delivery: `assets/showcase/travelers/media/` and `assets/showcase/travelers/c/`.

## Slide 02, Version C: interactive product discovery

Page: `travelers-c.html` (`#discovery` opens it directly). Code: `assets/showcase/c/slide02.js` and `slide02.css`.

- Left: "02 / Discovery", headline, short paragraph, four feature tabs (Discover, Stories, Places, Map) with an active line and dot, a description for the selected feature and a progress bar.
- Right: the Blender-rendered phone. The real screens sit behind its see-through display, mapped onto the display's four corners as the render's camera sees them: an exact plane-to-plane projective transform computed in JS from `pose.json` (no CSS `perspective`, so every engine draws the same thing). Glass reflections are a separate transparent layer on top.
- Lifted components are the same pixels as the screen below, raised along the screen's real normal and re-projected every frame, with a shadow on the glass and an empty slot where they came from.

| Feature | What happens (all real screens) |
|---|---|
| Discover | Feed (App 1); the first post lifts off the screen |
| Stories | The stories row lifts, Kitty El.'s thumbnail is tapped and her story expands from it; stories advance every 2.8 s or on a click/tap on the phone |
| Places | The place page (App 15) pushes in; its header and first post lift |
| Map | World map → search field and keyboard → "Miami" typed → suggestions → Miami map; the eight places drop in as pins; one pin pulses and opens the place page. The other pins have no screens, so they are not clickable |

- Each feature also moves the light behind the phone and the framing slightly.
- Keyboard: Tab to the tabs, arrow keys / Home / End to switch; the selected tab is the only tab stop; the pin and the story area are focusable buttons when active. Touch works on every control.
- The wheel and trackpad still move the gallery over this slide; nothing is trapped. The feature sequence pauses when the slide is off screen and restarts when it returns.
- Reduced motion: no transitions or auto-advance; every control still works.
- Phones (under 900 px): text and pill tabs above the phone, normal vertical scroll.

## Film, Version C: 20 s, 1600×1080, 30 fps, silent

| Time | Shot |
|---|---|
| 0–3 s | Traced vector logo wipes in on a near-black studio |
| 3–6.5 s | The portfolio Earth turns Florida towards the camera; the phone rises with the feed. "Discover the world / through the people who explore it." |
| 6.1–7 s | The camera dives towards South Florida into Miami Beach at dusk (one continuous Pexels clip from here to the end) |
| 7.4–12.3 s | Kitty El.'s story opens from its thumbnail, advances to the next moment, closes back into the feed. "Stories / Follow their stories" |
| 12.7–17 s | Map tab → world map → search "Miami" → suggestion → Miami map → the places drop in as pins. "Map / Search a city" |
| 17–20 s | A pin opens the place page. "Places / Open a place"; logo end card |

The Earth shot shows Florida turning to face the camera (checked on the rendered frame: the dive starts over South Florida and the Bahamas). It does not show a continuous zoom from orbit to Miami Beach: the dive cuts to aerial footage of Miami Beach, which matches the "Miami" search on the phone.

| File | Size |
|---|---|
| Master, H.264 CRF 12 (`~/Projects/.weblis-prod/masters/travelers/travelers-film-c-master.mp4`, not in the repo) | 27.8 MB |
| `assets/showcase/travelers/media/travelers-film-c.webm` (VP9) | 3.0 MB |
| `assets/showcase/travelers/media/travelers-film-c.mp4` (H.264, faststart) | 5.6 MB |
| `assets/showcase/travelers/media/travelers-film-c-poster.jpg` | 141 KB |

Render: phone pass 510 frames in Cycles (Metal), about 55 minutes; Earth pass 125 frames in Eevee; composite and encode 53 s.
Checked: one frame per second over the whole film, the end card, and the logo at title size. Plays in Chrome and WebKit on the page with no console errors.

## Version B (kept for comparison)

- 16 s film (`travelers-film.*`), Blender Eevee phone v1, Mixkit 720p footage (non-commercial licence), raster logo.
- Still graphic `travelers-b-*.webp`, gallery `travelers-preview.html`.

## Measurements (all real, local server, 2026-12-21)

- Version B gallery, Chrome 1440×900: 1,443 frames, median 8.3 ms, p95 9.2 ms, 0 over 33 ms.
- Version C Slide 02, Chrome 1440×900, while recording video and stepping through every feature and the pin (about 30 s): 3,556 frames, median 8.3 ms, p95 9.3 ms, 11 frames over 33 ms and 2 over 50 ms (all during screen changes while recording), JS heap 2.9 MB.
- Slide 02 assets: screens 13 × about 60–200 KB (WebP), body 77 KB, reflections 16 KB, cut-outs and pins about 300 KB; the whole `c/` folder is 2.2 MB.
- Slide 02 controls tested in Chrome at 1920×1080, 1440×900, 1024×768, 768×1024 (touch) and 390×844 (touch, mobile); WebKit (Playwright) at 1440×900 and 390×844; Chrome with reduced motion. Every tab, the story tap, the map pin and the arrow keys work; no sideways overflow; no console errors.
- Headless WebKit (Playwright) paints the projected screen offset from where it reports it, even though the element's geometry matches Chrome exactly. **Real Safari** on this Mac (narrow window, Map selected) draws the screen exactly on the display; checked by screenshot.

## UX-focused storyboard (proposal, adapted to the material that exists)

| # | Section | Type | Source | State |
|---|---|---|---|---|
| 01 | Cinematic introduction | Film | App 1, 4, 5, 7–15, Pexels, Earth | Version C film |
| 02 | Interactive product discovery | Interactive | App 1–15 | Version C Slide 02 |
| 03 | The problem and design challenge | Short text + one image | **Needs the owner's words**: no brief or problem statement exists in the material | Missing |
| 04 | Research and user insights | Text + images | **Missing**: no research, interviews or personas exist | Missing, leave out unless provided |
| 05 | Information architecture and user flows | Diagram | Can be drawn from the real flows in the export (feed → stories, map → search → place, upload → post with location), labelled as a reconstruction from the final screens; **original IA/flows missing** | Possible, needs the owner's OK |
| 06 | Original wireframes | Gallery | **Missing**: none found | Leave out unless provided |
| 07 | Wireframe vs final design (drag divider) | Interactive | Needs matching wireframe/final pairs; would not be generated from the final UI | Blocked on 06 |
| 08 | Interactive design system | Interactive | Components 1–75, colours and type from the screens, wordmark | Possible (vector logo pending) |
| 09 | Posting a moment | Film | App 16–31: pick a video, select the location on the map (Patagonia), confirm, loading, the new post in the feed (33–35) | Possible, not yet in the portfolio |
| 10 | Stories experience | Interactive or film | App 2–6, 36 | Partly in Slide 02 |
| 11 | Map exploration | Film | App 7–15 | Partly in film and Slide 02 |
| 12 | Travelers Agents: booking for agents | Film + graphic | HOME 10–40: hotel search, dates, guests, results, client chat, payment link, voucher | Possible, unused so far |
| 13 | Onboarding and App Clip | Graphic | Intro 1–4, HOME 1–9 | Possible |
| 14 | Interface craftsmanship | Close-up graphic | Screens at 780 px; sharper close-ups need 3x exports | Possible at current size |
| 15 | Closing product film | Film | Existing screens | Possible |
| 16 | Learnings and verified outcomes | Text | **Needs the owner's words**; no outcomes or metrics exist | Missing |

Missing material to request: wireframes, research or test notes, the project brief, the original logo vector, and Figma access (remote MCP authorisation or 3x exports).

## Known limitations

- Logo is a traced proposal, not the original vector.
- Screens are 780 px wide (2x of 390 pt). Sharp in Slide 02 and the film; extreme close-ups need 3x exports.
- Only one dusk Miami Beach clip is used in the film; it is a single location, so the film does not claim other destinations.
- The phone body in Slide 02 is a still render: the phone itself does not rotate; the interface, lifted parts, light and framing move.
- Real Safari was checked once in a narrow window only (read-only screenshot); full Safari interaction testing used Playwright's WebKit.

## Review package

- Version B: `~/Desktop/Travelers showcase review/Milestone 1/`.
- Version C: `~/Desktop/Travelers showcase review/Milestone 1 revision (Version C)/`.

## Video 04 "Share a moment" (requested 2026-12-21)

- Storyboard, screens used/skipped, motion comparison, footage licence and render notes: [travelers-video04-storyboard.md](travelers-video04-storyboard.md).
- Footage: Agustin Devani, "Drone Video of the Nahuel Huapi Lake and the Andes Mountains", Pexels 13705250, Pexels License, 2560×1440.
- Cycles/Metal on this Mac faults (GPU page fault) when motion blur meets the lifted 3D cards; render those frames with `NOMB=1`. Cards are hidden with keyed visibility, never scale 0.
- Video 02, its media and the gallery were not changed.
- Boundary: stop for the owner's approval of the animatic; no full Cycles render, no publishing.
