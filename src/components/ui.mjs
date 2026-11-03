import { html, raw, when } from '../lib/html.mjs';
import { statuses } from '../content/work.mjs';
import { levels } from '../content/capabilities.mjs';

export const asset = (base, path) => base + encodeURI(path);

const icons = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  shield: '<path d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6l8-3z"/><path d="M9 12l2 2 4-4"/>',
  github: '<path d="M9 19c-4.3 1.4-4.3-2.5-6-3m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1.1-.3-3.5 1.3a12.3 12.3 0 0 0-6.2 0C6.5 2.8 5.4 3.1 5.4 3.1a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4 9.5c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2V21"/>',
  play: '<path d="M8 5v14l11-7z" fill="currentColor" stroke="none"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
};

export const icon = (name, size = 18) =>
  raw(`<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${icons[name]}</svg>`);

const isExternal = (href) => /^https?:/.test(href);

export const link = ({ href, label, className = 'text-link', iconName }) => html`<a class="${className}" href="${href}"${raw(
  isExternal(href) ? ' target="_blank" rel="noopener noreferrer"' : '',
)}>${label}${when(iconName || isExternal(href), () => icon(iconName || 'external', 16))}${when(isExternal(href), () => html`<span class="sr-only"> (opens in a new tab)</span>`)}</a>`;

export const button = ({ href, label, variant = 'primary' }) =>
  html`<a class="btn btn-${variant}" href="${href}">${label}${when(variant === 'primary', () => icon('arrow', 18))}</a>`;

export const statusBadge = (key) => {
  const s = statuses[key];
  return html`<span class="badge badge-${s.tone}" title="${s.hint}"><span class="badge-dot" aria-hidden="true"></span>${s.label}</span>`;
};

export const levelTag = (key) => html`<span class="level level-${key}"><span class="level-dot" aria-hidden="true"></span>${levels[key].label}</span>`;

export const chips = (items, className = 'chip') => html`<ul class="chips" role="list">${items.map((i) => html`<li class="${className}">${i}</li>`)}</ul>`;

export const sectionHeader = ({ index, eyebrow, title, lead, id }) => html`
  <header class="section-head">
    <p class="eyebrow"><span class="eyebrow-index">${index}</span>${eyebrow}</p>
    <h2 id="${id}-title">${title}</h2>
    ${when(lead, () => html`<p class="section-lead">${lead}</p>`)}
  </header>`;

export const diagram = (steps, label = 'Architecture sketch') => html`
  <figure class="diagram" aria-label="${label}: ${steps.join(', then ')}">
    <div class="diagram-bar" aria-hidden="true"><span></span><span></span><span></span><em>${label}</em></div>
    <ol class="diagram-steps" aria-hidden="true">
      ${steps.map((s, i) => html`<li><span class="diagram-num">${String(i + 1).padStart(2, '0')}</span>${s}</li>`)}
    </ol>
  </figure>`;
