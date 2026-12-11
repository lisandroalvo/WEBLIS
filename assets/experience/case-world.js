/* ==========================================================================
   case-world.js — enters a project as a scene of the same world.
   Classic script in <head>: marks the document before first paint, sets the
   project accent, then lazily mounts the 3D world framed on the project's monolith
   and makes "back" return to the exact place the visitor left on the index.
   ========================================================================== */
(() => {
  const root = document.documentElement;
  root.classList.add('cw');
  const file = location.pathname.split('/').pop().replace('-case-study.html', '');
  const ACC = {
    'dek-noi': '#e8462b', 'dek-noi-rewards': '#f2b632', 'gifts-for-good': '#c9a46a', volindo: '#d4b25a', mediary: '#3fbfa4',
    bankshift: '#8fb3ff', 'second-servings': '#7fc46b', captain: '#e3a07c', 'kitchen-tune-up': '#e06a4a', travelers: '#5fa8e8',
  };
  const NAME = {
    'dek-noi': ['DEK NOI'], 'dek-noi-rewards': ['REWARDS'], 'gifts-for-good': ['GIFTS', 'FOR GOOD'], volindo: ['VOLINDO'], mediary: ['MEDIARY'],
    bankshift: ['BANKSHIFT'], 'second-servings': ['SECOND', 'SERVINGS'], captain: ['CAPTAIN'], 'kitchen-tune-up': ['KITCHEN', 'TUNE-UP'], travelers: ['TRAVELERS'],
  };
  const acc = ACC[file] || '#ff4f1a';
  root.style.setProperty('--acc', acc);

  // Back: if we came from the index, go back in history so the browser
  // restores the exact scroll position (and the view transition plays).
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="index.html"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    let fromIndex = false;
    try { const r = new URL(document.referrer); fromIndex = r.origin === location.origin && /(^\/$|index\.html$)/.test(r.pathname); } catch { /* no referrer */ }
    if (fromIndex && history.length > 1) { e.preventDefault(); history.back(); }
  });

  const mount = () => {
    const first = document.querySelector('header a[href^="index.html"]');
    if (first && /back|featured|lisandro/i.test(first.textContent)) first.textContent = '← Index of work';
    import('../beyond/case.js?v=7').then((m) => m.mountWorld({ file: location.pathname.split('/').pop() })).catch((err) => console.warn(err));
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount, { once: true }); else mount();
})();
