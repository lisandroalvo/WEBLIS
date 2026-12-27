"""Kitchen Tune-Up films: device screen frames and the parts that swing out. Usage:
  python -I ui_k.py <assets/recovered> <desktop-2x.png> <ui_dir> [final]
Sources are the owner's three responsive page designs, nothing else: the desktop page (a vector PDF export, rendered
at 2x: ~/Projects/.weblis-prod/src/kitchen-tune-up/desktop-2x.png), the tablet page (Medium Tablet - 768PX.png, 2x)
and the phone page (Large Phone - 430PX.png, 1x). Screens are those pages seen through each device's viewport, at
the scroll positions below; added motion is limited to scrolling, a press (a veil over the control) and parts of the
page swinging out of the glass. The laptop texture adds a neutral browser bar (common/laptop_screen.py); the phone
texture adds a 47 px status band in the header's orange with a presentation-only camera island (the phone design has
no status bar). Writes <ui_dir>/layers/<part>.png + meta.json and <ui_dir>/f1|f2/<laptop|tablet|phone>/s_####.png.
Film 01 (500):  A 1-170 laptop, hero: the photo swings open 52-150, the CTA comes forward 64-150, pressed 152-159
                B 171-330 tablet, gallery: four tiles swing open 196-296; scrolls on 300-328
                C 331-440 phone: scrolls from the gallery to the reviews 336-366; the first review swings out 372-432
Film 02 (500):  A 1-170 tablet, process: the four steps swing out 30-150
                B 171-330 phone: scrolls from the process to the enquiry form 180-214; the form swings out 226-300,
                  the CTA is pressed 306-313
                C 331-440 laptop, tablet and phone at the enquiry section together
Both end on 441-500 (laptop, tablet and phone as they were at the end of C)."""
import sys, os, json
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'common'))
from laptop_screen import laptop_texture

SRC, DESK, UI = sys.argv[1], sys.argv[2], sys.argv[3]; FINAL = len(sys.argv) > 4 and sys.argv[4] == 'final'
LW = 2560 if FINAL else 1280; TWW = 1536 if FINAL else 768; PWW = 1179 if FINAL else 540
DESKTOP = Image.open(DESK).convert('RGB')                                   # 2880 wide = 2 x 1440 css
TABLET = Image.open(os.path.join(SRC, 'Medium Tablet - 768PX.png')).convert('RGB')   # 1536 wide = 2 x 768 css
PHONE = Image.open(os.path.join(SRC, 'Large Phone - 430PX.png')).convert('RGB')      # 430 wide = 1 x 430 css
ORANGE = (247, 146, 30)
def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): t = cl(t); return t * t * (3 - 2 * t)

# ---- devices: page (css px, y down) -> texture px -------------------------------------------------------------------
class Dev:
    def __init__(self, name, page, k, vw, vh, tw, top=0):
        self.name, self.page, self.k, self.vw, self.vh, self.tw, self.top = name, page, k, vw, vh, tw, top
        self.s = tw / vw; self.th = round(tw * (vh + top) / vw) if name != 'laptop' else round(tw * 9 / 16)
    def tex_y(self, y, scroll): return self.bar + (y - scroll) * self.s
    @property
    def bar(self): return round(self.tw * .024) if self.name == 'laptop' else round(self.top * self.s)
    def view(self, scroll):
        k = self.k; vis = (self.th - self.bar) / self.s
        crop = self.page.crop((0, round(scroll * k), self.page.width, round((scroll + vis) * k) + 2))
        if self.name == 'laptop':
            return laptop_texture(crop, self.tw)
        o = Image.new('RGB', (self.tw, self.th), ORANGE)
        sv = crop.resize((self.tw, round(crop.height * self.tw / crop.width)), Image.LANCZOS)
        if self.name == 'phone': sv = sv.filter(ImageFilter.UnsharpMask(1.2, 60, 2))
        o.paste(sv, (0, self.bar))
        if self.name == 'phone':
            u = self.tw / 1179; ImageDraw.Draw(o).rounded_rectangle((402 * u, 33 * u, 777 * u, 144 * u), 56 * u, fill=(0, 0, 0))
        return o
    def box(self, b, scroll):
        x0, y0, x1, y1 = b; return (round(x0 * self.s), round(self.tex_y(y0, scroll)), round(x1 * self.s), round(self.tex_y(y1, scroll)))

LAP = Dev('laptop', DESKTOP, 2, 1440, None, LW)
LAP.vh = (LAP.th - LAP.bar) / LAP.s
TAB = Dev('tablet', TABLET, 2, 768, 1024, TWW)
PHO = Dev('phone', PHONE, 1, 430, 885, PWW, top=47)
DEVS = {'laptop': LAP, 'tablet': TAB, 'phone': PHO}

