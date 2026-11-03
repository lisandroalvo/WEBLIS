// Evidence levels keep claims honest. Only use `demonstrated` when working code exists.
export const levels = {
  demonstrated: { label: 'Demonstrated', hint: 'Implemented in a working project' },
  practice: { label: 'In practice', hint: 'Part of my regular workflow' },
  exploring: { label: 'Exploring', hint: 'Actively learning or prototyping' },
};

export const capabilityGroups = [
  {
    id: 'ai',
    code: 'A',
    title: 'AI APIs & LLM integration',
    intro: 'Model calls live on the server, outputs are shaped by schemas, and people approve what matters.',
    items: [
      { label: 'Model API calls from server routes — never from the browser', level: 'demonstrated', evidence: 'Yard Sale AI, Qovra Command' },
      { label: 'Vision input: a product photo becomes a listing draft', level: 'demonstrated', evidence: 'Yard Sale AI' },
      { label: 'Structured JSON output enforced by a JSON schema', level: 'demonstrated', evidence: 'Yard Sale AI' },
      { label: 'Prompt templates assembled with server-side business context', level: 'demonstrated', evidence: 'Qovra Command' },
      { label: 'Human-in-the-loop review before AI output is published', level: 'demonstrated', evidence: 'Yard Sale AI, Qovra Command' },
      { label: 'Reliability: refusal handling, rate-limit handling, demo fallbacks', level: 'demonstrated', evidence: 'Yard Sale AI, Qovra Command' },
      { label: 'Multi-step agent jobs with review states', level: 'practice', evidence: 'Qovra Command (in development)' },
      { label: 'Tool calling and systematic model evaluation', level: 'exploring' },
    ],
  },
  {
    id: 'mcp',
    code: 'B',
    title: 'Model Context Protocol (MCP)',
    intro: 'MCP lets AI coding tools read the real design source instead of screenshots and copy-paste — under permissions the team controls.',
    items: [
      { label: 'Figma MCP connected to AI coding tools for read-only design inspection', level: 'practice', evidence: 'Enterprise Design System, Figma Screen Navigator' },
      { label: 'Design-to-code verification against specific Figma nodes', level: 'demonstrated', evidence: 'Enterprise Design System' },
      { label: 'Project rules files (AGENTS.md) that scope what agents may do', level: 'demonstrated', evidence: 'Figma Screen Navigator' },
      { label: 'Read-only, least-privilege access for agent-accessible tools', level: 'practice' },
    ],
    flow: ['Figma file', 'Figma MCP · read-only', 'AI coding tool', 'Feature branch', 'Human review'],
    value: [
      'Developers and agents work from the actual component specs, variants and tokens.',
      'Less hand-off friction and fewer “which version is right?” discussions.',
      'Access stays scoped: read-only design context, no secrets in agent prompts.',
    ],
  },
  {
    id: 'frontend',
    code: 'C',
    title: 'Frontend & React development',
    intro: 'Production-minded React: typed data, reusable components, measured performance and tests in CI.',
    items: [
      { label: 'Next.js App Router applications with React and TypeScript', level: 'demonstrated', evidence: 'Figma Screen Navigator, Qovra Command, Yard Sale AI' },
      { label: 'Component library on MUI, published as a package and documented in Storybook', level: 'demonstrated', evidence: 'Enterprise Design System' },
      { label: 'Design tokens and Figma variables expressed as a code theme', level: 'demonstrated', evidence: 'Enterprise Design System' },
      { label: 'Type-safe data with Zod validation and Drizzle ORM', level: 'demonstrated', evidence: 'Figma Screen Navigator' },
      { label: 'Performance work: scoped loaders, caching, ISR, prefetching', level: 'demonstrated', evidence: 'Figma Screen Navigator' },
      { label: 'Unit tests with Vitest running in CI', level: 'demonstrated', evidence: 'Figma Screen Navigator' },
      { label: 'Accessible, responsive interfaces with keyboard and focus support', level: 'practice' },
      { label: 'AI-assisted code generation, always reviewed and tested', level: 'practice' },
    ],
  },
];

export const security = {
  title: 'Security-aware development',
  intro: 'Responsible engineering practices I apply in my own projects. This is a habit, not a security certification.',
  items: [
    { label: 'Supabase Auth with password and magic-link sign-in', evidence: 'Figma Screen Navigator' },
    { label: 'Role-based access enforced on the server', evidence: 'Figma Screen Navigator, Yard Sale AI' },
    { label: 'Row Level Security with automated policy tests', evidence: 'Figma Screen Navigator, Yard Sale AI' },
    { label: 'API keys server-only; env checks that never print values', evidence: 'Yard Sale AI, Qovra Command' },
    { label: 'Session checks on protected API routes', evidence: 'Qovra Command' },
    { label: 'Input validation with schemas, size and path checks', evidence: 'Figma Screen Navigator, Yard Sale AI' },
    { label: 'Least-privilege, read-only third-party tokens', evidence: 'Figma Screen Navigator' },
    { label: 'Audit logs and approval gates before publishing', evidence: 'Figma Screen Navigator, Qovra Command' },
    { label: 'Mock-data mode separated from database mode for local work', evidence: 'Figma Screen Navigator' },
  ],
};
