"""Volindo film compositor. Usage:
  python -I compose_v.py <film 1|2> <render_dir> <type_dir> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final; PRE=<footage opening> puts it in front (prologue_v.py), leaving on the brass sweep.
Film 01, "Find a stay" (525 frames from anim_v, v_####.png):
    1-170  search panel lifts off the page, the page scrolls to results   "01 / Discovery — Start with the destination."
  176-261  three hotel cards dealt out of the results                      "Turn options into a decision."
  254-268  brass sweep over the cut
  262-379  hotel view, the page scrolls to rooms, a room lifts             "02 / Hotel & room selection — Bring the details into the decision."
  372-386  brass sweep over the cut
  380-498  booking: the sales summary stands out of the page               "03 / Booking details — Keep the booking in context."
  482-525  end card: the project name set in type, the closing line
Film 02, "Keep the journey in view" (500 frames, one continuous move, no cuts):
   30-226  filters lift; five reservation rows cascade out and back        "04 / Reservation management — An overview with room for detail."
  290-450  client card and travel history stand out of the page            "A connected travel workflow — Discovery meets day-to-day management."
  460-500  end card"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from vcomp import K, W, H, seg, ease, Type, sweep, grade, shade_left, rule, scrim, write, PRE, with_prologue

FILM, RD, TD, OUT = sys.argv[1:5]
N = 525 if FILM == '1' else 500
HOLD = 30                     # the last frame is held under the end card
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else N + HOLD
T = Type(TD)

if FILM == '1':
    LINES = [(40, 112, 'a0', 48, 404), (44, 112, 'a1', 48, 424), (50, 112, 'a2', 48, 454),
             (186, 246, 'b1', 48, 50), (190, 246, 'b2', 48, 80),
             (290, 364, 'c0', 48, 24), (294, 364, 'c1', 48, 42), (300, 364, 'c2', 48, 70),
             (404, 466, 'd0', 48, 374), (408, 466, 'd1a', 48, 394), (411, 466, 'd1b', 48, 424), (414, 466, 'd2', 48, 454),
             (488, 600, 'e0', 52, 196), (490, 600, 'e1', 50, 214), (496, 600, 'e2', 52, 290), (500, 600, 'e3', 52, 308)]
    PLINES = [(34, 150, 'p1', 56, 392), (40, 150, 'p2', 56, 430)]
    SWEEPS = [(254, 268, 261), (372, 386, 379)]
    END = 482
else:
    LINES = [(40, 120, 'f0', 48, 404), (44, 120, 'f1', 48, 424), (50, 120, 'f2', 48, 454),
             (340, 420, 'g0', 48, 24), (344, 420, 'g1', 48, 42), (350, 420, 'g2', 48, 70),
             (466, 600, 'e0', 52, 196), (468, 600, 'e1', 50, 214), (474, 600, 'p1s', 52, 290), (478, 600, 'p2s', 52, 308)]
    PLINES = [(30, 76, 'q1', 56, 392), (36, 76, 'q2', 56, 430)]   # gone before the chandelier
    SWEEPS = []
    END = 460

_c = {}
def render(f):
    f = max(1, min(N, f))   # past N: the held last frame
    if f not in _c:
        im = Image.open(f'{RD}/v_{f:04d}.png').convert('RGB'); _c.clear() if len(_c) > 8 else None
        _c[f] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    return _c[f]
def source(f):
    for a, b, cut in SWEEPS:
        if a <= f <= b: return sweep(render(min(f, cut)), render(max(f, cut + 1)), seg(f, a, b))
    return render(f)
def frames(f):
    img = source(f)
    if f >= END: img = shade_left(img, ease(seg(f, END, END + 24)))
    img = scrim(img, f, LINES)
    img = grade(img, f)
    if f >= END: img = rule(img, 52, 278, 64, seg(f, END + 14, END + 34))
    img = img.convert('RGBA'); img.alpha_composite(T.layer(f, LINES)); return img.convert('RGB')

if PRE: pf, a0, a1 = with_prologue(frames, lambda: render(1), T, PLINES, N + HOLD); write(pf, OUT, a0, a1)
else: write(frames, OUT, A0, A1)
