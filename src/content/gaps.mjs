// Site-wide open questions. Per-project gaps live in work.mjs → evidenceNeeded.
// Both are compiled into docs/CONTENT-GAPS.md by `npm run generate`.
export const siteGaps = [
  'Email mismatch: the mailto link uses lisandroalvo2@gmail.com, but the contact form posts to FormSubmit for lisandroalvo@gmail.com. Both were kept as-is — confirm which inbox is correct.',
  'FormSubmit: confirm the lisandroalvo@gmail.com address is activated with FormSubmit (first submission requires email confirmation). No live test message was sent.',
  'Hero stats (7+ years, 15+ companies, 4 sectors) and Figma Community user counts were carried over from the previous site — confirm they are current.',
  'Contact copy says you are open to product design / design-engineering roles, freelance projects and collaborations — confirm this matches your current availability.',
  'Hero portrait alt text describes the existing photo; adjust if you prefer different wording.',
  '“Trusted by” logo names were identified visually from the logo artwork (e.g. IATSE, Avi Gráfica y Diseño) — confirm spelling and permission to display.',
  'AI-assisted Design QA tool: not shown. Its source could not be read locally (figma-claude-sandbox is offloaded to iCloud).',
  'No real application screenshots are used for Navigator, Yard Sale AI, Qovra Command or the design system; architecture sketches are shown instead until sanitised screenshots are approved.',
  'netlify.toml rewrites every route to portfolio-premium.html, which does not exist. The site is served by Vercel so this is inactive, but it should be fixed or removed if Netlify is ever used.',
  'Optional: a dedicated 1200×630 Open Graph image (currently the portrait is used).',
];
