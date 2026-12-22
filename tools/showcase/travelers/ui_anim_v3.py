"""Video 02 animatic, "From inspiration to discovery": the animated app screen, 25 fps, frames 1-500 (20 s).
Built only from the owner's Travelers export: cuts, slides, scales and fades of the exported screens, the App 14
pins dropped onto App 13, and a tap ring (not part of the app). The feed swipe goes from Kevin J.'s post (App 1)
to Lisandro A.'s post (App 33): both are real feed states; the swipe between them is presentation.
Writes OUT/ui_####.png at UIW px wide (default 390 for previews; 780 for final renders).
Usage: python ui_anim_v3.py <zip_src_dir> <pins_dir> <out_dir> [first last]"""
import os, sys, json
from PIL import Image, ImageDraw, ImageFilter

SRC, PINS, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
FIRST, LAST = 1, 500
OUTW = int(os.environ.get('UIW', 390))
W, H = 780, 1688
os.makedirs(OUT, exist_ok=True)
S = {k: Image.open(f'{SRC}/App {k}.png').convert('RGB').crop((0, 0, W, H)) for k in (1, 4, 7, 8, 10, 12, 13, 14, 15, 33)}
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


POST = (0, 540, W, 1532)                 # the feed post card (558-1520 in App 1 and App 33) and its margin
def swipe(a, b, t):
    """Feed scroll: the post card area of a moves up and b's comes in below it; header and tabs stay."""
    e = inout(t); x0, y0, x1, y1 = POST; h = y1 - y0; dy = int(h * e)
    img = a.copy(); strip = Image.new('RGB', (W, 2 * h), (255, 255, 255))
    strip.paste(a.crop(POST), (0, 0)); strip.paste(b.crop(POST), (0, h))
    img.paste(strip.crop((0, dy, W, dy + h)), (0, y0))
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).ellipse(FAB, fill=255)   # the floating + button stays put
    img.paste(a, (0, 0), m); return img
FAB = (628, 1338, 742, 1452)

def frame(f):
    if f < 80: img = S[1]                                                    # feed, Kevin J.
    elif f < 98: img = swipe(S[1], S[33], seg(f, 80, 98))                   # scroll to the next post
    elif f < 130: img = S[33]                                               # Lisandro A., Patagonia
    elif f < 148: img = zoom_from(S[33], S[4], STORY, seg(f, 130, 148))     # Kitty El.'s story opens
    elif f < 186: img = S[4]
    elif f < 198: img = zoom_from(S[33], S[4], STORY, 1 - seg(f, 186, 198)) # back to the feed
    elif f < 206: img = S[33]
    elif f < 214: img = push(S[33], S[7], seg(f, 206, 214))                  # map tab
    elif f < 222: img = S[7]
    elif f < 232: img = S[8]                                                 # search field + keyboard
    elif f < 240: img = S[10]                                                # "Miami" typed
    elif f < 248: img = S[12]                                                # suggestion
    elif f < 254: img = Image.blend(S[12], S[13], ease(seg(f, 248, 254)))   # Miami, FL
    elif f < 300: img = S[13]                                                # push-through happens here (compositing)
    elif f < 330: img = pins(S[13], f, 300)                                 # places drop in as pins
    elif f < 336: img = Image.blend(pins(S[13], f, 300), S[14], seg(f, 330, 335))
    elif f < 340: img = S[14]
    elif f < 358: img = push(S[14], S[15], seg(f, 340, 358))                 # the place page
    else: img = S[15]
    for xy, at in (((390, 1250), 74), ((530, 360), 126), ((585, 1566), 202), ((390, 1434), 216),
                   ((360, 1000), 244), ((611, 790), 336)):
        img = tap(img, xy, f, at)
    if 72 <= f < 98:                                                         # finger drag for the swipe
        img = drag(img, f)
    return img

def drag(img, f):
    t = seg(f, 78, 96); y = lerp(1250, 700, inout(t)); a = 1 - seg(f, 94, 98)
    o = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(o); r = 40
    d.ellipse((390 - r, y - r, 390 + r, y + r), fill=(255, 255, 255, int(100 * a)), outline=(255, 255, 255, int(190 * a)), width=3)
    return Image.alpha_composite(img.convert('RGBA'), o).convert('RGB')

if __name__ == '__main__':
    a, b = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (FIRST, LAST)
    for f in range(a, b + 1):
        im = frame(f)
        if OUTW != W: im = im.resize((OUTW, round(H * OUTW / W)), Image.LANCZOS)
        im.save(f'{OUT}/ui_{f:04d}.png', compress_level=1)
    print('ui frames', a, b)
