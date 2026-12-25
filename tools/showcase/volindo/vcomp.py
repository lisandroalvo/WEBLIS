"""Shared compositing for the Volindo films: per-word type (gifts/gcomp's Type), the "brass sweep" transition, the
evening grade and the end card. The brass sweep is this project's signature cut: a band of warm lamp light passes
diagonally across the frame, a fine brass line riding its leading edge, and the next shot is revealed behind it,
like the light sliding over a concierge desk. Grade: charcoal shadows leaning to deep teal (the app's sidebar),
warm brass highlights, a heavy vignette to near-black, fine grain. SCALE (K) = 1 or 2."""
import os, sys, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gifts'))
from gcomp import K, W, H, FPS, seg, ease, inout, Type, write   # noqa: F401
BRASS = (214, 172, 96)
ANG = .36            # slope of the sweep (x shift per unit of y)


def _band(x, soft):
    """Mask of everything left of a slanted line through (x, H/2), feathered by soft px."""
    xs = np.arange(W)[None, :]; ys = np.arange(H)[:, None]
    edge = x + (ys - H / 2) * ANG
    return Image.fromarray((np.clip((edge - xs) / max(1, soft) + .5, 0, 1) * 255).astype('uint8'))


def sweep(a, b, t):
    """a -> b, the light travelling left to right: b appears behind the brass line, a warm glow just ahead of it."""
    span = W + H * ANG + 120 * K
    x = -H * ANG / 2 - 60 * K + span * inout(t)
    out = Image.composite(b, a, _band(x, 3 * K))
    glow = ImageChops.subtract(_band(x + 150 * K, 150 * K), _band(x - 40 * K, 60 * K))
    warm = Image.new('RGB', (W, H), (255, 214, 150))
    out = Image.composite(ImageChops.screen(out, warm), out, glow.point(lambda v: int(v * .28)))
    line = ImageChops.subtract(_band(x + 2 * K, 2 * K), _band(x - 2 * K, 2 * K))
    out = Image.composite(Image.new('RGB', (W, H), BRASS), out, line.point(lambda v: int(v * .9)))
    return out


VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(96 * (v / 255) ** 2.2))
random.seed(11); GRAIN = [Image.effect_noise((W, H), 2.4).convert('L') for _ in range(4)]


def grade(rgb, f):
    a = np.asarray(rgb).astype(float); lum = a.mean(-1, keepdims=True) / 255
    a = a + (1 - lum) ** 2 * np.array([-5, 2, 4]) + lum ** 2 * np.array([7, 3, -5])   # teal shadows, brass highlights
    rgb = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
    rgb = Image.composite(Image.new('RGB', (W, H), (8, 10, 11)), rgb, VIGN)
    gr = GRAIN[f % 4]; return ImageChops.add(rgb, Image.merge('RGB', (gr, gr, gr)), 1, -128)


def shade_left(img, t, reach=.62, strength=.78):
    """A soft darkening from the left edge (for the end card's type), t 0..1."""
    g = np.clip(1 - np.arange(W) / (W * reach), 0, 1) ** 1.4 * strength * t
    m = Image.fromarray((np.repeat(g[None, :], H, 0) * 255).astype('uint8'))
    return Image.composite(Image.new('RGB', (W, H), (10, 11, 12)), img, m)


def rule(img, x, y, w, t):
    """A short brass rule drawn out from the left (end card), in 800x540 units."""
    if t <= 0: return img
    d = ImageDraw.Draw(img); d.line((x * K, y * K, (x + w * ease(t)) * K, y * K), fill=BRASS, width=max(1, K))
    return img


_SC = {}
def scrim(img, f, lines, skip=('e', 'p1s', 'p2s')):
    """A soft dark pool behind each visible title block (headlines only), so white type reads over a busy screen."""
    blocks = {}
    for a, b, lid, x, y, *opt in lines:
        if lid.startswith(skip): continue
        al = seg(f, a, a + 18) * (1 - seg(f, b, b + 20))
        if al <= 0: continue
        k = (a // 30, b); bx = blocks.setdefault(k, [x, y, x, y, al]); bx[1] = min(bx[1], y); bx[3] = max(bx[3], y + 34)
        bx[4] = max(bx[4], al)
    for x0, y0, x1, y1, al in blocks.values():
        key = (y0, y1)
        if key not in _SC:
            m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
            d.rounded_rectangle(((x0 - 40) * K, (y0 - 24) * K, (x0 + 300) * K, (y1 + 22) * K), 30 * K, fill=255)
            _SC[key] = m.filter(ImageFilter.GaussianBlur(38 * K))
        img = Image.composite(Image.new('RGB', (W, H), (9, 10, 11)), img, _SC[key].point(lambda v: int(v * .55 * al)))
    return img


PRE = os.environ.get('PRE')
NPRE = len([f for f in os.listdir(PRE) if f.startswith('p_')]) if PRE else 0


def with_prologue(film_frames, first, T, plines, n_film):
    """Footage opening (prologue_v.py) in front of the film, leaving on the brass sweep into film frame 1."""
    def pre(g):
        im = Image.open(f'{PRE}/p_{g:04d}.png').convert('RGB')
        return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    def frames(g):
        if g > NPRE: return film_frames(g - NPRE)
        a = pre(g)
        if g > NPRE - 16: a = sweep(a, first(), seg(g, NPRE - 15, NPRE))
        img = grade(scrim(a, g, plines), g).convert('RGBA'); img.alpha_composite(T.layer(g, plines)); return img.convert('RGB')
    return frames, 1, NPRE + n_film
