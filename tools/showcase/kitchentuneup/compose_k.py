"""Kitchen Tune-Up film compositor. Usage:
  python -I compose_k.py <film 1|2> <render_dir> <type_dir> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final; PRE=<footage opening> puts it in front (prologue_k.py), leaving on the cabinet doors.
Both films are 500 frames from anim_k (r_####.png) with hard cuts at 171, 331 and 441, each covered by the doors.
Film 01:   1-170 laptop, hero      "01 / Discovery — Make the next step easy to find."
         171-330 tablet, gallery   "02 / Inspiration — Show what a transformation can look like."
         331-440 phone, reviews    "03 / Trust — Bring homeowner voices into the journey."
         441-530 end card: the wordmark, "Responsive website / UX/UI · Development"
Film 02:   1-170 tablet, process   "04 / Process — Explain what happens after the first call."
         171-330 phone, enquiry    "05 / Enquiry — Turn interest into a clear next action."
         331-440 all three devices "Responsive website — Responsive layouts keep the form readable and the action easy to locate."
         441-530 end card: the wordmark, "From renovation inspiration to the first conversation."
"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kcomp import K, W, H, seg, ease, Type, doors, grade, wash_left, scrim, end_card, write, PRE, with_prologue

FILM, RD, TD, OUT = sys.argv[1:5]
N = 500; HOLD = 30
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else N + HOLD
T = Type(TD)
CUTS = [(159, 183, 170), (319, 343, 330), (429, 453, 440)]
END = 450
if FILM == '1':
    LINES = [(40, 140, 'a0', 48, 392), (44, 140, 'a1', 48, 412), (50, 140, 'a2', 48, 440),
             (196, 300, 'b0', 48, 392), (200, 300, 'b1', 48, 412), (206, 300, 'b2', 48, 440),
             (352, 420, 'c0', 48, 40), (356, 420, 'c1', 48, 58), (362, 420, 'c2', 48, 84),
             (474, 600, 'e1', 56, 112), (478, 600, 'e2', 56, 138)]
    PLINES = [(16, 150, 'p1', 56, 392), (22, 150, 'p2', 56, 428)]
else:
    LINES = [(40, 140, 'f0', 48, 40), (44, 140, 'f1', 48, 58), (50, 140, 'f2', 48, 86),
             (196, 300, 'g0', 772, 392, 'r'), (200, 300, 'g1', 772, 412, 'r'), (206, 300, 'g2', 772, 440, 'r'),
             (350, 420, 'h0', 48, 40), (354, 420, 'h1', 48, 58), (358, 420, 'h2', 48, 82),
             (474, 600, 'k1', 56, 112), (478, 600, 'k2', 56, 136)]
    PLINES = [(16, 150, 'q1', 56, 392), (22, 150, 'q2', 56, 426)]

_c = {}
def render(f):
    f = max(1, min(N, f))
    if f not in _c:
        im = Image.open(f'{RD}/r_{f:04d}.png').convert('RGB'); _c.clear() if len(_c) > 8 else None
        _c[f] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    return _c[f]
def source(f):
    for a, b, cut in CUTS:
        if a <= f <= b: return doors(render(min(f, cut)), render(max(f, cut + 1)), seg(f, a, b))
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
