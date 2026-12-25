"""Dek Noi Dashboard films: phone screen frames and lifted parts. Usage:
  python -I ui_d.py <assets/dek-noi> <ui_dir> [SW]
Writes <ui_dir>/layers/*.png + meta.json (boxes in 1179 x 2556 display px) and <ui_dir>/f1|f2/screen/s_####.png.
Film 01 "Know where the shop stands" (500):
    1- 40 Overview at the top     41- 80 scrolls to the stack of cards   81-160 Revenue, COGS, Gross Profit and OpEx
  lifted (the slabs carry them)   161-170 Overview
  171-330 Inventory: the search-and-scan bar and the "top sellers out or running low" header lifted 196-300
  331-440 Categories: Gross Profit and Top Category lifted 350-425     441-500 Overview at the top (end card)
Film 02 "Turn low stock into an order" (500):
    1-170 Warehouse: Receive new stock and the three counts lifted 22-150
  171-330 Ordering: steps 2 and 3 lifted 196-300
  331-410 Flagged for reorder; 395-402 "Order · 40 packs" pressed      411-440 back to Ordering
  441-500 Warehouse (end card)
Rows that carry other companies' product names or packaging (the flags list, the out-of-stock rows, product cards)
stay on the screen as designed and are never lifted."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import dui
from dui import view, phone, hole, cut, tint, push, seg, ease, write_seq

SRC, UI = sys.argv[1], sys.argv[2]; SW = int(sys.argv[3]) if len(sys.argv) > 3 else 540
dui.init(SRC); L = os.path.join(UI, 'layers'); os.makedirs(L, exist_ok=True)
Y1 = 330                                                 # Overview scroll that shows the four cards
OV0, OV1 = phone(view('overview', 0)), phone(view('overview', Y1))
INV, CAT, WH, ORD, FLG = (phone(view(n)) for n in ('inventory', 'categories', 'warehouse', 'ordering', 'flags'))
K = {  # part: (screen image, viewport box, radius)
    'rev': (OV1, (24, 402 - Y1, 561, 608 - Y1), 14), 'cogs': (OV1, (24, 634 - Y1, 561, 840 - Y1), 14),
    'gp': (OV1, (24, 866 - Y1, 561, 1100 - Y1), 14), 'opex': (OV1, (24, 1126 - Y1, 561, 1362 - Y1), 14),
    'search': (INV, (25, 345, 560, 458), 12), 'missed': (INV, (25, 484, 560, 640), 12),
    'cgp': (CAT, (24, 402, 561, 578), 14), 'ctop': (CAT, (24, 602, 561, 772), 14),
    'recv': (WH, (25, 169, 560, 243), 12), 't1': (WH, (25, 277, 196, 411), 12), 't2': (WH, (208, 279, 378, 410), 12),
    't3': (WH, (390, 279, 560, 410), 12),
    'step2': (ORD, (24, 437, 561, 641), 14), 'step3': (ORD, (24, 679, 561, 884), 14),
}
meta = {'screen': [dui.VW, dui.VH], 'boxes': {}}
for k, (img, b, r) in K.items():
    im, bb = cut(img, b, r); im.save(os.path.join(L, k + '.png')); meta['boxes'][k] = [k, bb]
json.dump(meta, open(os.path.join(L, 'meta.json'), 'w'), indent=1)
_HC = {}
def H(img, ks):
    key = (id(img), ks)
    if key not in _HC: _HC[key] = hole(img, [K[k][1] for k in ks]) if ks else img
    return _HC[key]
ORDER = (25, 1195, 560, 1262)
# each part's hole opens on the frame its slab leaves the glass and closes the frame after it is back (anim_d stocked())
LIFT1 = {'opex': (84, 160), 'gp': (89, 160), 'cogs': (94, 160), 'rev': (99, 160),
         'search': (196, 300), 'missed': (203, 300), 'cgp': (350, 425), 'ctop': (356, 425)}
LIFT2 = {'recv': (22, 150), 't1': (30, 150), 't2': (35, 150), 't3': (40, 150), 'step2': (196, 300), 'step3': (202, 300)}
def up(f, lift, names): return tuple(k for k in names if lift[k][0] <= f <= lift[k][1])

def f1(f):
    if f < 41 or f >= 441: return 'o0', OV0
    if f < 81: t = ease(seg(f, 41, 80)); return None, phone(view('overview', round(Y1 * t)))
    if f < 171: ks = up(f, LIFT1, ('rev', 'cogs', 'gp', 'opex')); return 'o' + '-'.join(ks), H(OV1, ks)
    if f < 331: ks = up(f, LIFT1, ('search', 'missed')); return 'i' + '-'.join(ks), H(INV, ks)
    ks = up(f, LIFT1, ('cgp', 'ctop')); return 'c' + '-'.join(ks), H(CAT, ks)
def f2(f):
    if f < 171 or f >= 441:
        ks = up(f, LIFT2, ('recv', 't1', 't2', 't3')) if f < 171 else (); return 'w' + '-'.join(ks), H(WH, ks)
    if f < 331: ks = up(f, LIFT2, ('step2', 'step3')); return 'o' + '-'.join(ks), H(ORD, ks)
    if f < 395: return 'fl', FLG
    if f < 403: return 'flp', tint(FLG, ORDER, -.28, 12)
    if f < 411: return 'fl2', FLG
    if f < 425: return None, push(FLG, ORD, seg(f, 411, 424), back=True)
    return 'o2', ORD
for name, fn in (('f1', f1), ('f2', f2)):
    write_seq(os.path.join(UI, name), 500, fn, SW)
print('ui dek noi', UI, SW, json.dumps({k: v[1] for k, v in meta['boxes'].items()}))
