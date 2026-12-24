"""Second Servings Film 02 "Turn a listing into a pickup": phone screen frames 1..500 (25 fps).
  python -I ui_s2.py <assets/second-servings> <ui_dir> [SW]
   1- 29 dashboard, lists closed   30-35 the Pick-up list chevron pressed   36-52 the list opens (pick-up rows)
  53- 64 pick-ups   65-140 both pick-up rows lifted   141-146 the first row pressed   147-160 push to the pick-up
 161-285 scheduled pick-up for today; the apples photo and the time card lifted 172-270
 286-400 the order and its QR code (QR lifted 296-400, the tomato photo 300-390)
 401-500 the product catalog"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from PIL import Image
import sui
from sui import scr, seg, ease, tint, push, fill, write_seq, VW, VH

SRC, UI = sys.argv[1], sys.argv[2]; SW = int(sys.argv[3]) if len(sys.argv) > 3 else 540
sui.init(SRC); L = os.path.join(UI, 'layers'); OUT = os.path.join(UI, 'f2')
B = json.load(open(os.path.join(L, 'meta.json')))['boxes']
def bx(*ks): return [B[k][1] for k in ks]
OV, PU = scr('overview'), scr('pickups'); PUL = fill(PU, bx('row1', 'row2'))
DET = scr('home-12'); DETL = fill(DET, bx('apples', 'pickcard'), (255, 255, 255))
ORD = scr('home-29'); ORDQ = fill(ORD, bx('qr'), (255, 255, 255)); ORDL = fill(ORD, bx('qr', 'tomato'), (255, 255, 255))
CAT = scr('home-35')
CHEV = (930, 1420, 1070, 1530); ROW1 = tuple(B['row1'][1])
def opening(t):
    """The list opens: a cross-fade from the closed to the open list (the two real states)."""
    return Image.blend(OV, PU, ease(t))
def frame(f):
    if f < 30: return 'ov', OV
    if f < 36: return 'ovp', tint(OV, CHEV, -.18)
    if f < 53: return None, opening(seg(f, 36, 52))
    if f < 65: return 'pu', PU
    if f < 141: return 'pul', PUL
    if f < 147: return 'pup', tint(PU, ROW1, .16, 40)
    if f < 161: return None, push(PU, DET, seg(f, 147, 160))
    if f < 172 or 271 <= f < 286: return 'det', DET
    if f < 271: return 'detl', DETL
    if f >= 401: return 'cat', CAT
    if f < 296: return 'ord', ORD
    if f < 300 or f >= 391: return 'ordq', ORDQ
    return 'ordl', ORDL
write_seq(OUT, 500, frame, SW)
json.dump(dict(VW=VW, VH=VH), open(os.path.join(OUT, 'meta.json'), 'w'))
print('ui s2', OUT, SW)
