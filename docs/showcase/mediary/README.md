# Mediary showcase — production notes

Status: direction, animatic and Film 01 final **approved 2026-12-22** (tag `approved/mediary-showcase-v1`). Nothing is live. Branch `feature/mediary-showcase`.
Preview page: `mediary-v1.html` (noindex). Restrictions: as agreed with the owner — no removed metrics,
no `mediary/Problem/*` images, never open the NDA PDF; `WEBSITE IMG.png` (contains metrics) and the two
Gemini-generated images are excluded.

## Identity — "clinic daylight"
- Product: AI-assisted clinical documentation (record a visit → structured SOAP note → E&M coding level), web + mobile.
- Mood: calm, precise, trustworthy. The opposite of Travelers' dark studio and orange.
- Set: matte white table, high-key morning sun through a four-pane window; the window shadow drifts across the
  shot as the visit passes. Light aluminium laptop and phone. Exact screen colours (Standard view transform).
- Signature: the recorded voice (the app's own teal waveform) lifts off the phone as 3D bars, flies to the laptop
  and becomes the three rings of the coding level (green / red / blue, as on screen). Camera passes through them.
- Type: Inter Light, ink #10343F, green eyebrow. Palette from the live page (#14967F, #095D7E, #E2FCD6, #CCECEE, #F1F9FF).
- Motion: long holds, slow eases, no whips; gallery preset `calm`.

## Film 01 — "From conversation" (animatic 20.8 s, 25 fps, 800×540)
| Frames | Time | Shot |
|---|---|---|
| 1–75 | 0–3.0 s | Phone on the desk, "Ready to Record"; title "From conversation" |
| 75–100 | 3.0–4.0 s | Push in; tap Record (real screen: New Encounter – Recording) |
| 100–200 | 4.0–8.0 s | The waveform rises off the phone as a line of bars; "Record the visit." |
| 200–290 | 8.0–11.6 s | Bars fly in a wave to the laptop and form three rings over the E&M panel |
| 290–362 | 11.6–14.5 s | Rings turn, open; camera pushes through |
| 364–446 | 14.6–17.8 s | Inside the note (patient header), pull back across the desktop app; "A structured note, ready to review." |
| 446–520 | 17.8–20.8 s | Resolve: laptop + phone (phone shows Summary), wordmark and line from the live page |

Scripts: `tools/showcase/mediary/ui_m1.py` (screen sequences) → `anim_m1.py` (Blender; `FINAL=1 SPP=` for Cycles
1600×1080) → `compose_m1.py` (type, logo, grade; `SCALE=2` for final). Render with `common/render_frames.py`.
Final (approved 2026-12-22, "Approve, render it"): Cycles 1600×1080, 64 spp + OpenImageDenoise, motion blur
(shutter .35), UI frames from `ui_m1.py <svg> <assets> <out> 1170` (laptop 3200 w), composite `SCALE=2`.
Fixes made before the final: the camera focus has its own point (stays on the laptop screen during the pull-back
to the resolve), f/5 → f/6.3 at the end, the note caption fades before the laptop slides under it.
Frames: `~/Projects/.weblis-prod/renders/mediary/f01/`; master `~/Projects/.weblis-prod/masters/mediary/`.

## Gallery prototype (`tools/showcase/projects/mediary/project.json`)
1. Film 01 animatic. 2. **One encounter** — rendered laptop + phone plate (`still_devices.py`, holdout screens);
real screens mapped into it with a perspective matrix; tabs Record / Generate (cycles Recorded → Generating →
Review → Ready) / Review / Code. 3. **From wireframe** — drag/keyboard comparison of the owner's wireframes vs
final (list, summary, coding, desktop). 4–5. Style frames (rings, pair).

## Sources
- Used: `assets/mediary/screens/*` (desktop 2000 w, phone 780 w, HD PNGs), `mediary/*.svg` screens (rendered 3x),
  `mediary/Templ_Logo.svg`, `mediary/READY MOCKS/Desktop Low 2.svg` + `Mobile low.svg` (embedded wireframes).
- Unused so far: email campaign flyers, guide-1..10, illustration-1..9, calendar/profile/account screens.
- Excluded: Problem/*, WEBSITE IMG.png, Gemini images, invoice in Downloads, the NDA PDF.

## Open questions for the owner
- The wireframes contain garbled, AI-like text in places ("Medtary", "vaintain your providers…"); they are the
  files already on the live page. Shown as-is in Slide 03 (list/summary/coding/desktop crops avoid the worst).
- Some desktop screens show "Steve Fernandez", others and the phone "Elissa Fernandez": copy never claims one patient.
- Role wording and year are unverified; the year is left off.
