"""Build a case-study gallery page from a project.json (validates first; refuses to write on errors).

  python tools/showcase/common/build_gallery.py tools/showcase/projects/<id>/project.json [--out other.html]

The page uses the shared engine (assets/showcase/gallery3.js + gallery3.css + gallery.css + showcase.css) and the
project's motion preset, written into the page as <script id="sc-motion">. Without --out it writes cfg["page"]
in the repository root. With --out elsewhere, local paths are rewritten relative to that file."""
import argparse, html, json, os, sys
sys.path.insert(0, os.path.dirname(__file__))
from project import ROOT, is_url, load, report, resolve

ENGINE_CSS = ['assets/showcase/showcase.css?v=3', 'assets/showcase/gallery.css?v=2', 'assets/showcase/gallery3.css?v=3']
ENGINE_JS = 'assets/showcase/gallery3.js?v=3'
esc = lambda s: html.escape(str(s), quote=True)

def journey(cfg):
    """The way on from the presentation to the case study: cfg["journey"] ({href, label, eyebrow}), or false for
    none; by default the project's own <id>-case-study.html when it exists."""
    j = cfg.get('journey')
    if j is False: return None
    if isinstance(j, dict): return {'label': 'Explore the journey', **j}
    href = f'{cfg["id"]}-case-study.html'
    return {'href': href, 'label': 'Explore the journey'} if os.path.isfile(os.path.join(ROOT, href)) else None

def build(cfg, out_path):
    out_dir = os.path.dirname(os.path.abspath(out_path))
    def u(p):
        if is_url(p): return p
        q = ('?' + p.split('?', 1)[1]) if '?' in p else ''
        return os.path.relpath(os.path.join(ROOT, resolve(cfg, p)), out_dir) + q
    L = ['<!doctype html>', '<html lang="en">', '<head>', '<meta charset="utf-8">',
         '<meta name="viewport" content="width=device-width,initial-scale=1">']
    if cfg.get('noindex', True): L.append('<meta name="robots" content="noindex,nofollow">')
    L.append(f'<title>{esc(cfg["title"])} | Lisandro Alvo</title>')
    if cfg.get('fontsHref'):
        L.append('<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>')
        L.append(f'<link href="{esc(cfg["fontsHref"])}" rel="stylesheet">')
    for p in ENGINE_CSS + cfg.get('styles', []): L.append(f'<link rel="stylesheet" href="{esc(u(p))}">')
    motion = {k: cfg['_motion'][k] for k in sorted(cfg['_motion'])}
    L.append(f'<script type="application/json" id="sc-motion">{json.dumps(motion, separators=(",", ":"))}</script>')
    L += ['</head>', f'<body data-project="{esc(cfg["id"])}">', '<header class="sc-top">']
    back = cfg.get('back', {'href': 'index.html#work', 'label': 'Back to the field'})
    L.append(f'  <a class="sc-back" href="{esc(u(back["href"]))}"><i aria-hidden="true">←</i>{esc(back["label"])}</a>')
    # the presentation comes first from the field; the case study is the way to go deeper
    jy = journey(cfg)
    right = (f'<span class="sc-count">{esc(cfg["counter"])}</span>' if cfg.get('counter') else '') + \
            (f'<a class="sc-journey" href="{esc(u(jy["href"]))}">{esc(jy["label"])} <i aria-hidden="true">→</i></a>' if jy else '')
    if right: L.append(f'  <div class="sc-top-r">{right}</div>')
    L += ['</header>', '<main class="sc-view">', '  <div class="sc-track">',
          '    <section class="sc-intro" aria-label="Project introduction">', '      <div>']
    lg = cfg.get('logo')
    logo = (f'<img class="sc-logo" src="{esc(u(lg["src"]))}" alt="{esc(lg["alt"])}" width="{lg["width"]}" height="{lg["height"]}"'
            + (f' style="height:{lg["displayHeight"]}px"' if lg.get('displayHeight') else '') + '>') if lg else ''
    L.append(f'        <div class="t" data-k=".2">{logo}<h1>{esc(cfg["title"])}</h1></div>')
    L.append(f'        <div class="t" data-k=".13"><p>{esc(cfg["description"])}</p></div>')
    L += ['      </div>', '      <div class="sc-meta t" data-k=".06"><dl>']
    meta = cfg['meta'] + ([['Year', cfg['year']]] if cfg.get('year') else [])
    for k, v in meta: L.append(f'        <div><dt>{esc(k)}</dt><dd>{esc(v)}</dd></div>')
    L += ['      </dl></div>', '    </section>', '']
    for n, s in enumerate(cfg['slides'], 1):
        num = f'{n:02d}'; t = s['type']
        if t == 'custom':
            frag = open(os.path.join(ROOT, resolve(cfg, s['html']))).read().rstrip('\n')
            L += [frag, '']; continue
        cap = f'      <figcaption><b>{num}</b> {esc(s["caption"])}</figcaption>' if s.get('caption') else None
        if t == 'video':
            L += [f'    <figure class="sc-scene video" id="{esc(s["id"])}">', '      <div class="sc-frame">',
                  f'        <video muted playsinline loop preload="none" poster="{esc(u(s["poster"]))}" aria-label="{esc(s["label"])}">']
            for src in s['sources']: L.append(f'          <source data-src="{esc(u(src["src"]))}" type="{esc(src["type"])}">')
            L += ['        </video>', '        <button class="sc-play" type="button" aria-pressed="false"><i aria-hidden="true"></i><span>Play</span></button>',
                  '        <button class="sc-replay" type="button" aria-label="Replay from the start">↺</button>', '      </div>']
        else:
            tall = ' tall' if s.get('format') == 'tall' else ''
            w, h = (1820, 1456) if tall else (1820, 1024)
            L += [f'    <figure class="sc-scene image{tall}" id="{esc(s["id"])}">', '      <div class="sc-frame">',
                  f'        <img data-src="{esc(u(s["src"]))}" alt="{esc(s["alt"])}" width="{s.get("width", w)}" height="{s.get("height", h)}" decoding="async">',
                  '      </div>']
        if cap: L.append(cap)
        L += ['    </figure>', '']
    nx = cfg['next']
    if jy:
        L += ['    <div class="sc-next sc-end">', f'      <span>{esc(jy.get("eyebrow", "The full case study"))}</span>',
              f'      <a class="sc-end-go" href="{esc(u(jy["href"]))}">{esc(jy["label"])} <i aria-hidden="true">→</i></a>',
              f'      <p class="sc-end-next"><span>Next project</span><a href="{esc(u(nx["href"]))}">{esc(nx["title"])} <i aria-hidden="true">→</i></a></p>',
              '    </div>']
    else:
        L.append(f'    <div class="sc-next"><span>Next project</span><a href="{esc(u(nx["href"]))}">{esc(nx["title"])} <i aria-hidden="true">→</i></a></div>')
    L += [
          '  </div>', '</main>', '<div class="sc-hint" aria-hidden="true">Scroll to explore <b>→</b></div>',
          f'<script type="module" src="{esc(u(ENGINE_JS))}"></script>']
    for p in cfg.get('scripts', []): L.append(f'<script type="module" src="{esc(u(p))}"></script>')
    L += ['</body>', '</html>', '']
    with open(out_path, 'w') as f: f.write('\n'.join(L))
    return out_path

if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('config'); ap.add_argument('--out'); a = ap.parse_args()
    cfg, errors = report(a.config)
    if errors: sys.exit('not built: fix the errors above')
    print('wrote', build(cfg, a.out or os.path.join(ROOT, cfg['page'])))
