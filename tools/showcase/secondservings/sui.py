"""Shared screen-sequence helpers for the Second Servings films. Every frame is built from the owner's 1179 x 2556
iPhone exports (assets/second-servings/*-hd.png). Added motion is limited to what a phone does between two real
states: a press (a translucent veil over the control), an iOS push between screens, a list expanding, the keyboard
sliding up, the shutter flash. The exports have a status bar but no camera island; a black Dynamic Island pill
(presentation-only, the 1179 px iPhone it was drawn for) is added at the top for the 3D phone. Screens composited
onto stock phones (prologue_s.py) are used without it: those phones have their own notch."""
import os
import numpy as np
from PIL import Image, ImageDraw

VW, VH = 1179, 2556
BG = (205, 253, 255)              # the app's page aqua
SRC = None; ISLAND = True
_cache = {}
def init(src, island=True):
    global SRC, ISLAND; SRC = src; ISLAND = island; _cache.clear()
def island(im):
    o = im.copy(); d = ImageDraw.Draw(o); d.rounded_rectangle((402, 33, 777, 144), 56, fill=(0, 0, 0)); return o
def scr(n):
    if n not in _cache:
        im = Image.open(os.path.join(SRC, n + '-hd.png')).convert('RGB')
        if im.size != (VW, VH): im = im.resize((VW, VH), Image.LANCZOS)
        _cache[n] = island(im) if ISLAND else im
    return _cache[n]
def lay(path): return Image.open(path).convert('RGB')

def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): t = cl(t); return t * t * (3 - 2 * t)

def tint(img, box, amt, r=None):
    """Pressed state: a translucent veil over the control (amt > 0 lightens, < 0 darkens), rounded like it."""
    o = img.copy(); x0, y0, x1, y1 = box
    m = Image.new('L', (x1 - x0, y1 - y0), 0); r = min(x1 - x0, y1 - y0) // 2 if r is None else r
    ImageDraw.Draw(m).rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), r, fill=int(255 * abs(amt)))
    o.paste(Image.new('RGB', m.size, (255, 255, 255) if amt > 0 else (0, 0, 0)), (x0, y0), m); return o

def push(a, b, t, back=False):
    """iOS push: the new screen slides in from the right over the old one, which moves a third left and dims."""
    t = ease(t) ** .85
    if back: a, b, t = b, a, 1 - t
    o = Image.new('RGB', (VW, VH)); o.paste(a, (int(-t * VW / 3), 0))
    o = Image.blend(o, Image.new('RGB', (VW, VH), (0, 0, 0)), .22 * t); o.paste(b, (int((1 - t) * VW), 0)); return o

def fill(img, boxes, col=BG):
    """The screen with the lifted parts taken out: their area filled with the page's flat aqua."""
    o = img.copy(); d = ImageDraw.Draw(o)
    for b in boxes: d.rectangle(b, fill=col)
    return o

def write_seq(out, n, fn, sw):
    """fn(f) -> (key, img). Frames with the same key as the previous frame become symlinks (static stretches)."""
    d = os.path.join(out, 'screen'); os.makedirs(d, exist_ok=True); last = lastp = None
    sh = round(sw * VH / VW)
    for f in range(1, n + 1):
        p = os.path.join(d, 's_%04d.png' % f); k, img = fn(f)
        if os.path.lexists(p): os.remove(p)
        if k is not None and k == last: os.symlink(os.path.basename(lastp), p); continue
        (img if img.width == sw else img.resize((sw, sh), Image.LANCZOS)).save(p, compress_level=1); last, lastp = k, p
