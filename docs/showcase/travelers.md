# Travelers — cinematic showcase (pilot)

Branch: `feature/travelers-showcase`. Prototype page: `travelers-showcase.html` (not linked from the site).

## Phase 0 — audit (2026-12-21)

**Source material**
- The Figma file at `qP9dBXhTGhRxRPinppFBlf` (open in the Figma app) contains an unrelated desktop data-entry project and a components page. It has no Travelers screens, so nothing was exported from it.
- The original Travelers app screens already in the portfolio are used instead: `assets/recovered/App {1,4,14,15,22,33}.png`, 780×1688 (iPhone 390×844 @2x, status bar and Dynamic Island included).
- Verified product facts (from the portfolio): a mobile travel community app — stories, a photo feed, a map of places with pins, place pages with traveller posts, and posting with a location. Role: Mobile Front-End Developer. Platform: iPhone. Year: not recorded anywhere, so it is not shown.
- Brand: orange wordmark with a plane swoosh (#F8A800), blue tab icons.

**Tools**
- Available: Three.js (vendored, `assets/vendor/three`), Figma MCP (read-only screenshots, 1024px cap), Playwright + Chrome (screenshots, video), Python PIL.
- Not installed: Blender, ffmpeg, ImageMagick, GSAP. Nothing was installed or bought.
- Pipeline chosen: real-time Three.js device (true 3D geometry, PBR frame, glass, environment lighting) + original screen textures + original UI crops as separate 3D layers. No generative imagery.

**Reference (tarasmd.com/projects/bank2), observed**
- Near-black page; one WebGL canvas renders the artwork on a horizontal track driven by the mouse wheel (`translate3d` on `.project-detail-scroll-container`).
- Intro title, description and meta slide out at different speeds (200 / 133 / 67 px for the same scroll): layered parallax.
- Artwork sits in large rounded frames with a brand-colour backdrop; devices are tilted three-quarter, with UI cards floating off the screen and casting soft shadows.

## Phase 1 — storyboard

| # | Format | Screens (source) | Feature | Concept | Device / camera | Technique |
|---|---|---|---|---|---|---|
| 01 Hero | Standard | App 1 feed; stories row (App 1), place header + post (App 15), search (App 14) | Feed, stories, places | "The world in your pocket": the stories row lifts off the screen; a place card and search follow; brand-orange map pins orbit | iPhone, yaw −24°, pitch 6°, slight roll; push-in | Three.js device + UI layers |
| 02 Discovery | Full-height | App 14 map, App 15 place | Map of places | Pins rise out of the map into 3D; the place header slides out beside the phone | Phone flat-ish, top-down 35° | Three.js |
| 03 Journey | Standard | App 14 → App 15 → App 4 | Map → place → post viewer | Three phones fanned at depth, focus moves left to right | Three devices, staggered | Three.js |
| 04 Destination | Full-height | App 4 story viewer | Stories | Phone inside the story photo's own light (beach, hammock); colour sampled from the screen | Hero phone, low angle | Three.js + screen-derived backdrop |
| 05 Physical × digital | Standard | App 22 posting | Posting with a location | A paper postcard and the posting screen side by side | Phone on a surface, contact shadow | Three.js |
| 06 Craft | Standard | App 1 | Components | Exploded view of the feed: header, stories, post card, tab bar separate and reassemble | Front-on, 15° | Three.js layers |
| 07 Finale | Full-height | App 1, 15, 33 | All | Three phones, pins, wordmark | Wide | Three.js |

Only the hero (01) is built in Phase 2. Scene 02 appears as a still preview to show the transition.

## Asset inventory

| Asset | Source | Source box (px) | Size | Use |
|---|---|---|---|---|
| `assets/showcase/travelers/screen-1.webp` | App 1.png | full | 780×1688 | Hero screen |
| `screen-14.webp` | App 14.png | full | 780×1688 | Scene 02 |
| `screen-15.webp` | App 15.png | full | 780×1688 | Scene 02/03 |
| `ui-stories.webp` | App 1.png | 0,228 – 780,522 (+8 pad) | 796×310 | Hero layer, lifts from its own spot |
| `ui-place.webp` | App 15.png | 8,248 – 780,380 (+6 pad) | 784×144 | Hero layer |
| `ui-post.webp` | App 15.png | 34,462 – 598,1492 | 564×1030 | Hero layer |
| `ui-search.webp` | App 14.png | 40,1400 – 744,1472 | 704×72 | Hero layer |
| `logo.webp` | App 1.png | 36,110 – 290,200, white keyed out | 228×78 | Intro |

All crops are pixel-exact (no scaling, no redrawing); only corners were masked.

## Adding another project later
1. Put the screens and UI crops in `assets/showcase/<project>/`.
2. Add a project entry to `assets/showcase/projects.js` (meta, palette, screens, layers, camera).
3. Point a page at it with `data-project="<project>"`.
