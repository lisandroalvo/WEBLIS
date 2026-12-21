"""Animated app screen for the Travelers film, built only from the original screens.
Writes one 780x1688 PNG per film frame (frames FIRST..LAST) into OUT/ui_####.png (numbered from 1).
Every pixel of app content comes from assets/recovered/App *.png; this script only moves, scales and
fades those screens and draws a tap indicator (a white ring, not part of the app)."""
import os, sys, math
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.abspath(__file__)) + '/../../..'
SRC = ROOT + '/assets/recovered/'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/ui'
FIRST, LAST = 91, 480
W, H = 780, 1688
os.makedirs(OUT, exist_ok=True)

S = {k: Image.open(SRC + f'App {k}.png').convert('RGB') for k in (1, 4, 14, 15)}

def ease(t):  # out-cubic
    t = min(1, max(0, t)); return 1 - (1 - t) ** 3
def inout(t):
    t = min(1, max(0, t)); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2
def lerp(a, b, t): return a + (b - a) * t
def seg(f, a, b): return (f - a) / (b - a)

# tap targets measured on the original screens
STORY = (444, 232, 616, 486)      # "Kitty El." story thumbnail, App 1
CLOSE = (690, 130)                # close button, App 4
MAP_TAB = (585, 1566)             # map tab, App 1
PIN = (609, 804)                  # map pin near the bay, App 14

def tap(img, xy, f, at):
    """A soft white ring: grows in 4 frames, holds, fades by 16 frames."""
    k = f - at
    if k < 0 or k > 16: return img
    a = ease(k / 4) * (1 - max(0, k - 8) / 8)
    r = 34 + 10 * ease(k / 6)
    o = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(o)
    x, y = xy
    d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, int(110 * a)), outline=(255, 255, 255, int(200 * a)), width=3)
    o = o.filter(ImageFilter.GaussianBlur(0.6))
    return Image.alpha_composite(img.convert('RGBA'), o).convert('RGB')

def zoom_from(base, top, rect, t):
    """top screen grows from rect (in base coords) to full screen, rounded corners while small."""
    x0, y0, x1, y1 = rect
    e = inout(t)
    L, T = lerp(x0, 0, e), lerp(y0, 0, e); R, B = lerp(x1, W, e), lerp(y1, H, e)
    w, h = max(2, int(R - L)), max(2, int(B - T))
    im = top.resize((w, h), Image.LANCZOS)
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), int(lerp(22, 0, e)), fill=255)
    out = base.copy()
    dim = Image.new('RGB', (W, H), (0, 0, 0)); out = Image.blend(out, dim, 0.35 * e)
    out.paste(im, (int(L), int(T)), m)
    return out

def frame(f):
    if f < 230:                                   # feed
        img = S[1]
    elif f < 252:                                 # story opens from its thumbnail
        img = zoom_from(S[1], S[4], STORY, seg(f, 230, 252))
    elif f < 312:                                 # story
        img = S[4]
    elif f < 330:                                 # story closes back into its thumbnail
        img = zoom_from(S[1], S[4], STORY, 1 - seg(f, 312, 330))
    elif f < 344:                                 # feed
        img = S[1]
    elif f < 352:                                 # map tab: quick cross-fade, as a tab switch
        img = Image.blend(S[1], S[14], ease(seg(f, 344, 352)))
    elif f < 398:                                 # map
        img = S[14]
    elif f < 420:                                 # place page pushes in from the right, status bar stays put
        t = inout(seg(f, 398, 420)); SB = 100
        img = S[14].copy(); img = img.transform((W, H), Image.AFFINE, (1, 0, lerp(0, W * .3, t), 0, 1, 0))
        img = Image.blend(img, Image.new('RGB', (W, H)), 0.2 * t)
        img.paste(S[15], (int(lerp(W, 0, t)), 0))
        img.paste(S[15].crop((0, 0, W, SB)), (0, 0))
    else:
        img = S[15]
    img = tap(img, (530, 360), f, 220)            # centre of the "Kitty El." story
    img = tap(img, CLOSE, f, 302)
    img = tap(img, MAP_TAB, f, 336)
    img = tap(img, PIN, f, 388)
    return img

for i, f in enumerate(range(FIRST, LAST + 1), 1):
    frame(f).save(f'{OUT}/ui_{i:04d}.png', compress_level=1)
print('ui frames', LAST - FIRST + 1)
