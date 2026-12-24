"""Shared screen-sequence helpers for the BankShift films. Every frame is built from the owner's 1080 x 2400 exports
(assets/bankshift/*-hd.png). Added motion is limited to what a phone does between two real states: a press (the
control lightens or darkens a little), an Android slide between screens, the expanding card between overview and
accounts, the keyboard sliding up, typing (the amount is assembled from the real glyphs of the filled field, one
digit at a time; the comma appears with the fourth digit), a blinking cursor, the three waiting dots pulsing, the
camera shutter flash, and the spend chart drawing in from the left."""
import os
import numpy as np
from PIL import Image, ImageDraw

VW, VH = 1080, 2400
SRC = None
_cache = {}
def init(src):
    global SRC; SRC = src
def scr(n):
    if n not in _cache:
        im = Image.open(os.path.join(SRC, n + '-hd.png')).convert('RGB')
        if im.width != VW: im = im.crop(((im.width - VW) // 2, 0, (im.width - VW) // 2 + VW, VH))
        _cache[n] = im
    return _cache[n]
def lay(path): return Image.open(path).convert('RGB')

def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): t = cl(t); return t * t * (3 - 2 * t)
def out3(t): return 1 - (1 - cl(t)) ** 3

def tint(img, box, amt):
    """Pressed state: a translucent veil over the control (amt > 0 lightens, < 0 darkens), rounded like the key."""
    o = img.copy(); x0, y0, x1, y1 = box
    m = Image.new('L', (x1 - x0, y1 - y0), 0); r = min(x1 - x0, y1 - y0) // 2
    ImageDraw.Draw(m).rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), r, fill=int(255 * abs(amt)))
    col = (255, 255, 255) if amt > 0 else (0, 0, 0)
    o.paste(Image.new('RGB', m.size, col), (x0, y0), m); return o

def slide(a, b, t, back=False):
    """Android-style slide: the new screen comes in from the right over the old one, which drifts left and dims."""
    t = ease(t) ** .85; o = Image.new('RGB', (VW, VH))
    if back: a, b, t = b, a, 1 - t
    o.paste(a, (int(-t * VW * .25), 0))
    o = Image.blend(o, Image.new('RGB', (VW, VH), (0, 0, 0)), .35 * t)
    o.paste(b, (int((1 - t) * VW), 0)); return o

def expand(a, b, card_a, box_a, box_b, t, card_src=None):
    """The tapped card grows from its place on screen a to its place on screen b while the page cross-fades."""
    t = ease(t); bg = Image.blend(a, b, t)
    x0 = box_a[0] + (box_b[0] - box_a[0]) * t; y0 = box_a[1] + (box_b[1] - box_a[1]) * t
    x1 = box_a[2] + (box_b[2] - box_a[2]) * t; y1 = box_a[3] + (box_b[3] - box_a[3]) * t
    w, h = int(x1 - x0), int(y1 - y0)
    ca = card_a.resize((w, h), Image.LANCZOS); cb = (card_src or b).crop(box_b).resize((w, h), Image.LANCZOS)
    c = Image.blend(ca, cb, cl((t - .35) / .5))
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), 42, fill=255)
    bg.paste(c, (int(x0), int(y0)), m); return bg

def write_seq(out, n, fn, sw):
    """fn(f) -> (key, img). Frames with the same key as the previous frame become symlinks (static stretches)."""
    d = os.path.join(out, 'screen'); os.makedirs(d, exist_ok=True); last = lastp = None
    sh = round(sw * VH / VW)
    for f in range(1, n + 1):
        p = os.path.join(d, 's_%04d.png' % f); k, img = fn(f)
        if os.path.lexists(p): os.remove(p)
        if k is not None and k == last: os.symlink(os.path.basename(lastp), p); continue
        (img if img.width == sw else img.resize((sw, sh), Image.LANCZOS)).save(p, compress_level=1); last, lastp = k, p
