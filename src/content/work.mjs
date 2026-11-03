// Every project carries an explicit status so visitors can tell production work from prototypes.
export const statuses = {
  production: { label: 'In production', tone: 'green', hint: 'Deployed and used by real users.' },
  internal: { label: 'Internal tool · Live', tone: 'green', hint: 'Deployed for a restricted internal audience.' },
  prototype: { label: 'Working prototype', tone: 'blue', hint: 'Functional end to end, not publicly launched.' },
  wip: { label: 'In active development', tone: 'amber', hint: 'Working software that is still evolving.' },
  client: { label: 'Client work', tone: 'violet', hint: 'Delivered for a client. Details are summarised to respect confidentiality.' },
  shipped: { label: 'Shipped product · Design', tone: 'violet', hint: 'Product design work for a launched product.' },
  published: { label: 'Published', tone: 'green', hint: 'Publicly available.' },
  experiment: { label: 'Experiment', tone: 'gray', hint: 'Exploration or learning project.' },
};

/**
 * Case study schema
 * - published: false keeps a project out of the generated site (use for drafts that still need evidence).
 * - page: 'generated' builds /work/<slug>.html from `study`; a string links to an existing page; null = card only.
 * - accent: per-project highlight colour used by cards, diagrams and the case-study page.
 * - diagram: rendered as an architecture sketch when no approved screenshot exists. Never a fake screenshot.
 * - evidenceNeeded: never rendered — tracked in docs/CONTENT-GAPS.md.
 */
