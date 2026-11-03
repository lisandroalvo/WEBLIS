export const workflow = [
  {
    id: 'discover',
    title: 'Discover & Define',
    summary: 'Understand the problem, the people, and what “done” means before anything is drawn.',
    activities: ['Stakeholder and user conversations', 'Requirements and product objectives', 'User flows and edge cases', 'Acceptance criteria'],
    artifacts: ['Problem statement', 'Flow map', 'Acceptance criteria'],
    guardrail: 'Identify sensitive data and who may access it before design starts.',
    example: {
      project: 'Figma Screen Navigator',
      text: 'QA needed the exact reference screen among ~2,000 frames. Requirements included “viewers can look, never change” — which shaped the role model.',
    },
  },
  {
    id: 'design',
    title: 'Design & Prototype',
    summary: 'Turn flows into components, tokens and states that engineering can build directly.',
    activities: ['Figma components and variants', 'Design tokens and variables', 'Interaction, empty, loading and error states', 'Responsive layouts and accessibility'],
    artifacts: ['Figma components', 'Clickable prototype', 'Token set'],
    guardrail: 'Accessibility and failure states are designed, not patched later.',
    example: {
      project: 'Mediary',
      text: 'Low-fidelity wireframes were tested with physicians before visual design, keeping critical actions a tap away during consultations.',
    },
  },
  {
    id: 'mcp',
    title: 'Connect Tools with MCP',
    summary: 'Share the right project context between Figma, AI coding tools and the codebase.',
    activities: ['Figma MCP for read-only design inspection', 'Project rules files for AI agents', 'Scoped access to repositories and docs'],
    artifacts: ['AGENTS.md rules', 'Figma node references', 'Context for the coding agent'],
    guardrail: 'Read-only scopes, and no secrets in agent context.',
    example: {
      project: 'Enterprise Design System',
      text: 'Components are checked against the specific Figma node they implement, so reviews compare like with like.',
    },
  },
  {
    id: 'build',
    title: 'Build in React',
    summary: 'Ship working functionality in small, reviewable steps on dedicated branches.',
    activities: ['Feature branches per change', 'Reusable React components', 'Server routes and APIs', 'AI features and interactive prototypes'],
    artifacts: ['Feature branch', 'Components', 'API routes'],
    guardrail: 'Keys stay on the server and AI output is schema-validated before use.',
    example: {
      project: 'Yard Sale AI',
      text: 'The listing endpoint asks Claude for JSON that matches a strict schema, so the response maps straight onto form fields.',
    },
  },
  {
    id: 'validate',
    title: 'Validate & Review',
    summary: 'Prove it works — automatically where possible, by hand where it matters.',
    activities: ['Automated tests and type checks', 'Manual QA against the design', 'Code review', 'Security and policy checks'],
    artifacts: ['Test results', 'Review notes', 'Documented issues'],
    guardrail: 'Row Level Security policies are tested, not assumed.',
    example: {
      project: 'Figma Screen Navigator',
      text: 'Vitest suites cover parsing, auth guards and search; a separate smoke test verifies RLS policies against the database.',
    },
  },
  {
    id: 'deliver',
    title: 'Share & Deliver',
    summary: 'Get feedback early on protected previews, then release with explicit approval.',
    activities: ['Protected preview deployments', 'Pull requests and stakeholder feedback', 'Handoff documentation', 'Approved releases'],
    artifacts: ['Preview URL', 'Pull request', 'Handoff docs'],
    guardrail: 'Nothing reaches production or users without a human decision.',
    example: {
      project: 'Figma Screen Navigator',
      text: 'A Figma sync only proposes changes; an administrator approves each one before testers see it.',
    },
  },
];
