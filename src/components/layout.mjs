import { html, raw, when } from '../lib/html.mjs';
import { site, nav } from '../content/site.mjs';
import { asset, icon } from './ui.mjs';

const jsonLd = () =>
  raw(
    JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: site.name,
      jobTitle: site.role,
      url: site.url + '/',
      image: `${site.url}/${site.ogImage}`,
      sameAs: site.social.filter((s) => s.label !== 'WhatsApp').map((s) => s.href),
    }).replace(/</g, '\\u003c'),
  );

export const layout = ({ base = '', path = '', title = site.title, description = site.description, body, home = false, noindex = false }) => {
  const canonical = `${site.url}/${path}`;
  const navHref = (href) => (home ? href : `${base}index.html${href}`);
  return html`<!DOCTYPE html>
<html lang="en" class="no-js">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <script>document.documentElement.className = 'js';</script>
  <title>${title}</title>
  <meta name="description" content="${description}">
  <meta name="author" content="${site.name}">
  ${when(noindex, () => raw('<meta name="robots" content="noindex">'))}
  <link rel="canonical" href="${canonical}">
  <meta name="theme-color" content="#0A0E1A">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="${site.name}">
  <meta property="og:title" content="${title}">
  <meta property="og:description" content="${description}">
  <meta property="og:url" content="${canonical}">
  <meta property="og:image" content="${site.url}/${site.ogImage}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${title}">
  <meta name="twitter:description" content="${description}">
  <link rel="icon" href="${asset(base, site.logo)}" type="image/svg+xml">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">
  <link rel="stylesheet" href="${base}assets/css/site.css">
  ${when(home, () => html`<script type="application/ld+json">${jsonLd()}</script>`)}
</head>
<body>
  <a class="skip-link" href="#main">Skip to content</a>
  <header class="site-header" data-header>
    <div class="container header-inner">
      <a class="brand" href="${home ? '#top' : base + 'index.html'}">
        <img src="${asset(base, site.logo)}" alt="" width="32" height="32">
        <span>${site.name}</span>
      </a>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-nav" data-menu-toggle>
        ${icon('menu', 22)}<span class="sr-only">Menu</span>
      </button>
      <nav class="site-nav" id="site-nav" aria-label="Primary" data-nav>
        <ul role="list">
          ${nav.map((n) => html`<li><a href="${navHref(n.href)}">${n.label}</a></li>`)}
        </ul>
        <a class="btn btn-small btn-primary" href="${navHref('#contact')}">Get in Touch</a>
      </nav>
    </div>
  </header>
  <main id="main" tabindex="-1">
    ${body}
  </main>
  <footer class="site-footer">
    <div class="container footer-inner">
      <p>© ${new Date().getFullYear()} ${site.name}. ${site.role}.</p>
      <ul class="footer-links" role="list">
        ${site.social
          .filter((s) => s.label !== 'WhatsApp')
          .map((s) => html`<li><a href="${s.href}" target="_blank" rel="noopener noreferrer">${s.label}<span class="sr-only"> (opens in a new tab)</span></a></li>`)}
      </ul>
    </div>
  </footer>
  <script src="${base}assets/js/site.js" defer></script>
</body>
</html>
`;
};
