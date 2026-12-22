"""Waste Connections Film 01 "Find my best waste service": screen textures and lifted UI layers.
  python -I ui_w1.py <figma_2x_dir> <out_dir> [LW]
Writes out/laptop/l_0001.png.. (frames 1-500, 25 fps; static stretches are symlinks) and the lifted layers in
out/layers/ (bar, bar_find, tile_1..3, float, hi). Only the owner's Figma frames (exported 2x) are used:
  MacBook Pro 14" - 1 / - 2   homepage hero, before and after the cart mascot says "Hi!" (the prototype's own states)
  Test 6                      the full homepage (hero, find bar, service cards, Commercial Service)
  Frame 22                    the three container cards, Test 01 the mascot cut-out with its "Hi!" bubble.
Added motion is limited to: the find bar and the container cards leaving a soft slot where they came from, a text
caret in the address field and the FIND button's pressed state (the UI kit's darker pressed green)."""
import sys, os
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'common'))
from laptop_screen import laptop_texture
Image.MAX_IMAGE_PIXELS = None

SRC, OUT = sys.argv[1], sys.argv[2]; LW = int(sys.argv[3]) if len(sys.argv) > 3 else 1600
N = 500
BG = (245, 248, 255)                       # the page's own background (Test 6)
def src(n): return Image.open(os.path.join(SRC, n + '.png')).convert('RGBA')
MB1, MB2 = src('MacBook Pro 14_ - 1'), src('MacBook Pro 14_ - 2')
T6 = src('Test 6').crop((288, 0, 3312, 6514))
page = Image.new('RGBA', T6.size, BG + (255,)); page.alpha_composite(T6); page = page.convert('RGB')

# ---- find bar (2x px in the MacBook frames): bar 360-2660 x 1368-1540 (r 86), tab 360-894 x 1300-1368 (r 55)
BAR = (330, 1290, 2700, 1580)
def bar_mask(size, off):
    m = Image.new('L', size, 0); d = ImageDraw.Draw(m); ox, oy = off
    d.rounded_rectangle((360 - ox, 1368 - oy, 2660 - ox, 1540 - oy), radius=86, fill=255)
    d.rounded_rectangle((360 - ox, 1300 - oy, 894 - ox, 1420 - oy), radius=55, fill=255)
    return m
os.makedirs(os.path.join(OUT, 'layers'), exist_ok=True)
crop = MB1.crop(BAR).convert('RGB'); mk = bar_mask(crop.size, BAR[:2])
def bar_layer(img):
    o = img.copy().convert('RGBA'); o.putalpha(mk); return o
bar_layer(crop).save(os.path.join(OUT, 'layers', 'bar.png'))
# FIND pressed: the button area darkened to the kit's pressed green
fb = crop.copy(); d = ImageDraw.Draw(fb)
FIND = (2190 - BAR[0], 1410 - BAR[1], 2620 - BAR[0], 1500 - BAR[1])
fa = np.array(fb).astype(float); x0, y0, x1, y1 = FIND
reg = fa[y0:y1, x0:x1]; g = (reg[..., 1] > reg[..., 0] + 40) & (reg[..., 1] > reg[..., 2] + 40)   # green pixels only
reg[g] *= .78; fa[y0:y1, x0:x1] = reg
bar_find = bar_layer(Image.fromarray(fa.clip(0, 255).astype('uint8'))); bar_find.save(os.path.join(OUT, 'layers', 'bar_find.png'))
# the lifted bar as a sequence: focus caret after the address (blinks 140-192), FIND pressed 196-206
bar0 = bar_layer(crop)
def caret(img):
    o = img.copy(); ImageDraw.Draw(o).rectangle((1062, 140, 1067, 186), fill=(0, 86, 140, 255)); return o
bd = os.path.join(OUT, 'bar'); os.makedirs(bd, exist_ok=True); lastk = lastp = None
for f in range(1, 501):
    k = 'find' if 196 <= f < 207 else ('caret' if 140 <= f < 192 and (f - 140) % 16 < 8 else 'bar')
    p_ = os.path.join(bd, 'b_%04d.png' % f)
    if os.path.lexists(p_): os.remove(p_)
    if k == lastk: os.symlink(os.path.basename(lastp), p_); continue
    {'find': bar_find, 'caret': caret(bar0), 'bar': bar0}[k].save(p_, compress_level=1); lastk, lastp = k, p_

def slot(img, box, mask, off):
    """Where a lifted layer was: a softened, slightly lighter copy of the area, so its origin stays readable."""
    o = img.copy(); region = o.crop(box); soft = region.filter(ImageFilter.GaussianBlur(14))
    soft = Image.blend(soft, Image.new('RGB', soft.size, (236, 242, 250)), .55)
    o.paste(soft, box[:2], mask); return o
MB1s = slot(MB1.convert('RGB'), BAR, mk, BAR[:2])

# ---- container cards (Frame 22: three cards with their cut-out containers and people)
F22 = src('Frame 22'); a = np.array(F22.getchannel('A')); cols = a.max(axis=0) > 0
runs = []; st = None
for x, v in enumerate(cols):
    if v and st is None: st = x
    if not v and st is not None: runs.append((st, x)); st = None
