export const site = {
  name: 'Lisandro Alvo',
  role: 'AI Product Designer & Developer',
  url: 'https://www.lisandroalvo.com',
  title: 'Lisandro Alvo — AI Product Designer & Developer',
  description:
    'Lisandro Alvo designs intelligent products and builds real software: product design, React and Next.js, AI APIs, MCP-connected workflows, and internal tools.',
  logo: 'Logo /Frame 8948606.svg',
  ogImage: 'assets/img/portrait.jpg',
  // Kept exactly as on the previous site. The mailto and the form recipient differ — see docs/CONTENT-GAPS.md.
  email: 'lisandroalvo2@gmail.com',
  formEndpoint: 'https://formsubmit.co/ajax/lisandroalvo@gmail.com',
  social: [
    { label: 'LinkedIn', href: 'https://linkedin.com/in/lisandroalvo' },
    { label: 'GitHub', href: 'https://github.com/lisandroalvo' },
    { label: 'Behance', href: 'https://www.behance.net/lisandroalvo' },
    { label: 'YouTube', href: 'https://www.youtube.com/@Licha-UXUI' },
    { label: 'WhatsApp', href: 'https://wa.me/525573949035' },
  ],
};

export const nav = [
  { label: 'Work', href: '#work' },
  { label: 'AI & Engineering', href: '#engineering' },
  { label: 'How I Build', href: '#workflow' },
  { label: 'Tools', href: '#tools' },
  { label: 'About', href: '#about' },
];

export const hero = {
  eyebrow: 'AI Product Designer & Developer',
  // Selected option. Alternatives and rationale live in docs/DESIGN-DECISIONS.md.
  headline: ['Designing intelligent products.', 'Building real software.'],
  headlineOptions: [
    'Designing intelligent products. Building real software.',
    'From Figma to working AI products.',
    'Product design and frontend engineering for AI-powered software.',
  ],
  lead: 'I combine product design, React development, AI APIs, MCP integrations, and collaborative engineering workflows to transform complex ideas into functional digital products.',
  ctas: [
    { label: 'Explore My Work', href: '#work', variant: 'primary' },
    { label: 'See How I Build', href: '#workflow', variant: 'secondary' },
    { label: 'Get in Touch', href: '#contact', variant: 'ghost' },
  ],
  // Carried over unchanged from the previous homepage.
  stats: [
    { value: '7+', label: 'Years in product design' },
    { value: '15+', label: 'Companies' },
    { value: '4', label: 'Sectors' },
  ],
  now: 'Currently building internal tools with Next.js, Supabase and the Claude API.',
  track: ['Discover', 'Figma', 'MCP', 'React', 'Review', 'Ship'],
  portrait: { src: 'assets/img/portrait.jpg', width: 880, height: 1061, alt: 'Lisandro Alvo at work in a shared studio' },
};

export const trustedBy = [
  { name: 'Captain', logo: 'captain' },
  { name: 'Avi Gráfica y Diseño', logo: 'avi' },
  { name: 'Buenos Aires Ciudad', logo: 'buenos-aires-ciudad' },
  { name: 'Waste Connections', logo: 'waste-connections' },
  { name: 'BËTR', logo: 'betr' },
  { name: 'Volindo', logo: 'volindo' },
  { name: 'Divelement', logo: 'divelement' },
  { name: 'Bankshift', logo: 'bankshift' },
  { name: 'Sports Fever', logo: 'sports-fever' },
  { name: 'Mediary', logo: 'mediary' },
  { name: 'Riddara (Geely Auto Group)', logo: 'riddara' },
  { name: 'Wirestock', logo: 'wirestock' },
  { name: 'EvenLift', logo: 'evenlift' },
  { name: 'IATSE', logo: 'iatse' },
];
