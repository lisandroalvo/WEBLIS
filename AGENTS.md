# AGENTS.md — rules for developers and AI coding agents

## What this repo is

Static portfolio for www.lisandroalvo.com. Content in `src/content/*.mjs` → templates in `src/components/*.mjs` → `scripts/build.mjs` writes committed HTML. Vercel serves `main` with no build step. See `docs/ARCHITECTURE.md`.

## Commands

```bash
npm run generate   # regenerate pages (required after any change in src/)
npm run check      # must pass before committing
npm run verify     # generate + check
npm run serve      # local preview on :8080
```

No dependencies. Don't add any without a documented reason. Don't add a `build` script to package.json — Vercel would start running it.

## Hard rules

1. **Never hand-edit generated files**: `index.html`, `work/*.html`, `sitemap.xml`, `robots.txt`, `docs/CONTENT-GAPS.md`. Edit `src/` and regenerate.
2. **Truthful content only.** Don't invent metrics, clients, testimonials, screenshots, repositories, demos or credentials. Every capability needs an evidence level; use `demonstrated` only if working code exists. Unverified projects stay `published: false`.
3. **Confidentiality.** Don't name clients, link private repos/Storybooks or show internal screenshots without written approval from the owner. Current anonymised items: Figma Screen Navigator (client product), Enterprise Design System.
4. **No custom MCP server claims** unless one is verified.
5. **No secrets.** There are none in this repo; keep it that way. `npm run check` scans for common key patterns.
6. **Contact form**: keep the FormSubmit endpoint and the `{ name, email, message }` payload unless the owner asks otherwise. Never send real test submissions — mock `formsubmit.co` in tests.
7. **Approval gates**: don't push, open remote PRs, deploy previews, merge or touch production (including Vercel domain/redirect settings) without explicit owner approval.
8. **Git**: work on feature branches, no force pushes, keep unrelated changes intact.

## Conventions

- Escape by default: use the `html` tagged template from `src/lib/html.mjs`; only wrap trusted markup in `raw()`.
- Semantic HTML, one `h1` per page, labelled sections, `role="list"` on styled lists (Safari VoiceOver drops list semantics otherwise).
- Images: optimise into `assets/img/`, always include `width`/`height` and meaningful `alt` (empty `alt=""` only for decorative images).
- Styles: use the tokens at the top of `assets/css/site.css`. Respect `prefers-reduced-motion`.
- Check at 390 px and 1440 px.

## Local environment notes

- `~/Desktop` is iCloud-managed and files there may be offloaded ("dataless"), which makes git and Node hang. The working copy lives at `~/Projects/WEBLIS`.
- Optional QA tooling (Playwright, axe, html-validate) is run from a scratch folder outside the repo — it isn't a project dependency.
