"""Captain film compositor. Usage:
  python -I compose_c.py <film 1|2> <render_dir> <type_dir> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final; PRE=<footage opening> puts it in front (prologue_c.py), leaving on the eclipse.
Both films are 500 frames from anim_c (r_####.png) with hard cuts at 171, 331 and 441, each covered by the eclipse.
Film 01:   1-170 the hero          "03 / Structure — Make the first interaction simple."
         171-330 benefits          "04 / Experience — Turn skincare into a guided routine."
         331-440 how it works      "How it works — Each section helps visitors understand what to do next."
         441-530 end card: the logo, "Revolutionizing E-commerce For Men / Skincare commerce · UX/UI design"
Film 02:   1-170 reviews           "What clients are saying — A journey from discovery to a routine that feels understandable."
         171-330 FAQ               "FAQ — Questions? We're here to help."
         331-440 shop, ready       "05 / Commerce — Connect the story to the products."
         441-530 end card: the logo, "A confident brand. A clearer skincare journey."
"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from ccomp import K, W, H, seg, ease, Type, eclipse, grade, scrim, shade_right, end_card, write, PRE, with_prologue

FILM, RD, TD, OUT = sys.argv[1:5]
N = 500; HOLD = 30
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else N + HOLD
T = Type(TD)
CUTS = [(159, 183, 170), (319, 343, 330), (429, 453, 440)]
END = 450
if FILM == '1':
    LINES = [(40, 140, 'a0', 44, 400), (44, 140, 'a1', 44, 416), (50, 140, 'a2', 44, 450),
             (196, 300, 'b0', 44, 400), (200, 300, 'b1', 44, 416), (206, 300, 'b2', 44, 450),
             (352, 420, 'c0', 44, 34), (356, 420, 'c1', 44, 50), (362, 420, 'c2', 44, 80),
             (478, 600, 'e1', 490, 286), (484, 600, 'e2', 490, 314)]
    PLINES = [(16, 150, 'p1', 56, 386), (22, 150, 'p2', 56, 430)]
else:
    LINES = [(40, 140, 'r0', 44, 404), (44, 140, 'r1', 44, 420), (50, 140, 'r2', 44, 450),
             (196, 300, 'f0', 756, 30, 'r'), (200, 300, 'f1', 756, 46, 'r'),
             (350, 408, 's0', 44, 34), (354, 408, 's1', 44, 50), (358, 408, 's2', 44, 84),
             (478, 600, 'k1', 490, 286), (484, 600, 'k2', 490, 310)]
    PLINES = [(16, 150, 'q1', 56, 386), (22, 150, 'q2', 56, 430)]

_c = {}
def render(f):
    f = max(1, min(N, f))
    if f not in _c:
        im = Image.open(f'{RD}/r_{f:04d}.png').convert('RGB'); _c.clear() if len(_c) > 8 else None
        _c[f] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    return _c[f]
def source(f):
    for a, b, cut in CUTS:
        if a <= f <= b: return eclipse(render(min(f, cut)), render(max(f, cut + 1)), seg(f, a, b))
    return render(f)
def frames(f):
    img = source(f)
    if f >= END: img = shade_right(img, ease(seg(f, END, END + 26)))
    img = scrim(img, f, LINES, T.width)
    img = grade(img, f)
    if f >= END: img = end_card(img, f, END)
    img = img.convert('RGBA'); img.alpha_composite(T.layer(f, LINES)); return img.convert('RGB')

if PRE:
    pf, a0, a1 = with_prologue(frames, render, T, PLINES, N + HOLD)
    write(pf, OUT, A0 if len(sys.argv) > 5 else a0, A1 if len(sys.argv) > 6 else a1)
else: write(frames, OUT, A0, A1)
