"""BankShift Film 01 "Connected accounts": phone screen frames 1..475 (25 fps).
  python -I ui_b1.py <assets/bankshift> <ui_dir> [SW]
<ui_dir> must already hold layers/ from layers_b.py. Writes <ui_dir>/f1/screen/s_####.png at SW px wide and f1/meta.json.
   1- 21 overview           22-125 overview, cards lifted out (the slabs carry them)   126-137 overview
 138-145 the BankShift card pressed   146-160 it expands into the accounts screen     161-177 accounts
 178-249 accounts, the expanded card lifted out in four strips                        250-253 accounts
 254-259 Checking 3654 pressed    260-274 slide to its account activity (chart not yet drawn)
 275-291 account activity, empty chart   292-332 the spend chart draws in from the left   333-389 account activity
 390-475 overview (the closing shot)"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image
import bui
from bui import scr, lay, seg, ease, tint, slide, expand, write_seq

SRC, UI = sys.argv[1], sys.argv[2]; SW = int(sys.argv[3]) if len(sys.argv) > 3 else 540
bui.init(SRC); L = os.path.join(UI, 'layers'); OUT = os.path.join(UI, 'f1')
OV, OVL, ACC, ACCL, ACT = scr('overview'), lay(L + '/overview-lifted.png'), scr('accounts'), lay(L + '/accounts-lifted.png'), scr('account-activity')
BANK_OV, BANK_ACC, ROW3654 = (72, 565, 504, 912), (48, 551, 1032, 1300), (48, 783, 1032, 948)
OVp = tint(OV, BANK_OV, .16); ACCp = tint(ACC, ROW3654, .12)
CARD = OV.crop(BANK_OV)
# the account view with its chart not yet drawn: the plot area filled with the page's own background, row by row
PLOT = (140, 762, 1062, 1428)
a = np.array(ACT).astype(float); x0, y0, x1, y1 = PLOT
a[y0:y1, x0:x1] = a[y0:y1, 1072:1073]; ACT0 = Image.fromarray(a.clip(0, 255).astype('uint8'))
def chart(t):
    """Reveal the plot left to right with a soft 24 px leading edge."""
    if t <= 0: return ACT0
    if t >= 1: return ACT
    w = x1 - x0; edge = x0 + t * (w + 24)
    m = np.clip((edge - np.arange(x0, x1)) / 24, 0, 1)[None, :, None]
    o = np.array(ACT0).astype(float); src = np.array(ACT).astype(float)
    o[y0:y1, x0:x1] = o[y0:y1, x0:x1] * (1 - m) + src[y0:y1, x0:x1] * m
    return Image.fromarray(o.clip(0, 255).astype('uint8'))

def frame(f):
    if f < 22: return 'ov', OV
    if f < 126: return 'ovl', OVL
    if f < 138: return 'ov', OV
    if f < 146: return 'ovp', OVp
    if f < 161:   # the other cards fade off first, the page settles to accounts, the tapped card grows over both
        t = seg(f, 146, 160); a = Image.blend(OV, OVL, min(1, t / .35))
        return None, expand(a, ACCL, CARD, BANK_OV, BANK_ACC, t, ACC)
    if f < 178: return 'acc', ACC
    if f < 250: return 'accl', ACCL
    if f < 254: return 'acc', ACC
    if f < 260: return 'accp', ACCp
    if f < 275: return None, slide(ACC, ACT0, seg(f, 260, 274))
    if f < 292: return 'act0', ACT0
    if f < 333: return None, chart(ease(seg(f, 292, 332)))
    if f < 390: return 'act', ACT
    return 'ov', OV
write_seq(OUT, 475, frame, SW)
json.dump(dict(VW=1080, VH=2400, T=dict(lift1=(22, 48, 108, 126), press1=138, expand=(146, 160), lift2=(178, 200, 232, 250),
          press2=254, slide=(260, 274), chart=(292, 332), cut1=272, cut2=390), BANK_OV=BANK_OV, BANK_ACC=BANK_ACC),
          open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)
print('ui b1', OUT, SW)
