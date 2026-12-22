# Project configuration (`tools/showcase/projects/<id>/project.json`)

One JSON file per case study. Validate: `python tools/showcase/common/project.py <config>`.
Build the page: `python tools/showcase/common/build_gallery.py <config> [--out file.html]`.
Example: `tools/showcase/projects/travelers/project.json`. Starter: `tools/showcase/projects/_starter/`.
Engine test: `tools/showcase/projects/demo/` (neutral generated media, builds into git-ignored `.showcase-build/`).

Paths are repository-relative; `./file` means relative to the config's folder; `?v=N` cache-busting is kept.

| Field | Required | Meaning |
|---|---|---|
| `id` | yes | lowercase-dash slug |
| `title`, `description` | yes | from the existing, verified case study |
| `page` | yes | output file (repository root) |
| `meta` | yes | `[[label, value], …]` shown in the intro (Role, Industry, Platform, Focus) |
| `year` | no | only when verified; validator warns while empty |
| `logo` | no | `{src, alt, width, height, displayHeight}` |
| `brand` | no | `{palette, fonts, identity}`: the project's own art direction (documentation + future use) |
| `fontsHref` | no | stylesheet URL for the project's web font |
| `assetRoot` | yes | the project's own folder, e.g. `assets/showcase/<id>/`; files from another project's folder are rejected |
| `extraAssetRoots` | no | further folders this project owns (Travelers: `assets/showcase/c`) |
| `motion` | yes | `{preset, overrides}` (`tools/showcase/presets/motion.json`; unknown keys are errors) |
| `styles`, `scripts` | no | project-specific CSS / ES modules after the shared engine |
| `slides` | yes | ordered list, see below |
| `next` | yes | `{href, title}`: next project link (file must exist) |
| `back`, `counter`, `noindex` | no | header link, header label, robots tag (default on) |
| `licenses` | when third-party media is used | `{id, asset, creator, source, license}`; slides reference them in `credits` |
| `production`, `figma` | no | pointers for people and future sessions (devices, scripts, docs, Figma file and access status) |

Slides: every slide has `id` and `type`.
- `video`: `poster`, `sources` (`[{src, type}]`, an mp4 is required), `label` (what it shows), `caption`, `credits`.
- `image`: `src`, `alt`, `format` (`standard` | `tall`), optional `width`/`height`, `caption`, `credits`.
- `custom`: `html` (fragment containing `section.sc-scene …`). Use for interactive or bespoke slides.

Captions get their slide number automatically. Shared defaults can be overridden per project; anything the
shared engine cannot do goes into a `custom` slide plus the project's own `styles`/`scripts`.
