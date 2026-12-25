"""Second Servings layers: parts of the owner's screens cut out for the 3D films (no redrawing). Usage:
  python -I layers_s.py <assets/second-servings> <out_dir>
Writes out/layers/*.png (RGBA) and meta.json (source boxes in 1179 x 2556 screen px).
Parts that sit on the app's flat aqua page are keyed off it (their silhouettes, the clipboard and basket breaking out
of their cards, stay exact; the design's faint drop shadows are dropped because the 3D set casts real ones). Parts on
other backgrounds are cut as rounded rectangles or circles. The logo is keyed off the splash screen's teal."""
import sys, os, json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
L = os.path.join(OUT, 'layers'); os.makedirs(L, exist_ok=True)
BG = np.array([205, 253, 255], float)
def scr(n): return Image.open(os.path.join(SRC, n + '-hd.png')).convert('RGB')

def keyed(n, box, lo=44, hi=74):
    """White is close to the page aqua in RGB, so two tests: lighter than the page in red (white cards, keylines)
    keeps a pixel; otherwise it must be far from the aqua (the design's faint aqua drop shadows fall out)."""
    im = scr(n).crop(box); a = np.array(im).astype(float)
    dist = np.sqrt(((a - BG) ** 2).sum(-1)); al = np.maximum(np.clip((dist - lo) / (hi - lo), 0, 1), np.clip((a[..., 0] - 214) / 22, 0, 1))
    from scipy.ndimage import binary_fill_holes           # pale-aqua details inside a part (the milk carton) stay solid
    al = np.maximum(al, binary_fill_holes(al > .5).astype(float) * (1 - (al > 0) * 0) * (binary_fill_holes(al > .5) & (al <= .5)))
    al = Image.fromarray((al * 255).astype('uint8')).filter(ImageFilter.MedianFilter(3))
    o = im.convert('RGBA'); o.putalpha(al); bb = al.getbbox(); return o.crop(bb), (box[0] + bb[0], box[1] + bb[1], box[0] + bb[2], box[1] + bb[3])
def rrect(n, box, r):
    x0, y0, x1, y1 = box; im = scr(n).crop(box).convert('RGBA'); s = 4
    m = Image.new('L', ((x1 - x0) * s, (y1 - y0) * s), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, (x1 - x0) * s - 1, (y1 - y0) * s - 1), r * s, fill=255)
    im.putalpha(m.resize((x1 - x0, y1 - y0), Image.LANCZOS)); return im, box
def disc(n, cx, cy, r):
    return rrect(n, (cx - r, cy - r, cx + r, cy + r), r)

meta = {'screen': [1179, 2556], 'boxes': {}}
def put(k, n, res):
    im, box = res; im.save(os.path.join(L, k + '.png')); meta['boxes'][k] = [n, list(box)]
# film 01
put('share', 'home-6', keyed('home-6', (20, 975, 1160, 1250)))
put('pick', 'home-6', keyed('home-6', (0, 1270, 1160, 1640)))
put('prod', 'home-6', keyed('home-6', (0, 1660, 1160, 2040)))
put('bulb', 'home-13', keyed('home-13', (470, 460, 720, 800)))
put('upload', 'home-13', keyed('home-13', (60, 1660, 540, 2100), 16, 34))   # its silver frame is close to the page aqua
put('camera', 'home-13', keyed('home-13', (630, 1640, 1110, 2120)))
put('dairy', 'categorize', rrect('categorize', (52, 948, 847, 2053), 40))   # the white card itself: a keyed cut left the pale milk half transparent
put('pin', 'home-16', keyed('home-16', (40, 965, 225, 1200)))
put('cal', 'home-16', keyed('home-16', (45, 1295, 285, 1550)))
put('clock', 'home-16', keyed('home-16', (35, 1630, 255, 1860)))
put('check', 'home-26', disc('home-26', 588, 1133, 282))
# film 02
put('row1', 'pickups', keyed('pickups', (30, 1685, 1150, 1985)))
put('row2', 'pickups', keyed('pickups', (30, 1985, 1150, 2290)))
put('apples', 'home-12', rrect('home-12', (77, 683, 437, 1323), 26))
put('pickcard', 'home-12', rrect('home-12', (77, 1883, 1070, 2167), 44))
put('qr', 'home-29', rrect('home-29', (300, 1710, 805, 2215), 10))
put('tomato', 'home-29', rrect('home-29', (88, 590, 402, 1230), 30))
# the logo, keyed off the splash screen's teal gradient (teal has R/G ~ .3-.42; the coral mark and its white keyline are > .9)
sp = np.array(scr('home-34')).astype(float); ratio = sp[..., 0] / np.maximum(sp[..., 1], 1)
al = np.clip((ratio - .55) / .25, 0, 1); A = Image.fromarray((al * 255).astype('uint8'))
bb = A.getbbox(); lg = scr('home-34').convert('RGBA'); lg.putalpha(A); lg = lg.crop(bb); lg.save(os.path.join(L, 'logo.png'))
meta['boxes']['logo'] = ['home-34', list(bb)]
json.dump(meta, open(os.path.join(L, 'meta.json'), 'w'), indent=1)
print(json.dumps(meta['boxes']))
