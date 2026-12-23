"""Waste Connections Film 02 phone screen sequence, from the rebuilt mobile screens (mobile-rebuild/out, 3x PNGs).
  python -I ui_w2.py <mobile_rebuild_out_dir> <out_dir> [SW]        SW = screen texture width (780 preview, 1170 final)
Writes <out>/screen/s_####.png (frames 1..LAST), <out>/layers/{common,garbage,total,check}.png and <out>/meta.json
with each lifted card's rect in visible-screen CSS px (390x844) at its lift frame.
Header (safe area + app bar, 99 css px) stays fixed while the content scrolls, as in the app; iOS-style push between
screens; buttons darken when pressed. Nothing on the screens is drawn here: only the owner's screens are moved."""
import sys, os, json
from PIL import Image, ImageFilter, ImageEnhance

SRC, OUT = sys.argv[1], sys.argv[2]
SW = int(sys.argv[3]) if len(sys.argv) > 3 else 780
K = SW / 390.0; SH = round(844 * K); HEAD = 99
os.makedirs(OUT + '/screen', exist_ok=True); os.makedirs(OUT + '/layers', exist_ok=True)
R = json.load(open(SRC + '/rects.json'))
def load(n):
    im = Image.open(f'{SRC}/{n}.png').convert('RGB'); return im.resize((SW, round(im.height * SW / im.width)), Image.LANCZOS)
S = {n: load(n) for n in ('splash', 'service', 'bin', 'cart', 'checkout', 'thanks')}
def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)
def e_out(t): t = max(0., min(1., t)); return 1 - (1 - t) ** 3

def view(name, y, press=None, fade=None):
    """visible screen of <name> scrolled y css px; press = element id to darken; fade = (element id, alpha left on screen)"""
    src = S[name].copy()
    for eid, amt in ([(press, .78)] if press else []):
        x, yy, w, h = [v * K for v in R[name]['els'][eid]]
        box = (round(x), round(yy), round(x + w), round(yy + h))
        src.paste(ImageEnhance.Brightness(src.crop(box)).enhance(amt), box)
    if fade:
        eid, a = fade; x, yy, w, h = [v * K for v in R[name]['els'][eid]]
        box = (round(x - 4), round(yy - 4), round(x + w + 4), round(yy + h + 4))
        ghost = Image.blend(src.crop(box), Image.new('RGB', (box[2] - box[0], box[3] - box[1]), (244, 246, 248)), 1 - a)
        src.paste(ghost, box)
    if src.height <= SH: return src.crop((0, 0, SW, SH))
    y = max(0, min(y, src.height / K - 844))
    fr = Image.new('RGB', (SW, SH), 'white')
    fr.paste(src.crop((0, round((HEAD + y) * K), SW, round((HEAD + y) * K) + SH - round(HEAD * K))), (0, round(HEAD * K)))
    fr.paste(src.crop((0, 0, SW, round(HEAD * K))), (0, 0))
    return fr

def push(a, b, t):
    """iOS push: b slides in from the right over a, a drifts left and dims"""
    t = ease(t); fr = Image.new('RGB', (SW, SH))
    fr.paste(ImageEnhance.Brightness(a).enhance(1 - .18 * t), (round(-.3 * SW * t), 0))
    xb = round(SW * (1 - t))
    fr.paste(b, (xb, 0))
    return fr

def scroll_to(name, eid):
    x, y, w, h = R[name]['els'][eid]; return max(0, (y + h / 2) - (HEAD + (844 - HEAD) / 2))
Y_COMMON = scroll_to('service', 'c-common'); Y_GARB = scroll_to('bin', 'c-garbage')

LAST = 520
T = dict(splash_out=96, scroll1=(122, 172), lift1=(180, 236), press1=(236, 246), push1=(247, 262), scroll2=(292, 322),
         lift2=(330, 372), press2=(366, 376), push2=(380, 395), lift3=(404, 446), press3=(446, 455), push3=(455, 468),
         push4=(490, 502), check=(504, 522))

