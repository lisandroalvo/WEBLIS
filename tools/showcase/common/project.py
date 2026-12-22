"""Showcase project configuration: load, merge the motion preset, validate.

  python tools/showcase/common/project.py tools/showcase/projects/<id>/project.json   # validate, exit 1 on errors

A project.json describes one case-study gallery (format: docs/portfolio/project-configuration.md; example:
tools/showcase/projects/travelers/project.json; starter: tools/showcase/projects/_starter/project.json).
Paths are relative to the repository root unless they start with http(s):// or are relative to the config
file's folder with "./". Validation stops broken pages: missing files, unknown slide types or motion keys,
duplicate ids, assets taken from another project's folder, third-party media without a licence record."""
import json, os, re, sys

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
PRESETS = os.path.join(ROOT, 'tools', 'showcase', 'presets', 'motion.json')
SLIDE_TYPES = {'video', 'image', 'custom'}
REQUIRED = ['id', 'title', 'page', 'description', 'meta', 'assetRoot', 'motion', 'slides', 'next']
SHARED = ('assets/showcase/showcase.css', 'assets/showcase/gallery.css', 'assets/showcase/gallery3.css', 'assets/showcase/gallery3.js')
BIG_MB = 12

def is_url(p): return bool(re.match(r'https?://', p or ''))

def resolve(cfg, p):
    """Repository-relative path for p (strips ?v= cache busting)."""
    p = (p or '').split('?')[0]
    if p.startswith('./'): return os.path.relpath(os.path.join(cfg['_dir'], p[2:]), ROOT)
    return p

def load(path):
    with open(path) as f: cfg = json.load(f)
    cfg['_path'] = os.path.abspath(path); cfg['_dir'] = os.path.dirname(cfg['_path'])
    presets = json.load(open(PRESETS)); m = cfg.get('motion') or {}
    name = m.get('preset', 'explore')
    cfg['_motion'] = {k: v for k, v in presets.get(name, {}).items() if not k.startswith('_')}
    cfg['_motion'].update(m.get('overrides') or {})
    cfg['_presets'] = presets
    return cfg

def files_of(cfg):
    """(repo path, what it is) for every local file the page will load."""
    out = []
    for p in cfg.get('styles', []) + cfg.get('scripts', []): out.append((resolve(cfg, p), 'page asset'))
    if cfg.get('logo'): out.append((resolve(cfg, cfg['logo']['src']), 'logo'))
    for s in cfg.get('slides', []):
        if s.get('poster'): out.append((resolve(cfg, s['poster']), f"slide {s.get('id')} poster"))
        for src in s.get('sources', []): out.append((resolve(cfg, src['src']), f"slide {s.get('id')} video"))
        if s.get('src'): out.append((resolve(cfg, s['src']), f"slide {s.get('id')} image"))
        if s.get('html'): out.append((resolve(cfg, s['html']), f"slide {s.get('id')} fragment"))
    return [(p, w) for p, w in out if not is_url(p)]

def validate(cfg):
    errors, warnings = [], []
    E, W = errors.append, warnings.append
    for k in REQUIRED:
        if k not in cfg or cfg[k] in (None, '', []): E(f'missing required field "{k}"')
    if errors: return errors, warnings
    if not re.fullmatch(r'[a-z0-9][a-z0-9-]*', cfg['id']): E(f'id "{cfg["id"]}" must be lowercase letters, digits and dashes')
    presets = cfg['_presets']; m = cfg['motion']
    if m.get('preset', 'explore') not in presets: E(f'unknown motion preset "{m.get("preset")}" (have: {", ".join(k for k in presets if not k.startswith("_"))})')
    known = set(presets['explore']) - {'_for'}
    for k in (m.get('overrides') or {}):
        if k not in known: E(f'unknown motion key "{k}" (known: {", ".join(sorted(known))})')
    if not cfg.get('year'): W('year not set: leave it out of the page until verified')
    ids = [s.get('id') for s in cfg['slides']]
    for i in set(i for i in ids if ids.count(i) > 1): E(f'duplicate slide id "{i}"')
    licences = {l.get('id'): l for l in cfg.get('licenses', [])}
    for l in cfg.get('licenses', []):
        for k in ('id', 'asset', 'creator', 'source', 'license'):
            if not l.get(k): E(f'licence record {l.get("id") or "?"} is missing "{k}"')
    for s in cfg['slides']:
        sid = s.get('id') or '?'; t = s.get('type')
        if t not in SLIDE_TYPES: E(f'slide {sid}: type "{t}" is not one of {sorted(SLIDE_TYPES)}'); continue
        if t == 'video':
            if not s.get('sources'): E(f'slide {sid}: video needs "sources"')
            if not any(x.get('type') == 'video/mp4' for x in s.get('sources', [])): E(f'slide {sid}: needs an mp4 source (Safari)')
            if not s.get('poster'): E(f'slide {sid}: video needs a "poster"')
            if not s.get('label'): E(f'slide {sid}: video needs "label" (what the film shows, for screen readers)')
        if t == 'image':
            if not s.get('src'): E(f'slide {sid}: image needs "src"')
            if not s.get('alt'): E(f'slide {sid}: image needs "alt"')
            if s.get('format', 'standard') not in ('standard', 'tall'): E(f'slide {sid}: format must be "standard" or "tall"')
        if t == 'custom' and not s.get('html'): E(f'slide {sid}: custom slide needs "html" (a fragment file)')
        for c in s.get('credits', []):
            if c not in licences: E(f'slide {sid}: credit "{c}" has no licence record')
    root = cfg['assetRoot'].rstrip('/') + '/'
    for p, what in files_of(cfg):
        full = os.path.join(ROOT, p)
        if not os.path.isfile(full): E(f'{what}: file not found: {p}'); continue
        if p.startswith('assets/showcase/') and not p.startswith(root) and p not in SHARED \
                and not any(p.startswith(r.rstrip('/') + '/') for r in cfg.get('extraAssetRoots', [])):
            E(f'{what}: {p} is outside this project\'s asset root {root} (another project\'s asset?)')
        mb = os.path.getsize(full) / 1e6
        if mb > BIG_MB and not p.endswith('.html'): W(f'{what}: {p} is {mb:.1f} MB (over {BIG_MB} MB for the web)')
    nx = cfg['next']
    if not is_url(nx.get('href', '')) and not os.path.isfile(os.path.join(ROOT, nx.get('href', '').split('#')[0])):
        E(f'next project page not found: {nx.get("href")}')
    return errors, warnings

def report(path):
    cfg = load(path); errors, warnings = validate(cfg)
    for w in warnings: print('  warning:', w)
    for e in errors: print('  ERROR:', e)
    print(f'{cfg.get("id", path)}: {len(errors)} error(s), {len(warnings)} warning(s)')
    return cfg, errors

if __name__ == '__main__':
    bad = 0
    for p in sys.argv[1:]: bad += bool(report(p)[1])
    sys.exit(1 if bad else 0)
