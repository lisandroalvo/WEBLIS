"""Shared compositing for the Dek Noi Dashboard films: per-word type (gifts/gcomp's Type), the "roller shutter"
transition, the after-hours grade and the end card. The shutter is this project's signature cut: a minimart's
corrugated steel shutter rolls down over the shot, its red bottom rail leading, and rolls back up on the next one,
like closing up for the night and opening the next morning. Grade: deep cool blacks, the dashboard's red kept at
full strength and everything else held back, a heavy vignette, fine grain. SCALE (K) = 1 or 2."""
import os, sys, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gifts'))
from gcomp import K, W, H, FPS, seg, ease, inout, Type, write   # noqa: F401
RED = (214, 52, 44)
BRAND = os.path.expanduser('~/Projects/.weblis-prod/src/dek-noi/brand')

def _slats():
    """The shutter as one full-frame image: 15 px (at 800x540) corrugated steel slats, each a rounded ridge with a
    dark seam, a faint brushed texture, and a red bottom rail with a highlight along its top edge."""
    p = 15 * K; y = np.arange(H) % p / p
    ridge = .55 + .45 * np.sin(np.pi * np.clip(y * 1.08, 0, 1)) - .35 * (y > .93)
    noise = np.asarray(Image.effect_noise((W, H), 9).filter(ImageFilter.BoxBlur(0)).resize((W, H)).convert('L')).astype(float) / 255
    brush = np.asarray(Image.effect_noise((W // 8 + 1, H), 30).resize((W, H)).convert('L')).astype(float) / 255
    v = (ridge[:, None] * (58 + 10 * (brush - .5)) + 6 * (noise - .5))
    a = np.stack([v * .96, v * .98, v * 1.04], -1)
    return Image.fromarray(np.clip(a, 0, 255).astype('uint8'))
SLATS = _slats()
RAIL = 9 * K

def shutter(a, b, t):
    """a -> b: first half the shutter rolls down over a (rail leading), second half it rolls up off b. The slats
    move with the shutter (they are part of it), with a short drop shadow on the picture under the rail."""
    if t < .5: y = H * inout(t / .5); base = a
    else: y = H * (1 - inout((t - .5) / .5)); base = b
    y = int(round(y)); out = base.copy()
    if y <= 0: return out
    sh = Image.new('L', (W, H), 0); ImageDraw.Draw(sh).rectangle((0, y, W, y + 26 * K), fill=150)
    sh = sh.filter(ImageFilter.GaussianBlur(10 * K))
    out = Image.composite(Image.new('RGB', (W, H), (0, 0, 0)), out, sh)
    sl = SLATS.crop((0, H - y, W, H)) if y < H else SLATS
    out.paste(sl, (0, 0))
    d = ImageDraw.Draw(out)
    d.rectangle((0, y - RAIL, W, y), fill=RED); d.line((0, y - RAIL, W, y - RAIL), fill=(255, 120, 104), width=max(1, K))
    d.line((0, y - 1, W, y - 1), fill=(90, 14, 10), width=max(1, K))
    return out

VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(120 * (v / 255) ** 2.0))
random.seed(13); GRAIN = [Image.effect_noise((W, H), 2.6).convert('L') for _ in range(4)]
def grade(rgb, f):
    a = np.asarray(rgb).astype(float) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = np.clip((r - np.maximum(g, b)) * 3, 0, 1)[..., None]
    grey = (a @ np.array([.299, .587, .114]))[..., None]
    a = grey + (a - grey) * (.88 + .22 * red)                              # reds at full strength, the rest held back
    lum = (a @ np.array([.299, .587, .114]))[..., None]
    a = a + (1 - lum) ** 2 * np.array([-.012, .0, .016])                   # cool fluorescent shadows
    a = (a - .5) * 1.06 + .5 - .01
    rgb = Image.fromarray(np.clip(a * 255, 0, 255).astype('uint8'))
    rgb = Image.composite(Image.new('RGB', (W, H), (5, 6, 8)), rgb, VIGN)
    gr = GRAIN[f % 4]; return ImageChops.add(rgb, Image.merge('RGB', (gr, gr, gr)), 1, -128)

def shade_left(img, t, reach=.62, strength=.82):
    g = np.clip(1 - np.arange(W) / (W * reach), 0, 1) ** 1.3 * strength * t
    m = Image.fromarray((np.repeat(g[None, :], H, 0) * 255).astype('uint8'))
    return Image.composite(Image.new('RGB', (W, H), (8, 8, 10)), img, m)

_SC = {}
def scrim(img, f, lines, widths, skip=('e', 'k')):
    """A soft dark pool behind each visible title block, so white type reads over a busy screen."""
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
        img = Image.composite(Image.new('RGB', (W, H), (6, 6, 8)), img, _SC[key].point(lambda v: int(v * .6 * al)))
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
    """The owner's logo, then the Dek Noi girl jumping in beside it as a small sign-off (800x540 units)."""
    img = img.convert('RGBA')
    lg = brand('logo-keyed.png', 250); t = ease(seg(f, end + 8, end + 30))
    if t > 0: img.alpha_composite(fade(lg, t), (int(x * K), int((y + (1 - t) * 8) * K)))
    ch = brand('char-jump.png', 92); u = seg(f, end + 26, end + 44)
    if u > 0:
        hop = -abs(np.sin(np.pi * min(1, u * 1.2))) * 14 * (1 - u)        # one small hop as she lands
        img.alpha_composite(fade(ch, ease(u)), (int((x + 262) * K), int((y + 46 + hop) * K)))
    return img.convert('RGB')

PRE = os.environ.get('PRE')
NPRE = len([f for f in os.listdir(PRE) if f.startswith('p_')]) if PRE else 0
def with_prologue(film_frames, first, T, plines, n_film):
    """Footage opening (prologue_d.py) in front of the film, leaving on the shutter into film frame 1."""
    def pre(g):
        im = Image.open(f'{PRE}/p_{g:04d}.png').convert('RGB')
        return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    def frames(g):
        if g > NPRE + 12: return film_frames(g - NPRE)
        if g > NPRE - 12:
            a = shutter(pre(min(g, NPRE)), first(max(1, g - NPRE)), seg(g, NPRE - 11, NPRE + 12))
            return grade(a, g)
        a = pre(g); img = grade(scrim(a, g, plines, T.width), g).convert('RGBA'); img.alpha_composite(T.layer(g, plines)); return img.convert('RGB')
    return frames, 1, NPRE + n_film
