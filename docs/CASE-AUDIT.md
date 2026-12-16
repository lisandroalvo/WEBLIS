# Case study and experience audit — preview, December 2026

Checkpoint before this work: tag `checkpoint/pre-case-audit` (= production `86c90a1`).
Method: headed Chromium (Playwright), desktop 1440×900 @2x and mobile 390×844 @3x emulation, every page scrolled
to the end; image sharpness measured as rendered device pixels ÷ the file's real pixels (over 1.3× = visibly soft).
**Not tested on real devices or in Safari, Firefox or Edge** — Chromium only, mobile is emulation.

## Figma sources

- The desktop Figma connection only sees the file open in the Figma app (currently an unrelated "Contract Search" file).
- The remote Figma connection, which can open files by link, refused the stored sign-in: it needs re-authorising (`/mcp`).
- Only Travelers links its Figma file (`figma.com/design/qP9dBXhTGhRxRPinppFBlf`). The other nine have no file reference in the project.
- So no screen was compared against Figma in this pass. Nothing was invented or replaced from guesswork.

## Priority key
Critical = wrong or unverifiable content shown as fact · Important = visible quality problem · Optional = refinement

| # | Project | Designs on the site | Asset quality | Content / structure | Priority · recommended correction |
|---|---|---|---|---|---|
| 01 | Dek Noi Dashboard | Mobile only | All screens exist only at 585 px wide (the "hd" files too): 1.8× soft on phones, 2.1–2.5× on desktop enlargements | Same screens shown three times in a row (walkthrough, stepped stages, chapters) | Important · re-export screens from Figma at 3× (1170+ px). Optional · merge the repeated passes |
| 02 | Dek Noi Rewards | Mobile only | Same 585 px limit | Same triple repetition | Important · same as 01 |
| 03 | Gifts for Good | Desktop + mobile | Desktop dashboard 1440 px shown at 1.7× on Retina | Mobile shown in its own section, clearly labelled | Optional · 2× export. Candidate for Desktop/Mobile selector |
| 04 | Volindo | Desktop only | Search screen 1440 px at 1.7× | "Start with the trip" repeated (walkthrough + chapter) | Optional · 2× export |
| 05 | Mediary | Desktop + mobile | "WEBSITE IMG" 1043 px at 2.3×; wireframes (x/z.png) 612 px at 1.7× on phones | Older-style block mixed in: emoji feature list, "Email Campaign Design", **metrics 80% / 35% / 98% / 500+** | **Critical · please confirm those metrics are real or approve removing them.** Important · restyle or remove the older block; sharper website image. Candidate for selector |
| 06 | BankShift | Mobile only | Sharp (1080 px sources) | Same triple repetition as Dek Noi | Optional · merge repeated passes |
| 07 | Second Servings | Mobile only | **Fixed:** "Sign up" was 540 px shown at 2× | — | Done (before/after captured) |
| 08 | Captain | Desktop web | Main image 1394 px at 1.7× | — | Optional · 2× export |
| 09 | Kitchen Tune-Up | Desktop 1440 + phone 430 | Both at 1.5–1.7× | Responsive site: both versions exist | Optional · 2× exports. Candidate for Desktop/Mobile selector |
| 10 | Travelers | Mobile only | App screen 1.3× on phones | Figma file linked | Optional |

