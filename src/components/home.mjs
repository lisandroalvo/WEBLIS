import { html, raw, when } from '../lib/html.mjs';
import { site, hero, trustedBy } from '../content/site.mjs';
import { caseStudies, moreWork } from '../content/work.mjs';
import { capabilityGroups, security, levels } from '../content/capabilities.mjs';
import { workflow } from '../content/workflow.mjs';
import { tools, community, videos } from '../content/tools.mjs';
import { about } from '../content/about.mjs';
import { asset, icon, link, button, statusBadge, levelTag, chips, sectionHeader, diagram } from './ui.mjs';

const pad = (n) => String(n).padStart(2, '0');

const heroSection = () => html`
  <section class="hero" id="top" aria-labelledby="hero-title">
    <div class="container hero-grid">
      <div class="hero-copy">
        <p class="hero-eyebrow"><span class="hero-name">${site.name}</span><span class="hero-role">${hero.eyebrow}</span></p>
        <h1 id="hero-title" class="hero-title">
          <span>${hero.headline[0]}</span>
          <span class="accent-text">${hero.headline[1]}</span>
        </h1>
        <p class="hero-lead">${hero.lead}</p>
        <div class="hero-ctas">${hero.ctas.map(button)}</div>
        <dl class="hero-stats">
          ${hero.stats.map((s) => html`<div><dt>${s.label}</dt><dd>${s.value}</dd></div>`)}
        </dl>
      </div>
      <div class="hero-visual">
        <figure class="portrait">
          <img src="${hero.portrait.src}" alt="${hero.portrait.alt}" width="${hero.portrait.width}" height="${hero.portrait.height}" fetchpriority="high">
          <figcaption><span class="pulse" aria-hidden="true"></span>${hero.now}</figcaption>
        </figure>
      </div>
    </div>
    <div class="container">
      <a class="hero-track" href="#workflow" aria-label="See how I build: ${hero.track.join(', ')}">
        ${hero.track.map((t, i) => html`<span class="hero-track-step"><span class="mono">${pad(i + 1)}</span>${t}</span>`)}
      </a>
    </div>
  </section>`;

const trustSection = () => html`
  <section class="trust" aria-labelledby="trust-title">
    <div class="container">
      <h2 id="trust-title" class="trust-title">Trusted by teams at</h2>
      <ul class="trust-logos" role="list">
        ${trustedBy.map((t) => html`<li><img src="assets/img/logos/${t.logo}.png" alt="${t.name}" height="32" loading="lazy" decoding="async"></li>`)}
      </ul>
    </div>
  </section>`;

const caseCard = (c) => {
  const href = c.page === 'generated' ? `work/${c.slug}.html` : c.page;
  return html`
  <article class="case-card${c.featured ? ' case-card-featured' : ''}" aria-labelledby="case-${c.slug}"${raw(c.accent ? ` style="--case-accent: ${c.accent}"` : '')}>
    <div class="case-visual">
      ${c.cover
        ? html`<img src="${c.cover.src}" alt="${c.cover.alt}" width="${c.cover.width}" height="${c.cover.height}" loading="lazy" decoding="async">`
        : diagram(c.diagram)}
    </div>
    <div class="case-body">
      <div class="case-meta">${statusBadge(c.status)}<span class="case-kind">${c.kind}</span></div>
      <h3 id="case-${c.slug}">${href ? html`<a class="stretched" href="${href}">${c.title}</a>` : c.title}</h3>
      <p>${c.summary}</p>
      ${chips(c.contribution)}
      <p class="case-stack mono">${c.stack.join(' · ')}</p>
      ${when(href, () => html`<span class="case-cta" aria-hidden="true">Read case study ${icon('arrow', 16)}</span>`)}
    </div>
  </article>`;
};

const workSection = () => html`
  <section class="section" id="work" aria-labelledby="work-title">
    <div class="container">
      ${sectionHeader({ id: 'work', index: '01', eyebrow: 'Selected work', title: 'Products I designed — and helped build.', lead: 'Each project is labelled with its real status, from internal tools in daily use to working prototypes and client work.' })}
      <div class="case-grid">${caseStudies.filter((c) => c.published).map(caseCard)}</div>
      <p class="more-work">${moreWork.text} ${link({ ...moreWork.link })}</p>
    </div>
  </section>`;

const capabilityPanel = (g) => html`
  <article class="cap-panel" aria-labelledby="cap-${g.id}">
    <header class="cap-head">
      <span class="cap-code mono" aria-hidden="true">${g.code}</span>
      <div>
        <h3 id="cap-${g.id}">${g.title}</h3>
        <p>${g.intro}</p>
      </div>
    </header>
    ${when(g.flow, () => html`
      <div class="mcp-flow">
        <ol class="flow">${g.flow.map((f) => html`<li>${f}</li>`)}</ol>
        <ul class="value-list" role="list">${g.value.map((v) => html`<li>${icon('arrow', 14)}${v}</li>`)}</ul>
      </div>`)}
    <ul class="cap-list" role="list">
      ${g.items.map(
        (i) => html`<li>
          <span class="cap-label">${i.label}</span>
          <span class="cap-meta">${levelTag(i.level)}${when(i.evidence, () => html`<span class="cap-evidence">${i.evidence}</span>`)}</span>
        </li>`,
      )}
    </ul>
  </article>`;

