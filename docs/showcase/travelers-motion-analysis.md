# Travelers — motion analysis (Version 3)

Source: the six volapp reference videos and the eight graphics, downloaded once for private analysis (scratchpad
`ref/volapp`, not in the repo and not redistributed). Contact sheets sampled every 0.5 s with
`tools/showcase/common/tc_sheet.py`. Everything under "Observed" was seen in those frames. How the reference
was produced (software, render method) is **not known** and is not claimed here.

## Observed, video by video

| Video | Length | Observed structure (times in s) |
|---|---|---|
| 1 Intro | 33.6 | 0–2.5 wordmark builds letter by letter on black. 2.5–5.5 small night Earth with a two-line title over it. 6.0 phone enters **edge-on** and turns to face camera in ~1 s. 6.5–16 phone right, one short line left; UI scrolls inside. 16.0 cross-dissolve to desert footage; 20.0, 25.0, 29.5 further environment changes (dissolves), the phone holds roughly still while the background and the text change; text alternates sides. |
| 2 Destination | 22.8 | 0–0.5 phone **edge-on → frontal** over aerial city footage. Text types on beside it. 5.0 phone turns edge-on again and the background cuts behind it (rotation used as the cut). 9.0 beach footage matched to the beach shown in the app. 16–19.5 keyboard search inside the app. 20.0 phone tilted ~25°, new location footage. |
| 3 Night | 22.9 | Same grammar at night: frontal phone, footage graded dark and warm, search interaction, cuts hidden by phone rotation. |
| 4 Social | 19.3 | 0–0.5 edge-on spin-in on an abstract dark gradient. 3.0–9.0 **camera pushes in until the screen fills the frame**; the feed scrolls, carousels move horizontally, a white touch dot marks taps. 9.5–15 story/post expands to full screen. 16–19 pull back, phone turns away. |
| 5 Onboarding | 7.2 | Three phones side by side, each screen with its own looping illustration; seamless loop. |
| 6 3D icons | 11.7 | Phone frontal centre, six 3D icons in two columns either side pop in staggered (0.5–3 s), rotate slightly in place, exit staggered; phone spins edge-on at the end. |

**Common grammar (observed):**
- Phone fills ~70–85% of frame height.
- The **edge-on spin** (yaw ~85° → ~-15°, about 0.5–1 s, strong ease-out) is used to enter, to exit and to hide cuts.
- Backgrounds move (footage) while the phone holds still.
- One short line of type sits beside the phone and changes sides as the phone moves.
- Camera push-ins make the UI readable.
- A touch indicator shows taps.
- Transitions are dissolves or cuts behind a rotation; there are few effects.

## Translated into Travelers principles

1. **One subject per moment.** The phone or the screen is the subject; type is one line, ≤ 5 words, on the empty side.
2. **Edge-on spin** for entrances and for hiding environment cuts (Video 02: in at 0–1 s, cut back to the studio at 16.4 s).
3. **Push in to read, pull back to breathe.** Each interaction gets a push-in (screen ≥ 80% of frame), then a pull-back.
4. **Environment follows the product.** Footage changes only when the app names a place; Miami footage appears only after "Miami" is searched.
5. **Move, then rest.** Every shot settles for ≥ 1 s before the next move.
6. **Our own transitions** rather than the reference's dissolves: a push-through (the map opens into the city), component expansion (story thumbnail → story) and the rotation cut.

## Video 02 animatic — timeline and keyframes (25 fps, 500 frames)

Script: `tools/showcase/travelers/anim_v3.py` (camera, phone, graphics), `ui_anim_v3.py` (screen), `compose_v3.py` (environment, type, compositing).

| Shot | Frames (s) | Camera (x, y, z) | Phone (x, z, tilt, yaw, roll) | Screen | Type |
|---|---|---|---|---|---|
| S1 reveal | 1–62 (0–2.5) | (0,-.44,0) → (.01,-.39,0) | (.075,…, 86°) edge-on → (.052, -20°) at f22, expo ease-out → -12° | App 1 feed | "Discover somewhere new." |
| S2 feed | 62–125 (2.5–5) | push to (.03,-.335) | → -6° | swipe Kevin J. → Lisandro A. (App 1 → App 33), f80–98 | "Through the people who explore it." |
| S3 story | 125–190 (5–7.6) | close (.035,-.272,.018) | -4° | Kitty El. thumbnail expands into her story (App 4), f130–148; closes f186–198 | "Follow their stories." |
| S4 search | 190–250 (7.6–10) | pull (-.02,-.37) | moves left, yaw +14° | map tab (push) → keyboard (App 8) → "Miami" (App 10) → suggestion (App 12) | "Search a city." |
| S5 push-through | 250–325 (10–13) | dive to (-.042,-.085) by f272 | frontal +3° | Miami map (App 13); circular wipe opens it into aerial Miami (f264–278), footage keeps zooming 1.45 → 1.0; phone re-enters from lower right (f290–322) | "Its places, right on the map." |
| S6 place | 325–400 (13–16) | (.005,-.37) | swings to yaw +15° on the left | pins drop (App 14), pulsing pin tapped f336, place page pushes in (App 15) | "Open a place." |
| S7 resolve | 400–500 (16–20) | pull to (-.022,-.475) | whip to edge-on -84° at f410 (cut to studio), settles -17° | App 15 | wordmark + line; 3D pins and the app-icon globe pop in staggered f418–462 |

Easing: Bézier auto-clamped everywhere except the spin-in and whip (exponential ease-out). Eevee motion blur, shutter 0.45.
