"""Film Version C: the animated app screen, built only from the owner's Travelers export (Travelers.zip).
Writes one 780x1688 PNG per film frame (FIRST..LAST) into OUT/ui_####.png, numbered from 1.
Every app pixel comes from the exported screens; this script only cuts, slides, fades and scales them,
drops the map pins that App 14 shows onto App 13, and draws a tap ring (not part of the app).
Usage: python ui_anim_c.py <zip_src_dir> <pins_dir> <out_dir>"""
import os, sys, json
from PIL import Image, ImageDraw, ImageFilter

SRC, PINS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
FIRST, LAST = 91, 600
W, H = 780, 1688
os.makedirs(OUT, exist_ok=True)
S = {k: Image.open(f'{SRC}/App {k}.png').convert('RGB').crop((0, 0, W, H)) for k in (1, 4, 5, 7, 8, 10, 12, 13, 14, 15)}
CUTS = json.load(open(f'{PINS}/cuts.json'))
PIN = [(Image.open(f'{PINS}/pin-{i}.png').convert('RGBA'), b) for i, b in enumerate(CUTS['pins'])]
GO = 4                                   # the pin that opens the place page (same as Slide 02)

def cl(t): return min(1, max(0, t))
def ease(t): t = cl(t); return 1 - (1 - t) ** 3
def inout(t): t = cl(t); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2
def lerp(a, b, t): return a + (b - a) * t
def seg(f, a, b): return cl((f - a) / (b - a))

STORY = (444, 232, 616, 486)             # "Kitty El." thumbnail in App 1 -> her story, App 4
def tap(img, xy, f, at):
    k = f - at
    if k < 0 or k > 16: return img
    a = ease(k / 4) * (1 - max(0, k - 8) / 8); r = 34 + 10 * ease(k / 6)
    o = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(o); x, y = xy
    d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, int(110 * a)), outline=(255, 255, 255, int(200 * a)), width=3)
    return Image.alpha_composite(img.convert('RGBA'), o.filter(ImageFilter.GaussianBlur(.6))).convert('RGB')

def zoom_from(base, top, rect, t):
    x0, y0, x1, y1 = rect; e = inout(t)
    L, T, R, B = lerp(x0, 0, e), lerp(y0, 0, e), lerp(x1, W, e), lerp(y1, H, e)
    w, h = max(2, int(R - L)), max(2, int(B - T)); im = top.resize((w, h), Image.LANCZOS)
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), int(lerp(22, 0, e)), fill=255)
    out = Image.blend(base, Image.new('RGB', (W, H)), .35 * e); out.paste(im, (int(L), int(T)), m); return out

def push(a, b, t, sb=100):
    """b slides in from the right over a, as an iOS push; the status bar stays put."""
    e = inout(t); img = a.transform((W, H), Image.AFFINE, (1, 0, lerp(0, W * .3, e), 0, 1, 0))
    img = Image.blend(img, Image.new('RGB', (W, H)), .2 * e); img.paste(b, (int(lerp(W, 0, e)), 0))
    img.paste(b.crop((0, 0, W, sb)), (0, 0)); return img

def pins(img, f, start):
    """App 13 + the pins of App 14, each dropping 140 px with a short settle; ends pixel-identical to App 14."""
    out = img.convert('RGBA')
    for i, (p, (x0, y0, x1, y1)) in enumerate(PIN):
        t = seg(f, start + i * 3, start + i * 3 + 9)
        if t <= 0: continue
        dy = -140 * (1 - ease(t)) ** 2; a = p.copy(); a.putalpha(a.getchannel('A').point(lambda v: int(v * min(1, t * 2.5))))
        out.alpha_composite(a, (x0, int(y0 + dy)))
    return out.convert('RGB')

def frame(f):
    if f < 232: img = S[1]                                                   # feed
    elif f < 254: img = zoom_from(S[1], S[4], STORY, seg(f, 232, 254))       # Kitty El.'s story opens
    elif f < 304: img = S[4]
    elif f < 312: img = Image.blend(S[4], S[5], ease(seg(f, 304, 312)))     # next moment (tap on the right edge)
    elif f < 350: img = S[5]
    elif f < 368: img = zoom_from(S[1], S[5], STORY, 1 - seg(f, 350, 368))   # swipe down: back to the feed
    elif f < 380: img = S[1]
    elif f < 388: img = Image.blend(S[1], S[7], ease(seg(f, 380, 388)))     # map tab
    elif f < 402: img = S[7]
    elif f < 418: img = S[8]                                                 # search field + keyboard
    elif f < 438: img = S[10]                                                # "Miami" typed
    elif f < 462: img = S[12]                                                # suggestions
    elif f < 472: img = Image.blend(S[12], S[13], ease(seg(f, 462, 472)))   # Miami, FL
    elif f < 506: img = pins(S[13], f, 476)                                 # places drop in as pins
    elif f < 512: img = Image.blend(pins(S[13], f, 476), S[14], seg(f, 506, 511))   # settle on the exported App 14
    elif f < 534: img = push(S[14], S[15], seg(f, 512, 534))                 # the place page
    else: img = S[15]
    for xy, at in (((530, 360), 222), ((720, 900), 296), ((390, 1060), 344), ((585, 1566), 374),
                   ((390, 1434), 396), ((360, 1000), 454), ((611, 790), 504)):
        img = tap(img, xy, f, at)
    return img

if __name__ == '__main__':
    a, b = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (FIRST, LAST)
    for f in range(a, b + 1): frame(f).save(f'{OUT}/ui_{f - FIRST + 1:04d}.png', compress_level=1)
    print('ui frames', a, b)
