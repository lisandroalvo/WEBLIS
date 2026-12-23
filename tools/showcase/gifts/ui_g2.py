"""Gifts for Good Film 02 "The recipient's side": phone screen frames and the lifted line illustration.
  python -I ui_g2.py <flows_dir> <out_dir> [SW]
<flows_dir> is assets/gifts-for-good/flows/ (the owner's mobile screens at 1x: mg-email 390x910, mg-unboxing 390x921).
Writes out/screen/s_####.png for frames 1..480 at SW px wide (static stretches are symlinks), out/layers/illo.png
(the page's line illustration, cleaned into ink-on-transparent at 4x) and out/layers/meta.json.
Added motion is limited to: scrolling, the dark button's pressed state (a slightly lighter fill, as on press), an iOS
push between the two screens, and a soft blank where the illustration was lifted."""
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter, ImageDraw

SRC, OUT = sys.argv[1], sys.argv[2]; SW = int(sys.argv[3]) if len(sys.argv) > 3 else 780
N = 480; VW, VH = 390, 844
def src(n): return Image.open(os.path.join(SRC, n + '.webp')).convert('RGB')
EM, UB = src('mg-email'), src('mg-unboxing')
BTN_E, BTN_U = (111, 587, 279, 620), (111, 632, 279, 675)          # the dark buttons (1x px)
def pressed(img, box):
    o = img.copy(); a = np.array(o).astype(float); x0, y0, x1, y1 = box; r = a[y0:y1, x0:x1]
    dk = r.mean(axis=2) < 90; r[dk] = r[dk] * .75 + 255 * .25 * .55; a[y0:y1, x0:x1] = r
    return Image.fromarray(a.clip(0, 255).astype('uint8'))
EMp, UBp = pressed(EM, BTN_E), pressed(UB, BTN_U)

# illustration: the ink band under the logo, cleaned to ink-on-transparent at 4x
band = UB.crop((0, 176, VW, 338)); g = np.array(band.convert('L')).astype(float)
ys, xs = np.where(g < 200); IX0, IX1 = int(xs.min()) - 4, int(xs.max()) + 5; IY0, IY1 = 176 + int(ys.min()) - 4, 176 + int(ys.max()) + 5
ILLO = (IX0, IY0, IX1, IY1)
crop = UB.crop(ILLO).convert('L'); S = 4
big = crop.resize((crop.width * S, crop.height * S), Image.BICUBIC).filter(ImageFilter.GaussianBlur(1.1)).filter(ImageFilter.MinFilter(3))
a = 255 - np.array(big).astype(float); a = np.clip((a - 40) * 2.4, 0, 255)           # firm, smooth lines
illo = Image.new('RGBA', big.size, (43, 36, 32, 0)); illo.putalpha(Image.fromarray(a.astype('uint8')))
os.makedirs(os.path.join(OUT, 'layers'), exist_ok=True); illo.save(os.path.join(OUT, 'layers', 'illo.png'))
UBs = UB.copy(); ImageDraw.Draw(UBs).rectangle(ILLO, fill=(255, 255, 255))           # the page without it
UBsp = pressed(UBs, BTN_U)

def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)
def view(img, y): y = int(max(0, min(img.height - VH, y))); return img.crop((0, y, VW, y + VH))
T = dict(scroll1=(150, 178), press1=(190, 199), push=(200, 216), lift=232, back=None, scroll2=(256, 278), press2=(286, 295))
YE, YU = EM.height - VH, UB.height - VH
def scr(f):
    if f < T['scroll1'][0]: return 'e0', view(EM, 0)
    if f < T['scroll1'][1]: return None, view(EM, YE * ease((f - 150) / 28))
    if f < T['press1'][0]: return 'e1', view(EM, YE)
    if f < T['press1'][1]: return 'e1p', view(EMp, YE)
    if f < T['push'][0]: return 'e1b', view(EM, YE)
    if f < T['push'][1]:
        t = ease((f - T['push'][0]) / (T['push'][1] - T['push'][0])) ** .8
        o = Image.new('RGB', (VW, VH)); o.paste(view(EM, YE), (int(-t * VW * .3), 0))
        sh = Image.new('L', (VW, VH), int(90 * t)); o = Image.composite(Image.new('RGB', (VW, VH), (0, 0, 0)), o, sh)
        o.paste(view(UB, 0), (int((1 - t) * VW), 0)); return None, o
    if f < T['lift']: return 'u0', view(UB, 0)
    if f < T['scroll2'][0]: return 'u0s', view(UBs, 0)
    if f < T['scroll2'][1]: return None, view(UBs, YU * ease((f - 256) / 22))
    if f < T['press2'][0]: return 'u1', view(UBs, YU)
    if f < T['press2'][1]: return 'u1p', view(UBsp, YU)
    return 'u1', view(UBs, YU)
d = os.path.join(OUT, 'screen'); os.makedirs(d, exist_ok=True); last = lastp = None
for f in range(1, N + 1):
    p = os.path.join(d, 's_%04d.png' % f); k, img = scr(f)
    if os.path.lexists(p): os.remove(p)
    if k is not None and k == last: os.symlink(os.path.basename(lastp), p); continue
    img.resize((SW, round(SW * VH / VW)), Image.LANCZOS).save(p, compress_level=1); last, lastp = k, p
json.dump(dict(VW=VW, VH=VH, ILLO=ILLO, T=T), open(os.path.join(OUT, 'layers', 'meta.json'), 'w'), indent=1)
print('ui g2', OUT, SW, ILLO)
