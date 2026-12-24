"""Shared compositing for the BankShift films: per-word type (gifts/gcomp's Type), the "shift" transition and the
end card. The shift is this project's signature cut: the frame is cut into five horizontal bands, the height of an
account card's rows, which slide out to the left one after another like cards being shifted along a rail, each
pulling the next shot in behind it (a hairline black edge and a short contact shadow on every band). Grade: neutral
and cool, a very light vignette, fine grain; no warmth (that was Gifts for Good). SCALE (K) = 1 or 2."""
import os, sys, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gifts'))
from gcomp import K, W, H, FPS, seg, ease, inout, Type, write   # noqa: F401  (shared engine pieces)

def shift(a, b, t, bands=5, stagger=.13):
    """a -> b. Each band of a slides left off frame while the same band of b arrives from the right, touching it."""
    out = Image.new('RGB', (W, H)); sh = Image.new('L', (W, H), 0); d = ImageDraw.Draw(sh)
    lines = []
    for i in range(bands):
        y0, y1 = round(H * i / bands), round(H * (i + 1) / bands)
        u = inout(seg(t, i * stagger, i * stagger + (1 - stagger * (bands - 1))))
        x = int(-u * W)
        out.paste(a.crop((0, y0, W, y1)), (x, y0)); out.paste(b.crop((0, y0, W, y1)), (x + W, y0))
        if 0 < u < 1:
            e = x + W; d.rectangle((e - int(22 * K), y0, e, y1), fill=120); lines.append((e, y0, y1))
    out = Image.composite(Image.new('RGB', (W, H), (10, 11, 14)), out, sh.filter(ImageFilter.GaussianBlur(9 * K)))
    dd = ImageDraw.Draw(out)
    for e, y0, y1 in lines: dd.rectangle((e - max(1, K), y0, e, y1), fill=(8, 8, 10))
    return out

VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(38 * (v / 255) ** 2.6))
random.seed(5); GRAIN = [Image.effect_noise((W, H), 2.0).convert('L') for _ in range(4)]
def grade(rgb, f):
    rgb = Image.composite(Image.new('RGB', (W, H), (40, 44, 52)), rgb, VIGN)
    gr = GRAIN[f % 4]; return ImageChops.add(rgb, Image.merge('RGB', (gr, gr, gr)), 1, -128)

def logo(path, width_px, color=(14, 15, 18)):
    """The owner's BankShift logo (raster in the client strip SVG), white on transparent, set in one ink colour."""
    im = Image.open(path).convert('RGBA'); bb = im.getchannel('A').getbbox(); im = im.crop(bb)
    w = int(width_px * K); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    ink = Image.new('RGBA', im.size, (*color, 255)); ink.putalpha(im.getchannel('A')); return ink

def fade_in(img, t):
    if t >= 1: return img
    o = img.copy(); o.putalpha(o.getchannel('A').point(lambda v: int(v * max(0, t)))); return o

# Footage openings (prologue_b.py): PRE=<dir of p_####.png> puts that many frames in front of the film, with their own
# type, and the opening leaves on the film's own shift into film frame 1. Frame numbers in the film's LINES and cuts
# stay as they were.
PRE = os.environ.get('PRE')
NPRE = len([f for f in os.listdir(PRE) if f.startswith('p_')]) if PRE else 0
def with_prologue(film_frames, first, T, plines, n_film):
    def pre(g):
        im = Image.open(f'{PRE}/p_{g:04d}.png').convert('RGB')
        return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    def frames(g):
        if g > NPRE: return film_frames(g - NPRE)
        a = pre(g)
        if g > NPRE - 12: a = shift(a, first(), seg(g, NPRE - 11, NPRE))
        img = grade(a, g).convert('RGBA'); img.alpha_composite(T.layer(g, plines)); return img.convert('RGB')
    return frames, 1, NPRE + n_film
