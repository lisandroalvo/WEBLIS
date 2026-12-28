"""Shared compositing for the Riddara films: per-word type (gifts/gcomp's Type), the "paint blade" transition, a
neutral showroom grade, the dark scrim behind light type and the end card. The paint blade is this project's
signature cut, taken from the site's RD6 section: a slanted blade (skewX(-25deg), as on the site) in one of the
RD6's paint colours sweeps across the frame from right to left on the site's own curve, cubic-bezier(.4,0,.2,1),
the way the pickup leaves the screen; the next shot is revealed behind its trailing edge. SCALE (K) = 1 or 2."""
import os, sys, random, math
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gifts'))
from gcomp import K, W, H, FPS, seg, ease, inout, Type, write   # noqa: F401
INK = (10, 11, 11)
PAINT = {'white': (255, 255, 255), 'black': (0, 0, 0), 'blue': (0, 102, 204), 'green': (74, 97, 60),
         'grey': (128, 128, 128), 'silver': (192, 192, 192), 'yellow': (255, 215, 0)}
def _bez(x1, y1, x2, y2):
    def f(t):
        t = max(0., min(1., t)); lo, hi = 0., 1.
        for _ in range(30):
            m = (lo + hi) / 2; x = 3 * x1 * m * (1 - m) ** 2 + 3 * x2 * m * m * (1 - m) + m ** 3
            lo, hi = (m, hi) if x < t else (lo, m)
        m = (lo + hi) / 2; return 3 * y1 * m * (1 - m) ** 2 + 3 * y2 * m * m * (1 - m) + m ** 3
    return f
SITE = _bez(.4, 0, .2, 1)
SKEW = math.tan(math.radians(25))

def _para(xl, width):
    """A mask of the slanted band whose bottom-left corner is at xl (frame px), `width` wide, skewed like the site."""
    m = Image.new('L', (W, H), 0); dx = H * SKEW
    ImageDraw.Draw(m).polygon([(xl, H), (xl + width, H), (xl + width + dx, 0), (xl + dx, 0)], fill=255)
    return m

def blade(a, b, t, col):
    """a -> b. The coloured band (0.42 W wide) travels right to left; b fills the frame behind its trailing edge."""
    e = SITE(t); bw = .42 * W; dx = H * SKEW
    # leading edge from just off the right (bottom-left corner at W) to far off the left
    x0 = W + 4 * K; x1 = -(bw + dx) - 4 * K
    xl = x0 + (x1 - x0) * e
    band = _para(xl, bw)
    behind = Image.new('L', (W, H), 0)                    # everything right of the band's trailing edge shows b
    ImageDraw.Draw(behind).polygon([(xl + bw, H), (W * 3, H), (W * 3, 0), (xl + bw + dx, 0)], fill=255)
    out = Image.composite(b, a, behind)
    out = Image.composite(Image.new('RGB', (W, H), col), out, band.filter(ImageFilter.GaussianBlur(.6 * K)))
    # a soft shadow the band throws on the next shot, like a panel passing in front of the light
    sh = behind.filter(ImageFilter.GaussianBlur(26 * K)).point(lambda v: 255 - v)
    sh = ImageChops.multiply(sh, behind).point(lambda v: int(v * .55))
    return Image.composite(Image.new('RGB', (W, H), INK), out, sh)

VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(70 * (v / 255) ** 2.2))
random.seed(29); GRAIN = [Image.effect_noise((W, H), 2.0).convert('L') for _ in range(4)]
def grade(rgb, f):
    """Neutral, a little contrast, cool in the shade; colour kept (the paint is the story); vignette and fine grain."""
    a = np.asarray(rgb).astype(float) / 255
    lum = (a @ np.array([.30, .59, .11]))[..., None]
    a = a + .08 * (a - .5) * (1 - np.abs(2 * a - 1)) + (1 - lum) ** 3 * np.array([-.006, 0, .010])
    rgb = Image.fromarray(np.clip(a * 255, 0, 255).astype('uint8'))
    rgb = Image.composite(Image.new('RGB', (W, H), INK), rgb, VIGN)
    gr = GRAIN[f % 4]; return ImageChops.add(rgb, Image.merge('RGB', (gr, gr, gr)), 1, -128)

_SC = {}
def scrim(img, f, lines, widths, skip=('e', 'k'), k=.88):
    blocks = {}
    for a, b, lid, x, y, *opt in lines:
        if lid.startswith(skip): continue
        al = seg(f, a, a + 18) * (1 - seg(f, b, b + 20))
        if al <= 0: continue
        w = widths(lid); x0 = x - w if opt and opt[0] == 'r' else x
        bx = blocks.setdefault((a // 30, b), [x0, y, x0 + w, y + 40, al])
        bx[0] = min(bx[0], x0); bx[1] = min(bx[1], y); bx[2] = max(bx[2], x0 + w); bx[3] = max(bx[3], y + 40); bx[4] = max(bx[4], al)
    for x0, y0, x1, y1, al in blocks.values():
        key = (x0, y0, x1, y1)
        if key not in _SC:
            m = Image.new('L', (W, H), 0); d = ImageDraw.Draw(m)
            d.rounded_rectangle(((x0 - 60) * K, (y0 - 44) * K, (x1 + 60) * K, (y1 + 40) * K), 50 * K, fill=255)
            _SC[key] = m.filter(ImageFilter.GaussianBlur(48 * K))
        img = Image.composite(Image.new('RGB', (W, H), INK), img, _SC[key].point(lambda v: int(min(255, v * k * al))))
    return img

def shade_right(img, t, reach=.5, strength=.85):
    g = np.clip((np.arange(W) - W * (1 - reach)) / (W * reach), 0, 1) ** .9 * strength * t
    m = Image.fromarray((np.repeat(g[None, :], H, 0) * 255).astype('uint8'))
    return Image.composite(Image.new('RGB', (W, H), INK), img, m)

PRE = os.environ.get('PRE')
NPRE = len([f for f in os.listdir(PRE) if f.startswith('p_')]) if PRE else 0
def with_prologue(film_frames, first, T, plines, n_film, col):
    """Footage opening (prologue_rd.py) in front of the film, leaving on the paint blade into film frame 1."""
    def pre(g):
        im = Image.open(f'{PRE}/p_{g:04d}.png').convert('RGB')
        return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    def frames(g):
        if g > NPRE + 12: return film_frames(g - NPRE)
        if g > NPRE - 12:
            return grade(blade(pre(min(g, NPRE)), first(max(1, g - NPRE)), seg(g, NPRE - 11, NPRE + 12), col), g)
        a = pre(g); img = grade(scrim(a, g, plines, T.width, k=.85), g).convert('RGBA'); img.alpha_composite(T.layer(g, plines)); return img.convert('RGB')
    return frames, 1, NPRE + n_film
