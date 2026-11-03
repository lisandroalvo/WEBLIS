(() => {
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Header state
  const header = $('[data-header]');
  const onScroll = () => header && header.classList.toggle('is-scrolled', window.scrollY > 8);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  // Mobile navigation
  const toggle = $('[data-menu-toggle]');
  const nav = $('[data-nav]');
  if (toggle && nav) {
    const setOpen = (open) => {
      toggle.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('is-open', open);
    };
    toggle.addEventListener('click', () => setOpen(toggle.getAttribute('aria-expanded') !== 'true'));
    nav.addEventListener('click', (e) => e.target.closest('a') && setOpen(false));
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && nav.classList.contains('is-open')) {
        setOpen(false);
        toggle.focus();
      }
    });
  }

  // Active section highlighting in the nav
  const navLinks = $$('.site-nav ul a[href^="#"]');
  if (navLinks.length && 'IntersectionObserver' in window) {
    const byId = new Map(navLinks.map((a) => [a.getAttribute('href').slice(1), a]));
    const io = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        navLinks.forEach((a) => a.removeAttribute('aria-current'));
        byId.get(entry.target.id)?.setAttribute('aria-current', 'true');
      }),
      { rootMargin: '-45% 0px -50% 0px' },
    );
    byId.forEach((_, id) => { const el = document.getElementById(id); if (el) io.observe(el); });
  }

  // Workflow tabs (WAI-ARIA tabs pattern; without JS all panels stay visible)
  $$('[data-tabs]').forEach((root) => {
    const tablist = $('[data-tablist]', root);
    const tabs = $$('[role="tab"]', tablist);
    const panels = $$('[data-panel]', root);
    tablist.hidden = false;
    const select = (index, focus) => {
      tabs.forEach((tab, i) => {
        const active = i === index;
        tab.setAttribute('aria-selected', String(active));
        tab.tabIndex = active ? 0 : -1;
        panels[i].hidden = !active;
      });
      if (focus) tabs[index].focus();
    };
    tabs.forEach((tab, i) => {
      tab.addEventListener('click', () => select(i, false));
      tab.addEventListener('keydown', (e) => {
        const keys = { ArrowRight: i + 1, ArrowDown: i + 1, ArrowLeft: i - 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 };
        if (!(e.key in keys)) return;
        e.preventDefault();
        select((keys[e.key] + tabs.length) % tabs.length, true);
      });
    });
    panels.forEach((panel) => panel.setAttribute('tabindex', '0'));
    select(0, false);
  });

  // YouTube: load the player only when requested
  $$('.video-facade').forEach((btn) => {
    btn.addEventListener('click', () => {
      const wrap = document.createElement('div');
      wrap.className = 'video-frame';
      const iframe = document.createElement('iframe');
      iframe.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(btn.dataset.video)}?autoplay=1&rel=0&modestbranding=1`;
      iframe.title = btn.dataset.title;
      iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      iframe.allowFullscreen = true;
      wrap.appendChild(iframe);
      btn.replaceWith(wrap);
      iframe.focus();
    });
  });

  // Contact form — same FormSubmit endpoint and payload (name, email, message) as the previous site
  const form = $('[data-contact-form]');
  if (form) {
    const status = $('[data-form-status]', form);
    const submit = $('button[type="submit"]', form);
    const submitLabel = submit.innerHTML;
    const setStatus = (text, kind) => {
      status.textContent = text;
      status.className = `form-status${kind ? ` is-${kind}` : ''}`;
    };
    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      const fields = $$('input[required], textarea[required]', form);
      let firstInvalid = null;
      fields.forEach((field) => {
        const valid = field.value.trim() !== '' && field.checkValidity();
        field.setAttribute('aria-invalid', String(!valid));
        if (!valid && !firstInvalid) firstInvalid = field;
      });
      if (firstInvalid) {
        setStatus('Please fill in your name, a valid email and a message.', 'error');
        firstInvalid.focus();
        return;
      }
      const data = Object.fromEntries(new FormData(form));
      const honey = data._honey;
      delete data._honey;
      if (honey) return setStatus('Thanks — your message has been sent.', 'success');

      submit.disabled = true;
      submit.textContent = 'Sending…';
      setStatus('', null);
      try {
        const response = await fetch(form.dataset.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(data),
        });
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        form.reset();
        fields.forEach((f) => f.removeAttribute('aria-invalid'));
        setStatus('Thanks — your message has been sent. I’ll get back to you soon.', 'success');
      } catch {
        setStatus('Something went wrong sending your message. Please try again or email me directly.', 'error');
      } finally {
        submit.disabled = false;
        submit.innerHTML = submitLabel;
      }
    });
  }

  // Subtle reveal on scroll
  if (!reducedMotion && 'IntersectionObserver' in window) {
    const targets = $$('.section-head, .case-card, .cap-panel, .security, .workflow, .tool-card, .community-card, .about-grid, .channel, .contact-form');
    const io = new IntersectionObserver(
      (entries) => entries.forEach((entry) => {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          io.unobserve(entry.target);
        }
      }),
      { rootMargin: '0px 0px -8% 0px' },
    );
    targets.forEach((el) => { el.setAttribute('data-reveal', ''); io.observe(el); });
  }
})();
