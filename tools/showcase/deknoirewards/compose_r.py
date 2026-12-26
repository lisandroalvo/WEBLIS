"""Dek Noi Rewards film compositor. Usage:
  python -I compose_r.py <film 1|2> <render_dir> <type_dir> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final; PRE=<footage opening> puts it in front (prologue_r.py), leaving on the receipt feed.
Both films are 500 frames from anim_r (r_####.png) with hard cuts at 171, 331 and 441, each covered by the receipt feed.
Film 01 "Turn receipts into points":
    1-170  Dashboard; the four counts peel up                        "01 / Dashboard — See the programme at a glance."
  171-330  Bill Review; Review pressed, the receipt photo peels up    "02 / Bill review — Turn receipts into points."
  331-440  the bill's actions; amount and points peel; Approve        "Reviewing a bill — From the receipt photo to the points."
  441-530  end card: logo, the Dek Noi girl, "From a receipt to a reward."
Film 02 "A catalogue the shop can afford":
    1-170  Customers; two members peel up; Add Points opens           "03 / Customers — Know every member."
  171-330  Rewards; two rewards peel up; the New Reward form opens    "04 / Rewards — A catalogue the shop can afford."
  331-440  Redemptions scrolls to the rejections and their reasons    "Rewards and records — What members redeem and how every point is traced."
  441-530  end card: logo, the Dek Noi girl, "Receipts in, rewards out."
"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rcomp import K, W, H, seg, ease, Type, feed, grade, wash_left, scrim, end_card, write, PRE, with_prologue

FILM, RD, TD, OUT = sys.argv[1:5]
N = 500; HOLD = 30
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else N + HOLD
T = Type(TD)
FEEDS = [(159, 183, 170), (319, 343, 330), (429, 453, 440)]
END = 450
if FILM == '1':
    LINES = [(40, 140, 'a0', 48, 404), (44, 140, 'a1', 48, 424), (50, 140, 'a2', 48, 454),
             (196, 300, 'b0', 48, 404), (200, 300, 'b1', 48, 424), (206, 300, 'b2', 48, 454),
             (352, 420, 'c0', 48, 24), (356, 420, 'c1', 48, 42), (362, 420, 'c2', 48, 70),
             (474, 600, 'e1', 54, 286), (478, 600, 'e2', 54, 310)]
    PLINES = [(16, 150, 'p1', 56, 392), (22, 150, 'p2', 56, 432)]
else:
    LINES = [(40, 116, 'f0', 772, 404, 'r'), (44, 116, 'f1', 772, 424, 'r'),
             (196, 300, 'g0', 48, 24), (200, 300, 'g1', 48, 42), (206, 300, 'g2', 48, 70),
             (350, 420, 'h0', 48, 360), (354, 420, 'h1', 48, 380), (358, 420, 'h2', 48, 406), (362, 420, 'h3', 48, 432),
             (474, 600, 'k1', 54, 286), (478, 600, 'k2', 54, 310)]
    PLINES = [(16, 150, 'q1', 56, 400), (22, 150, 'q2', 56, 430)]

_c = {}
def render(f):
    f = max(1, min(N, f))
    if f not in _c:
        im = Image.open(f'{RD}/r_{f:04d}.png').convert('RGB'); _c.clear() if len(_c) > 8 else None
        _c[f] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    return _c[f]
def source(f):
    for a, b, cut in FEEDS:
        if a <= f <= b: return feed(render(min(f, cut)), render(max(f, cut + 1)), seg(f, a, b))
    return render(f)
def frames(f):
    img = source(f)
    if f >= END: img = wash_left(img, ease(seg(f, END, END + 24)))
    img = scrim(img, f, LINES, T.width)
    img = grade(img, f)
    if f >= END: img = end_card(img, f, END)
    img = img.convert('RGBA'); img.alpha_composite(T.layer(f, LINES)); return img.convert('RGB')

if PRE: pf, a0, a1 = with_prologue(frames, render, T, PLINES, N + HOLD); write(pf, OUT, a0, a1)
else: write(frames, OUT, A0, A1)
