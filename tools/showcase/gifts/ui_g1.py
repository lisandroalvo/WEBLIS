"""Gifts for Good Film 01 "From choice to delivery": laptop screen textures and lifted UI layers.
  python -I ui_g1.py <assets_dir> <out_dir> [LW]
<assets_dir> is assets/gifts-for-good/ (the owner's Figma exports already on the site: collections-hd, product-impact-hd,
campaigns-hd, dashboard-hd, all 2x of the 1440/1920 frames). Writes out/laptop/l_####.png for frames 1..560 (static
stretches are symlinks), out/layers/{impact,campaign,wordmark}.png and out/layers/meta.json.
Added motion is limited to: the collections page scrolling, the product panel sliding in over the dimmed collection
(the design's own modal), and soft slots where a lifted layer came from."""
import sys, os, json
import numpy as np
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'common'))
from laptop_screen import laptop_texture

SRC, OUT = sys.argv[1], sys.argv[2]; LW = int(sys.argv[3]) if len(sys.argv) > 3 else 1600
N = 560
def src(n): return Image.open(os.path.join(SRC, n + '-hd.png')).convert('RGB')
COL, PI, CAMP, DASH = src('collections'), src('product-impact'), src('campaigns'), src('dashboard')
os.makedirs(os.path.join(OUT, 'layers'), exist_ok=True)

# ---- lifted layers (source px)
IMPACT = (1780, 590, 2760, 1110)                 # product panel, Impact tab: "Your Impact", photo and checklist
CARD = (560, 774, 3784, 1100)                    # My Campaigns: Employee Appreciation Week
WORD = (24, 36, 262, 104)                        # dashboard sidebar: GIFTforward by GIFTS FOR GOOD
PI.crop(IMPACT).save(os.path.join(OUT, 'layers', 'impact.png'))
CAMP.crop(CARD).save(os.path.join(OUT, 'layers', 'campaign.png'))
wm = DASH.crop(WORD); a = 255 - np.array(wm.convert('L')).astype(float)          # ink on white -> alpha
a = np.clip((a - 8) * 1.08, 0, 255).astype('uint8')
ink = Image.new('RGBA', wm.size, (34, 30, 28, 0)); ink.putalpha(Image.fromarray(a)); ink.save(os.path.join(OUT, 'layers', 'wordmark.png'))

def slot(img, box):
    """Where a lifted layer was: a softened, lighter copy of the area, so its origin stays readable."""
    o = img.copy(); r = o.crop(box).filter(ImageFilter.GaussianBlur(16))
    o.paste(Image.blend(r, Image.new('RGB', r.size, (246, 243, 238)), .6), box[:2]); return o
PIs, CAMPs = slot(PI, IMPACT), slot(CAMP, CARD)

# ---- the product panel as a modal: dimmed collection behind (x < 696), panel slides in from the right
PX0 = 696
behind = PI.crop((0, 0, PX0, PI.height)); dim = tuple(int(c) for c in np.array(behind).reshape(-1, 3).mean(axis=0))
panel = PI.crop((PX0, 0, PI.width, PI.height))
VIS = round(COL.width * 9 / 16)
SB, HB = 480, 152                                 # collections: fixed sidebar (x < 480) and header (y < 152), 2x px
def view(img, y):
    y = int(max(0, min(img.height - VIS, y))); o = img.crop((0, 0, img.width, VIS))
    o.paste(img.crop((SB, HB + y, img.width, VIS + y)), (SB, HB)); return o
def dimmed(img, t): return Image.blend(img, Image.new('RGB', img.size, (0, 0, 0)), .7 * t)
def panel_over(base, t):
    o = base.copy(); o.paste(panel, (PX0 + round((1 - t) * (PI.width - PX0) * .6), 0)); return o
def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)
def out3(t): t = max(0., min(1., t)); return 1 - (1 - t) ** 3
T = dict(scroll=(132, 192), modal=(198, 214), lift1=252, cut=330, lift2=356)
Y_COL = 420
def lap(f):
    if f < T['scroll'][0]: return 'col0', view(COL, 0)
    if f < T['scroll'][1]: return None, view(COL, Y_COL * ease((f - T['scroll'][0]) / (T['scroll'][1] - T['scroll'][0])))
    if f < T['modal'][0]: return 'col1', view(COL, Y_COL)
    if f < T['modal'][1]:
        t = (f - T['modal'][0]) / (T['modal'][1] - T['modal'][0])
        return None, panel_over(dimmed(view(COL, Y_COL), ease(t * 1.5)), out3(t))
    if f < T['modal'][1] + 12:                     # the dimmed page behind settles into the design's own backdrop
        t = (f - T['modal'][1]) / 12
        return None, panel_over(Image.blend(dimmed(view(COL, Y_COL), 1), PI.crop((0, 0, PI.width, VIS)), ease(t)), 1)
    if f < T['lift1']: return 'pi', PI
    if f < T['cut']: return 'pis', PIs
    if f < T['lift2']: return 'camp', CAMP
    return 'camps', CAMPs
d = os.path.join(OUT, 'laptop'); os.makedirs(d, exist_ok=True); last = lastp = None
for f in range(1, N + 1):
    p = os.path.join(d, 'l_%04d.png' % f); k, img = lap(f)
    if os.path.lexists(p): os.remove(p)
    if k is not None and k == last: os.symlink(os.path.basename(lastp), p); continue
    laptop_texture(img, LW).save(p, compress_level=1); last, lastp = k, p
json.dump(dict(IMPACT=IMPACT, IMPACT_W=PI.width, CARD=CARD, CARD_W=CAMP.width, T=T), open(os.path.join(OUT, 'layers', 'meta.json'), 'w'), indent=1)
print('ui g1', OUT, LW, dim)
