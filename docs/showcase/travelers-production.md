# Travelers showcase: production document

Living document for the Travelers cinematic case study. Read this first in any new session.
Earlier audit and v1 storyboard: [travelers.md](travelers.md).

## Status (2026-12-21)

| Item | State |
|---|---|
| Version A: live Three.js hero (`travelers-showcase.html`) | Done, kept for comparison (commit 45bd7b8) |
| Deliverable A: 16 s product film | Done, waiting for approval |
| Deliverable B: hero graphic, Blender Cycles | Done, waiting for approval |
| Deliverable C: gallery preview (`travelers-preview.html`) | Done, waiting for approval |
| Slides 03–14 | Not started (approval boundary) |
| Branch | `feature/travelers-showcase`, local only. Not pushed, merged or deployed |

## Approval boundaries

- Stop after milestone 1 until the owner approves the look. Do not produce all 14 slides before that.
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

- Figma: `qP9dBXhTGhRxRPinppFBlf` node 6:258 (the Travelers file). The Figma desktop app answers for whichever file is the active tab, and every attempt returned a different file, so **no screen in this milestone came from Figma directly**.
- Fallback actually used: the owner's own exported screens already in the portfolio, `assets/recovered/App 1, 4, 14, 15, 22, 33.png` (780×1688, each with its own status bar and notch). These are the source for every UI pixel in the film and the still.
- To swap in higher-resolution screens: open the Travelers file as the active Figma tab, export the frames at 3x, and re-run `ui_anim.py`, `film_scene.py` and `graphic_b.py`.

## Asset inventory

| Asset | Source | Size | Used in |
|---|---|---|---|
| Feed (App 1) | assets/recovered/App 1.png | 780×1688 | Film 3–7.7 s and 11–11.5 s, still screen |
| Story (App 4) | assets/recovered/App 4.png | 780×1688 | Film 7.7–11 s |
| Map, Miami (App 14) | assets/recovered/App 14.png | 780×1688 | Film 11.5–14 s |
| Place page (App 15) | assets/recovered/App 15.png | 780×1688 | Film 13.3–16 s |
| Stories row | cut from App 1 | 796×310 | Still, floating card |
| Place card | cut from App 15 | 784×144 | Still, floating card |
| Traveller post | cut from App 15 | 564×1030 | Still, floating card |
| Logo | assets/showcase/travelers/logo.webp | 228×78 | Film title and end card (shown at 2x, slightly soft) |

Tap rings in the film are drawn on top; they are not part of the app.

## Footage and licences

| Asset | Source | Licence | Status |
|---|---|---|---|
| "Sunset over the coast of Florida" (24550), 720p | mixkit.co | Mixkit Restricted License | **Confirm before publishing.** Page says free for commercial and non-commercial projects; the full terms could not be opened from here |
| "Clouds over a beach in Miami" (24555), 720p | mixkit.co | Mixkit Restricted License | Same as above |
| Earth day, night and cloud textures | Solar System Scope (already in `assets/env/earth`) | CC BY 4.0 | Credit required; shown under the film in the preview |
| Outfit font (film titles) | Google Fonts | SIL OFL | OK |

Mixkit only allowed 720p downloads (1080p and 4K returned 403). Pexels and Pixabay refused automated downloads. The footage is blurred slightly and graded so the upscale doesn't show.
No reference footage or artwork from tarasmd.com is used in any output; it was downloaded only for analysis to the session scratchpad.

## Installed software (Mac: M2 Pro, 19-core GPU, 16 GB, macOS 14.5)

| Tool | How | Notes |
|---|---|---|
| Blender 5.3.0 | `brew install --cask blender` | Background rendering and Python API tested. Cycles on Metal GPU works |
| FFmpeg 7.1 (static) | `imageio-ffmpeg` in `~/Projects/.weblis-prod/venv`, linked at `~/Projects/.weblis-prod/bin/ffmpeg` | libx264, VideoToolbox H.264/HEVC/ProRes, VP9, AV1, WebP. No ffprobe (use `ffmpeg -i`) |
| Pillow | same venv | Replaces ImageMagick for compositing and contact sheets |
| ImageMagick | not installed | Homebrew 7 treats macOS 14 as Tier 3 with no bottles; it would compile 21 formulae from source. Pillow covers the need |
| Homebrew FFmpeg | not installed | Same reason |

Environment tests run: Blender Python, 3D scene with lights and materials, animated render, transparent PNG, FFmpeg encode from frames, playback decode, VideoToolbox encode, browser playback (Chrome and WebKit).

## Pipeline (all scripts in `tools/showcase/`)

