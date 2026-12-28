"""Riddara film compositor. Usage:
  python -I compose_rd.py <film 1|2> <render_dir> <type_dir> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final; PRE=<footage opening> puts it in front (prologue_rd.py), leaving on the paint blade.
Both films are 500 frames from anim_rd (r_####.png) with hard cuts at 171, 331 and 441, each covered by a paint blade.
Film 01:   1-170 the hero        "01 / Arrival — Open on the vehicle."                         blade: blue
         171-330 colour          "02 / Colour — Let the paint lead."                            blade: yellow
         331-440 features        "03 / Features — Show it at the showroom."                     blade: green
         441-530 end card        "An electric pickup. In every colour. / Website development · Electric vehicles"
Film 02:   1-170 services        "04 / Services — Explain what comes after the sale."           blade: blue
         171-330 news            "News — Introduce the people behind the dealership."            blade: yellow
         331-440 enquiry         "05 / Enquiry — Finish with a conversation."                   blade: green
         441-530 end card        "Pinpat Auto Chonburi / Dealership website · Thai and English"
"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rcomp import K, W, H, seg, ease, Type, blade, grade, scrim, shade_right, write, PRE, with_prologue, PAINT

FILM, RD, TD, OUT = sys.argv[1:5]
N = 500; HOLD = 30
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else N + HOLD
T = Type(TD)
CUTS = [(159, 183, 170, 'blue'), (319, 343, 330, 'yellow'), (429, 453, 440, 'green')] if FILM == '1' else \
       [(159, 183, 170, 'blue'), (319, 343, 330, 'yellow'), (429, 453, 440, 'green')]
END = 450
if FILM == '1':
    LINES = [(36, 140, 'a0', 44, 402), (40, 140, 'a1', 44, 420),
             (196, 300, 'b0', 44, 402), (200, 300, 'b1', 44, 420),
             (352, 420, 'c0', 44, 402), (356, 420, 'c1', 44, 420),
             (474, 600, 'e0', 474, 136), (478, 600, 'e1', 474, 198), (484, 600, 'e2', 474, 238)]
    PLINES = [(16, 150, 'p1', 56, 380), (22, 150, 'p2', 56, 430)]
else:
    LINES = [(40, 140, 'r0', 44, 402), (44, 140, 'r1', 44, 420), (48, 140, 'r2', 44, 456),
             (196, 300, 'n0', 44, 402), (200, 300, 'n1', 44, 420), (204, 300, 'n2', 44, 456),
             (352, 420, 'f0', 44, 402), (356, 420, 'f1', 44, 420),
             (474, 600, 'k0', 474, 144), (478, 600, 'k1', 474, 198), (484, 600, 'k2', 474, 238)]
    PLINES = [(16, 150, 'q1', 56, 380), (22, 150, 'q2', 56, 430)]

_c = {}
def render(f):
    f = max(1, min(N, f))
    if f not in _c:
        im = Image.open(f'{RD}/r_{f:04d}.png').convert('RGB'); _c.clear() if len(_c) > 8 else None
        _c[f] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    return _c[f]
def source(f):
    for a, b, cut, col in CUTS:
        if a <= f <= b: return blade(render(min(f, cut)), render(max(f, cut + 1)), seg(f, a, b), PAINT[col])
    return render(f)
def frames(f):
    img = source(f)
    if f >= END: img = shade_right(img, ease(seg(f, END, END + 26)))
    img = scrim(img, f, LINES, T.width)
    img = grade(img, f)
    img = img.convert('RGBA'); img.alpha_composite(T.layer(f, LINES)); return img.convert('RGB')

if PRE:
    pf, a0, a1 = with_prologue(frames, render, T, PLINES, N + HOLD, PAINT['green'])
    write(pf, OUT, A0 if len(sys.argv) > 5 else a0, A1 if len(sys.argv) > 6 else a1)
else: write(frames, OUT, A0, A1)
