"""Gifts for Good Film 01 compositor. Usage:
  python -I compose_g1.py <render_dir> <footage_dir> <type_dir> <eye_type_dir> <ui_dir> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final. Frames 1-560 (22.4 s at 25 fps):
    1-62    hands weaving straw (Pexels 8459506)        "Every gift / is made by someone."
   56-126   hands at the potter's wheel (Pexels 5321931), dissolve in
  118-140   kraft-paper wipe to the tabletop (Blender g_0118..)
  140-420   tabletop: Collections, the product panel, "Your Impact" held up, My Campaigns
  420-442   kraft-paper wipe to hands folding kraft paper over a box (Pexels 3927677)  "From choice / to delivery."
  490-506   dissolve to the box from above; the lid comes down; the end card (wordmark + the page's hero line)
Footage is illustrative of hand-made goods and gift wrapping (Pexels License, LICENSES.md); never the client's makers."""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gcomp import K, W, H, seg, ease, inout, Type, Footage, paper_wipe, grade, shade, chip, write, linen_tone

RD, FD, TD, ED, UI, OUT = sys.argv[1:7]
A0 = int(sys.argv[7]) if len(sys.argv) > 7 else 1
A1 = int(sys.argv[8]) if len(sys.argv) > 8 else 560
T = Type(TD, ED); FT = Footage(FD)

LINES = [  # (in, out, line, x, y[, align]) in 800x540 units, top of the word box
    (14, 108, 'eye1', 52, 50), (18, 110, 't1', 48, 64), (24, 110, 't2', 48, 106),
    (150, 194, 'f1', 50, 46), (154, 194, 'f2', 50, 78),
    (272, 318, 's1', 752, 410, 'r'), (276, 318, 's2', 752, 442, 'r'),
    (374, 424, 'c1', 50, 46), (378, 424, 'c2', 50, 78),
    (446, 476, 'w1', 752, 404, 'r'), (450, 476, 'w2', 752, 438, 'r'),
]
def render(f):
    f = max(110, min(560, f)); im = Image.open(f'{RD}/g_{f:04d}.png').convert('RGB')
    return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
def warm_foot(im): return Image.blend(im, Image.new('RGB', im.size, (120, 84, 50)), .06)
def source(f):
    if f < 56: return FT.get('weave', f + 2, 1.0 + .05 * f / 60, .5, .45, warm_foot)
    if f < 66:
        a = FT.get('weave', f + 2, 1.0 + .05 * f / 60, .5, .45, warm_foot); b = FT.get('clay', f - 54, 1.04 + .05 * (f - 56) / 70, .5, .5, warm_foot)
        return Image.blend(a, b, inout(seg(f, 56, 66)))
    clay = lambda f: FT.get('clay', f - 54, 1.04 + .05 * (f - 56) / 70, .5, .5, warm_foot)
    if f < 118: return clay(f)
    if f < 140: return paper_wipe(clay(f), render(f), seg(f, 118, 140))
    if f < 420: return render(f)
    fold = lambda f: FT.get('fold', f - 418, 1.02 + .05 * seg(f, 420, 490), .5, .5, linen_tone)
    if f < 442: return paper_wipe(render(f), fold(f), seg(f, 420, 442))
    if f < 476: return fold(f)
    if f < 490: return Image.blend(fold(f), render(f), inout(seg(f, 476, 490)))
    return render(f)

_C = {}
def end_card():
    if 'c' not in _C:
        d, ws = T.ix['e1']; ln = Image.new('RGBA', (int(T.width('e1') * K) + 4, int(ws[0]['h'] * K / 2) + 4), (0, 0, 0, 0))
        for w in ws: ln.alpha_composite(T.word(d, w['file']), (int(w['x'] * K / 2), 0))
        _C['c'] = chip(os.path.join(UI, 'layers', 'wordmark.png'), ln)
    return _C['c']

def frame(f):
    rgb = source(f)
    if f < 126: rgb = shade(rgb, .55 * (1 - inout(seg(f, 112, 126))), 'top')
    if 440 <= f < 490: rgb = shade(rgb, .5 * ease(seg(f, 440, 452)) * (1 - inout(seg(f, 476, 490))), 'bottom', (238, 232, 224))
    rgb = grade(rgb, f, .5 if (f < 140 or 420 <= f < 490) else 1.0)
    out = rgb.convert('RGBA'); out.alpha_composite(T.layer(f, LINES))
    if f >= 526:
        t = ease(seg(f, 526, 546)); c = end_card().copy(); c.putalpha(c.getchannel('A').point(lambda v: int(v * t)))
        out.alpha_composite(c, (int(36 * K), int((382 + 10 * (1 - t)) * K) - c.height // 2))
    rgb = out.convert('RGB')
    if f <= 10: rgb = Image.blend(Image.new('RGB', (W, H), (20, 12, 6)), rgb, ease(f / 10))
    if f >= 548: rgb = Image.blend(rgb, Image.new('RGB', (W, H), (20, 12, 6)), inout(seg(f, 548, 560)) * .0)
    return rgb

if __name__ == '__main__': write(frame, OUT, A0, A1)
