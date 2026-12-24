"""BankShift Film 01 compositor ("Connected accounts"). Usage:
  python -I compose_b1.py <render_dir> <type_dir> <logo.png> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final. Frames 1-475 (19 s), all from anim_b1 (b_####.png):
    1-137  the overview; the account cards rise out            "Connected accounts." / "See the bigger picture."
  137-272  the BankShift card expands and lifts out in strips  "Move from institution / to account."
  266-278  shift
  272-390  the upright phone; the spend chart draws in          "A closer look at / everyday banking."
  384-396  shift
  390-475  from above, phone and card; the logo end card       logo + "Connected accounts. Clear next steps." """
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from bcomp import K, W, H, seg, ease, Type, shift, grade, logo, fade_in, write, PRE, with_prologue

RD, TD, LOGO, OUT = sys.argv[1:5]
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else 475
T = Type(TD)
# Shot B ends with the card settling back into the phone, whose top corner reaches the type: "Move from institution /
# to account." is reset in three shorter rows (same words, same files) that stay clear of it.
_d, _b1 = T.ix['b1']
T.ix['b1a'] = (_d, _b1[:2])
T.ix['b1b'] = (_d, [dict(_b1[2], x=0)])
LINES = [
    (34, 118, 'a1', 56, 58), (46, 118, 'a2', 58, 124),
    (186, 248, 'b1a', 56, 58), (190, 248, 'b1b', 56, 112), (194, 248, 'b2', 56, 166),
    (296, 372, 'c1', 60, 206), (300, 372, 'c2', 60, 260),
    (418, 480, 'e1', 60, 470),
]
LG = logo(LOGO, 210)
_c = {}
def render(f):
    f = max(1, min(475, f))
    if f not in _c:
        im = Image.open(f'{RD}/b_{f:04d}.png').convert('RGB'); _c.clear() if len(_c) > 8 else None
        _c[f] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
    return _c[f]
def source(f):
    if 266 <= f < 278: return shift(render(271), render(272), seg(f, 266, 277))
    if 384 <= f < 396: return shift(render(389), render(390), seg(f, 384, 395))
    return render(f)
def frames(f):
    img = grade(source(f), f).convert('RGBA')
    img.alpha_composite(T.layer(f, LINES))
    if f >= 404:
        t = ease(seg(f, 404, 424)); lg = fade_in(LG, t)
        img.alpha_composite(lg, (int(60 * K), int(386 * K + (1 - t) * 10 * K) - lg.height // 2 + int(20 * K)))
    return img.convert('RGB')
PLINES = [(112, 158, 'p1', 56, 58), (116, 158, 'p2', 56, 112)]   # over the footage opening (PRE)
if PRE: pf, a0, a1 = with_prologue(frames, lambda: render(1), T, PLINES, 475); write(pf, OUT, a0, a1)
else: write(frames, OUT, A0, A1)
