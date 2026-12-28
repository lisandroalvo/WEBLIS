"""Captain films: display screen frames and the parts that lift off the glass. Usage:
  python -I ui_c.py <page-desktop.png> <ui_dir> [final]
The only source is the owner's high-fidelity desktop home page ('H - Wireframes' on the Captain case board,
assets/recovered/Mask group (2).png, x 5-1394, y 22787-28331 -> ~/Projects/.weblis-prod/src/captain/page-desktop.png,
1389 x 5544 at 1x). The screen is that page seen through a 16:9 display with a neutral browser bar
(common/laptop_screen.py), at the scroll positions below; added motion is limited to scrolling, a press (a veil over
the control) and parts of the page lifting off the glass. Shop kits show other companies' packaging, so they never lift.
Writes <ui_dir>/layers/<part>.png + meta.json and <ui_dir>/f1|f2/display/s_####.png.
Film 01 (500):  A 1-170 hero: 'Get a Personalized Routine' lifts 48-150, pressed 152-159
                B 171-330 scrolls through 'What is a personalized routine?' to the benefits 176-218; four benefits lift 224-318
                C 331-440 scrolls to 'How it works' 334-358; the three steps lift 364-436
Film 02 (500):  A 1-170 'What clients are saying': three reviews lift 30-150
                B 171-330 scrolls to the FAQ 174-206; the six questions lift 214-318
                C 331-440 'Shop all' 334-356, then 'Ready when you are' 390-410; 'Get started' lifts 414-440
Both end on 441-500 (Film 01 back on the hero, Film 02 on 'Ready when you are')."""
import sys, os, json
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'common'))
from laptop_screen import laptop_texture

PAGE, UI = sys.argv[1], sys.argv[2]; FINAL = len(sys.argv) > 3 and sys.argv[3] == 'final'
TW = 2560 if FINAL else 1280; TH = round(TW * 9 / 16)
PG = Image.open(PAGE).convert('RGB'); PW = PG.width                     # 1389 page px across
S = TW / PW; BAR = round(TW * .024); VIS = (TH - BAR) / S                # visible page height under the bar
def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): t = cl(t); return t * t * (3 - 2 * t)

def view(sc):
    crop = PG.crop((0, round(sc), PW, round(sc + VIS) + 2))
    im = laptop_texture(crop, TW)
    return im.filter(ImageFilter.UnsharpMask(1.0, 40, 2)) if FINAL else im
def box(b, sc):
    x0, y0, x1, y1 = b; return (round(x0 * S), round(BAR + (y0 - sc) * S), round(x1 * S), round(BAR + (y1 - sc) * S))

# parts: page box (page px), corner radius (page px), the hole left behind
BLACK, DARK, LIGHT, WHITE = (0, 0, 0), (30, 30, 30), (240, 240, 240), (255, 255, 255)
PARTS = {
    'cta':  ((590, 553, 798, 597), 0, 'recess'),
    'ben1': ((140, 1685, 400, 1885), 4, LIGHT), 'ben2': ((430, 1685, 680, 1885), 4, LIGHT),
    'ben3': ((700, 1685, 955, 1885), 4, LIGHT), 'ben4': ((985, 1685, 1260, 1885), 4, LIGHT),
    'st1': ((150, 2194, 471, 2658), 2, BLACK), 'st2': ((536, 2194, 857, 2658), 2, BLACK), 'st3': ((921, 2194, 1243, 2658), 2, BLACK),
    'rv1': ((331, 3282, 569, 3613), 2, DARK), 'rv2': ((586, 3282, 824, 3613), 2, DARK), 'rv3': ((838, 3282, 1076, 3613), 2, DARK),
    'q1': ((418, 3866, 980, 3909), 0, (230, 230, 230)), 'q2': ((418, 3911, 980, 3955), 0, (230, 230, 230)),
    'q3': ((418, 3957, 980, 4001), 0, (230, 230, 230)), 'q4': ((418, 4003, 980, 4047), 0, (230, 230, 230)),
    'q5': ((418, 4049, 980, 4093), 0, (230, 230, 230)), 'q6': ((418, 4095, 980, 4139), 0, (230, 230, 230)),
    'go':  ((1000, 5057, 1098, 5097), 0, (226, 226, 226)),
}
SC = {'hero': 0, 'ben': 1300, 'how': 1915, 'rev': 3060, 'faq': 3700, 'shop': 4330, 'ready': 4763}
PSC = {'cta': 'hero', 'ben': 'ben', 'st': 'how', 'rv': 'rev', 'q': 'faq', 'go': 'ready'}
def part_sc(k): return SC[PSC[k.rstrip('0123456789')]]
OUT1 = {'cta': (48, 150), 'ben1': (224, 318), 'ben2': (232, 318), 'ben3': (240, 318), 'ben4': (248, 318),
        'st1': (364, 436), 'st2': (374, 436), 'st3': (384, 436)}
OUT2 = {'rv1': (30, 150), 'rv2': (40, 150), 'rv3': (50, 150), 'q1': (214, 318), 'q2': (220, 318), 'q3': (226, 318),
        'q4': (232, 318), 'q5': (238, 318), 'q6': (244, 318), 'go': (414, 440)}