const engineeringSection = () => html`
  <section class="section section-alt" id="engineering" aria-labelledby="engineering-title">
    <div class="container">
      ${sectionHeader({ id: 'engineering', index: '02', eyebrow: 'AI development & engineering', title: 'What I actually work with.', lead: 'Every capability is tagged by evidence level and linked to the project where it was used.' })}
      <ul class="legend" role="list" aria-label="Evidence levels">
        ${Object.entries(levels).map(([k, v]) => html`<li>${levelTag(k)}<span>${v.hint}</span></li>`)}
      </ul>
      <div class="cap-grid">${capabilityGroups.map(capabilityPanel)}</div>
      <article class="security" aria-labelledby="security-title">
        <header class="cap-head">
          <span class="cap-code" aria-hidden="true">${icon('shield', 22)}</span>
          <div>
            <h3 id="security-title">${security.title}</h3>
            <p>${security.intro}</p>
          </div>
        </header>
        <ul class="security-list" role="list">
          ${security.items.map((s) => html`<li><span>${s.label}</span><span class="cap-evidence">${s.evidence}</span></li>`)}
        </ul>
      </article>
    </div>
  </section>`;

const workflowSection = () => html`
  <section class="section" id="workflow" aria-labelledby="workflow-title">
    <div class="container">
      ${sectionHeader({ id: 'workflow', index: '03', eyebrow: 'How I build', title: 'From discovery to an approved release.', lead: 'Six steps I follow with AI tools and engineering teams. Each one has a guardrail, and each is grounded in a real project.' })}
      <div class="workflow" data-tabs>
        <div class="workflow-tabs" role="tablist" aria-label="Workflow steps" data-tablist hidden>
          ${workflow.map(
            (s, i) => html`<button type="button" role="tab" id="tab-${s.id}" aria-controls="panel-${s.id}" aria-selected="${i === 0 ? 'true' : 'false'}" tabindex="${i === 0 ? '0' : '-1'}">
              <span class="mono">${pad(i + 1)}</span><span>${s.title}</span>
            </button>`,
          )}
        </div>
        <div class="workflow-panels">
          ${workflow.map(
            (s, i) => html`<section class="workflow-panel" id="panel-${s.id}" role="tabpanel" aria-labelledby="tab-${s.id}" data-panel>
              <div class="workflow-main">
                <p class="workflow-step mono">Step ${pad(i + 1)} / ${pad(workflow.length)}</p>
                <h3>${s.title}</h3>
                <p class="workflow-summary">${s.summary}</p>
                <div class="workflow-cols">
                  <div><h4>Activities</h4><ul role="list">${s.activities.map((a) => html`<li>${a}</li>`)}</ul></div>
                  <div><h4>Artifacts</h4>${chips(s.artifacts)}</div>
                </div>
              </div>
              <div class="workflow-side">
                <div class="guardrail">${icon('shield', 18)}<div><h4>Guardrail</h4><p>${s.guardrail}</p></div></div>
                <div class="example"><h4>From real work · ${s.example.project}</h4><p>${s.example.text}</p></div>
              </div>
            </section>`,
          )}
        </div>
      </div>
    </div>
  </section>`;

const toolCard = (t) => html`
  <article class="tool-card" aria-labelledby="tool-${t.title.replace(/\W+/g, '-').toLowerCase()}">
    <div class="case-meta">${statusBadge(t.status)}</div>
    <h3 id="tool-${t.title.replace(/\W+/g, '-').toLowerCase()}">${t.title}</h3>
    <dl class="tool-facts">
      <div><dt>Problem</dt><dd>${t.problem}</dd></div>
      <div><dt>Solution</dt><dd>${t.solution}</dd></div>
      <div><dt>Technology</dt><dd class="mono">${t.tech}</dd></div>
      <div><dt>Result</dt><dd>${t.result}</dd></div>
    </dl>
    ${when(t.link || t.repo, () => html`<div class="tool-links">
      ${when(t.link, () => link({ ...t.link }))}
      ${when(t.repo, () => link({ href: t.repo, label: 'Source on GitHub', iconName: 'github' }))}
    </div>`)}
  </article>`;

