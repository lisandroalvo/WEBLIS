/* ==========================================================================
   transitions.js — case study side of the home ⇄ case study morph.
   Arriving from a work card: the hero screen takes view-transition-name
   xp-hero so it grows out of the card. Leaving for the home page: the hero
   is named again and the home page names the matching card on arrival.
   Pure progressive enhancement; nothing happens without View Transitions.
   ========================================================================== */
(() => {
  if (!('onpagereveal' in window)) return;
  // a cross-document transition that a new navigation interrupts is skipped; observe it on both sides so it is not an error
  addEventListener('pageswap', (e) => { e.viewTransition?.ready.catch(() => {}); e.viewTransition?.finished.catch(() => {}); });
  const file = location.pathname.split('/').pop();
  const hero = () => document.querySelector('.hero .screen img, .hero img, main img');
  const title = () => document.querySelector('h1');

  const home = file === '' || file === 'index.html';
  addEventListener('pagereveal', (e) => {
    if (!e.viewTransition) return;
    e.viewTransition.ready.catch(() => {}); e.viewTransition.updateCallbackDone?.catch(() => {});   // skipped when a navigation interrupts it: not an error
    if (home) {
      // Back on the home page: the card we left from receives the hero.
      let back = null;
      try { back = sessionStorage.getItem('xp:back'); sessionStorage.removeItem('xp:back'); } catch { /* storage off */ }
      const shot = back && [...document.querySelectorAll(`a[href="${CSS.escape(back)}"] img`)].find((i) => i.checkVisibility?.() && i.getBoundingClientRect().width > 20);
      if (!shot) return;
      shot.style.viewTransitionName = 'xp-hero';
      e.viewTransition.finished.finally(() => shot.style.removeProperty('view-transition-name')).catch(() => {});   // a skipped transition (Back mid-way) is not an error
      return;
    }
    let from = null;
    try { from = sessionStorage.getItem('xp:from'); sessionStorage.removeItem('xp:from'); } catch { /* storage off */ }
    if (from !== file) return;
    const img = hero(), h1 = title();
    if (img) img.style.viewTransitionName = 'xp-hero';
    if (h1) h1.style.viewTransitionName = 'xp-title';
    e.viewTransition.finished.finally(() => {
      img?.style.removeProperty('view-transition-name');
      h1?.style.removeProperty('view-transition-name');
    }).catch(() => {});
  });

  if (home) return; // the home page sets its own names on click (motion.js)
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="index.html"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const img = hero();
    if (img && img.getBoundingClientRect().bottom > 0) img.style.viewTransitionName = 'xp-hero';
    try { sessionStorage.setItem('xp:back', file); } catch { /* storage off */ }
  });
})();