def part_image(k):
    b, r, _ = PARTS[k]; im = PG.crop(b).convert('RGBA')
    w = round((b[2] - b[0]) * S); h = round((b[3] - b[1]) * S); im = im.resize((w, h), Image.LANCZOS)
    if FINAL: im = im.filter(ImageFilter.UnsharpMask(1.0, 40, 2))
    m = Image.new('L', (w * 4, h * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 4 - 1, h * 4 - 1), max(0, round(r * S * 4)), fill=255)
    im.putalpha(m.resize((w, h), Image.LANCZOS)); return im
def hole(img, sc, ks):
    o = img.copy(); d = ImageDraw.Draw(o)
    for k in ks:
        b, r, fill = PARTS[k]; x0, y0, x1, y1 = box(b, sc); g = max(1, round(S * .8))
        if fill == 'recess':          # over a photo: the photo itself, softened and in shade, as the recess left behind
            m = round(S * 18); reg = (x0 - m, y0 - m, x1 + m, y1 + m)
            rc = img.crop(reg).filter(ImageFilter.GaussianBlur(S * 9)).point(lambda v: int(v * .55))
            mk = Image.new('L', rc.size, 0); ImageDraw.Draw(mk).rounded_rectangle((m - g, m - g, rc.width - m + g, rc.height - m + g), round(r * S) + g, fill=255)
            o.paste(rc, reg[:2], mk); d = ImageDraw.Draw(o); continue
        d.rounded_rectangle((x0 - g, y0 - g, x1 + g, y1 + g), round(r * S) + g, fill=fill)
    return o
def press(img, sc, b, amt=.25):
    o = img.copy(); x0, y0, x1, y1 = box(b, sc); m = Image.new('L', (x1 - x0, y1 - y0), int(255 * amt))
    o.paste(Image.new('RGB', m.size, (0, 0, 0)), (x0, y0), m); return o
def out(f, tab, ks): return tuple(k for k in ks if tab[k][0] <= f <= tab[k][1])

_V = {}
def V(sc):
    sc = round(sc, 1)
    if sc not in _V:
        if len(_V) > 40: _V.clear()
        _V[sc] = view(sc)
    return _V[sc]
_H = {}
def VH(sc, ks):
    if not ks: return V(sc)
    key = (sc, ks)
    if key not in _H: _H[key] = hole(V(sc), sc, ks)
    return _H[key]
def scroll(f, a, b, s0, s1): return round(s0 + (s1 - s0) * ease(seg(f, a, b)))

def film1(f):
    if f < 171:
        if 152 <= f < 160: return 'hp', press(V(0), 0, PARTS['cta'][0])
        ks = out(f, OUT1, ('cta',)); return 'h' + '-'.join(ks), VH(0, ks)
    if f < 331:
        if f < 220: y = scroll(f, 176, 218, SC['hero'], SC['ben']); return 'b%d' % y, V(y)
        ks = out(f, OUT1, ('ben1', 'ben2', 'ben3', 'ben4')); return 'b' + '-'.join(ks), VH(SC['ben'], ks)
    if f < 441:
        if f < 360: y = scroll(f, 334, 358, SC['ben'], SC['how']); return 'w%d' % y, V(y)
        ks = out(f, OUT1, ('st1', 'st2', 'st3')); return 'w' + '-'.join(ks), VH(SC['how'], ks)
    return 'e', V(SC['hero'])

def film2(f):
    if f < 171: ks = out(f, OUT2, ('rv1', 'rv2', 'rv3')); return 'r' + '-'.join(ks), VH(SC['rev'], ks)
    if f < 331:
        if f < 210: y = scroll(f, 174, 206, SC['rev'], SC['faq']); return 'q%d' % y, V(y)
        ks = out(f, OUT2, ('q1', 'q2', 'q3', 'q4', 'q5', 'q6')); return 'q' + '-'.join(ks), VH(SC['faq'], ks)
    if f < 441:
        if f < 360: y = scroll(f, 334, 356, SC['faq'], SC['shop']); return 's%d' % y, V(y)
        if f < 412: y = scroll(f, 390, 410, SC['shop'], SC['ready']); return 's%d' % y, V(y)
        ks = out(f, OUT2, ('go',)); return 'g' + '-'.join(ks), VH(SC['ready'], ks)
    return 'e', V(SC['ready'])

def write_all(out_dir, fn, n=500):
    d = os.path.join(out_dir, 'display'); os.makedirs(d, exist_ok=True); last = (None, None)
    for f in range(1, n + 1):
        k, img = fn(f); p = os.path.join(d, 's_%04d.png' % f)
        if os.path.lexists(p): os.remove(p)
        if k == last[0]: os.symlink(os.path.basename(last[1]), p); continue
        img.save(p, compress_level=1); last = (k, p)

L = os.path.join(UI, 'layers'); os.makedirs(L, exist_ok=True)
meta = {'tex': [TW, TH], 'bar': BAR, 'scale': S, 'parts': {}}
for k, (b, r, _) in PARTS.items():
    part_image(k).save(os.path.join(L, k + '.png')); meta['parts'][k] = {'box': list(box(b, part_sc(k)))}
json.dump(meta, open(os.path.join(L, 'meta.json'), 'w'), indent=1)
if os.environ.get('LAYERS_ONLY') != '1':
    write_all(os.path.join(UI, 'f1'), film1); write_all(os.path.join(UI, 'f2'), film2)
print('ui captain', UI, 'final' if FINAL else 'preview', TW, TH)
