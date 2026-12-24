"""Second Servings Film 02 compositor ("Turn a listing into a pickup"). Usage:
  python -I compose_s2.py <render_dir> <type_dir> <logo.png> <out.mp4|out_dir> [first last]
SCALE=2 for the final; PRE=<footage opening>. Frames 1-500 (20 s) from anim_s (s_####.png):
    1-160  upright: the Pick-up list opens, both rows lift off       "Upcoming pickups"
  155-167  serve from the chosen row
  161-285  the scheduled pick-up: apples photo and time card lift    "Check what is being collected / and the pickup details."
  280-292  serve from the time card
  286-400  the order: the QR code stands up                          "Order and QR reference"
  395-407  serve from the QR code
  401-500  the product catalog; the logo end card                    "Keep shared food organized." / UI approach; logo"""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from scomp import K, W, H, seg, ease, Type, serve, grade, logo, fade_in, write, PRE, with_prologue

RD, TD, LOGO, OUT = sys.argv[1:5]
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else 500
T = Type(TD)
LINES = [
    (24, 136, 'm0', 48, 62),
    (178, 266, 'm1', 48, 62), (182, 266, 'm2', 48, 112),
    (300, 384, 'n1', 48, 62),
    (410, 450, 'k1', 48, 150), (416, 450, 'k2', 50, 206), (418, 450, 'k3', 50, 230),
    (474, 520, 'e1a', 52, 330), (478, 520, 'e1b', 52, 362),
]
LG = logo(LOGO, 240)
_c = {}
def render(f):
    f = max(1, min(500, f))
    if f not in _c:
        im = Image.open(f'{RD}/s_{f:04d}.png').convert('RGB'); _c.clear() if len(_c) > 8 else None
        _c[f] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    return _c[f]
def source(f):
    if 155 <= f < 168: return serve(render(min(f, 160)), render(max(f, 161)), seg(f, 155, 167), 380, 260)
    if 280 <= f < 293: return serve(render(min(f, 285)), render(max(f, 286)), seg(f, 280, 292), 560, 320)
    if 395 <= f < 408: return serve(render(min(f, 400)), render(max(f, 401)), seg(f, 395, 407), 400, 320)
    return render(f)
def frames(f):
    img = grade(source(f), f).convert('RGBA')
    img.alpha_composite(T.layer(f, LINES))
    if f >= 466:
        t = ease(seg(f, 466, 486)); lg = fade_in(LG, t)
        img.alpha_composite(lg, (int(48 * K), int(150 * K + (1 - t) * 10 * K)))
    return img.convert('RGB')
PLINES = [(40, 140, 'q1', 56, 380), (46, 140, 'q2', 56, 436)]
if PRE: pf, a0, a1 = with_prologue(frames, lambda: render(1), T, PLINES, 500, (280, 387)); write(pf, OUT, a0, a1)
else: write(frames, OUT, A0, A1)
