# Quality checklist (before asking the owner for approval)

## Every film
- [ ] Watched start to finish outside the website; timecoded sheet (0.5 s) reviewed frame by frame.
- [ ] Interface matches the original exports (no redrawn text, no stretched screens, no duplicate status bars).
- [ ] Phone really moves in 3D; camera directs attention; every key state holds long enough to read.
- [ ] Footage matches the place the UI shows; licence recorded.
- [ ] No black frames, cursors, browser chrome, loading indicators, banding or compression artifacts.
- [ ] Logo sharp at full size; type readable; nothing decorative without a purpose.
- [ ] Master kept outside the repo; web files within size targets.

## Every graphic
- [ ] Device geometry, materials, reflections and shadows convincing at 100 % zoom; UI sharp and unobscured.
- [ ] Composition stands alone as an advertising image; distinct from the project's other slides.

## Every page (Playwright in `~/Projects/.weblis-qa/`, e.g. `v3test.mjs`, `demotest.mjs`)
- [ ] `python tools/showcase/common/project.py <config>`: 0 errors.
- [ ] Chrome 1920/1440/1280, WebKit 1440, reduced motion, phones 390 (Chrome + WebKit); add 2560, 1024, 768, 430,
      375 for final sign-off.
- [ ] Slow and fast scroll, stop on a video (keeps playing), leave (pauses), come back (resumes), reverse scroll,
      keys, touch, replay, interactive slides, no horizontal overflow on phones, 0 console errors.
- [ ] Frame timing recorded (never estimated). Real Safari/devices listed as tested or not.

## Every report to the owner
- [ ] Says what was verified and how, what was not, and what is proposed vs implemented. No "reference-level"
      claims without side-by-side evidence.
