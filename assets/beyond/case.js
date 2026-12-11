/* Beyond the Interface: case studies and other pages live in the same world.
   The camera stands back from the project's own monolith, lit and in focus,
   with the rest of the plain softened behind the text. */
import { World, webglOK } from './world.js?v=7';
import { audio } from './audio.js?v=1';
import { PROJECTS } from './projects.js?v=1';

const root = document.documentElement;

function soundToggle() {
  const b = document.createElement('button');
  b.className = 'bt-sound'; b.type = 'button'; b.dataset.sound = 'none';
  b.innerHTML = '<span class="bt-sound-bars" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span class="bt-sound-label">Sound</span>';
  const sync = (on) => { b.setAttribute('aria-pressed', String(on)); b.setAttribute('aria-label', on ? 'Sound on. Turn sound off' : 'Sound off. Turn sound on'); b.classList.toggle('is-on', on); };
  sync(audio.on); audio.onChange(sync);
  b.addEventListener('click', () => audio.toggle());
  document.body.append(b);
}

export function mountWorld({ file = null, pose = 'next', dim = .58 } = {}) {
  root.classList.add('bti');
  soundToggle(); audio.wire(); audio.arm();
  document.addEventListener('click', (e) => { if (e.target.closest('header a[href^="index.html"], a[href="index.html#work"]')) audio.play('back'); }, true);
  if (!webglOK()) { root.classList.add('bt-nogl'); return null; }

  const canvas = document.createElement('canvas');
  canvas.className = 'bt-world bt-world--backdrop'; canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  let world;
  try { world = new World(canvas, { mode: 'backdrop' }); } catch { canvas.remove(); root.classList.add('bt-nogl'); return null; }
  world.setProjects(PROJECTS);
  const i = PROJECTS.findIndex((p) => p.href === file);
  if (i >= 0) {
    world.focusShift = innerWidth < 760 ? 0 : 6.5; world.focusDistance = innerWidth < 760 ? 22 : 19;
    world.focusSlab(i); world.focusDist = world.focusDistance;
  } else world.setPose(pose);
  world.dimTarget = dim; world.dim = dim;
  // reading pulls the camera up and back, slowly
  let raf = 0;
  addEventListener('scroll', () => {
    if (raf) return;
    raf = requestAnimationFrame(() => {
      raf = 0;
      const p = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
      world.rise = p * 7; world.dimTarget = Math.min(.72, dim + p * .25);
    });
  }, { passive: true });
  addEventListener('pagehide', (e) => { if (!e.persisted) world.destroy(); });
  window.__btiWorld = world;
  return world;
}
