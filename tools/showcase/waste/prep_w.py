"""Waste Connections web screens for the interactive slide, from the owner's Figma frames (exported 2x).
  python -I prep_w.py <figma_2x_dir> <assets/showcase/waste-connections>
Writes ui/*.webp (2000 px wide, the visible 16:9 part of a 1512-wide page plus nothing else):
  hero-1/2/3   MacBook Pro 14" - 1/2/3: the prototype's three states (the cart mascot appears and says "Hi!")
  menu         the hero with the Commercial mega-menu open (Frame 6 laid over the header it was drawn on)
  serv-0..3    Test 6 at Commercial Service; the container row replaced by the four variants of Component 6
               (all closed; Roll-Off, Commercial Business Container, Compactor opened)
Nothing is redrawn; only Figma layers are placed on the page's own background where the frame left it transparent."""
import sys, os, json
import numpy as np
from PIL import Image
Image.MAX_IMAGE_PIXELS = None
SRC, OUT = sys.argv[1], sys.argv[2]
os.makedirs(os.path.join(OUT, 'ui'), exist_ok=True)
BG = (245, 248, 255); VIS = 1628; WW = 2000
def src(n): return Image.open(os.path.join(SRC, n + '.png')).convert('RGBA')
def save(img, name):
    img = img.convert('RGB').crop((0, 0, 3024, VIS)) if img.height >= VIS else img.convert('RGB')
    img.resize((WW, round(img.height * WW / img.width)), Image.LANCZOS).save(os.path.join(OUT, 'ui', name + '.webp'), quality=84, method=6)
    print(name)
for i in (1, 2, 3): save(src('MacBook Pro 14_ - %d' % i), 'hero-%d' % i)
mb = src('MacBook Pro 14_ - 1'); f6 = src('Frame 6')
menu = mb.copy(); menu.alpha_composite(f6.crop((8, 0, 3032, f6.height)), (0, 0)); save(menu, 'menu')

T6 = src('Test 6').crop((288, 0, 3312, 6514))
a = np.array(T6.getchannel('A')); sec = a[2882:4960]; rows = np.where(sec.max(axis=1) > 0)[0]
y1 = 2882 + int(rows.max())                                   # bottom of the closed cards on the page
band = a[y1 - 250:y1 - 50].max(axis=0) > 0
runs = []; st = None
for x, v in enumerate(band):
    if v and st is None: st = x
    if not v and st is not None: runs.append((st, x)); st = None
runs = [r for r in runs if r[1] - r[0] > 300][:3]; row_x0 = runs[0][0]
ytop = 2882 + int(rows.min())                                 # "Commercial Service" title
C6 = src('Component 6'); C6 = C6.crop((4, 4, C6.width - 4, C6.height - 4))   # drop the component set's dashed frame
GROUPS = [(56, 2418), (2487, 4879), (4948, 7311), (7410, 9862)]
def group(k):
    g = C6.crop((GROUPS[k][0], 0, GROUPS[k][1], C6.height)); ga = np.array(g.getchannel('A'))
    # per-card bottoms, measured down each card's centre column (open containers overlap their neighbours);
    # closed cards share the shallowest bottom, which is aligned to the page's closed cards
    x_first = int(np.where(ga.max(axis=0) > 0)[0].min())
    bottoms = []
    for c in range(3):
        cx = x_first + 369 + c * 804
        col = ga[:, max(0, cx - 120):cx + 120].max(axis=1) > 0
        bottoms.append(int(np.where(col)[0].max()))
    return g, min(bottoms), max(bottoms), x_first
deep = max(group(k)[2] - group(k)[1] for k in range(4))
view_y = min(ytop - 120, y1 + deep + 60 - VIS)                # show the title and the deepest open card
base = Image.new('RGBA', T6.size, BG + (255,)); base.alpha_composite(T6)
clear = base.copy(); clear.paste(BG + (255,), (0, ytop + 160, 3024, y1 + 40))
title_band = base.crop((0, ytop - 20, 3024, ytop + 160)); clear.paste(title_band, (0, ytop - 20))
meta = {'view_y': view_y}
for k in range(4):
    g, closed_b, open_b, gx0 = group(k); pg = clear.copy()
    pg.alpha_composite(g, (row_x0 - gx0, y1 - closed_b))
    save(pg.crop((0, view_y, 3024, view_y + VIS)), 'serv-%d' % k)
json.dump(meta, open(os.path.join(OUT, 'ui', 'meta.json'), 'w'))
