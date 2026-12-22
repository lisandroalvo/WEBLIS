# Starting a new case study

Work on its own branch (`feature/<id>-showcase`), locally. Stop where marked; never publish without approval.

| Phase | What | Result |
|---|---|---|
| 01 Discovery | Read the live case study, its assets, `project-inventory.md` row; open the Figma file read-only | facts list (verified only) |
| 02 Inventory | Contact sheet of every screen/component/brand/UX file; mark used/unused, flows, gaps | `docs/showcase/<id>/asset-inventory.md` |
| 03 Creative direction | Concept from the real product (see `creative-direction.md`); pick a motion preset; device(s); lighting; environments | `docs/showcase/<id>/README.md` |
| 04 Storyboard | Ordered slides: films, graphics, interactive demos, UX sections (only those with material) | storyboard table |
| 05 Style frames | 2–3 cheap Cycles stills of key compositions | review folder |
| 06 Animatic | Low-res Eevee film(s) with the real choreography | review folder |
| **07 Approval** | **Stop. Owner reviews.** | approval logged in `production-status.md` |
| 08 Final production | `render_frames.py` finals, composite, `encode_web.py` | masters + web media |
| 09 Gallery | `tools/showcase/projects/<id>/project.json` → `build_gallery.py` | `<id>-v1.html` |
| 10 QA | `quality-checklist.md`, Playwright suites | measurements in the project doc |
| **11 Final approval** | **Stop. Review package; publish only on the owner's word.** | |

Setup: `cp -r tools/showcase/projects/_starter tools/showcase/projects/<id>`, create `docs/showcase/<id>/README.md`
(sections: brief, sources and Figma, identity, storyboard, motion and camera, status, approvals, limitations,
remaining tasks), add the row to `production-status.md`.

## What the owner provides per project
- Figma access (file link; plugin authorised via `/mcp`) **or** 2x/3x PNG exports of the final screens and
  components, plus the logo as SVG/AI/PDF.
- Any real UX material that exists: research, personas, flows, wireframes, test notes, outcomes (nothing is
  invented if missing).
- Facts to show: role, year, team, platform, what shipped; links to live products if they should appear.
- Product photos, brand guidelines or footage they own, if any; preferences or no-go areas (confidentiality,
  client restrictions).
- Visual approval at phase 07 and 11.