def frame(f):
    if f < T['splash_out']: return view('splash', 0)
    if f < T['splash_out'] + 12: return push(view('splash', 0), view('service', 0), (f - T['splash_out']) / 12)
    a, b = T['scroll1']
    if f < a: return view('service', 0)
    if f < b: return view('service', Y_COMMON * ease((f - a) / (b - a)))
    if f < T['push1'][0]:
        fade = None
        if T['lift1'][0] <= f < T['lift1'][1]:
            l = (f - T['lift1'][0]) / (T['lift1'][1] - T['lift1'][0])
            fade = ('c-common', 1 - .65 * min(1, l * 4) if l < .8 else .35 + .65 * ease((l - .8) / .2))
        press = 'b-recommend' if T['press1'][0] <= f < T['press1'][1] else None
        return view('service', Y_COMMON, press, fade)
    a, b = T['push1']
    if f < b: return push(view('service', Y_COMMON), view('bin', 0), (f - a) / (b - a))
    a, b = T['scroll2']
    if f < a: return view('bin', 0)
    if f < b: return view('bin', Y_GARB * ease((f - a) / (b - a)))
    if f < T['push2'][0]:
        fade = None
        if T['lift2'][0] <= f < T['lift2'][1]:
            l = (f - T['lift2'][0]) / (T['lift2'][1] - T['lift2'][0])
            fade = ('c-garbage', 1 - .65 * min(1, l * 4) if l < .8 else .35 + .65 * ease((l - .8) / .2))
        press = 'b-update' if T['press2'][0] <= f < T['press2'][1] else None
        return view('bin', Y_GARB, press, fade)
    a, b = T['push2']
    if f < b: return push(view('bin', Y_GARB), view('cart', 0), (f - a) / (b - a))
    if f < T['push3'][0]:
        fade = None
        if T['lift3'][0] <= f < T['lift3'][1]:
            l = (f - T['lift3'][0]) / (T['lift3'][1] - T['lift3'][0])
            fade = ('c-total', 1 - .65 * min(1, l * 4) if l < .8 else .35 + .65 * ease((l - .8) / .2))
        press = 'b-checkout' if T['press3'][0] <= f < T['press3'][1] else None
        return view('cart', 0, press, fade)
    a, b = T['push3']
    if f < b: return push(view('cart', 0), view('checkout', 0), (f - a) / (b - a))
    a, b = T['push4']
    if f < a: return view('checkout', 0)
    if f < b: return push(view('checkout', 0), view('thanks', 0), (f - a) / (b - a))
    fr = view('thanks', 0)
    a, b = T['check']
    if f < b:                                    # the check pops in, as the confirmation lands
        t = (f - a) / (b - a); sc = 0 if t <= 0 else (1.12 * e_out(t / .6) if t < .6 else 1.12 - .12 * ease((t - .6) / .4))
        x, y, w, h = [v * K for v in R['thanks']['els']['c-check']]
        chk = S['thanks'].crop((round(x), round(y), round(x + w), round(y + h)))
        fr.paste((255, 255, 255), (round(x) - 2, round(y) - 2, round(x + w) + 2, round(y + h) + 2))
        if sc > .02:
            cw = max(2, round(w * sc)); c2 = chk.resize((cw, cw), Image.LANCZOS)
            m = Image.new('L', (cw, cw), 0); from PIL import ImageDraw; ImageDraw.Draw(m).ellipse((0, 0, cw - 1, cw - 1), 255)
            fr.paste(c2, (round(x + w / 2 - cw / 2), round(y + h / 2 - cw / 2)), m)
    return fr

prev = None
for f in range(1, LAST + 1):
    fr = frame(f); p = f'{OUT}/screen/s_{f:04d}.png'
    b = fr.tobytes()
    if prev is not None and b == prev[0]:
        if os.path.lexists(p): os.remove(p)
        os.symlink(os.path.basename(prev[1]), p)
    else:
        fr.save(p); prev = (b, p)

# lifted layers: the card exactly as on screen (3x source, trimmed to the element)
meta = {'SW': SW, 'SH': SH, 'T': T, 'cards': {}}
from PIL import ImageDraw
for key, name, eid, y, rad in (('common', 'service', 'c-common', Y_COMMON, 22), ('garbage', 'bin', 'c-garbage', Y_GARB, 10), ('total', 'cart', 'c-total', 0, 8)):
    full = Image.open(f'{SRC}/{name}.png').convert('RGBA'); k3 = full.width / 390
    x, yy, w, h = R[name]['els'][eid]
    c = full.crop((round(x * k3), round(yy * k3), round((x + w) * k3), round((yy + h) * k3)))
    m = Image.new('L', c.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, c.width - 1, c.height - 1), round(rad * k3), 255)
    c.putalpha(m); c.save(f'{OUT}/layers/{key}.png')
    meta['cards'][key] = [x, yy - y, w, h]
json.dump(meta, open(OUT + '/meta.json', 'w'), indent=1)
print('screens', SW, SH, 'Y_COMMON', Y_COMMON, 'Y_GARB', Y_GARB)