All ten: no broken images, no 404s, no script errors, no horizontal overflow on mobile, hero images belong to
the right project (the image of another project only appears in each page's "Next project" card, as intended).
No case study contains a video; nothing to duck the music for.

## Device selector and walkthrough controls (needs approval)
Desktop/Mobile versions exist for Gifts for Good, Mediary and Kitchen Tune-Up; no project has tablet designs on
the site. A selector there, and play/pause/step controls on the walkthroughs, are new interface elements —
proposed, not built.

## Transitions
- Re-measured this pass: Reviews → Education → Channel and reversal mid-Education — 0 camera jumps, 0 stalls,
  166 ms reversal response.
- The other directions were measured in earlier passes; a full two-way sweep of all eleven was not repeated here.

## Soundtrack
- On by default: it starts at the visitor's first click, tap or key (browsers block sound before one).
- A visitor who turns it off stays off. The site's interface sounds keep their own control.

---

# Round 2 — approved corrections (preview)

| Area | Problem | Root cause | Correction | Verification | Remaining |
|---|---|---|---|---|---|
| Mediary content | Unverified figures shown as fact (80%, 35%, 98%, 500+, 30–50%, 2 h/day, 50 clinics, 100,000 encounters); emoji feature list | Older page content carried into the new layout | Removed every figure, the Impact and Innovation cards and the Key Features list; "Results & Impact" became "The live product" (screenshot + mediary.tech link). Kept Problem/Solution (without numbers), wireframes and Email Campaign Design (your own design work) | Page checked: none of the figures or emoji remain | Wireframes text says concepts were tested "with actual physicians"; please confirm or I'll soften it |
| BankShift, Dek Noi, Dek Noi Rewards | Same four stages shown three times | A tabbed stepper duplicated the chapter sections | Stepper reduced to its "My contribution" intro; chapters and the animated walkthrough stay | Rendered; nav links still resolve | — |
| Walkthrough (all 10) | No play/pause/replay/step controls | — | Previous, Play/Pause, Replay, Next, step counter, existing progress bar and "View full size" | Desktop + phone: next advances, pause freezes progress, counter follows | — |
| Device selector | Desktop and mobile screens mixed in one tour | Scenes from every device played in one sequence | Selector built from the scenes' own devices: Gifts for Good and Mediary (Desktop/Mobile), Kitchen Tune-Up (Desktop/Tablet/Mobile — it has tablet designs). Single-device projects get none. Hotspots never jump to another device | Switching shows only that device's screens, count and chapters | — |
| Walkthrough images | Wrong part of the design, washed out, or blank white (seen on Kitchen Tune-Up mobile) | The page-wide "hanging exhibition" scroll effect also targeted the walkthrough's image; its CSS transform replaced the walkthrough's own crop offset and faded it | Walkthrough, design lab and dialogs excluded from that effect | Image now sits exactly in its frame at full opacity (before/after: `walkthrough-image-*.png`) | — |
| Channel → Lab | Bright nebula hard-cut to a black frame (and back when reversing) | Nebula side ends at ~8× exposure; the station side starts in near-black space, where its exposure boost has nothing to brighten | A shared additive glare: rises in the nebula's last stretch, peaks at the hand-over, clears as the station appears | Frame recording: largest frame-to-frame change 189 → 49; no flash flagged forward or reverse (before/after: `channel-lab-*.png`) | — |
| Case study ↔ home | "AbortError: Transition was skipped" when going Back mid-transition | Unhandled promise from the page-transition API | Caught | No page errors in the run | — |
| Soundtrack | — | — | — | Silent until the first click; then plays; position carried home 5 s → case 8 s → home 11 s; "off" respected on the next page | Real Safari/iOS untested |

## Transition and rendering audit — method
- The real rendered frames were recorded through the whole home journey: about 5,900 frames on desktop and 5,100 at phone size.
- Passes covered: slow forward, fast reverse, rapid back-and-forth reversals, direct navigation, interrupting an active flight, and asteroid → case study → Back.
- Frames were flagged for black or white flashes, single-frame pops and hard cuts.
- After the fix, the only flags are in the deliberately fast reverse (600 px per 40 ms), where each frame legitimately moves a lot.
- **Browser engines:** only Chromium is installed here. Firefox and WebKit (Safari's engine) were not tested, and neither were real phones or tablets.

## Figma files needed (in priority order)
Re-authorise the remote Figma connection (`/mcp`, plugin figma) and send me the file links, or open each file in the Figma desktop app one at a time. I will only read and export; I will not modify the files.
1. **Dek Noi Dashboard**: all mobile screens (currently 585 px wide). Need a 2× or 3× export.
2. **Dek Noi Rewards**: same.
3. **Mediary**: desktop app screens, mobile screens, low-fidelity wireframes, email campaign designs and the website. The website image is 1043 px; the emails are 612 px.
4. **Kitchen Tune-Up**: desktop, tablet and phone pages, which are 1440 / 768 / 430 px at 1×.
5. **Captain**: the presentation board (1394 px).
6. **Gifts for Good** and **Volindo**: desktop screens (1440 px at 1×).
7. **Travelers**: `figma.com/design/qP9dBXhTGhRxRPinppFBlf`, for the app screens and to verify interactions.
8. **BankShift** and **Second Servings**: resolution is fine; these are for verifying the prototype interactions only.

---

# Round 3: browser engines, adaptive quality, fallback (preview)

| Area | Problem | Root cause | Correction | Verification | Remaining |
|---|---|---|---|---|---|
| **Firefox: homepage never started (also live)** | No 3D, no journey, no scripted interface in Firefox | The import map came after a module preload in the homepage's head; Firefox then refuses the map, so `three` never resolves and the homepage script fails | Import map moved before the preload | Firefox: world ready in about 1 s, journey runs, no errors | — |
| Firefox "freeze" (15 s, then hangs) | Test runs stalled | **Test environment.** On macOS, Firefox stops producing frames while its window is covered. Playwright's Firefox window opened behind other windows, so its simulated input (which waits for a frame) hung. | None needed on the site | Graphics calls timed: no call over 150 ms, no long frames. Headless Firefox (cannot be covered): full journey, median 8.3 ms, p95 16.7 ms, no stall | Firefox in a real, visible window on your Mac is worth one manual look |
| **Safari: `requestIdleCallback` missing** | Script error in WebKit | Safari does not implement `requestIdleCallback`, used by five scripts (including the 3D world) | A small fallback (to a timer) in every page | WebKit: no errors on the homepage or case studies | — |
| Adaptive quality in Safari/Firefox | Resolution never adapted | It relied on a GPU timer only Chrome exposes | Without the timer, the smoothed frame interval decides: below about 38 fps the resolution steps down (to 55% at the lowest); with headroom it steps back up; a step up that does not hold is not retried | WebKit settled at 80–90% on its own. Chrome is unchanged: GPU path, quality 100%, median 8.3 ms, p95 9.2 ms | — |
| Fallback when the 3D becomes unusable | Only a missing WebGL led to the plain page | — | GPU context lost and not restored within 2 s, or under ~15 fps for 8 s at the lowest quality → the plain page, remembered for the visit. A restored context reloads with the full 3D. | Context loss forced in Chrome: plain page at the same section (`#about`), navigation and content present, case studies open | — |
| Interrupted page transitions | Console "Transition was skipped" | Chromium raises it for its own transition when a scripted navigation interrupts it | Our transition promises are observed on both sides | No visible effect | The console message itself can still appear after scripted navigation; harmless |

## Not verified
- **Real Safari** (macOS or iOS): only Playwright's WebKit was available. On macOS 14 that is a frozen, older build, so it approximates Safari rather than matching current releases.
- **Physical phones and tablets** (iPhone, iPad, Android): emulation only.
- **Microsoft Edge**: not tested. It uses the same engine as Chrome, so results are expected to match.
- **Low-power hardware:** the adaptive path was exercised by WebKit's slower rendering, not on a genuinely weak machine.
- **Headless runs** (Firefox, WebKit) show occasional single frames of 250–420 ms during flights. Headless rendering differs from a real window, so these are indicative only.

# Round 4: audio defaults and visual continuity (preview only)

Checkpoint before this round: `checkpoint/pre-audio-continuity` (194188d).

## Audio
| Area | Before | After | Verified |
|---|---|---|---|
| Defaults | Interface sounds were off until a visitor turned them on; the soundtrack waited for the music button | Both are **on by default**. Where the browser already allows audio they start immediately; otherwise they start on the visitor's first click, tap or key anywhere on the site (scrolling alone cannot unlock audio in any browser) | Chromium, Firefox, WebKit: silent before any gesture, both playing after the first click (home) or key (case study) |
| Waiting state | Audio blocked by the browser looked "off" | The preference and the playback state are separate. While waiting, the buttons read "Music" / sound on, and their accessible labels say "starts with your first click, tap or key". Only an explicit mute shows "off" | Labels checked in all three engines |
| Mute | — | An explicit mute is stored and respected on every page and visit; clicks no longer start anything | Muted on a case study, home stayed silent after clicks |
| Continuity | — | Soundtrack position carries across chapters and case studies (unchanged); volume control and credits unchanged | Position resumed after page changes |

## Moon (Education): black polygon patches
**Root cause.** The terrain shadows are raymarched toward a sun only 7° above the horizon. The march read the elevation texture (one texel ≈ 1.8 km) with plain bilinear filtering, which turns the ground into flat triangular facets. At that sun angle every facet edge throws a straight-edged black shadow the size of a hill, the angular black shapes seen on the slopes. The distant globe had the same fault worse: its heights are 8-bit (about 200 m steps), so each step cast a hard terrace of shadow.

**Ruled out (checked, not the cause):**
- Depth precision and near/far. Near 0.05 km, far 6000 km gives about 12 m depth resolution at 100 km, against a 2 km gap between the globe and the terrain.
- Globe/terrain overlap. The globe is discarded inside the terrain's area, except for a thin 0.05° seam where the terrain is flattened to zero.
- Half-float height precision (1–8 m).
- Missing faces and camera penetration. None seen in any frame.

**Correction.**
- The shadow march now samples a smooth cubic B-spline of the same heights (four filtered taps), on the terrain and on the globe.
- No fog, blur, darkening or loss of detail. The relief, sun angle and shadow length are unchanged; only the false facet edges are gone.

![Moon shadows before and after](moon-shadows-before-after.jpg)
![Hill shadows before and after](moon-hills-before-after.jpg)

## Chapter transitions
Settled frames were captured at 30%, 55% and 80% of every transition forward, and at 50% backward, on desktop (1440×900) and phone (390×844). Also captured: a Home→Lab nav jump, a fast fling back up stopped part way, and a cold load straight into a chapter.

| Finding | Correction |
|---|---|
| **Cold link to a chapter** (e.g. `/#education`) showed the Home surface for several seconds, then cut to the chapter | The Home poster is not painted when the address names another chapter; the page goes from dark straight to the chapter |
| Nav jump across several chapters passes through a dark frame for about 0.7 s | **No change:** this is the existing designed dissolve for long jumps (neighbouring chapters fly instead) |
| Channel → Lab: stopping exactly halfway shows the nebula's white light filling the screen | **No change:** this is the existing passage of light between the two places (smoothed in round 3) |
| All other transitions, both directions, desktop and phone | No black frames, overlapping scenes, popping or sudden rotations seen |

## Still needs a physical device
- Audio start on **real iOS Safari and Android Chrome**. The gesture list (pointerup, click, touchend, keydown) follows their rules, but only emulated engines were used.
- Moon rendering on mobile GPUs. The shader change compiles and renders in Chromium, Firefox and WebKit.

# Round 5: About photograph and scene handovers (preview only)

Checkpoint before this round: `checkpoint/pre-about-handover` (67cf8e8, the current production).

## About: the Washington, DC photograph
| Before | After |
|---|---|
| Hidden (offscreen, `aria-hidden`) until the pointer was over the astronaut or the astronaut was tapped; its position was computed every frame from the astronaut's screen box | Shown for the whole About chapter, with no interaction needed. It unveils on arrival (same clip and caption animation) and veils on leaving |
| Placed beside the suit's computed silhouette | A fixed, responsive place in CSS:<br>• **Landscape:** between the words (which end near 43% of the width) and the suit (which starts near 55%), level with the helmet<br>• **Phones and upright tablets:** the top-right corner, beside the helmet |
| Not shown without WebGL | Shown in the plain (no-WebGL) page, after the biography |
| Upright tablets (e.g. 820×1180): the biography sat across the suit's chest | The words sit low, as on a phone, and the education line is dropped as on a phone; the biography itself is kept |

Also removed, because they belonged only to the hover behaviour:
- the invisible hit area over the suit;
- the "Hover the astronaut" hint;
- the reveal/conceal sounds.

Overlap checked against the helmet and shoulders at 1920×1080, 1440×900, 1280×720, 1180×820, 820×1180, 390×844 and 360×640. There is no overlap with the words or the suit, apart from a few pixels of the helmet's edge on a 390 px phone.

![About photograph before and after](about-photo-before-after.jpg)

## Handovers between worlds
Frames were captured at fixed points of each flight's eased progress: 8% and 3% before the switch, at it, and 3% and 8% after.

**Defects found (all in production):**

| Flight | What the frames showed |
|---|---|
| Earth → Sun (`toTrusted`, 42%) | A calm Sun glow beside Earth cut in one frame to a streaked Milky Way band: a different sky, exposure and speed |
| Milky Way → Moon (`toEducation`, 50%) | The Moon popped in as a disc |
| Moon → nebula (`toChannel`, 50%) | The nebula popped in as a **hard-edged rectangle**. Its picture fades out over only 8–12% at the edges, which is invisible at rest but a crisp frame from 18,000+ units away |
| Sun → Milky Way, nebula → station | Smaller cuts: a glint and streaks appear; a warm white turns to a neutral white |

**Loading dependence (also in production):**
- `deep.js` aims the first half of each flight at the destination's frame only if that world is already built. If it isn't, the camera holds the outgoing world's last frame, then jumps when the world arrives.
- `need()` never waited for deep-space worlds. A jump straight to Channel showed its screens over black for about 3.5 s, then the nebula popped in.
- Forced test: the nebula's files were delayed 9 s and the visitor scrolled into the Moon → nebula flight. The camera sat on a black frame for about 7 s, then the nebula popped in.

**Corrections:**
1. **Dissolve at the switch** (`world.js`): within ±5% of each switch point, both worlds are rendered and finished on their own (exposure, glare, bloom, speed lines), then mixed by flight progress. Each side keeps to its own half of the flight. Progress drives the dissolve, not time, so stopping midway gives the same frame from either direction. It is off with reduced motion.
2. **Nebula edges** (`deep-nebula.js`): seen from far off, the picture and the gas in front of it fade over a wider, ragged margin, so the nebula arrives as a cloud. At rest the margin is unchanged; the resting Channel view matches production pixel for pixel apart from its animation.
3. **Loading independence** (`home.js`, `world.js`):
   - A flight between worlds waits at its start, in either direction, until both worlds are built. The scroll is never held, and after 8 s the wait gives up (e.g. on a failed download).
   - Jumps to a deep-space chapter keep the fade-to-dark up until that world is built.
   - The flight is therefore the same however fast the visitor scrolls or however slow the connection.
4. **Work → About arrival** (`world.js`): the flight arrived still turning at 11–15° per 1% of scroll, and the approach that follows turns at 0.1°, so the heading stopped dead. The turn and the travel now settle into the arrival: the peak is 8.8° and the arrival 0.9°.

The turn rate on either side of every other segment boundary was measured: all are below 1.1° per 1% of scroll.

![Handovers before and after](handovers-before-after.jpg)
![Flight before its destination loads: before and after](flight-before-load-before-after.jpg)

## Other transitions
- **Covered:** Home → Work, Work → About, About → Earth and Lab → Contact, forward and back, desktop and phone, plus a reversal mid-flight and a fast fling. No black frames, overlapping scenes or popping were found.
- **About → Earth:** at its midpoint it frames the relay dish against black while it turns from the astronaut to Earth. This is the designed path and is the same from either direction. Its turn rate (9.4° per 1%) is below that of the approved Home → Work flight.
- **Firefox and WebKit** (headless) render the dissolve with no errors.

## Not verified
- **Real Safari, iOS and Android:** WebKit here is Playwright's build, and phones were emulated.
- **Low-power GPUs:** inside the ±5% window the frame costs about twice as much. Adaptive quality covers this, but it hasn't been measured on weak hardware.
