export const tools = [
  {
    title: 'Figma Screen Navigator',
    status: 'internal',
    problem: 'QA could not quickly find the right reference screen in huge Figma files.',
    solution: 'A searchable module → page → screen index with an admin approval step for every sync.',
    tech: 'Next.js · Supabase · Figma REST API',
    result: '≈2,000 screens indexed; warm navigations around 0.2–0.5 s.',
    link: { label: 'Read the case study', href: 'work/figma-screen-navigator.html' },
  },
  {
    title: 'Component Radar',
    status: 'published',
    problem: 'Designers could not see where a master component was used across a file.',
    solution: 'A Figma plugin that finds direct, nested and remote instances and jumps to each one.',
    tech: 'Figma Plugin API · breadth-first traversal',
    result: 'Published free on Figma Community.',
    link: { label: 'Open on Figma Community', href: 'https://www.figma.com/community/plugin/1578276123835942218/component-radar' },
    repo: 'https://github.com/lisandroalvo/component-radar',
  },
  {
    title: 'Design System Portal',
    status: 'client',
    problem: 'Designers and stakeholders had no single view of components, variants and tokens.',
    solution: 'Node scripts pull metadata from the Figma REST API and generate a static documentation portal.',
    tech: 'Node.js · Figma REST API · static HTML',
    result: '128 component sets and 3,028 variants synced.',
  },
  {
    title: 'make2ui',
    status: 'experiment',
    problem: 'Figma Make exports are useful prototypes but not a maintainable codebase.',
    solution: 'A monorepo with a CLI and code templates that map exports onto a clean React + MUI component library.',
    tech: 'React · MUI · Storybook · CLI',
    result: 'Public repository with component library, wireframe theme and Storybook.',
    repo: 'https://github.com/lisandroalvo/make2ui',
  },
];

// Stats are from the previous homepage, as listed on Figma Community at that time.
export const community = [
  {
    title: 'Ultimate Icon Library',
    text: '6,000+ icons, free on Figma Community.',
    stat: '359 users',
    image: 'assets/img/work/icon-library.jpg',
    href: 'https://www.figma.com/community/file/1355905122597778169/ultimate-icon-library-6000-icons',
  },
  {
    title: 'Vector Illustrations',
    text: '12 business and finance illustrations.',
    stat: '592 users',
    image: 'assets/img/work/illustrations.jpg',
    href: 'https://www.figma.com/community/file/1127337642917829801/12-vector-illustrations-business-and-financies',
  },
  {
    title: 'SplitSpace',
    text: 'A compact design system for consistent UIs.',
    image: 'assets/img/work/splitspace.jpg',
    href: 'https://www.figma.com/community/file/1547882793933735525/splitspace',
  },
  {
    title: 'Component Radar',
    text: 'Figma plugin for tracking component instances.',
    image: 'assets/img/work/component-radar.jpg',
    href: 'https://www.figma.com/community/plugin/1578276123835942218/component-radar',
  },
];

export const videos = {
  channel: 'https://www.youtube.com/@Licha-UXUI',
  text: 'Tutorials on UI/UX, Figma workflows and design systems.',
  items: [
    { id: 'Brt41HgtBGI', title: 'Video 1 from the Licha UX/UI channel' },
    { id: '_WgMz5M90Ow', title: 'Video 2 from the Licha UX/UI channel' },
    { id: 'l3ZJYI_Pzn4', title: 'Video 3 from the Licha UX/UI channel' },
  ],
};