# ---- parts: (device, page box in css px, radius css, hinge 'l'|'r'|'lift', hole fill) ----------------------------------
WHITE = (236, 233, 228); CREAM = (236, 233, 228)        # a hole is the soft grey inside of an opened cabinet
PARTS = {
    'hero':   ('laptop', (730, 177, 1376, 800), 14, 'r', WHITE),
    'cta':    ('laptop', (63, 655, 372, 707), 26, 'lift', WHITE),
    'g1':     ('tablet', (32, 1282, 450, 1669), 24, 'l', WHITE),
    'g2':     ('tablet', (474, 1282, 736, 1669), 24, 'r', WHITE),
    'g3':     ('tablet', (32, 1695, 450, 2082), 24, 'l', WHITE),
    'g4':     ('tablet', (474, 1695, 736, 2082), 24, 'r', WHITE),
    'review': ('phone', (16, 3113, 414, 3300), 8, 'l', WHITE),
    's1':     ('tablet', (402, 3730, 736, 3856), 6, 'l', CREAM),
    's2':     ('tablet', (402, 3861, 736, 4005), 6, 'l', CREAM),
    's3':     ('tablet', (402, 4010, 736, 4131), 6, 'l', CREAM),
    's4':     ('tablet', (402, 4136, 736, 4265), 6, 'l', CREAM),
    'form':   ('phone', (12, 4488, 418, 4988), 8, 'l', WHITE),
}
CTA_P = ('phone', (60, 5020, 368, 5066)); CTA_L = (63, 655, 372, 707)

def part_image(k):
    dev, b, r, _, _ = PARTS[k]; D = DEVS[dev]; kk = D.k
    x0, y0, x1, y1 = [round(v * kk) for v in b]; im = D.page.crop((x0, y0, x1, y1)).convert('RGBA')
    w = round((b[2] - b[0]) * D.s); h = round((b[3] - b[1]) * D.s); im = im.resize((w, h), Image.LANCZOS)
    m = Image.new('L', (w * 4, h * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 4 - 1, h * 4 - 1), round(r * D.s * 4), fill=255)
    im.putalpha(m.resize((w, h), Image.LANCZOS)); return im

def hole(img, D, scroll, ks):
    o = img.copy(); d = ImageDraw.Draw(o)
    for k in ks:
        _, b, r, _, fill = PARTS[k]; x0, y0, x1, y1 = D.box(b, scroll); g = max(2, round(D.s))
        d.rounded_rectangle((x0 - g, y0 - g, x1 + g, y1 + g), round(r * D.s) + g, fill=fill)
    return o
def tint(img, D, scroll, b, amt=-.22, r=None):
    o = img.copy(); x0, y0, x1, y1 = D.box(b, scroll); m = Image.new('L', (x1 - x0, y1 - y0), 0)
    rr = min(x1 - x0, y1 - y0) // 2 if r is None else round(r * D.s)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), rr, fill=int(255 * abs(amt)))
    o.paste(Image.new('RGB', m.size, (0, 0, 0)), (x0, y0), m); return o

# scroll positions (css px) and the frames each part is out of the glass (anim_k swing() uses the same)
SCROLL = {'lap_hero': 0, 'lap_enq': 4460, 'tab_gal': 1135, 'tab_gal2': 1640, 'tab_proc': 3520, 'tab_enq': 4280,
          'ph_gal': 2240, 'ph_rev': 2856, 'ph_proc': 3330, 'ph_enq': 4262}
OUT1 = {'hero': (52, 150), 'cta': (64, 150), 'g1': (196, 296), 'g2': (204, 296), 'g3': (212, 296), 'g4': (220, 296),
        'review': (372, 432)}
OUT2 = {'s1': (30, 150), 's2': (38, 150), 's3': (46, 150), 's4': (54, 150), 'form': (226, 300)}
def out(f, tab, ks): return tuple(k for k in ks if tab[k][0] <= f <= tab[k][1])

_V = {}
def V(D, sc):
    key = (D.name, round(sc, 1))
    if key not in _V:
        if len(_V) > 40: _V.clear()
        _V[key] = D.view(sc)
    return _V[key]
_H = {}
def VH(D, sc, ks):
    if not ks: return V(D, sc)
    key = (D.name, sc, ks)
    if key not in _H: _H[key] = hole(V(D, sc), D, sc, ks)
    return _H[key]

