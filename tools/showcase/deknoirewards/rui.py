"""Shared screen helpers for the Dek Noi Rewards films. Every frame is built from the owner's 585 px captures of the
live admin panel (assets/dek-noi-rewards/*-hd.png, viewport 585 x 1266, tab bar 112 px at the foot). Added motion is
limited to what the panel does between real states: a press (a veil over the control), a modal opening over its page
(cross-fade, the panel's own dimmed backdrop is in the capture), a tab push between pages. The captures have no status
bar, so for the 3D phone the page sits below a 120 px band in the header's white with a presentation-only camera
island, scaled to 1126 px wide on the 1179 x 2556 display. Screens put on stock phones (prologue_r.py) are used
without the band or island."""
import os
from PIL import Image, ImageDraw, ImageFilter

VW, VH = 1179, 2556
PW, PH = 585, 1266
BG = (255, 255, 255)
S = 1126 / PW; OX, OY = 26, 120
SRC = None; _cache = {}
def init(src): global SRC; SRC = src; _cache.clear()
def raw(n):
    if n not in _cache: _cache[n] = Image.open(os.path.join(SRC, n + '-hd.png')).convert('RGB').crop((0, 0, PW, PH))
    return _cache[n]
TAB = 112; FAB = (292, 1167, 47)
def long(n): return Image.open(os.path.join(SRC, n + '-hd.png')).convert('RGB')
def scrolled(n, y):
    """Page n's full capture scrolled by y px under the fixed tab bar and floating receipt button of its viewport capture."""
    if y <= 0: return raw(n + '-cover')
    p = long(n); v = p.crop((0, y, PW, y + PH)); cv = raw(n + '-cover')
    v.paste(cv.crop((0, PH - TAB, PW, PH)), (0, PH - TAB))
    cx, cy, r = FAB; d = cv.crop((cx - r, cy - r, cx + r, cy + r)); m = Image.new('L', (8 * r, 8 * r), 0)
    ImageDraw.Draw(m).ellipse((0, 0, 8 * r - 1, 8 * r - 1), fill=255); v.paste(d, (cx - r, cy - r), m.resize((2 * r, 2 * r), Image.LANCZOS))
    return v
def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): t = cl(t); return t * t * (3 - 2 * t)

def phone(v):
    o = Image.new('RGB', (VW, VH), BG)
    sv = v.resize((1126, round(PH * S)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    o.paste(sv, (OX, OY)); ImageDraw.Draw(o).rounded_rectangle((402, 33, 777, 144), 56, fill=(0, 0, 0)); return o
def P(x, y): return (round(OX + x * S), round(OY + y * S))
def box(b): return P(b[0], b[1]) + P(b[2], b[3])

def tint(img, b, amt, r=None):
    o = img.copy(); x0, y0, x1, y1 = box(b); m = Image.new('L', (x1 - x0, y1 - y0), 0)
    r = min(x1 - x0, y1 - y0) // 2 if r is None else round(r * S)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), r, fill=int(255 * abs(amt)))
    o.paste(Image.new('RGB', m.size, (255, 255, 255) if amt > 0 else (0, 0, 0)), (x0, y0), m); return o
def hole(img, parts):
    """The phone image with lifted parts taken out, each filled with the colour just outside its left edge."""
    o = img.copy(); d = ImageDraw.Draw(o)
    for b, r, fill in parts: d.rounded_rectangle(box(b), round(r * S), fill=fill)
    return o
def cut(img, b, r=14):
    x0, y0, x1, y1 = box(b); im = img.crop((x0, y0, x1, y1)).convert('RGBA'); k = 4
    m = Image.new('L', ((x1 - x0) * k, (y1 - y0) * k), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, (x1 - x0) * k - 1, (y1 - y0) * k - 1), round(r * S) * k, fill=255)
    im.putalpha(m.resize((x1 - x0, y1 - y0), Image.LANCZOS)); return im, [x0, y0, x1, y1]
def xfade(a, b, t): return Image.blend(a, b, ease(t))
def push(a, b, t, back=False):
    t = ease(t) ** .85
    if back: a, b, t = b, a, 1 - t
    o = Image.new('RGB', (VW, VH)); o.paste(a, (int(-t * VW / 3), 0))
    o = Image.blend(o, Image.new('RGB', (VW, VH), (0, 0, 0)), .25 * t); o.paste(b, (int((1 - t) * VW), 0)); return o

def write_seq(out, n, fn, sw):
    d = os.path.join(out, 'screen'); os.makedirs(d, exist_ok=True); last = lastp = None; sh = round(sw * VH / VW)
    for f in range(1, n + 1):
        p = os.path.join(d, 's_%04d.png' % f); k, img = fn(f)
        if os.path.lexists(p): os.remove(p)
        if k is not None and k == last: os.symlink(os.path.basename(lastp), p); continue
        (img if img.width == sw else img.resize((sw, sh), Image.LANCZOS)).save(p, compress_level=1); last, lastp = k, p

def receipt_print(path, w=456, h=2400, seed=5):
    """The thermal strip's face for the set: warm paper with light grey print rows made of word-like dashes and the
    odd dashed rule, like a till receipt seen out of focus. No text, numbers or logo."""
    import random; random.seed(seed)
    im = Image.new('RGB', (w, h), (238, 235, 228)); d = ImageDraw.Draw(im); y = 60; ink = (176, 172, 166)
    while y < h - 40:
        if random.random() < .08:
            for x in range(28, w - 28, 14): d.line((x, y + 4, x + 7, y + 4), fill=ink, width=2)
            y += 34; continue
        x = 28; end = random.randint(140, 300)
        while x < end: ww = random.randint(18, 60); d.rectangle((x, y, x + ww, y + 7), fill=ink); x += ww + random.randint(8, 12)
        if random.random() < .75: rw = random.randint(44, 80); d.rectangle((w - 28 - rw, y, w - 28, y + 7), fill=ink)
        y += random.choice((24, 26, 30, 40))
    im.filter(ImageFilter.GaussianBlur(1.0)).save(path)
