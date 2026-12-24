"""Second Servings Film 01 compositor ("Share a food"). Usage:
  python -I compose_s1.py <render_dir> <type_dir> <logo.png> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final; PRE=<footage opening> puts it in front. Frames 1-525 (21 s) from anim_s (s_####.png):
    1-140  dashboard on the pedestal; the cards lift off             "Start sharing." / user goal
  135-147  serve from the add button
  141-275  upright: bulb, upload, camera; the capture screen         "Make the first / action tangible." / UI approach
  268-282  the shutter's flash carries the cut
  276-400  Dairy chosen; pick-up date and time                       "Give the listing / useful context." 
  395-407  serve from confirm
  401-465  "Food listed!": the check stands up as a coin             "Make the commitment clear."
  460-472  serve from the coin
  466-525  from above, 150 -> 151 products; the logo end card        logo + "A clear path from / food to community." """
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scomp import K, W, H, seg, ease, Type, serve, flash, grade, logo, fade_in, write, PRE, with_prologue

RD, TD, LOGO, OUT = sys.argv[1:5]
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else 525
T = Type(TD)
LINES = [
    (30, 116, 'a1', 48, 62), (36, 116, 'a2', 50, 114),
    (160, 246, 'b1', 752, 66, 'r'), (164, 246, 'b2', 752, 116, 'r'), (176, 246, 'b3', 752, 176, 'r'), (178, 246, 'b4', 752, 200, 'r'),
    (292, 378, 'c1', 48, 62), (296, 378, 'c2', 48, 112),
    (414, 450, 'd1', 48, 62),
    (486, 540, 'e1a', 52, 330), (490, 540, 'e1b', 52, 362),
]
LG = logo(LOGO, 240)
_c = {}
def render(f):
    f = max(1, min(525, f))
    if f not in _c:
        im = Image.open(f'{RD}/s_{f:04d}.png').convert('RGB'); _c.clear() if len(_c) > 8 else None
        _c[f] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    return _c[f]
def source(f):
    if 135 <= f < 148: return serve(render(min(f, 140)), render(max(f, 141)), seg(f, 135, 147), 420, 400)
    if 268 <= f < 283: return flash(render(f), seg(f, 268, 282))
    if 395 <= f < 408: return serve(render(min(f, 400)), render(max(f, 401)), seg(f, 395, 407), 660, 410)
    if 460 <= f < 473: return serve(render(min(f, 465)), render(max(f, 466)), seg(f, 460, 472), 400, 250)
    return render(f)
def frames(f):
    img = grade(source(f), f).convert('RGBA')
    img.alpha_composite(T.layer(f, LINES))
    if f >= 476:
        t = ease(seg(f, 476, 496)); lg = fade_in(LG, t)
        img.alpha_composite(lg, (int(48 * K), int(150 * K + (1 - t) * 10 * K)))
    return img.convert('RGB')
PLINES = [(40, 140, 'p1', 56, 380), (46, 140, 'p2', 56, 436)]   # over the footage opening (PRE)
if PRE: pf, a0, a1 = with_prologue(frames, lambda: render(1), T, PLINES, 525, (360, 374)); write(pf, OUT, a0, a1)
else: write(frames, OUT, A0, A1)
