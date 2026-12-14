# TODO — after the release candidate

Open items from the "Final Release Candidate — Technical Optimization" pass. Nothing here blocks the preview,
but everything here needs a decision or a short follow-up before production.

## Content in classic.html that is not on the new site (needs the owner's decision before adding)

- **Behance link** and its "Want to see more of my work?" block (https://www.behance.net/lisandroalvo).
- **Contact form.** Classic posted through FormSubmit.co; the new Contact chapter uses a mailto link and LinkedIn only.
- **Hero service offerings:** "Build a product or SaaS / Build a website / Build your AI agent".
- **Per-project discipline tags** in the work gallery.
- **Lab Experiment A, "Compile a brand",** is only a link to `classic.html#lab`, not part of the new Lab.

Checked and present (an earlier audit wrongly listed these as missing): both personal photographs
(`assets/lunar/photos/office.webp`, `washington.webp`), Adobe XD (in the "Adobe Creative Suite" tool entry), all
16 Trusted By organizations, 7 reviews, education and recognition, 3 videos with thumbnails, mockups, and contact.

## Performance (minor, measured on a 120 Hz Mac in headed Chromium)

- **Lab entry:** one GPU-side frame of 40–90 ms at the midpoint of the flight to the Lab, once per pass. No script
  work; most likely the station's first shadow pass. Idea: draw the station's shadow map once in idle time beforehand.
- **Entering Reviews:** a single frame of up to ~115 ms, the first time only. The 4K galaxy texture uploads while the
  visitor is still scrolling. Idea: upload it in tiles across frames, or show the 2K version first.
- **Early journey (Work / Approach / Earth):** 50–110 ms long tasks on the first pass only, while the first worlds load.
- **Cold load:** on Fast 4G (9 Mbps) the live scene is ready after about 10 s (about 9.5 MB first). The poster shows
  from about 1.3 s, so the screen is never empty, but the headline and navigation wait for the scene.
  Decide whether the headline may appear over the poster earlier.
- The emulated-mobile run used this Mac's GPU. **Test on a real phone.**

- **Reviews → Education flight:** one frame registered at the detection threshold (5× its neighbours) in a
  forward pass. Not investigated (out of scope). The Education → Channel step was fixed: it was the scroll spring's
  final snap, now 200× finer.
- Scene hand-offs inside the flights (Sun → galaxy, galaxy → Moon, Moon → nebula) are single-frame cuts by design,
  hidden in glare. Confirm by eye that none reads as a jump.

## Not yet verified

- **Return from case studies by "Back to the field":** this round, automated checking of all ten was blocked by a
  test-tool problem with pages restored from the back-forward cache. Browser Back was verified by hand in a real
  browser: Volindo returned with the asteroid selected, its panel open, the same scroll position and camera.
  The earlier QA round verified "Back to the field" for all ten. **Spot-check a few by hand.**
- **Reduced motion:** tested with Chromium's emulation of the setting, not the actual macOS
  System Settings → Accessibility → Display → Reduce motion. **Toggle it once and walk the site.**

## Housekeeping

- No page declares a favicon, so browsers request `/favicon.ico` and get a 404. Harmless; add an icon if wanted.
- `netlify.toml` rewrites `/*` to `/portfolio-premium.html`, which no longer exists. Unused if the site is hosted
  elsewhere; remove or fix it before relying on Netlify.

## Needs the owner's eyes or ears

- **Sound:** all cues were measured offline (peaks −26 to −58 dBFS) but have not been listened to. Final approval is yours.
- **Trusted By:** the logo glow is now drawn once instead of filtered every frame. A same-moment comparison shows a
  mean pixel difference of about 2.5 / 255. Please confirm it reads the same to you, and check the new keyboard
  focus outline round a logo.
