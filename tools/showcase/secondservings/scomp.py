"""Shared compositing for the Second Servings films: per-word type (gifts/gcomp's Type), the "serve" transition,
the shutter flash and the end card. The serve is this project's signature cut: a coral disc (the app's round add
button) opens from a point in the frame and covers it like a plate set down, then the next shot appears through a
widening ring from the same point, a thin white rim riding the edge. Grade: fresh late morning, a touch of warmth
in the highlights, shadows lifted towards aqua, light vignette to deep teal, fine grain. SCALE (K) = 1 or 2."""
import os, sys, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gifts'))
from gcomp import K, W, H, FPS, seg, ease, inout, Type, write   # noqa: F401
CORAL = (214, 109, 70)

def _disc(cx, cy, r, ss=2):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).ellipse((cx - r, cy - r, cx + r, cy + r), fill=255); return m
def serve(a, b, t, cx, cy):
    """a -> b around (cx, cy) in 800x540 units. First half: the coral disc grows over a; second half: b opens
    through a growing hole in it. The disc has a soft contact shadow and a white rim at its moving edge."""
    cx, cy = cx * K, cy * K; R = ((max(cx, W - cx)) ** 2 + (max(cy, H - cy)) ** 2) ** .5 + 8 * K
    if t < .5:
        r = R * inout(t / .5); base = a; hole = 0
    else:
        r = R + 1; base = b; hole = R * inout((t - .5) / .5)
    out = base.copy()
    plate = _disc(cx, cy, r)
    if hole > 0: plate = ImageChops.subtract(plate, _disc(cx, cy, hole))
    sh = plate.filter(ImageFilter.GaussianBlur(14 * K)).point(lambda v: int(v * .35))
    out = Image.composite(Image.new('RGB', (W, H), (20, 60, 62)), out, sh)
    out = Image.composite(Image.new('RGB', (W, H), CORAL), out, plate)
    d = ImageDraw.Draw(out); w = max(2, int(3 * K))
    edge = hole if hole > 0 else r
    if 0 < edge < R: d.ellipse((cx - edge, cy - edge, cx + edge, cy + edge), outline=(255, 250, 244), width=w)
    return out

def flash(img, t):
    """The shutter's white flash carried over the cut: t 0..1, peak white at .5."""
    k = 1 - abs(t - .5) * 2; return Image.blend(img, Image.new('RGB', (W, H), (255, 255, 255)), max(0, k) * .95)

VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(46 * (v / 255) ** 2.6))
random.seed(9); GRAIN = [Image.effect_noise((W, H), 2.0).convert('L') for _ in range(4)]
def grade(rgb, f):
    a = np.asarray(rgb).astype(float); lum = a.mean(-1, keepdims=True) / 255
    a = a + (1 - lum) * np.array([-4, 3, 5]) + lum ** 2 * np.array([5, 2, -3])   # aqua in the shadows, warm highlights
    rgb = Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
    rgb = Image.composite(Image.new('RGB', (W, H), (16, 58, 62)), rgb, VIGN)
    gr = GRAIN[f % 4]; return ImageChops.add(rgb, Image.merge('RGB', (gr, gr, gr)), 1, -128)

def logo(path, width_px):
    """The owner's Second Servings logo, keyed off the splash screen (coral mark, white keyline)."""
    im = Image.open(path).convert('RGBA'); w = int(width_px * K); return im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
def fade_in(img, t):
    if t >= 1: return img
    o = img.copy(); o.putalpha(o.getchannel('A').point(lambda v: int(v * max(0, t)))); return o

PRE = os.environ.get('PRE')
NPRE = len([f for f in os.listdir(PRE) if f.startswith('p_')]) if PRE else 0
def with_prologue(film_frames, first, T, plines, n_film, at):
    """Footage opening (prologue_s.py) in front of the film, leaving on the serve transition into film frame 1."""
    def pre(g):
        im = Image.open(f'{PRE}/p_{g:04d}.png').convert('RGB')
        return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    def frames(g):
        if g > NPRE: return film_frames(g - NPRE)
        a = pre(g)
        if g > NPRE - 14: a = serve(a, first(), seg(g, NPRE - 13, NPRE), *at)
        img = grade(a, g).convert('RGBA'); img.alpha_composite(T.layer(g, plines)); return img.convert('RGB')
    return frames, 1, NPRE + n_film
