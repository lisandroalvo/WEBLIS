"""Shared compositing for the Captain films: per-word type (gifts/gcomp's Type), the "eclipse" transition, the
monochrome grade that keeps only the design's orange, the dark scrim behind light type and the end card with the
logo keyed from the owner's cover. The eclipse is this project's signature cut: two equal discs sweep across the
frame from the right, a black one leading and one carrying the next shot just behind it, so for a moment the black
crescent between them is the half-moon of Captain's 'C'; a hairline of warm light rims the black disc's leading
edge like a corona. SCALE (K) = 1 or 2."""
import os, sys, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gifts'))
from gcomp import K, W, H, FPS, seg, ease, inout, Type, write   # noqa: F401
BRAND = os.path.expanduser('~/Projects/.weblis-prod/src/captain/brand')
INK = (8, 8, 8)

def _disc(cx, r, ss=2):
    m = Image.new('L', (W * ss // 2, H * ss // 2), 0)
    s = ss / 2; ImageDraw.Draw(m).ellipse(((cx - r) * s, (H / 2 - r) * s, (cx + r) * s, (H / 2 + r) * s), fill=255)
    return m.resize((W, H), Image.LANCZOS) if ss != 2 else m

def eclipse(a, b, t):
    """a -> b. The discs (radius R, the trailing one D behind) travel right to left; at the end the trailing disc,
    centred, covers the whole frame with b."""
    R = .62 * W; D = .40 * R; e = inout(t)
    xl = (W + R + 4 * K) + ((W / 2 - D) - (W + R + 4 * K)) * e; xt = xl + D
    lead, trail = _disc(xl, R), _disc(xt, R)
    out = Image.composite(Image.new('RGB', (W, H), INK), a, lead)
    out = Image.composite(b, out, trail)
    # corona: a soft warm hairline on the black disc's leading (left) edge, fading as the cut completes
    k = (1 - abs(2 * e - 1)) ** .6
    if k > .02:
        ring = Image.new('L', (W, H), 0); d = ImageDraw.Draw(ring)
        d.ellipse((xl - R, H / 2 - R, xl + R, H / 2 + R), outline=255, width=max(1, int(1.5 * K)))
        ring = ImageChops.subtract(ring, trail)
        glow = ring.filter(ImageFilter.GaussianBlur(5 * K)).point(lambda v: min(255, int(v * 2.6 * k)))
        out = Image.composite(Image.new('RGB', (W, H), (222, 150, 88)), out, glow)
        out = Image.composite(Image.new('RGB', (W, H), (255, 226, 190)), out, ring.point(lambda v: int(v * .7 * k)))
    return out

VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(96 * (v / 255) ** 2.0))
random.seed(23); GRAIN = [Image.effect_noise((W, H), 2.2).convert('L') for _ in range(4)]
def grade(rgb, f):
    """Monochrome with the design's orange kept; faint warm highlights and cool shade; deep vignette; fine grain."""
    a = np.asarray(rgb).astype(float) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    orange = np.clip((r - b) * 3.0 - abs(g - (r + b) / 2) * .6 - .05, 0, 1)[..., None]
    grey = (a @ np.array([.30, .59, .11]))[..., None]
    a = grey + (a - grey) * orange * 1.1
    lum = (a @ np.array([.30, .59, .11]))[..., None]
    a = a + lum ** 2 * np.array([.018, .008, -.012]) + (1 - lum) ** 3 * np.array([-.004, 0, .008])
    a = (a - .5) * 1.06 + .5
    rgb = Image.fromarray(np.clip(a * 255, 0, 255).astype('uint8'))
    rgb = Image.composite(Image.new('RGB', (W, H), INK), rgb, VIGN)
    gr = GRAIN[f % 4]; return ImageChops.add(rgb, Image.merge('RGB', (gr, gr, gr)), 1, -128)

_SC = {}
def scrim(img, f, lines, widths, skip=('e', 'k'), k=.92):
    """A soft dark pool behind each visible title block, so the light type reads over a bright page."""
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

def shade_right(img, t, reach=.55, strength=.9):
    """For the end card: the right of the frame sinks into shadow, like the unlit half of the cover photo."""
    g = np.clip((np.arange(W) - W * (1 - reach)) / (W * reach), 0, 1) ** .9 * strength * t
    m = Image.fromarray((np.repeat(g[None, :], H, 0) * 255).astype('uint8'))
    return Image.composite(Image.new('RGB', (W, H), INK), img, m)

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

def end_card(img, f, end, x=488, y=196, width=200):
    """The logo as cut from the cover (626 px wide; at most ~440 px in the 1600 px final, so it stays sharp)."""
    img = img.convert('RGBA')
    lg = brand('logo-white.png', width); t = ease(seg(f, end + 8, end + 34))
    if t > 0: img.alpha_composite(fade(lg, t), (int(x * K), int((y + (1 - t) * 8) * K)))
    return img.convert('RGB')

PRE = os.environ.get('PRE')
NPRE = len([f for f in os.listdir(PRE) if f.startswith('p_')]) if PRE else 0
def with_prologue(film_frames, first, T, plines, n_film):
    """Footage opening (prologue_c.py) in front of the film, leaving on the eclipse into film frame 1."""
    def pre(g):
        im = Image.open(f'{PRE}/p_{g:04d}.png').convert('RGB')
        return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    def frames(g):
        if g > NPRE + 12: return film_frames(g - NPRE)
        if g > NPRE - 12:
            return grade(eclipse(pre(min(g, NPRE)), first(max(1, g - NPRE)), seg(g, NPRE - 11, NPRE + 12)), g)
        a = pre(g); img = grade(scrim(a, g, plines, T.width, k=.9), g).convert('RGBA'); img.alpha_composite(T.layer(g, plines)); return img.convert('RGB')
    return frames, 1, NPRE + n_film
