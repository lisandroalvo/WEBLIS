"""Shared screen helpers for the Dek Noi Dashboard films. Every frame is built from the owner's 585 px exports of the
live dashboard (assets/dek-noi/*-hd.png; long pages are full-page captures with the tab bar at their foot). Added
motion is limited to what the web app does between real states: scrolling a page under its fixed tab bar and red
add button, a press (a veil over the control), a push between screens. The exports have no status bar, so for the
3D phone the page sits below a 120 px band in the page's own near-black with a presentation-only camera island, scaled
to 1126 px wide and centred on the 1179 x 2556 display (26 px of the page's background either side). Screens put on
stock phones (prologue_d.py) are used without the band or island."""
import os
from PIL import Image, ImageDraw, ImageFilter

VW, VH = 1179, 2556
PW, PH = 585, 1266                 # the export viewport
BG = (10, 10, 10)                  # the dashboard's page background
TAB = 66                           # fixed tab bar at the foot of every capture
S = 1126 / PW; OX, OY = 26, 120    # page -> phone display
SRC = None; _cache = {}
def init(src): global SRC; SRC = src; _cache.clear()
def raw(n):
    if n not in _cache: _cache[n] = Image.open(os.path.join(SRC, n + '-hd.png')).convert('RGB')
    return _cache[n]

def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): t = cl(t); return t * t * (3 - 2 * t)

def _fab(page):
    """The red add button (fixed above the tab bar), cut as a disc from the viewport export of the same page; the
    full-page captures do not carry it at the scrolled position."""
    cx, cy, r = 518, 1116, 43
    d = page.crop((cx - r, cy - r, cx + r, cy + r)).convert('RGBA'); m = Image.new('L', (8 * r, 8 * r), 0)
    ImageDraw.Draw(m).ellipse((0, 0, 8 * r - 1, 8 * r - 1), fill=255); d.putalpha(m.resize((2 * r, 2 * r), Image.LANCZOS))
    return d, (cx - r, 1116 - r)
def view(n, y=0, fab=False):   # Overview (the only page scrolled) has no add button
    """The export viewport of page n scrolled by y page px: content under the fixed tab bar and add button."""
    p = raw(n)
    if p.height == PH or y == 0: v = p.crop((0, 0, PW, PH)) if p.height != PH else p.copy()
    else: v = p.crop((0, y, PW, y + PH - TAB))
    if p.height != PH:
        v = v.copy() if v.height == PH else _pad(v)
        v.paste(p.crop((0, p.height - TAB, PW, p.height)), (0, PH - TAB))
        if fab and y: d, at = _fab(raw(n + '-cover') if os.path.exists(os.path.join(SRC, n + '-cover-hd.png')) else raw('overview-cover')); v.paste(d, at, d)
    return v
def _pad(v):
    o = Image.new('RGB', (PW, PH), BG); o.paste(v, (0, 0)); return o

def phone(v):
    """585 x 1266 viewport -> 1179 x 2556 display image with the status band and camera island."""
    o = Image.new('RGB', (VW, VH), BG)
    sv = v.resize((1126, round(PH * S)), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1.2, 60, 2))
    o.paste(sv, (OX, OY)); ImageDraw.Draw(o).rounded_rectangle((402, 33, 777, 144), 56, fill=(0, 0, 0)); return o
def P(x, y): return (round(OX + x * S), round(OY + y * S))
def box(b): return P(b[0], b[1]) + P(b[2], b[3])

def tint(img, b, amt, r=None):
    """Pressed state on a phone image: a translucent veil over the control (b in viewport px)."""
    o = img.copy(); x0, y0, x1, y1 = box(b); m = Image.new('L', (x1 - x0, y1 - y0), 0)
    r = min(x1 - x0, y1 - y0) // 2 if r is None else round(r * S)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), r, fill=int(255 * abs(amt)))
    o.paste(Image.new('RGB', m.size, (255, 255, 255) if amt > 0 else (0, 0, 0)), (x0, y0), m); return o
def hole(img, boxes, r=14):
    """The phone image with lifted parts taken out: the page's near-black where they were."""
    o = img.copy(); d = ImageDraw.Draw(o)
    for b in boxes: d.rounded_rectangle(box(b), round(r * S), fill=BG)
    return o
def cut(img, b, r=14):
    """A part of a phone image as an RGBA card with rounded corners (b in viewport px)."""
    x0, y0, x1, y1 = box(b); im = img.crop((x0, y0, x1, y1)).convert('RGBA'); k = 4
    m = Image.new('L', ((x1 - x0) * k, (y1 - y0) * k), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, (x1 - x0) * k - 1, (y1 - y0) * k - 1), round(r * S) * k, fill=255)
    im.putalpha(m.resize((x1 - x0, y1 - y0), Image.LANCZOS)); return im, [x0, y0, x1, y1]

def push(a, b, t, back=False):
    t = ease(t) ** .85
    if back: a, b, t = b, a, 1 - t
    o = Image.new('RGB', (VW, VH)); o.paste(a, (int(-t * VW / 3), 0))
    o = Image.blend(o, Image.new('RGB', (VW, VH), (0, 0, 0)), .3 * t); o.paste(b, (int((1 - t) * VW), 0)); return o

def write_seq(out, n, fn, sw):
    """fn(f) -> (key, img). Frames with the same key as the previous frame become symlinks."""
    d = os.path.join(out, 'screen'); os.makedirs(d, exist_ok=True); last = lastp = None; sh = round(sw * VH / VW)
    for f in range(1, n + 1):
        p = os.path.join(d, 's_%04d.png' % f); k, img = fn(f)
        if os.path.lexists(p): os.remove(p)
        if k is not None and k == last: os.symlink(os.path.basename(lastp), p); continue
        (img if img.width == sw else img.resize((sw, sh), Image.LANCZOS)).save(p, compress_level=1); last, lastp = k, p
