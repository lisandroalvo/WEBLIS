# Lisandro Alvo — Portfolio

Source for **https://www.lisandroalvo.com** — the portfolio of Lisandro Alvo, AI Product Designer & Developer.

A static site generated from content files by a dependency-free Node script and served by Vercel from `main`.

## Quick start

```bash
npm run generate   # build index.html, work/*.html, sitemap.xml, robots.txt, docs/CONTENT-GAPS.md
npm run check      # links, anchors, image alts, headings, duplicate ids, secret scan
npm run serve      # http://localhost:8080
```

Node ≥ 20. No `npm install` needed.

## Editing content

All copy lives in `src/content/`:

| File | Controls |
|---|---|
| `site.mjs` | Name, title, SEO, hero, CTAs, stats, Trusted-by logos, contact and social links |
| `work.mjs` | Case studies, status labels, the case-study page content |
| `capabilities.mjs` | AI / MCP / Frontend capabilities with evidence levels, security practices |
| `workflow.mjs` | The 6-step "How I build" workflow |
| `tools.mjs` | Internal tools, community resources, YouTube videos |
| `about.mjs` | Bio, focus areas, toolbox, education |
| `gaps.mjs` | Site-wide open questions (compiled into `docs/CONTENT-GAPS.md`) |

After editing, run `npm run generate && npm run check`. **Do not edit `index.html` or `work/*.html` by hand** — they are generated.

## Docs

- [`docs/AUDIT.md`](docs/AUDIT.md) — audit of the previous site, risks and plan
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) — structure, components, content model, testing, deployment
- [`docs/DESIGN-DECISIONS.md`](docs/DESIGN-DECISIONS.md) — positioning, visual direction, honesty system
- [`docs/CONTENT-GAPS.md`](docs/CONTENT-GAPS.md) — evidence and assets still needed
- [`AGENTS.md`](AGENTS.md) — rules for developers and AI coding agents
