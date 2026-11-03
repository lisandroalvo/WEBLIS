# Design decisions

## Positioning

**Title:** AI Product Designer & Developer.

**Headline options considered**

1. **“Designing intelligent products. Building real software.”** — *selected*
2. “From Figma to working AI products.”
3. “Product design and frontend engineering for AI-powered software.”

Option 1 states both halves of the role with a concrete verb each, and the second sentence ("Building real software") is backed up by the case studies directly below it. Option 2 is punchy but frames the work as one hand-off direction. Option 3 is clear but reads like a job ad and lacks a point of view.

**Supporting message:** used as written in the brief. It lists capabilities that each have evidence further down the page.

## Honesty system

- **Project status badges** (In production, Internal tool · Live, Working prototype, In active development, Client work, Shipped product · Design, Published, Experiment) on every project and tool.
- **Evidence levels** (Demonstrated / In practice / Exploring) on every capability, with the project name where it was used.
- **Architecture sketches instead of screenshots** until real, sanitised screenshots are approved. They are labelled as sketches and are never styled to look like UI captures.
- **Security framed as practice**, explicitly "not a security certification".
- **MCP**: only Figma MCP for read-only inspection is claimed; no custom MCP server is claimed.
- **Confidential clients** are anonymised ("enterprise financial-services product", "Enterprise Design System"), with no links or screenshots.

## Visual direction

- **Kept for recognisability**: the dark navy base `#0A0E1A`, Inter, the blue → violet accent, the logo, the portrait, the Trusted-by strip and the glass-style header.
- **Removed**: the five animated blur orbs, two full-screen particle canvases and the cursor glow. They were the main cause of the 38.9 MB page and of jank, and the brief asked to avoid them. Replaced with a static radial tint and a faint masked grid in the hero.
- **Editorial typography**: large, tight-tracked Inter 800 headlines; monospace for technical labels (section indices, stacks, step numbers) to signal engineering without decoration.
- **Per-project accent colours** (`accent` in `work.mjs`) make the cards distinct without adding imagery.
- **Motion**: only a subtle fade-up on scroll and hover lifts, all disabled under `prefers-reduced-motion`.

## Interaction

- **Workflow** uses the WAI-ARIA tabs pattern (click, arrow keys, Home/End). Each step pairs *activities* and *artifacts* with a green **guardrail** (security / human approval) and a **"From real work"** example, so it reads as practice rather than theory.
- The **hero track** (Discover → Figma → MCP → React → Review → Ship) links to the workflow.
- **YouTube** videos use click-to-load facades (`youtube-nocookie.com`), which saves ~3 MB and avoids the third-party accessibility violations axe reported in the old embeds.
- **Contact form**: visible labels, inline validation with `aria-invalid`, focus moves to the first error, an `aria-live` status message, and a honeypot. Same FormSubmit endpoint and payload as before.
- **No fake AI chatbot**, as the brief required.

## Accessibility

A skip link, one `h1` per page, labelled landmarks and sections, visible `:focus-visible` rings, ≥ 44 px touch targets in the mobile nav and contact links, logo alt text with company names, reduced-motion support, and no horizontal overflow at 390 px. axe reports zero WCAG 2 A/AA violations on all pages.