export const caseStudies = [
  {
    slug: 'figma-screen-navigator',
    accent: '#60a5fa',
    published: true,
    featured: true,
    title: 'Figma Screen Navigator',
    kind: 'Internal QA tool',
    status: 'internal',
    year: '2026',
    summary:
      'A searchable index of an enterprise product’s Figma wireframes, so QA and engineering find the exact reference screen in seconds instead of scrolling through thousands of frames.',
    contribution: ['Product design', 'Full-stack build', 'Figma API'],
    stack: ['Next.js', 'React', 'TypeScript', 'Supabase', 'Drizzle', 'Zod', 'Vitest', 'Vercel'],
    diagram: ['Figma REST (read-only)', 'Sync job', 'Proposed changes', 'Admin approval', 'Search & navigate'],
    page: 'generated',
    study: {
      context:
        'The design file for a large enterprise financial-services product holds thousands of frames across modules, pages, breakpoints and states. QA testers needed to compare builds against the correct reference screen, but finding it in Figma was slow and error-prone.',
      problem: [
        'Reference screens were buried in very large Figma pages with inconsistent naming.',
        'QA viewers should be able to look, but not change, what counts as the approved reference.',
        'Figma content must never be modified by the tool.',
      ],
      role: 'Product design and full-stack implementation, working with AI coding assistants under explicit project rules.',
      decisions: [
        'Modelled the hierarchy the way testers think: module → page → section → screen, with logical variants grouped together.',
        'Separated “sync” from “publish”: a Figma sync only produces proposed changes, and an administrator approves each one before testers see it.',
        'Prominent back navigation and scoped search so people never lose their place in deep hierarchies.',
      ],
      implementation: [
        'Next.js App Router with server-side data access through Drizzle and Supabase Postgres.',
        'Server-only Figma client with read-only scopes, plus backoff for rate limits and server errors.',
        'Scoped loaders per view (global, module, page) with caching and ISR, a lazily loaded search index, link prefetching and loading skeletons.',
        'Database region colocated with the serverless functions to cut round-trip latency.',
      ],
      ai: [
        'Figma MCP is used during development for read-only inspection of the source file — not inside the running app.',
        'An AGENTS.md rules file tells AI coding tools what they may and may not touch: no Figma writes, no secrets in client code, no publishing without approval.',
      ],
      security: [
        'Supabase Auth with password and magic-link sign-in.',
        'Role-based access (QA viewer vs. design administrator) enforced in server actions.',
        'Row Level Security migrations with an automated RLS smoke test.',
        'Zod input validation, an audit-log repository, and a mock-data mode for safe local development.',
      ],
      outcomes: [
        '≈2,000 screens indexed across 19 modules and 73 pages.',
        'Warm page navigations measured at roughly 0.2–0.5 s after replacing a ~2,700-record fetch on every navigation with scoped, cached loaders.',
        'Unit tests for parsing, grouping, auth guards, roles and search run in CI.',
      ],
      lessons: [
        'Loading everything everywhere does not scale. Scoping data to the view made the biggest performance difference.',
        'An explicit approval step builds trust: testers know that what they see was deliberately published.',
      ],
    },
    evidenceNeeded: [
      'Sanitised screenshots (client names, product names and screen content blurred) — or approval to show real UI.',
      'Confirmation that the client may be described as “enterprise financial-services”.',
      'Optional: QA team feedback quote (written permission required).',
    ],
  },
  {
    slug: 'yard-sale-ai',
    accent: '#2dd4bf',
    published: true,
    title: 'Yard Sale AI',
    kind: 'AI marketplace app',
    status: 'prototype',
    summary:
      'Take a photo of an item and get a ready-to-edit listing — title, category, condition, description and a suggested price range — generated with Claude vision and returned as schema-validated JSON.',
    contribution: ['Product design', 'Next.js build', 'AI integration'],
    stack: ['Next.js', 'React', 'Claude API', 'Supabase', 'Tailwind CSS'],
    diagram: ['Photo upload', 'Claude vision', 'JSON schema', 'Seller review', 'Publish'],
    page: 'generated',
    study: {
      context:
        'Listing dozens of second-hand items is tedious: every item needs a title, a description and a fair price. The goal was a mobile-first store where a seller photographs an item and gets a solid draft in seconds.',
      problem: [
        'Writing listings item by item is slow, especially on a phone.',
        'AI output has to be predictable enough to drop straight into a form.',
        'Only the seller may create or change listings; buyers should only read.',
      ],
      role: 'Product design and implementation, end to end.',
      decisions: [
        'AI drafts, the human decides: generated fields fill an editable form, and nothing goes live until the seller presses Publish.',
        'Buyers contact the seller through WhatsApp instead of a new messaging system — less to build, and familiar to buyers.',
        'Mobile-first layouts designed for one-handed use during a busy sale day.',
      ],
      implementation: [
        'A server route sends the image to Claude and requests structured output with a strict JSON schema (title, brand, category, condition, description, price, price range, reasoning).',
        'Category and condition are enums, so the response always maps to valid form options.',
        'Image size limits, storage-path validation and refusal handling before anything reaches the form.',
        'QR codes generated for sharing the store.',
      ],
      ai: [
        'Vision input with structured JSON output enforced by a schema.',
        'The model explains its price reasoning so the seller can judge the suggestion.',
      ],
      security: [
        'Row Level Security: the public anon key can read listings but cannot write.',
        'Admin-only AI endpoint and admin-only storage uploads.',
        'Anthropic API key used only on the server.',
        'Scripts that verify the security rules and check environment configuration without printing secret values.',
      ],
      outcomes: [
        'Working photo-to-listing flow, from upload to published item.',
        'Automated security verification script confirming anonymous users cannot write.',
      ],
      lessons: ['A strict output schema turns an LLM from a text generator into a dependable form-filling component.'],
    },
    evidenceNeeded: ['Screenshots or a short screen recording of photo → draft → publish.', 'Public demo URL if you want one linked.', 'Confirm year and whether it has been used at a real sale.'],
  },
  {
    slug: 'qovra-command',
    accent: '#a78bfa',
    published: true,
    title: 'Qovra Command',
    kind: 'AI operations platform',
    status: 'wip',
    summary:
      'An operations command centre for an AI web agency: clients, projects, tasks and pipeline in one place, plus AI agent jobs whose output waits in an approval queue until a person reviews it.',
    contribution: ['Product architecture', 'Next.js build', 'Agent workflows'],
    stack: ['Next.js', 'React', 'TypeScript', 'Claude API', 'Supabase', 'Tailwind CSS'],
    diagram: ['Request', 'Agent job', 'Claude', 'Output review', 'Approve / revise'],
    page: 'generated',
    study: {
      context:
        'Running a small AI-first agency means jumping between clients, delivery tasks, sales follow-ups and AI-generated drafts. Qovra Command brings that work into one internal app, with AI doing the first draft and people keeping the final say.',
      problem: [
        'Operational data lived in many disconnected tools.',
        'AI-generated content for clients must never go out without human review.',
        'API keys and agency data must stay on the server.',
      ],
      role: 'Product architecture, UX and implementation.',
      decisions: [
        'An agent job is a first-class object: it has an owner, a status, an output and a review decision.',
        'A dedicated approvals screen makes pending AI work visible instead of hidden in logs.',
        'A demo fallback lets the interface run without an API key, so the UX can be reviewed safely.',
      ],
      implementation: [
        'Next.js App Router with protected routes and JWT session cookies.',
        'A server-side generation endpoint that builds prompts from agency context and calls the Claude Messages API.',
        'Agent jobs, outputs and reviews stored in Supabase; rate-limit responses handled gracefully.',
      ],
      ai: [
        'Prompt templates assembled on the server with business context.',
        'Human-in-the-loop review and approval of every agent output.',
      ],
      security: ['Session check on every AI request (401 when signed out).', 'Server-only secrets for the model API and session signing.', 'Route protection for the whole command area.'],
      outcomes: ['Working internal application covering clients, projects, tasks, pipeline, agent jobs and approvals.'],
      lessons: ['Approval gates are a product feature, not an afterthought — they decide whether a team can trust AI output.'],
    },
    evidenceNeeded: ['Screenshots using demo data only (no real client names).', 'Confirm Qovra can be named publicly.', 'Which agent workflows are used day to day vs. planned.'],
  },
  {
    slug: 'enterprise-design-system',
    accent: '#f472b6',
    published: true,
    title: 'Enterprise Design System',
    kind: 'Design system & component library',
    status: 'client',
    summary:
      'A React component library built on MUI and verified against the Figma source, published as an installable package, documented in Storybook and backed by a portal synced from the Figma API.',
    contribution: ['Design system', 'React components', 'Figma ↔ code'],
    stack: ['React', 'TypeScript', 'MUI', 'Storybook', 'pnpm', 'GitHub Actions', 'Figma API'],
    diagram: ['Figma variables', 'Theme tokens', 'React components', 'Storybook', 'Package release'],
    page: 'generated',
    study: {
      context:
        'An enterprise team needed its Figma design system and its React implementation to stay in step. Components had to match Figma exactly and be consumable by product engineers as a versioned package.',
      problem: ['Drift between Figma components and coded components.', 'No single place to see every component, variant and token.', 'Manual hand-off of specs to developers.'],
      role: 'Design system design and component implementation in collaboration with the client team.',
      decisions: [
        'Figma stays the source of truth; each approved component records the Figma node it was verified against.',
        'Build on MUI and express the design language as a theme instead of re-inventing primitives.',
        'Treat documentation as a product: Storybook for engineers, a synced portal for designers and stakeholders.',
      ],
      implementation: [
        'pnpm monorepo with the component package and a Storybook app.',
        'CI workflows that publish the package to GitHub Packages and deploy Storybook.',
        'Node scripts that pull component metadata, tokens and variants from the Figma REST API into a static portal.',
      ],
      ai: ['Figma MCP used to inspect component specs, variants and node structure while implementing and verifying components.'],
      security: ['Figma access token supplied through environment variables and never committed to the repository.'],
      outcomes: ['Portal sync covering 128 component sets and 3,028 variants.', '83 React components extracted, with approved components verified against Figma nodes.'],
      lessons: ['Recording the Figma node behind every component makes design reviews faster and much less subjective.'],
    },
    evidenceNeeded: ['Client approval to name the client or link the Storybook.', 'Sanitised Storybook screenshots.', 'Your exact role split vs. the client team.'],
  },
  {
    slug: 'mediary',
    accent: '#34d399',
    published: true,
    title: 'Mediary',
    kind: 'Healthcare AI product',
    status: 'shipped',
    year: '2024–2025',
    summary:
      'An AI note-taker for doctors: consultations are recorded, transcribed and structured into clinical notes, so physicians can focus on the patient instead of the keyboard.',
    contribution: ['Lead product design', 'UX research', 'Design system'],
    stack: ['Figma', 'Web & mobile', 'Wireframes', 'Email design'],
    cover: { src: 'assets/img/work/mediary-hero.jpg', width: 1200, height: 750, alt: 'A doctor and a patient in consultation while Mediary records on a laptop' },
    page: 'mediary-case-study.html',
    links: [{ label: 'mediary.tech', href: 'https://www.mediary.tech/' }],
    evidenceNeeded: ['Role/date mismatch: homepage said “Senior UI/UX Designer, Jun 2024 – Nov 2025”, case study says “Lead UX/UI Designer, 6 months, 2024”.', 'Sources for the metrics on the case study page (80%, 35%, 98%, 500+).'],
  },
  {
    slug: 'design-qa-tool',
    published: false,
    title: 'AI-Assisted Design QA',
    kind: 'Internal QA application',
    status: 'wip',
    summary: 'Draft — not published. No source code could be verified locally.',
    contribution: [],
    stack: [],
    page: null,
    evidenceNeeded: ['Repository path (figma-claude-sandbox was fully offloaded to iCloud and unreadable).', 'Feature confirmation: screenshot capture, Figma comparison, speech transcription, discrepancy export.', 'Screenshots.'],
  },
];

export const moreWork = {
  text: 'Earlier product design work for Divelement (enterprise dashboards) and Bankshift (fintech), plus branding and visual design, is on Behance.',
  link: { label: 'View the Behance portfolio', href: 'https://www.behance.net/lisandroalvo' },
};
