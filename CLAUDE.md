# WEBLIS — Lisandro Alvo's portfolio

Static site (plain HTML/CSS/JS, no framework). Home `index.html` is the immersive space experience; each Selected
Work project has a `*-case-study.html`. Production is deployed from `release/immersive-portfolio`.

## Always
- Verify `git rev-parse --show-toplevel` is this folder before any git command. Never push, merge, deploy or
  publish without the owner's explicit approval in chat. Never touch `main`, `release/immersive-portfolio`,
  `backup/original-portfolio` or checkpoint/approval tags without approval. Never commit `.claude/`.
- The astronaut is frozen at tag `approved/astronaut-photo-v1`: bug and performance fixes only.
- Do not redesign existing sections or other case studies without approval. Never fabricate research, metrics,
  outcomes, years, wireframes or responsibilities. Never redraw the owner's UI, logos or text with generative AI.

## Case-study showcase system (Travelers is the pilot)
Goal: every Selected Work project gets its own art-directed cinematic case study at the level of
tarasmd.com/projects/volapp and /bank2 (benchmarks only: never copy their artwork, footage or code).
Each project must have its own identity; the engine is shared, the art direction is not.

Read only what the task needs:
- Standards and identity rules: `docs/portfolio/creative-direction.md`
- What exists per project and its state: `docs/portfolio/project-inventory.md`, `docs/portfolio/production-status.md`
- Starting a project: `docs/portfolio/new-project-workflow.md` (stop for visual approval before final renders)
- Gallery engine and page config: `docs/portfolio/gallery-system.md`, `docs/portfolio/project-configuration.md`
- Blender/render/encode tools and hardware limits: `docs/portfolio/rendering-pipeline.md`, `production-pipeline.md`
- Motion library: `docs/portfolio/animation-system.md`; assets and licences: `asset-management.md`
- Before review: `docs/portfolio/quality-checklist.md`, `performance-standards.md`
- Travelers context: `docs/showcase/travelers/README.md`

Key tools: `tools/showcase/common/` (project.py validate, build_gallery.py, render_frames.py, encode_web.py,
tc_sheet.py), `tools/showcase/blender/` (phone2 device, lighting, render_setup.py), `tools/showcase/presets/motion.json`,
configs in `tools/showcase/projects/<id>/project.json`. Masters and render frames stay outside the repo
(`~/Projects/.weblis-prod/`). Machine: M2 Pro, 16 GB; keep 5 GB+ free; one render at a time.
