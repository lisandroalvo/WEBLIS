import { html, raw, when } from '../lib/html.mjs';
import { caseStudies, statuses } from '../content/work.mjs';
import { link, icon, statusBadge, chips, diagram } from './ui.mjs';

const block = (id, title, content) => when(content && (!Array.isArray(content) || content.length), () => html`
  <section class="study-block" aria-labelledby="${id}">
    <h2 id="${id}">${title}</h2>
    ${Array.isArray(content) ? html`<ul class="study-list" role="list">${content.map((c) => html`<li>${c}</li>`)}</ul>` : html`<p>${content}</p>`}
  </section>`);

export const caseStudyBody = (c) => {
  const s = c.study;
  const others = caseStudies.filter((o) => o.published && o.page && o.slug !== c.slug);
  const next = others.find((o) => caseStudies.indexOf(o) > caseStudies.indexOf(c)) ?? others[0];
  const nextHref = next.page === 'generated' ? `${next.slug}.html` : `../${next.page}`;
  return html`
  <article class="study"${raw(c.accent ? ` style="--case-accent: ${c.accent}"` : '')}>
    <header class="study-hero">
      <div class="container">
        <a class="back-link" href="../index.html#work">← All work</a>
        <div class="case-meta">${statusBadge(c.status)}<span class="case-kind">${c.kind}</span></div>
        <h1>${c.title}</h1>
        <p class="study-summary">${c.summary}</p>
        <dl class="study-facts">
          <div><dt>Focus</dt><dd>${c.contribution.join(' · ')}</dd></div>
          <div><dt>Status</dt><dd>${statuses[c.status].hint}</dd></div>
          ${when(c.year, () => html`<div><dt>Year</dt><dd>${c.year}</dd></div>`)}
          <div><dt>Stack</dt><dd class="mono">${c.stack.join(' · ')}</dd></div>
        </dl>
        ${when(c.links, () => html`<div class="tool-links">${c.links.map((l) => link(l))}</div>`)}
      </div>
    </header>
    <div class="container study-layout">
      <div class="study-visual">
        ${diagram(c.diagram)}
        <p class="study-note">Architecture sketch of the core flow. Screenshots are added only once they are cleared for public use.</p>
      </div>
      <div class="study-content">
        ${block('overview', 'Overview & context', s.context)}
        ${block('problem', 'The problem', s.problem)}
        ${block('role', 'My role & contribution', [s.role, ...(c.contribution.length ? [`Focus: ${c.contribution.join(', ')}.`] : [])])}
        ${block('decisions', 'Design decisions', s.decisions)}
        ${block('implementation', 'Technical implementation', s.implementation)}
        ${block('ai', 'AI & MCP integration', s.ai)}
        ${block('security', 'Security & workflow', s.security)}
        ${block('outcomes', 'Verified outcomes & deliverables', s.outcomes)}
        ${block('lessons', 'Lessons learned', s.lessons)}
        <section class="study-block" aria-labelledby="stack">
          <h2 id="stack">Stack</h2>
          ${chips(c.stack)}
        </section>
      </div>
    </div>
    <nav class="container study-next" aria-label="More case studies">
      <a class="next-card" href="${nextHref}">
        <span class="muted">Next case study</span>
        <span class="next-title">${next.title} ${icon('arrow', 20)}</span>
      </a>
      <a class="btn btn-secondary" href="../index.html#contact">Discuss a project</a>
    </nav>
  </article>`;
};
