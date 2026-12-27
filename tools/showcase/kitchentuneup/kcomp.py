"""Shared compositing for the Kitchen Tune-Up films: per-word type (gifts/gcomp's Type), the "cabinet doors"
transition, the warm pendant grade and the end card. The cabinet doors are this project's signature cut: a pair of
warm-grey shaker doors with brass bar pulls swing shut over the shot from the frame's edges, meet in the middle, and
swing open again on the next shot, in perspective (the free edges come towards the camera as they open). Grade: warm
pendant highlights, soft warm shade, the brand's orange kept rich and everything else a touch quieter, a light warm
vignette, fine grain. SCALE (K) = 1 or 2."""
import os, sys, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'gifts'))
from gcomp import K, W, H, FPS, seg, ease, inout, Type, write   # noqa: F401
BRAND = os.path.expanduser('~/Projects/.weblis-prod/src/kitchen-tune-up/brand')
PAINT = (118, 106, 98)          # the brand's warm grey, as cabinet paint

def _door(left):
    """One half-frame shaker door, face on: frame of stiles and rails round a recessed panel, painted warm grey with
    soft bevel light, a brass bar pull near the meeting edge."""
    w, h = W // 2 + 2 * K, H; im = Image.new('RGB', (w, h), PAINT); d = ImageDraw.Draw(im)
    rail = int(min(w, h) * .17); g = int(6 * K)
    lt = tuple(min(255, c + 22) for c in PAINT); dk = tuple(max(0, c - 30) for c in PAINT); pn = tuple(max(0, c - 8) for c in PAINT)
    d.rectangle((rail, rail, w - rail, h - rail), fill=pn)                        # the recessed panel
    d.line((rail, rail, w - rail, rail), fill=dk, width=g); d.line((rail, rail, rail, h - rail), fill=dk, width=g)   # inner shadow
    d.line((rail, h - rail, w - rail, h - rail), fill=lt, width=g // 2); d.line((w - rail, rail, w - rail, h - rail), fill=lt, width=g // 2)
    d.line((0, 1, w, 1), fill=lt, width=2 * K); d.line((0, h - 2, w, h - 2), fill=dk, width=3 * K)
    edge = 0 if not left else w - 3 * K
    d.rectangle((edge, 0, edge + 3 * K, h), fill=dk)                                # the meeting edge
    px = (w - rail // 2) if left else rail // 2; py0, py1 = int(h * .38), int(h * .62); br = (198, 152, 88); bd = (132, 96, 52)
    d.rounded_rectangle((px - 5 * K, py0, px + 5 * K, py1), 5 * K, fill=br)
    d.line((px + 3 * K, py0 + 6 * K, px + 3 * K, py1 - 6 * K), fill=bd, width=2 * K)
    d.line((px - 3 * K, py0 + 6 * K, px - 3 * K, py1 - 6 * K), fill=(236, 200, 140), width=K)
    n = Image.effect_noise((w, h), 6).convert('L').point(lambda v: 128 + (v - 128) // 4)
    im = ImageChops.add(im, Image.merge('RGB', (n,) * 3), 1, -128)
    return im.filter(ImageFilter.GaussianBlur(.5 * K))
DOORL, DOORR = _door(True), _door(False)

def _coeffs(dst, src):
    """PIL perspective coefficients that map output points dst to input points src."""
    A, B = [], []
    for (x, y), (u, v) in zip(dst, src):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]; B += [u, v]
    return np.linalg.solve(np.array(A, float), np.array(B, float)).tolist()

def _place(out, door, left, theta):
    """Draw a door hinged at the frame's left (left=True) or right edge, opened by theta (0 closed, 90 open)."""
    if theta >= 89.5: return out
    w = W / 2; Dd = 1.7 * W; th = np.radians(theta)
    xe = w * np.cos(th) * Dd / (Dd - w * np.sin(th)); sc = Dd / (Dd - w * np.sin(th))
    y0, y1 = H / 2 - H / 2 * sc, H / 2 + H / 2 * sc
    if left: quad = [(0, 0), (xe, y0), (xe, y1), (0, H)]
    else: quad = [(W - xe, y0), (W, 0), (W, H), (W - xe, y1)]
    dw, dh = door.size
    src = [(0, 0), (dw, 0), (dw, dh), (0, dh)]
    co = _coeffs(quad, src)
    shade = .55 + .45 * np.cos(th) ** .7                                           # turning away from the pendants
    img = door.point(lambda v: int(v * shade)).transform((W, H), Image.PERSPECTIVE, co, Image.BICUBIC)
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon(quad, fill=255)
    # a soft shadow the door casts on the shot, along its free edge
    sm = Image.new('L', (W, H), 0); ex = xe if left else W - xe; sw = 70 * K * (1 - np.cos(th)) + 10 * K
    ImageDraw.Draw(sm).rectangle(((ex, 0, ex + sw, H) if left else (ex - sw, 0, ex, H)), fill=int(120 * min(1, theta / 30 + .3)))
    out = Image.composite(Image.new('RGB', (W, H), (40, 32, 26)), out, sm.filter(ImageFilter.GaussianBlur(26 * K)))
    out.paste(img, (0, 0), m); return out

def doors(a, b, t):
    """a -> b: the two doors swing shut over a (meeting in the middle at t = .46), stay shut a beat, and swing open on b."""
    if t < .46: base, th = a, 90 * (1 - inout(t / .46))
    elif t < .54: base, th = a, 0
    else: base, th = b, 90 * inout((t - .54) / .46)
    out = base.copy(); out = _place(out, DOORL, True, th); out = _place(out, DOORR, False, th); return out

VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(74 * (v / 255) ** 2.1))
random.seed(17); GRAIN = [Image.effect_noise((W, H), 1.8).convert('L') for _ in range(4)]
def grade(rgb, f):
    a = np.asarray(rgb).astype(float) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    orange = np.clip((r - b) * 2.2 - abs(g - (r + b) / 2) * .5, 0, 1)[..., None]
    grey = (a @ np.array([.299, .587, .114]))[..., None]
    a = grey + (a - grey) * (.92 + .22 * orange)
    lum = (a @ np.array([.299, .587, .114]))[..., None]
    a = a + lum ** 2 * np.array([.026, .010, -.026]) + (1 - lum) ** 2 * np.array([.010, .003, -.008])   # warm pendant light, warm shade
    a = (a - .5) * 1.05 + .5
    rgb = Image.fromarray(np.clip(a * 255, 0, 255).astype('uint8'))
    rgb = Image.composite(Image.new('RGB', (W, H), (52, 38, 28)), rgb, VIGN)
    gr = GRAIN[f % 4]; return ImageChops.add(rgb, Image.merge('RGB', (gr, gr, gr)), 1, -128)

def wash_left(img, t, reach=.58, strength=.86):
    g = np.clip(1 - np.arange(W) / (W * reach), 0, 1) ** 1.2 * strength * t
    m = Image.fromarray((np.repeat(g[None, :], H, 0) * 255).astype('uint8'))
    return Image.composite(Image.new('RGB', (W, H), (247, 242, 235)), img, m)

_SC = {}
def scrim(img, f, lines, widths, skip=('e', 'k'), k=.72):
    """A soft warm-white pool behind each visible title block, so dark type reads over a busy frame."""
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
        img = Image.composite(Image.new('RGB', (W, H), (249, 245, 239)), img, _SC[key].point(lambda v: int(min(255, v * k * al))))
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

def end_card(img, f, end, x=54, y=48):
    img = img.convert('RGBA')
    wm = brand('wordmark-orange.png', 250); t = ease(seg(f, end + 8, end + 30))
    if t > 0: img.alpha_composite(fade(wm, t), (int(x * K), int((y + (1 - t) * 8) * K)))
    return img.convert('RGB')

PRE = os.environ.get('PRE')
NPRE = len([f for f in os.listdir(PRE) if f.startswith('p_')]) if PRE else 0
def with_prologue(film_frames, first, T, plines, n_film):
    """Footage opening (prologue_k.py) in front of the film, leaving on the cabinet doors into film frame 1."""
    def pre(g):
        im = Image.open(f'{PRE}/p_{g:04d}.png').convert('RGB')
        return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    def frames(g):
        if g > NPRE + 12: return film_frames(g - NPRE)
        if g > NPRE - 12:
            return grade(doors(pre(min(g, NPRE)), first(max(1, g - NPRE)), seg(g, NPRE - 11, NPRE + 12)), g)
        a = pre(g); img = grade(scrim(a, g, plines, T.width, k=.95), g).convert('RGBA'); img.alpha_composite(T.layer(g, plines)); return img.convert('RGB')
    return frames, 1, NPRE + n_film
