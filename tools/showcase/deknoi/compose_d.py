"""Dek Noi Dashboard film compositor. Usage:
  python -I compose_d.py <film 1|2> <render_dir> <type_dir> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final; PRE=<footage opening> puts it in front (prologue_d.py), leaving on the shutter.
Both films are 500 frames from anim_d (d_####.png) with hard cuts at 171, 331 and 441, each covered by the shutter.
Film 01 "Know where the shop stands":
    1-170  Overview; four cards stack up off it                      "01 / Overview — Know where the shop stands."
  171-330  Inventory; search and missed sales come forward            "02 / Inventory — Catch what is missing from the shelf."
  331-440  Categories; Gross Profit and Top Category rise             "Sales and catalog — From the whole shop down to a single product."
  441-530  end card: logo, the Dek Noi girl, the hero line
Film 02 "Turn low stock into an order":
    1-170  Warehouse; receive and the three counts come forward       "03 / Warehouse — Keep the back room in view."
  171-330  Ordering; steps 2 and 3 stack up                           "04 / Ordering — Turn low stock into an order."
  331-440  Flagged for reorder; Order is pressed                      "Stock and suppliers — Review what staff flagged, then run today's order."
  441-530  end card: logo, the Dek Noi girl, the closing line"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dcomp import K, W, H, seg, ease, Type, shutter, grade, shade_left, scrim, end_card, write, PRE, with_prologue

FILM, RD, TD, OUT = sys.argv[1:5]
N = 500; HOLD = 30
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else N + HOLD
T = Type(TD)
SHUTTERS = [(159, 183, 170), (319, 343, 330), (429, 453, 440)]
END = 450
if FILM == '1':
    LINES = [(40, 140, 'a0', 48, 404), (44, 140, 'a1', 48, 424), (50, 140, 'a2', 48, 454),
             (196, 300, 'b0', 772, 404, 'r'), (200, 300, 'b1', 772, 424, 'r'), (206, 300, 'b2', 772, 450, 'r'),
             (352, 420, 'c0', 48, 24), (356, 420, 'c1', 48, 42), (362, 420, 'c2', 48, 70),
             (474, 600, 'e1', 54, 286), (478, 600, 'e2', 54, 306)]
    PLINES = [(16, 96, 'p1', 56, 392), (22, 96, 'p2', 56, 430)]
else:
    LINES = [(40, 140, 'f0', 48, 404), (44, 140, 'f1', 48, 424), (50, 140, 'f2', 48, 454),
             (196, 300, 'g0', 48, 24), (200, 300, 'g1', 48, 42), (206, 300, 'g2', 48, 70),
             (350, 420, 'h0', 785, 370, 'r'), (354, 420, 'h1', 785, 390, 'r'), (358, 420, 'h2', 785, 420, 'r'), (362, 420, 'h3', 785, 450, 'r'),
             (474, 600, 'k1', 54, 286), (478, 600, 'k2', 54, 306)]
    PLINES = [(16, 96, 'q1', 56, 392), (22, 96, 'q2', 56, 430)]

_c = {}
def render(f):
    f = max(1, min(N, f))
    if f not in _c:
        im = Image.open(f'{RD}/d_{f:04d}.png').convert('RGB'); _c.clear() if len(_c) > 8 else None
        _c[f] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    return _c[f]
def source(f):
    for a, b, cut in SHUTTERS:
        if a <= f <= b: return shutter(render(min(f, cut)), render(max(f, cut + 1)), seg(f, a, b))
    return render(f)
def frames(f):
    img = source(f)
    if f >= END: img = shade_left(img, ease(seg(f, END, END + 24)))
    img = scrim(img, f, LINES, T.width)
    img = grade(img, f)
    if f >= END: img = end_card(img, f, END)
    img = img.convert('RGBA'); img.alpha_composite(T.layer(f, LINES)); return img.convert('RGB')

if PRE: pf, a0, a1 = with_prologue(frames, render, T, PLINES, N + HOLD); write(pf, OUT, a0, a1)
else: write(frames, OUT, A0, A1)
