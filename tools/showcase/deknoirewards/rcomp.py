"""Shared compositing for the Dek Noi Rewards films: per-word type (gifts/gcomp's Type), the "receipt feed"
transition, the noon grade and the end card. The receipt feed is this project's signature cut: a strip of till
receipt prints down over the shot, its torn zigzag edge leading, and is torn off, falling away to show the next one
(blank print rows only: no text or logo). Grade: warm sunlit whites, the programme's red and yellow kept rich and
everything else held back a little, cool clean shade, a light warm vignette, fine grain. SCALE (K) = 1 or 2."""
import os, sys, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gifts'))
from gcomp import K, W, H, FPS, seg, ease, inout, Type, write   # noqa: F401
RED = (200, 38, 30)
BRAND = os.path.expanduser('~/Projects/.weblis-prod/src/dek-noi-rewards/brand')

def _paper():
    """A frame-wide strip of thermal paper: warm white with a faint fibre, a centred column of grey print rows made
    of word-like dashes and the odd dashed rule, like a till receipt held too close to read."""
    random.seed(11); im = Image.new('RGB', (W, H * 2), (241, 237, 229)); d = ImageDraw.Draw(im)
    ink = (196, 190, 182); x0, x1 = int(W * .30), int(W * .70); y = 30 * K; u = K
    while y < H * 2 - 20 * K:
        if random.random() < .08:
            for x in range(x0, x1, 12 * u): d.line((x, y + 3 * u, x + 6 * u, y + 3 * u), fill=ink, width=2 * u)
            y += 26 * u; continue
        x = x0; end = x0 + int((x1 - x0) * random.uniform(.35, .7))
        while x < end: ww = random.randint(14, 46) * u; d.rectangle((x, y, x + ww, y + 6 * u), fill=ink); x += ww + random.randint(6, 10) * u
        if random.random() < .75: rw = random.randint(34, 60) * u; d.rectangle((x1 - rw, y, x1, y + 6 * u), fill=ink)
        y += random.choice((18, 20, 24, 32)) * u
    fib = Image.effect_noise((W, H * 2), 8).convert('L').point(lambda v: 128 + (v - 128) // 3)
    return ImageChops.add(im.filter(ImageFilter.GaussianBlur(.8 * K)), Image.merge('RGB', (fib,) * 3), 1, -128)
PAPER = _paper()
TOOTH, PITCH = 9 * K, 18 * K
def _teeth(y, up):
    """Polygon points of a torn zigzag edge at height y; up=True makes the teeth point up (paper below)."""
    pts = []
    for i, x in enumerate(range(-PITCH, W + PITCH * 2, PITCH // 2)):
        pts.append((x, y + (0 if i % 2 else (-TOOTH if up else TOOTH))))
    return pts

def feed(a, b, t):
    """a -> b: the receipt prints down over a (zigzag leading edge), is torn off at the top and falls away down the
    frame showing b above its torn upper edge. The print moves with the paper; soft shadow under the paper's edge."""
    out = (a if t < .5 else b).copy(); Y1 = int(H * 1.04)
    if t < .5:
        y1 = int(Y1 * inout(t / .5)); off = y1 - 2 * H
        edge = [(-PITCH, -10), (W + PITCH, -10)] + _teeth(y1, False)[::-1]; sedge = [(-PITCH, -10), (W + PITCH, -10)] + _teeth(y1 + 8 * K, False)[::-1]
    else:
        y0 = int(H * 1.06 * inout((t - .5) / .5)) - 4 * K; off = y0 + Y1 - 2 * H
        edge = _teeth(y0, True) + [(W + PITCH, H + 10), (-PITCH, H + 10)]; sedge = _teeth(y0 - 6 * K, True) + [(W + PITCH, H + 10), (-PITCH, H + 10)]
    sh = Image.new('L', (W, H), 0); ImageDraw.Draw(sh).polygon(sedge, fill=150)
    out = Image.composite(Image.new('RGB', (W, H), (60, 45, 35)), out, sh.filter(ImageFilter.GaussianBlur(9 * K)))
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon(edge, fill=255)
    pp = Image.new('RGB', (W, H)); pp.paste(PAPER, (0, off)); out.paste(pp, (0, 0), m); return out

VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(70 * (v / 255) ** 2.2))
random.seed(13); GRAIN = [Image.effect_noise((W, H), 1.8).convert('L') for _ in range(4)]
def grade(rgb, f):
    a = np.asarray(rgb).astype(float) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    warm = np.clip((np.minimum(r, np.maximum(g, r * .4)) - b) * 3, 0, 1)[..., None]   # reds and yellows
    grey = (a @ np.array([.299, .587, .114]))[..., None]
    a = grey + (a - grey) * (.94 + .20 * warm)
    lum = (a @ np.array([.299, .587, .114]))[..., None]
    a = a + lum ** 2 * np.array([.018, .008, -.022]) + (1 - lum) ** 2 * np.array([-.006, .0, .012])   # warm sun, clean cool shade
    a = (a - .5) * 1.03 + .5 + .01
    rgb = Image.fromarray(np.clip(a * 255, 0, 255).astype('uint8'))
    rgb = Image.composite(Image.new('RGB', (W, H), (70, 52, 40)), rgb, VIGN)
    gr = GRAIN[f % 4]; return ImageChops.add(rgb, Image.merge('RGB', (gr, gr, gr)), 1, -128)

def wash_left(img, t, reach=.60, strength=.86):
    g = np.clip(1 - np.arange(W) / (W * reach), 0, 1) ** 1.2 * strength * t
    m = Image.fromarray((np.repeat(g[None, :], H, 0) * 255).astype('uint8'))
    return Image.composite(Image.new('RGB', (W, H), (246, 241, 232)), img, m)

_SC = {}
def scrim(img, f, lines, widths, skip=('e', 'k'), k=.72):
    """A soft warm-white pool behind each visible title block, so dark type reads over a busy frame."""
    blocks = {}
    for a, b, lid, x, y, *opt in lines:
        if lid.startswith(skip): continue
        al = seg(f, a, a + 18) * (1 - seg(f, b, b + 20))
        if al <= 0: continue
        w = widths(lid); x0 = x - w if opt and opt[0] == 'r' else x
        bx = blocks.setdefault((a // 30, b), [x0, y, x0 + w, y + 34, al])
        bx[0] = min(bx[0], x0); bx[1] = min(bx[1], y); bx[2] = max(bx[2], x0 + w); bx[3] = max(bx[3], y + 34); bx[4] = max(bx[4], al)
    for x0, y0, x1, y1, al in blocks.values():
        key = (x0, y0, x1, y1)
        if key not in _SC:
            m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
            d.rounded_rectangle(((x0 - 36) * K, (y0 - 22) * K, (x1 + 36) * K, (y1 + 20) * K), 30 * K, fill=255)
            _SC[key] = m.filter(ImageFilter.GaussianBlur(34 * K))
        img = Image.composite(Image.new('RGB', (W, H), (248, 244, 236)), img, _SC[key].point(lambda v: int(min(255, v * k * al))))
    return img

_IM = {}
def brand(name, width_px):
    k = (name, width_px)
    if k not in _IM:
        im = Image.open(os.path.join(BRAND, name)).convert('RGBA'); w = int(width_px * K)
        _IM[k] = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    return _IM[k]
def fade(img, t):
    if t >= 1: return img
    o = img.copy(); o.putalpha(o.getchannel('A').point(lambda v: int(v * max(0, t)))); return o

def end_card(img, f, end, x=52, y=112):
    img = img.convert('RGBA')
    lg = brand('logo-keyed.png', 250); t = ease(seg(f, end + 8, end + 30))
    if t > 0: img.alpha_composite(fade(lg, t), (int(x * K), int((y + (1 - t) * 8) * K)))
    ch = brand('char-jump.png', 92); u = seg(f, end + 26, end + 44)
    if u > 0:
        hop = -abs(np.sin(np.pi * min(1, u * 1.2))) * 14 * (1 - u)
        img.alpha_composite(fade(ch, ease(u)), (int((x + 262) * K), int((y + 46 + hop) * K)))
    return img.convert('RGB')

PRE = os.environ.get('PRE')
NPRE = len([f for f in os.listdir(PRE) if f.startswith('p_')]) if PRE else 0
def with_prologue(film_frames, first, T, plines, n_film):
    """Footage opening (prologue_r.py) in front of the film, leaving on the receipt feed into film frame 1."""
    def pre(g):
        im = Image.open(f'{PRE}/p_{g:04d}.png').convert('RGB')
        return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    def frames(g):
        if g > NPRE + 12: return film_frames(g - NPRE)
        if g > NPRE - 12:
            return grade(feed(pre(min(g, NPRE)), first(max(1, g - NPRE)), seg(g, NPRE - 11, NPRE + 12)), g)
        a = pre(g); img = grade(scrim(a, g, plines, T.width, k=.95), g).convert('RGBA'); img.alpha_composite(T.layer(g, plines)); return img.convert('RGB')
    return frames, 1, NPRE + n_film