1. `travelers/ui_anim.py`: builds the animated phone screen (390 PNG frames) from the original screens: feed, story opening from its thumbnail, map, place page push.
2. `travelers/film_scene.py`: Blender (Eevee), two passes: `phone` (titanium phone with the UI sequence on its display, transparent) and `earth`. About 0.6 s per 1600×1080 frame on the M2 Pro (146 frames in 88 s).
3. `travelers/compose.py`: layers background, Earth, footage, phone, shadow, titles and vignette, and pipes to FFmpeg. 480 frames in 49 s.
4. `travelers/graphic_b.py`: Version B still, Cycles on Metal, 3640×2048 at 160 samples in 68 s.
5. `blender/phone.py`: shared phone model (rounded titanium body, glass, display, side buttons), cards, pins and light helpers.

Masters (not in the repo): `~/Projects/.weblis-prod/masters/travelers/` (film master H.264 CRF 12, 20 MB; still PNG 8 MB; .blend).
Web delivery (in the repo): `assets/showcase/travelers/media/`

| File | Size |
|---|---|
| travelers-film.webm (VP9) | 2.1 MB |
| travelers-film.mp4 (H.264, faststart) | 4.1 MB |
| travelers-film-poster.jpg | 127 KB |
| travelers-b-1820.webp | 99 KB |
| travelers-b-3640.webp | 194 KB |

## Film (Deliverable A), 16 s, 1600×1080, 30 fps, silent

| Time | Shot |
|---|---|
| 0–3 s | Travelers logo wipes in on a warm dark studio |
| 3–7 s | Earth from orbit (North America in view), the phone rises with the feed. "Discover the world / through the people who explore it." |
| 6.5–7 s | Camera dives through the atmosphere into Florida coast footage at dusk |
| 7–11 s | A story opens from its thumbnail. "Stories / Follow their stories" |
| 11–14 s | Map of Miami, a pin is tapped. "Explore the map / Find places" |
| 13–16 s | Place page slides in; logo end card |

## Gallery (Deliverable C)

- `travelers-preview.html` + `assets/showcase/gallery.js` + `gallery.css` (on top of Version A's `showcase.css`).
- Desktop: horizontal track; wheel, trackpad, arrow keys, Page Up/Down, Home/End, touch drag. Eased, no inertia past the stop point.
- Phones (under 900 px): normal vertical scroll.
- Video: sources load only when near; plays muted and inline while at least half is on screen; pauses otherwise; Play/Pause button; poster.
- Reduced motion: no autoplay and no entrance motion; the Play button still works.

## Measurements (all real, local server, 2026-12-21)

- Chrome 1440×900, scrolling the whole gallery forwards and back with the film playing: 1,443 frames, median 8.3 ms, p95 9.2 ms, 0 frames over 33 ms, JS heap about 1 MB.
- First load downloads about 2.3 MB in total (page 18 KB, poster 127 KB, still 99 KB, film WebM 2.1 MB).
- Nine viewports (2560×1440 to 375×812) in Chrome and in WebKit (Playwright's Safari engine): film plays, still loads, no sideways overflow, no console errors. On desktop the film pauses once scrolled away.

## Proposed 14-slide storyboard (after approval)

| # | Type | Slide | Source |
|---|---|---|---|
| 01 | Video | Product film | Done |
| 02 | Graphic | Hero: feed with floating stories, place card, post | Done |
| 03 | Video | Discover places: footage behind the phone, place page scroll | App 15, 22 |
| 04 | Full-height graphic | Three phones: feed, map, place page | App 1, 14, 15 |
| 05 | Video | Map: pins drop, place card opens | App 14, 15 |
| 06 | Graphic | Design system: colours, type, components | Needs Figma access |
| 07 | Video | Community feed scroll and stories | App 1, 4, 33 |
| 08 | Graphic | Destination detail with matching location light | App 15 |
| 09 | Video | Interaction detail: create a post | App 22, 33 (to verify) |
| 10 | Full-height graphic | Exploded place page | App 15 |
| 11 | Video | 3D pins, globe, camera icons loop | New 3D objects |
| 12 | Graphic | User journey: map to place to post | App 14, 15, 22 |
| 13 | Graphic | UI close-up | Needs 3x Figma exports |
| 14 | Graphic | Closing product shot and return to the field | Existing screens |

Estimate for slides 03–14: about 3 rendering sessions of the size of this milestone. Render time itself is small (minutes per slide); most of the time is art direction and review.

## Known limitations

- No direct Figma export (see Source material). Screens are 780 px wide; fine at gallery size, but they limit extreme close-ups.
- Footage is 720p, upscaled to 1600 px with a slight blur.
- The logo is only 228×78; it is a little soft at the film's title size.
- Earth: the dive is toward North America, not pinned exactly to Florida.
- Safari was tested with Playwright's WebKit engine only, not Safari on a real Mac or iPhone.
- Compared with the volapp reference, Version B leaves more empty space and uses a smaller phone in frame; slide 04 should try a tighter, larger crop.

## Review package

`~/Desktop/Travelers showcase review/Milestone 1/`: film (web and master), Version B PNG, A vs B, reference comparisons, desktop and phone screenshots.