const toolsSection = () => html`
  <section class="section section-alt" id="tools" aria-labelledby="tools-title">
    <div class="container">
      ${sectionHeader({ id: 'tools', index: '04', eyebrow: 'Internal tools & experiments', title: 'Tools that remove friction between design and engineering.', lead: 'Small, focused products built for real workflow problems — plus free resources for the design community.' })}
      <div class="tool-grid">${tools.map(toolCard)}</div>
      <h3 class="subhead">Community resources</h3>
      <ul class="community-grid" role="list">
        ${community.map(
          (c) => html`<li class="community-card">
            <img src="${c.image}" alt="" width="800" height="500" loading="lazy" decoding="async">
            <div>
              <h4><a class="stretched" href="${c.href}" target="_blank" rel="noopener noreferrer">${c.title}<span class="sr-only"> on Figma Community (opens in a new tab)</span></a></h4>
              <p>${c.text}</p>
              ${when(c.stat, () => html`<p class="mono community-stat">${c.stat}</p>`)}
            </div>
          </li>`,
        )}
      </ul>
    </div>
  </section>`;

const aboutSection = () => html`
  <section class="section" id="about" aria-labelledby="about-title">
    <div class="container">
      ${sectionHeader({ id: 'about', index: '05', eyebrow: 'About & experience', title: about.heading })}
      <div class="about-grid">
        <div class="about-copy">
          ${about.paragraphs.map((p) => html`<p>${p}</p>`)}
          <h3 class="subhead">Focus areas</h3>
          ${chips(about.focus)}
        </div>
        <figure class="about-photo">
          <img src="${asset('', about.photo.src)}" alt="${about.photo.alt}" width="${about.photo.width}" height="${about.photo.height}" loading="lazy" decoding="async">
        </figure>
      </div>
      <div class="about-secondary">
        <div>
          <h3 class="subhead">Toolbox</h3>
          <dl class="toolbox">
            ${about.toolbox.map((t) => html`<div><dt>${t.group}</dt><dd>${t.items.join(', ')}</dd></div>`)}
          </dl>
        </div>
        <div>
          <h3 class="subhead">Education</h3>
          <ul class="education" role="list">
            ${about.education.map((e) => html`<li><span>${e.course}</span><span class="muted">${e.school} · ${e.year}</span></li>`)}
          </ul>
        </div>
      </div>
      <div class="channel" id="youtube">
        <div class="channel-head">
          <h3 class="subhead">Learn UI/UX with me on YouTube</h3>
          <p class="muted">${videos.text}</p>
          ${link({ href: videos.channel, label: 'Visit the channel' })}
        </div>
        <ul class="video-grid" role="list">
          ${videos.items.map(
            (v) => html`<li>
              <button type="button" class="video-facade" data-video="${v.id}" data-title="${v.title}">
                <img src="https://i.ytimg.com/vi/${v.id}/hqdefault.jpg" alt="" width="480" height="360" loading="lazy" decoding="async">
                <span class="video-play">${icon('play', 22)}</span>
                <span class="sr-only">Play: ${v.title}</span>
              </button>
            </li>`,
          )}
        </ul>
      </div>
    </div>
  </section>`;

const contactSection = () => html`
  <section class="section section-contact" id="contact" aria-labelledby="contact-title">
    <div class="container contact-grid">
      <div>
        ${sectionHeader({ id: 'contact', index: '06', eyebrow: 'Contact', title: 'Let’s build something useful.', lead: 'Open to product design and design-engineering roles, freelance projects and collaborations on AI-powered products.' })}
        <ul class="contact-links" role="list">
          <li>${link({ href: `mailto:${site.email}`, label: site.email, className: 'contact-link', iconName: 'mail' })}</li>
          ${site.social.map((s) => html`<li>${link({ href: s.href, label: s.label, className: 'contact-link' })}</li>`)}
        </ul>
      </div>
      <form class="contact-form" data-contact-form data-endpoint="${site.formEndpoint}" novalidate>
        <div class="field">
          <label for="cf-name">Name</label>
          <input id="cf-name" name="name" type="text" autocomplete="name" required>
        </div>
        <div class="field">
          <label for="cf-email">Email</label>
          <input id="cf-email" name="email" type="email" autocomplete="email" required>
        </div>
        <div class="field">
          <label for="cf-message">Message</label>
          <textarea id="cf-message" name="message" rows="5" required></textarea>
        </div>
        <div class="hp" aria-hidden="true">
          <label for="cf-company">Company</label>
          <input id="cf-company" name="_honey" type="text" tabindex="-1" autocomplete="off">
        </div>
        <button class="btn btn-primary" type="submit">Send message ${icon('arrow', 18)}</button>
        <p class="form-status" role="status" aria-live="polite" data-form-status></p>
      </form>
    </div>
  </section>`;

export const homeBody = () => html`
  ${heroSection()}
  ${trustSection()}
  ${workSection()}
  ${engineeringSection()}
  ${workflowSection()}
  ${toolsSection()}
  ${aboutSection()}
  ${contactSection()}`;
