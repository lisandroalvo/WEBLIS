"""Dek Noi Rewards films: phone screen frames and lifted parts. Usage:
  python -I ui_r.py <assets/dek-noi-rewards> <ui_dir> [SW]
Writes <ui_dir>/layers/*.png + meta.json (boxes in 1179 x 2556 display px), <ui_dir>/layers/receipt_print.png and
<ui_dir>/f1|f2/screen/s_####.png.
Film 01 "Turn receipts into points" (500):
    1-170 Dashboard: the four counts peel up 70-150
  171-330 Bill Review: 205-212 "Review" pressed, 213-226 the Review Bill modal opens; the receipt photo peels up 240-315
  331-440 Review Bill, scrolled to its actions: the amount and points peel up 345-405; 415-422 "Approve" pressed
  441-500 Bill Review (end card)
Film 02 "A catalogue the shop can afford" (500):
    1-170 Customers: Nina C. and Arthit W. peel up 22-118; 126-133 "+ Add" pressed, 134-147 Add Points opens
  171-330 Rewards: Bottled Water and Sweet Treat peel up 196-296; 304-311 "+ New Reward" pressed, 312-325 the form opens
  331-440 Redemptions: 352-396 scrolls down the history to the rejected redemptions and their reasons
  441-500 Rewards (end card)
Rows that carry other companies' product names (the redemption history) stay on screen as designed, never lifted."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import rui
from rui import raw, scrolled, ease, phone, hole, cut, tint, xfade, push, seg, write_seq, receipt_print
SRC, UI = sys.argv[1], sys.argv[2]; SW = int(sys.argv[3]) if len(sys.argv) > 3 else 540
rui.init(SRC); L = os.path.join(UI, 'layers'); os.makedirs(L, exist_ok=True)
receipt_print(os.path.join(L, 'receipt_print.png'))
DSH, BIL, REV, REA, CUS, ADD, RWD, NEW = (phone(raw(n)) for n in (
    'dashboard-cover', 'bills-cover', 'review', 'review-actions', 'customers-cover', 'add-points', 'rewards-cover',
    'new-reward'))
PAGE = raw('dashboard-cover').getpixel((10, 700)); MODAL = (255, 255, 255)
K = {  # part: (screen image, viewport box, radius, hole fill)
    'd1': (DSH, (22, 222, 281, 437), 22, PAGE), 'd2': (DSH, (303, 222, 562, 437), 22, PAGE),
    'd3': (DSH, (22, 458, 281, 672), 22, PAGE), 'd4': (DSH, (303, 458, 562, 672), 22, PAGE),
    'photo': (REV, (60, 170, 525, 788), 16, MODAL), 'amount': (REA, (50, 676, 535, 842), 14, MODAL),
    'nina': (CUS, (25, 345, 560, 592), 20, PAGE), 'arthit': (CUS, (25, 612, 560, 858), 20, PAGE),
    'water': (RWD, (25, 187, 560, 575), 20, PAGE), 'treat': (RWD, (25, 601, 560, 990), 20, PAGE),
}
meta = {'screen': [rui.VW, rui.VH], 'boxes': {}}
for k, (img, b, r, _) in K.items():
    im, bb = cut(img, b, r); im.save(os.path.join(L, k + '.png')); meta['boxes'][k] = [k, bb]
json.dump(meta, open(os.path.join(L, 'meta.json'), 'w'), indent=1)
_HC = {}
def H(img, ks):
    key = (id(img), ks)
    if key not in _HC: _HC[key] = hole(img, [(K[k][1], K[k][2], K[k][3]) for k in ks]) if ks else img
    return _HC[key]
REVIEW = (50, 1022, 535, 1083); APPROVE = (60, 1095, 198, 1165); ADDB = (50, 518, 285, 566); NEWB = (345, 108, 560, 160)
# each part's hole opens on the frame its ticket leaves the glass and closes after it is back (anim_r peel())
LIFT1 = {'d1': (70, 150), 'd2': (75, 150), 'd3': (80, 150), 'd4': (85, 150), 'photo': (240, 315), 'amount': (345, 405)}
LIFT2 = {'nina': (22, 118), 'arthit': (28, 118), 'water': (196, 296), 'treat': (202, 296)}
def up(f, lift, names): return tuple(k for k in names if lift[k][0] <= f <= lift[k][1])

def f1(f):
    if f < 171: ks = up(f, LIFT1, ('d1', 'd2', 'd3', 'd4')); return 'd' + '-'.join(ks), H(DSH, ks)
    if f < 331:
        if f < 205: return 'b', BIL
        if f < 213: return 'bp', tint(BIL, REVIEW, -.22, 12)
        if f < 227: return None, xfade(BIL, REV, seg(f, 213, 226))
        ks = up(f, LIFT1, ('photo',)); return 'r' + '-'.join(ks), H(REV, ks)
    if f < 441:
        if 415 <= f < 423: return 'ap', tint(REA, APPROVE, -.22, 12)
        ks = up(f, LIFT1, ('amount',)); return 'a' + '-'.join(ks), H(REA, ks)
    return 'b', BIL
def f2(f):
    if f < 171:
        if f < 126: ks = up(f, LIFT2, ('nina', 'arthit')); return 'c' + '-'.join(ks), H(CUS, ks)
        if f < 134: return 'cp', tint(CUS, ADDB, -.18, 12)
        if f < 148: return None, xfade(CUS, ADD, seg(f, 134, 147))
        return 'add', ADD
    if f < 331:
        if f < 304: ks = up(f, LIFT2, ('water', 'treat')); return 'w' + '-'.join(ks), H(RWD, ks)
        if f < 312: return 'wp', tint(RWD, NEWB, -.22, 12)
        if f < 326: return None, xfade(RWD, NEW, seg(f, 312, 325))
        return 'new', NEW
    if f < 441:
        y = round(560 * ease(seg(f, 352, 396)))
        return 'red%d' % y, phone(scrolled('redemptions', y))
    return 'w', RWD
for name, fn in (('f1', f1), ('f2', f2)):
    write_seq(os.path.join(UI, name), 500, fn, SW)
print('ui dek noi rewards', UI, SW, json.dumps({k: v[1] for k, v in meta['boxes'].items()}))