def film1(f):
    if f < 171:
        ks = out(f, OUT1, ('hero', 'cta'))
        lk, li = 'lh' + '-'.join(ks), VH(LAP, 0, ks)
        if 152 <= f < 160: lk, li = 'lhp', tint(VH(LAP, 0, ()), LAP, 0, CTA_L, -.2, 26)
    else: lk, li = 'lh', V(LAP, 0)
    if 171 <= f < 331:
        if f < 300: ks = out(f, OUT1, ('g1', 'g2', 'g3', 'g4')); tk, ti = 'tg' + '-'.join(ks), VH(TAB, SCROLL['tab_gal'], ks)
        else:
            y = round(SCROLL['tab_gal'] + (SCROLL['tab_gal2'] - SCROLL['tab_gal']) * ease(seg(f, 300, 328)))
            tk, ti = 'tg%d' % y, V(TAB, y)
    elif f >= 331: tk, ti = 'tg2', V(TAB, SCROLL['tab_gal2'])
    else: tk, ti = 'tg', V(TAB, SCROLL['tab_gal'])
    if f >= 331:
        if f < 372:
            y = round(SCROLL['ph_gal'] + (SCROLL['ph_rev'] - SCROLL['ph_gal']) * ease(seg(f, 336, 366)))
            pk, pi = 'pr%d' % y, V(PHO, y)
        else: ks = out(f, OUT1, ('review',)); pk, pi = 'pr' + '-'.join(ks), VH(PHO, SCROLL['ph_rev'], ks)
    else: pk, pi = 'pg', V(PHO, SCROLL['ph_gal'])
    return {'laptop': (lk, li), 'tablet': (tk, ti), 'phone': (pk, pi)}

def film2(f):
    if f < 171: ks = out(f, OUT2, ('s1', 's2', 's3', 's4')); tk, ti = 'tp' + '-'.join(ks), VH(TAB, SCROLL['tab_proc'], ks)
    else: tk, ti = 'te', V(TAB, SCROLL['tab_enq'])
    if f < 171: pk, pi = 'pp', V(PHO, SCROLL['ph_proc'])
    elif f < 331:
        if f < 215:
            y = round(SCROLL['ph_proc'] + (SCROLL['ph_enq'] - SCROLL['ph_proc']) * ease(seg(f, 180, 214)))
            pk, pi = 'pe%d' % y, V(PHO, y)
        elif 306 <= f < 314: pk, pi = 'pep', tint(V(PHO, SCROLL['ph_enq']), PHO, SCROLL['ph_enq'], CTA_P[1], -.2, 20)
        else: ks = out(f, OUT2, ('form',)); pk, pi = 'pe' + '-'.join(ks), VH(PHO, SCROLL['ph_enq'], ks)
    else: pk, pi = 'pe', V(PHO, SCROLL['ph_enq'])
    lk, li = 'le', V(LAP, SCROLL['lap_enq'])
    return {'laptop': (lk, li), 'tablet': (tk, ti), 'phone': (pk, pi)}

def write_all(out_dir, fn, n=500):
    last = {d: (None, None) for d in DEVS}
    for d in DEVS: os.makedirs(os.path.join(out_dir, d), exist_ok=True)
    for f in range(1, n + 1):
        res = fn(f)
        for d, (k, img) in res.items():
            p = os.path.join(out_dir, d, 's_%04d.png' % f)
            if os.path.lexists(p): os.remove(p)
            lk, lp = last[d]
            if k is not None and k == lk: os.symlink(os.path.basename(lp), p); continue
            img.save(p, compress_level=1); last[d] = (k, p)

L = os.path.join(UI, 'layers'); os.makedirs(L, exist_ok=True)
meta = {'tex': {d: [D.tw, D.th] for d, D in DEVS.items()}, 'parts': {}}
for k, (dev, b, r, hinge, _) in PARTS.items():
    part_image(k).save(os.path.join(L, k + '.png'))
    D = DEVS[dev]; sc = {'hero': 0, 'cta': 0, 'review': SCROLL['ph_rev'], 'form': SCROLL['ph_enq']}.get(k, SCROLL['tab_gal'] if k[0] == 'g' else SCROLL['tab_proc'])
    meta['parts'][k] = {'dev': dev, 'box': list(D.box(b, sc)), 'hinge': hinge}
json.dump(meta, open(os.path.join(L, 'meta.json'), 'w'), indent=1)
write_all(os.path.join(UI, 'f1'), film1); write_all(os.path.join(UI, 'f2'), film2)
print('ui kitchen tune-up', UI, 'final' if FINAL else 'preview', json.dumps(meta['tex']))
