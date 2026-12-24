"""BankShift Film 02 compositor ("Move money, deposit a check"). Usage:
  python -I compose_b2.py <render_dir> <type_dir> <logo.png> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final. Frames 1-475 (19 s), all from anim_b2 (c_####.png):
    1-229  the transfer: cards and arrow out of the screen, 1,020 typed, Transfer, verification
                                                  "Keep the transfer / in context." / "From amount entry to a waiting state."
  224-236  shift
  230-399  the cheque: the phone glides over it, shutter, flash, the cheque flies into the deposit screen
                                                  "Capture a check and / prepare the deposit."
  394-406  shift
  400-475  from above: phone, both cards and the arrow; the logo end card   logo + "Connected accounts. Clear next steps." """
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bcomp import K, W, H, seg, ease, Type, shift, grade, logo, fade_in, write, PRE, with_prologue

RD, TD, LOGO, OUT = sys.argv[1:5]
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else 475
T = Type(TD)
# Shot B: the phone fills the right two-thirds, so "Capture a check and / prepare the deposit." is reset in three
# shorter rows (same words, same files) that stay clear of its left edge.
_d, _w1 = T.ix['w1']; _, _w2 = T.ix['w2']
def _row(ws):
    x0 = ws[0]['x']; return (_d, [dict(w, x=w['x'] - x0) for w in ws])
T.ix['w1a'] = _row(_w1[:3])
T.ix['w1b'] = (_d, [dict(_w1[3], x=0), dict(_w2[0], x=_w1[3]['w'] + 15)])
T.ix['w1c'] = _row(_w2[1:])
LINES = [
    (56, 140, 'u1', 56, 214), (60, 140, 'u2', 56, 268),
    (168, 222, 'v1', 58, 470),
    (262, 304, 'w1a', 56, 58), (266, 304, 'w1b', 56, 112), (270, 304, 'w1c', 56, 166),
    (424, 480, 'e1', 60, 470),
]
LG = logo(LOGO, 210)
_c = {}
def render(f):
    f = max(1, min(475, f))
    if f not in _c:
        im = Image.open(f'{RD}/c_{f:04d}.png').convert('RGB'); _c.clear() if len(_c) > 8 else None
        _c[f] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    return _c[f]
def source(f):
    if 224 <= f < 236: return shift(render(229), render(230), seg(f, 224, 235))
    if 394 <= f < 406: return shift(render(399), render(400), seg(f, 394, 405))
    im = render(f)
    if 306 <= f < 314:   # the shutter: a faint flash over the whole frame, as a camera's light would give
        im = Image.blend(im, Image.new('RGB', (W, H), (255, 255, 255)), .16 * (1 - (f - 306) / 8))
    return im
def frames(f):
    img = grade(source(f), f).convert('RGBA')
    img.alpha_composite(T.layer(f, LINES))
    if f >= 410:
        t = ease(seg(f, 410, 430)); lg = fade_in(LG, t)
        img.alpha_composite(lg, (int(60 * K), int(386 * K + (1 - t) * 10 * K) - lg.height // 2 + int(20 * K)))
    return img.convert('RGB')
PLINES = [(98, 144, 'q1', 770, 58, 'r'), (102, 144, 'q2', 770, 112, 'r')]   # over the footage opening (PRE)
if PRE: pf, a0, a1 = with_prologue(frames, lambda: render(1), T, PLINES, 475); write(pf, OUT, a0, a1)
else: write(frames, OUT, A0, A1)
