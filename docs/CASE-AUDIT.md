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
