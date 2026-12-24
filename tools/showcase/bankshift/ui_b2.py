"""BankShift Film 02 "Move money, deposit a check": phone screen frames 1..475 (25 fps).
  python -I ui_b2.py <assets/bankshift> <ui_dir> [SW]
Writes <ui_dir>/f2/screen/s_####.png and f2/meta.json. Uses layers/ from layers_b.py.
   1- 17 transfer, no amount yet        18-23 the amount field pressed       24-38 the keyboard slides up
  39-169 keyboard up; cards lifted out 40-150 (the slabs carry them); typing 1, 0, 2, 0 at 72/86/100/114
 170-175 cards back; 176-181 Transfer pressed   182-195 slide to the verification screen   196-229 dots pulsing
 230-299 check capture    300-305 shutter pressed   306-315 flash   316-329 capture held
 330-343 slide to the deposit screen     344-475 deposit"""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageDraw
import bui
from bui import scr, lay, seg, ease, tint, slide, write_seq, VW, VH

SRC, UI = sys.argv[1], sys.argv[2]; SW = int(sys.argv[3]) if len(sys.argv) > 3 else 540
bui.init(SRC); L = os.path.join(UI, 'layers'); OUT = os.path.join(UI, 'f2')
TE, TF, TFL = scr('transfer-empty'), scr('transfer'), lay(L + '/transfer-lifted.png')
WAIT, CAP, DEP = scr('verification-wait'), scr('check-capture'), scr('deposit-entry')
FIELD = (52, 1090, 560, 1160)                    # inside the white amount field (text area only)
GL = {'$': (117, 136), '1': (142, 154), ',': (164, 170), '0a': (175, 196), '2': (199, 219), '0b': (223, 244)}
CUR = (249, 255); GY = (1095, 1151); KEYS = {'1': (93, 1662, 381, 1785), '0': (396, 2103, 684, 2226), '2': (396, 1662, 684, 1785)}
BTN = (805, 1076, 985, 1172); SHUT = (452, 2166, 630, 2344)

def blank_field(img):
    o = img.copy(); ImageDraw.Draw(o).rectangle(FIELD, fill=(255, 255, 255)); return o
def put(o, src, x0, x1, at):
    o.paste(src.crop((x0, GY[0], x1, GY[1])), (at, GY[0]))
def typed(base, n, cursor=True):
    """n digits typed (0..4), assembled from the filled field's own glyphs."""
    if n == 4:
        o = base.copy(); o.paste(TF.crop(FIELD), FIELD[:2])
        if not cursor: ImageDraw.Draw(o).rectangle((CUR[0], GY[0], CUR[1], GY[1]), fill=(255, 255, 255))
        return o
    o = blank_field(base)
    if n == 0:
        if cursor: o.paste(TE.crop((94, GY[0], 104, GY[1])), (94, GY[0]))
        return o
    seq = [('$', 117), ('1', 142), ('0a', 163), ('2', 187)][:n + 1]
    end = 0
    for k, at in seq:
        x0, x1 = GL[k]; put(o, TF, x0, x1, at); end = at + (x1 - x0)
    if cursor: put(o, TF, CUR[0], CUR[1], end + 5)
    return o
KB0 = typed(TF, 0)                                  # keyboard up, nothing typed yet
def keyboard(t):
    """The keyboard rises from the bottom over the empty transfer screen."""
    t = ease(t) ** .8; o = TE.copy(); top = 1506
    kb = KB0.crop((0, top, VW, VH)); o.paste(kb, (0, int(top + (1 - t) * (VH - top))))
    return o
TYPE_AT = [72, 86, 100, 114]
def ntyped(f): return sum(f >= a + 2 for a in TYPE_AT)
def blink(f, since): return ((f - since) % 13) < 8
DOTS = [(486, 1083, 504, 1101), (528, 1083, 546, 1101), (594, 1083, 612, 1101)]
def dots(f):
    o = WAIT.copy(); crops = [WAIT.crop((x0 - 3, y0 - 3, x1 + 3, y1 + 3)) for x0, y0, x1, y1 in DOTS]
    k = ((f - 196) // 6) % 3
    for i, (x0, y0, x1, y1) in enumerate(DOTS): o.paste(crops[(i + k) % 3], (x0 - 3, y0 - 3))
    return o
def flash(t):
    return Image.blend(tint(CAP, SHUT, -.25), Image.new('RGB', (VW, VH), (255, 255, 255)), (1 - t) * .92)

def frame(f):
    if f < 18: return ('te', blink(f, 1)), typed(TE, 0, blink(f, 1))
    if f < 24: return 'tep', tint(TE, (48, 1066, 1032, 1182), -.06)
    if f < 39: return None, keyboard(seg(f, 24, 38))
    n = ntyped(f); base = TFL if 40 <= f < 170 else TF
    if f < 176:
        cur = blink(f, TYPE_AT[n - 1] + 2 if n else 39)
        img = typed(base, n, cur)
        for i, a in enumerate(TYPE_AT):
            if a <= f < a + 4: img = tint(img, KEYS['1' if i == 0 else '0' if i in (1, 3) else '2'], .18)
        return (('kb', 40 <= f < 170, n, cur, any(a <= f < a + 4 for a in TYPE_AT))), img
    if f < 182: return 'btn', tint(typed(TF, 4, False), BTN, -.22)
    if f < 196: return None, slide(typed(TF, 4, False), WAIT, seg(f, 182, 195))
    if f < 230: return ('dots', ((f - 196) // 6) % 3), dots(f)
    if f < 300: return 'cap', CAP
    if f < 306: return 'shut', tint(CAP, SHUT, -.25)
    if f < 316: return None, flash(seg(f, 306, 315))
    if f < 330: return 'cap', CAP
    if f < 344: return None, slide(CAP, DEP, seg(f, 330, 343))
    return 'dep', DEP
if os.environ.get('STATES_OUT'):      # the gallery's transfer demo: each state as a 540 px webp
    d = os.environ['STATES_OUT']; os.makedirs(d, exist_ok=True)
    for k, im in (('t-empty', typed(TE, 0, False)), ('t-kb', typed(TF, 0, False)), ('t-1', typed(TF, 1)), ('t-2', typed(TF, 2)),
                  ('t-3', typed(TF, 3)), ('t-4', typed(TF, 4)), ('t-wait', WAIT)):
        im.resize((540, 1200), Image.LANCZOS).save(os.path.join(d, k + '.webp'), quality=88, method=6)
    sys.exit(0)
write_seq(OUT, 475, frame, SW)
json.dump(dict(VW=VW, VH=VH, T=dict(kb=(24, 38), lift=(40, 62, 150, 170), type=TYPE_AT, spin=(122, 148), press=176,
          wait=(182, 196), cut1=230, shutter=300, flash=306, fly=(316, 352), slide=(330, 343), cut2=400)),
          open(os.path.join(OUT, 'meta.json'), 'w'), indent=1)
print('ui b2', OUT, SW)
