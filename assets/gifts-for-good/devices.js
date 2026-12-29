/* Gifts for Good: device mockups and step-by-step flows built from the Figma screens */
(function () {
  const F = 'assets/gifts-for-good/flows/';
  const W = 83; // a 1200px page inside a 1440px laptop screen

  const CAMPAIGN = [
    { id: 'reminders', label: 'Reminder emails',
      d: [['d-notif-1', 'Open reminders', 'The bell on each campaign card opens its reminder emails.'],
          ['d-notif-5', 'Nothing scheduled yet', 'Sent reminders stay listed; an empty upcoming list invites the next one.'],
          ['d-notif-2', 'Add a reminder', 'Each new reminder appears as its own row, with a counter for the limit.'],
          ['d-notif-3', 'Pick the date and time', 'A calendar and a time picker open from the reminder field.'],
          ['d-notif-7', 'Up to four reminders', 'At 4/4 the counter turns red and the add button steps back.']],
      m: [['m-reminder', 'Reminder emails', 'The same dialog, sized for a phone.'],
          ['m-calendar', 'Date picker', 'The calendar opens below the field.'],
          ['m-reminders2', 'Remove a reminder', 'Each upcoming reminder can be removed on its own.']] },
    { id: 'bounced', label: 'Fix bounced emails',
      d: [['d-alert-1', 'An alert on the campaign', 'The red alert counts emails that bounced.'],
          ['d-alert-2', 'Fix 2 bounced emails', 'Each bounced address gets a field for the new one.'],
          ['d-alert-4', 'Resend one', 'Type the corrected address and resend from the row.'],
          ['d-alert-6', 'Resend selected', 'Select rows to resend several at once.'],
          ['d-alert-8', 'Resent', 'The row confirms the gift was resent.'],
          ['d-alert-9', 'Who sent it, and when', 'Hovering the info icon shows the send details.']],
      m: [['m-bounce-1', 'Bounced emails on mobile', 'Rows become stacked cards.'],
          ['m-bounce-2', 'Enter the new address', 'The field labels itself while you type.']] },
    { id: 'pledge', label: 'Impact pledge',
      d: [['d-pledge-1', 'Hover the impact pledge', 'A tooltip invites people to learn about their pledge.'],
          ['d-pledge-2', 'Your impact pledge', 'A dialog explains where unredeemed credit goes.']],
      m: [['m-pledge', 'Impact pledge on mobile', 'The dialog fills the screen.']] },
    { id: 'analytics', label: 'Analytics',
      d: [['d-analytics-1', 'Open analytics', 'The chart button sits with the other campaign actions.'],
          ['d-analytics-2', 'Metrics in place', 'Campaign results expand inside the card.']],
      m: [['m-analytics', 'Analytics on mobile', 'The metrics stack two by two.']] },
    { id: 'download', label: 'Download',
      d: [['d-download-1', 'Download', 'Reports are one click from the campaign.'],
          ['d-download-2', 'Export as CSV', 'Redemption, impact and thank-you reports.']],
      m: [['m-download', 'Export on mobile', 'The same menu, under the action row.']] },
    { id: 'more', label: 'More actions',
      d: [['d-more-1', 'More', 'Less frequent actions live behind one button.'],
          ['d-more-2', 'Campaign actions', 'Rename, clone, edit, preview, manage contacts or pause.']],
      m: [['m-more', 'More on mobile', 'The menu opens below the action row.']] },
    { id: 'search', label: 'Search & status',
      d: [['d-search-1', 'Search campaigns', 'The search field highlights when active.'],
          ['d-status-1', 'Filter by status', 'All statuses, active, scheduled or paused.'],
          ['d-search-2', 'Expanded sidebar', 'The same view with the navigation open.'],
          ['d-status-2', 'Status filter, expanded', 'Filters keep working with the sidebar open.']],
      m: [] }
  ];

  const RECIPIENT = [
    { id: 'collection', label: 'Gift collection', scroll: true,
      d: [['g-landing', 'Your gift that gives back', 'Every gift in the collection, in one grid.', W],
          ['g-tangible', 'Tangible gifts', 'Tabs narrow the collection by type.', W],
          ['g-experience', 'Experience gifts', 'The sender’s chosen nonprofit sits under the gifts.', W],
          ['g-categories', 'Category', 'A dropdown filters by category.', W],
          ['g-cause', 'Cause', 'Or by the cause a gift supports.', W]],
      m: [] },
    { id: 'personalise', label: 'Personalise', scroll: true,
      d: [['g-message', 'Gift message', 'A sender’s logo and a message button join the header.', W],
          ['g-banner', 'Banner', 'An optional banner image sits beside the title.', W],
          ['g-crop', 'Crop your logo', 'Uploaded logos are cropped in place.', W],
          ['g-testemail', 'Send a test email', 'Senders can try the full experience before it goes out.', W]],
      m: [] },
    { id: 'unboxing', label: 'Preview & unboxing', scroll: true,
      d: [['g-preview', 'Email preview', 'A tip points to “Choose a Gift” to preview the unboxing.'],
          ['g-unboxing', 'Unboxing', 'The recipient’s first screen: unwrap the gift.'],
          ['g-pro', 'Pro features unlocked', 'With pro features, a personal message joins the unwrap.'],
          ['g-animation', 'Animation', 'The unboxing animation, built from the impact stories.']],
      m: [['mg-email', 'The gift email', 'What the recipient opens first.'],
          ['mg-preview-1', 'Preview on mobile', 'The same email inside the preview.'],
          ['mg-preview-2', 'Unwrap', 'The unboxing screen in the preview.'],
          ['mg-unboxing', 'Choose a gift', 'The mobile unboxing screen.']] }
  ];

  const el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };

  function device(kind, steps, scroll) {
    const wrap = el('div', 'device-col');
    const frame = kind === 'nb'
      ? el('figure', 'nb', '<div class="nb-lid"><div class="nb-screen"></div></div><div class="nb-base"></div>')
      : el('figure', 'ph', '<div class="ph-screen"><span class="ph-island"></span></div>');
    const screen = frame.querySelector(kind === 'nb' ? '.nb-screen' : '.ph-screen');
    const stage = el('div', 'stage' + (scroll || kind === 'ph' ? ' scroll' : ''));
    if (kind === 'ph' && steps.every(s => s[0].startsWith('m-'))) { screen.classList.add('has-notch'); stage.classList.remove('scroll'); }
    steps.forEach((s, i) => {
      const img = new Image();
      img.src = F + s[0] + '.webp'; img.alt = s[1] + '. ' + s[2]; img.decoding = 'async';
      if (i) img.loading = 'lazy';
      if (s[3]) { img.style.width = s[3] + '%'; img.style.left = ((100 - s[3]) / 2) + '%'; }
      stage.appendChild(img);
    });
    if (scroll && kind === 'nb') screen.style.background = '#f3f4f8';
    const hit = el('button', 'hit'); hit.type = 'button'; hit.setAttribute('aria-label', 'Next step');
    stage.appendChild(hit); screen.appendChild(stage);
    const cap = el('p', 'step-cap'); cap.setAttribute('aria-live', 'polite');
    const bar = el('div', 'step-bar');
    const prev = el('button', 'nav', '←'); prev.type = 'button'; prev.setAttribute('aria-label', 'Previous step');
    const next = el('button', 'nav', '→'); next.type = 'button'; next.setAttribute('aria-label', 'Next step');
    const dots = el('div', 'dots');
    steps.forEach((s, i) => { const b = el('button'); b.type = 'button'; b.setAttribute('aria-label', 'Step ' + (i + 1) + ': ' + s[1]); b.onclick = () => go(i); dots.appendChild(b); });
    bar.append(prev, dots, next);
    wrap.append(el('p', 'device-label', kind === 'nb' ? 'Desktop' : 'Mobile'), frame, bar, cap);
    let at = 0;
    function go(i) {
      at = (i + steps.length) % steps.length;
      [...stage.querySelectorAll('img')].forEach((im, k) => im.classList.toggle('on', k === at));
      [...dots.children].forEach((d, k) => d.setAttribute('aria-current', k === at ? 'true' : 'false'));
      prev.disabled = steps.length < 2; next.disabled = steps.length < 2;
      cap.innerHTML = '<b>' + steps[at][1] + '</b>' + steps[at][2];
      stage.scrollTop = 0;
    }
    prev.onclick = () => go(at - 1); next.onclick = () => go(at + 1); hit.onclick = () => go(at + 1);
    if (scroll || kind === 'ph') stage.addEventListener('dblclick', () => go(at + 1));
    go(0);
    return wrap;
  }

  function player(host, flows) {
    const tabs = el('div', 'flow-tabs'); tabs.setAttribute('role', 'tablist');
    const stage = el('div', 'flow-stage lc-mask lc-in');
    host.append(tabs, stage);
    function show(f) {
      [...tabs.children].forEach(b => b.setAttribute('aria-selected', b.dataset.id === f.id ? 'true' : 'false'));
      stage.innerHTML = '';
      stage.className = 'flow-stage lc-mask lc-in' + (f.m.length ? '' : ' solo-nb'); // own layout: keep the page reveal off the devices
      stage.appendChild(device('nb', f.d, f.scroll));
      if (f.m.length) stage.appendChild(device('ph', f.m, true));
    }
    flows.forEach(f => {
      const b = el('button', '', f.label); b.type = 'button'; b.dataset.id = f.id; b.setAttribute('role', 'tab');
      b.onclick = () => show(f); tabs.appendChild(b);
    });
    show(flows[0]);
  }

  function dressExisting() {
    document.querySelectorAll('.hero-screen, #discover > figure, #impact > figure, #manage > figure').forEach(fig => {
      const btn = fig.querySelector('.screen'); if (!btn || fig.querySelector('.nb')) return;
      const nb = el('div', 'nb gfg-nb', '<div class="nb-lid"><div class="nb-screen" style="aspect-ratio:auto"></div></div><div class="nb-base"></div>');
      btn.replaceWith(nb); nb.querySelector('.nb-screen').appendChild(btn);
      // the page's sizing rule sizes these screens from the image itself, so a lazy one is 2 px tall until it
      // arrives and the chapter jumps as it grows; they are small, so load them with the page
      const im = btn.querySelector('img'); if (im && !im.complete) im.loading = 'eager';
    });
    document.querySelectorAll('.mobile-gallery .mobile-viewport').forEach(v => {
      if (v.classList.contains('as-phone')) return;
      const inner = el('div', 'ph-inner'); while (v.firstChild) inner.appendChild(v.firstChild);
      v.appendChild(inner); v.classList.add('as-phone');
      v.removeAttribute('tabindex'); inner.tabIndex = 0;
    });
  }

  function init() {
    dressExisting();
    const a = document.getElementById('flow-campaigns'); if (a) player(a, CAMPAIGN);
    const b = document.getElementById('flow-recipient'); if (b) player(b, RECIPIENT);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
