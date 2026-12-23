"""Gifts for Good Film 02 compositor (the recipient's side). Usage:
  python -I compose_g2.py <render_dir> <footage_dir> <type_dir> <eye_type_dir> <ui1_dir> <out.mp4|out_dir> [first last]
<ui1_dir> is Film 01's ui_g1 output (for the wordmark). SCALE=2 for the 1600x1080 final. Frames 1-480 (19.2 s):
    1-70    hands tying ribbon on a kraft parcel (Pexels 3927680)   "You have a gift."
   62-84    kraft-paper wipe to the table: the phone on the linen beside the wrapped box (Blender g_0062..)
   84-306   the email, CHOOSE A GIFT, the unboxing page; the line illustration lifts off   "Every option / does good..."
  306-326   the camera pushes into the screen; light bloom; the box-opening clip (Pexels 9169675)
  326-404   the box-opening clip                                   "Open your gift and choose / the impact..."
  404-424   kraft-paper wipe to the box from above; the lid opens; the end card
Footage is illustrative (Pexels License, LICENSES.md); never the client's recipients or makers."""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gcomp import K, W, H, seg, ease, inout, Type, Footage, paper_wipe, grade, shade, chip, write, linen_tone

RD, FD, TD, ED, UI1, OUT = sys.argv[1:7]
A0 = int(sys.argv[7]) if len(sys.argv) > 7 else 1
A1 = int(sys.argv[8]) if len(sys.argv) > 8 else 480
T = Type(TD, ED); FT = Footage(FD)
LINES = [
    (10, 56, 'eye2', 52, 50), (14, 58, 'r1', 48, 64),
    (250, 288, 'v1', 48, 416), (254, 288, 'v2', 48, 448),
    (338, 394, 'o1', 48, 410), (342, 394, 'o2', 48, 442),
]
def render(f):
    f = max(62, min(480, f)); f = 330 if 330 < f < 404 else f
    im = Image.open(f'{RD}/g_{f:04d}.png').convert('RGB')
    return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
wrap = lambda f: FT.get('wrap', f, 1.04 + .05 * f / 84, .5, .5, lambda im: linen_tone(im, .45))
opening = lambda f: FT.get('open', f - 318, 1.06 + .06 * seg(f, 318, 424), .5, .42, lambda im: linen_tone(im, .35))
def source(f):
    if f < 62: return wrap(f)
    if f < 84: return paper_wipe(wrap(f), render(f), seg(f, 62, 84))
    if f < 312: return render(f)
    if f < 326:  # into the screen: the page's white blooms, then the clip comes up through it
        t = seg(f, 312, 326); white = Image.new('RGB', (W, H), (252, 249, 244))
        a = Image.blend(render(f), white, inout(seg(f, 312, 320)))
        return Image.blend(a, opening(f), inout(seg(f, 319, 326)))
    if f < 404: return opening(f)
    if f < 424: return paper_wipe(opening(f), render(f), seg(f, 404, 424))
    return render(f)

_C = {}
def end_card():
    if 'c' not in _C:
        d, ws = T.ix['e1']; ln = Image.new('RGBA', (int(T.width('e1') * K) + 4, int(ws[0]['h'] * K / 2) + 4), (0, 0, 0, 0))
        for w in ws: ln.alpha_composite(T.word(d, w['file']), (int(w['x'] * K / 2), 0))
        _C['c'] = chip(os.path.join(UI1, 'layers', 'wordmark.png'), ln)
    return _C['c']

def frame(f):
    rgb = source(f)
    if f < 70: rgb = shade(rgb, .5 * (1 - inout(seg(f, 58, 70))), 'top')
    if 240 <= f < 312: rgb = shade(rgb, .38 * ease(seg(f, 240, 252)) * (1 - inout(seg(f, 300, 312))), 'bottom', (240, 233, 222))
    if 330 <= f < 404: rgb = shade(rgb, .55 * ease(seg(f, 330, 340)) * (1 - inout(seg(f, 394, 404))), 'bottom')
    rgb = grade(rgb, f, .5 if (f < 84 or 312 <= f < 424) else 1.0)
    out = rgb.convert('RGBA'); out.alpha_composite(T.layer(f, LINES))
    if f >= 444:
        t = ease(seg(f, 444, 464)); c = end_card().copy(); c.putalpha(c.getchannel('A').point(lambda v: int(v * t)))
        out.alpha_composite(c, (int(36 * K), int((70 - 10 * (1 - t)) * K)))
    rgb = out.convert('RGB')
    if f <= 10: rgb = Image.blend(Image.new('RGB', (W, H), (20, 12, 6)), rgb, ease(f / 10))
    return rgb

if __name__ == '__main__': write(frame, OUT, A0, A1)
