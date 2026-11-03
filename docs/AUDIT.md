# Phase 1 audit (2026-11-02)

Audit of `main` @ `c7f25a5` and the live site before the Portfolio 2.0 refresh.

## Repository & hosting

| Item | Finding |
|---|---|
| Framework | None. One hand-written `index.html` (~3,000 lines, inline CSS + JS) plus `mediary-case-study.html`. No package.json, no build. |
| Branches | `main` (live source), `origin/gh-pages` (older copy with `portfolio-premium.html`, stale since 2025-12-08). |
| Hosting | **Vercel** serves `www.lisandroalvo.com` (`server: Vercel`). Live HTML is byte-identical to `main:index.html`, so Vercel deploys from `main`. |
| Redirects | Working — `http://lisandroalvo.com` → 308 → `https://lisandroalvo.com` → 307 → `https://www.lisandroalvo.com/` (200). `lisandroalvo.github.io/WEBLIS` → 301 → custom domain. Not changed. Note: apex → www is a 307 (temporary); a 308 would be marginally better for SEO and is configured in Vercel domain settings, not in the repo. |
| Other config | `CNAME` (GitHub Pages leftover). `netlify.toml` rewrites all routes to a non-existent `portfolio-premium.html` — inactive on Vercel, but broken if Netlify is ever used. |
| Contact form | FormSubmit AJAX → `lisandroalvo@gmail.com`. The page's mailto link uses `lisandroalvo2@gmail.com` (mismatch). No secrets in the repo. |

## Quality findings (before)

| Area | Finding |
|---|---|
| Performance | **38.9 MB over 95 requests** on first load. `Mypicture.svg` alone is 8.3 MB (an SVG wrapping a base64 PNG); several logo SVGs are 1–2 MB each; three YouTube iframes load eagerly; two full-screen canvases animate continuously. |
| Mobile | **146 px horizontal overflow at 390 px** — hero text clipped. |
| Accessibility | Logos all `alt="Company Logo"`; form inputs had no labels (placeholder only); no skip link, no visible focus styles, no reduced-motion support; footer contrast failure (axe); YouTube iframe violations. |
| JS | Console error on every load (`addColorStop` with `NaN` colour). |
| SEO | `og:url` pointed at the old GitHub Pages URL; no canonical, sitemap or robots.txt; © 2024. |
| Content | Positioning was "UI/UX Designer + Web Developer + AI Coder". Only one complete case study (Mediary). Two "Under construction" cards. No evidence of the engineering, AI or MCP work that exists in other repositories. Mediary role/dates differ between homepage and case study. |

## Reusable assets

Logo, portrait, about photo, client logos, Figma Community covers, Mediary imagery, the Mediary case study page, the FormSubmit integration, social links, education list and YouTube videos. All kept; heavy images re-encoded into `assets/img/` (originals untouched).

## Evidence gathered for new content

Inspected locally (read-only): `figma-screen-navigator`, `yard-sale-ai`, `qovra-command`, `qovra`, `Design System Live App` and public GitHub repos. Findings are encoded in `src/content/*.mjs` with explicit status labels. Not verifiable: the AI-assisted Design QA tool (source offloaded to iCloud) — kept as an unpublished draft.

**No custom MCP server was found in any project.** The site only claims Figma MCP usage for read-only design inspection.

## Risks

1. **Confidentiality** — the Navigator and design-system work belongs to clients. The site describes them generically ("enterprise financial-services product", "Enterprise Design System") with no client names, links or screenshots.
2. **Unverified legacy claims** — Mediary metrics and hero stats came from the previous site; kept but flagged in `CONTENT-GAPS.md`.
3. **Adding `package.json`** — Vercel may run `npm install` (there are no dependencies). There is no `build` script, so Vercel keeps serving the committed static files. Check this on the first preview deployment.
4. **Generated files** — `index.html` and `work/*.html` are generated; manual edits are overwritten. Documented in `AGENTS.md`.

## Plan (executed)

1. Feature branch `feature/portfolio-ai-dev-refresh`. No framework migration, because a static site has no technical need for one; a zero-dependency Node generator instead.
2. Content-driven components (`src/content` → `src/components` → static HTML).
3. New IA: Hero → Selected Work → AI & Engineering → How I Build → Tools & Experiments → About → Contact.
4. Re-encode assets, fix mobile, accessibility, SEO and performance.
5. Checks: content validation, link/anchor/alt/secret checks, HTML validation, axe, responsive screenshots, mocked form tests.
6. Documentation and handoff. Nothing pushed or deployed.