if st is not None: runs.append((st, len(cols)))
runs = [r for r in runs if r[1] - r[0] > 200][:3]
for i, (x0, x1) in enumerate(runs):
    t = F22.crop((x0, 0, x1, F22.height)); t = t.crop(t.getbbox()); t.save(os.path.join(OUT, 'layers', f'tile_{i + 1}.png'))
# where they sit on the page (Test 6, Commercial Service): found by template position of the first card's top
T6a = np.array(T6.getchannel('A')); sec = T6a[2882:4960]
rows = np.where(sec.max(axis=1) > 0)[0]
cards_y0 = 2882 + int(rows.min()) if len(rows) else 3500
cards_y1 = 2882 + int(rows.max()) if len(rows) else 4100

# ---- mascot: the floating button and the cut-out with its "Hi!" bubble
fl = src('FLOAT BUTTON CAN'); m = Image.new('L', fl.size, 0); ImageDraw.Draw(m).ellipse((2, 2, fl.width - 3, fl.height - 3), fill=255)
fl.putalpha(Image.fromarray(np.minimum(np.array(fl.getchannel('A')), np.array(m)))); fl.save(os.path.join(OUT, 'layers', 'float.png'))
T1 = src('Test 01'); left = T1.crop((0, 0, 1500, T1.height)); hi = left.crop(left.getbbox())
HI_BOX = (88, 1004, 780, 1457)             # where MacBook 2 shows the mascot (difference with MacBook 1)
hi = hi.resize((HI_BOX[2] - HI_BOX[0], round(hi.height * (HI_BOX[2] - HI_BOX[0]) / hi.width)), Image.LANCZOS)
hi.save(os.path.join(OUT, 'layers', 'hi.png'))

# ---- laptop screen frames
VIS = round(3024 * 9 / 16)                 # page height visible on the 16:9 display (before the browser bar)
def view(img, y):
    y = int(max(0, min(img.height - VIS, y))); return img.crop((0, y, 3024, y + VIS))
def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)
T_LIFT, T_BACK, T_HI, T_CUT, T_TILES = 84, 226, 296, 300, 404
Y_CARDS = 1500                             # Test 6 scrolled to the service cards
Y_SERV = cards_y0 - 360                    # ... and on to Commercial Service
band = T6a[cards_y1 - 250:cards_y1 - 50].max(axis=0) > 0   # the card bodies' row: one run per card
truns = []; st = None
for x, v in enumerate(band):
    if v and st is None: st = x
    if not v and st is not None: truns.append((st, x)); st = None
truns = [r for r in truns if r[1] - r[0] > 300][:3]
TILE_H = [Image.open(os.path.join(OUT, 'layers', f'tile_{i + 1}.png')).height for i in range(3)]
tile_boxes = [(x0, cards_y1 + 1 - h, x1, cards_y1 + 1) for (x0, x1), h in zip(truns, TILE_H)]
tiles_box = (0, min(b[1] for b in tile_boxes) - 20, 3024, cards_y1 + 30)
tm = Image.new('L', page.size, 0); tm.paste(255, tiles_box)
page_s = slot(page, tiles_box, tm.crop(tiles_box), tiles_box[:2])
def lap(f):
    if f < T_LIFT: return 'mb1', MB1
    if f < T_BACK: return 'mb1s', MB1s
    if f < T_HI: return 'mb1', MB1
    if f < T_CUT: return 'mb2', MB2
    if f < 350: return 'cards', view(page, Y_CARDS)
    if f < 392: return None, view(page, Y_CARDS + (Y_SERV - Y_CARDS) * ease((f - 350) / 42))
    if f < T_TILES: return 'serv', view(page, Y_SERV)
    return 'servs', view(page_s, Y_SERV)
cache = {}
d = os.path.join(OUT, 'laptop'); os.makedirs(d, exist_ok=True); last = lastp = None
for f in range(1, N + 1):
    p = os.path.join(d, 'l_%04d.png' % f); k, img = lap(f)
    if os.path.lexists(p): os.remove(p)
    if k is not None and k == last: os.symlink(os.path.basename(lastp), p); continue
    laptop_texture(img.convert('RGB'), LW).save(p, compress_level=1); last, lastp = k, p
import json
json.dump(dict(VIS=VIS, BAR=BAR, HI_BOX=[HI_BOX[0], HI_BOX[3] - hi.height, HI_BOX[2], HI_BOX[3]], Y_SERV=Y_SERV,
               tiles=[[b[0], b[1] - Y_SERV, b[2], b[3] - Y_SERV] for b in tile_boxes],
               frames=dict(lift=T_LIFT, back=T_BACK, hi=T_HI, cut=T_CUT, tiles=T_TILES)),
          open(os.path.join(OUT, 'layers', 'meta.json'), 'w'), indent=1)
print('ui frames', OUT, LW, runs, cards_y0, cards_y1)
