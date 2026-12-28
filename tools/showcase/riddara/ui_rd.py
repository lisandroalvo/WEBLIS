"""Riddara films: the display's screen frames, the phone's screen frames, the parts that lift off the glass and the
colour of the wall behind the display. Usage:
  python -I ui_rd.py <cap_dir> <hero.mp4> <ui_dir> [final]
Sources (all from the owner's live Riddara site, captured with Playwright in ~/Projects/.weblis-prod/src/riddara/cap):
  d-page.png        the desktop page at 1440 css px wide (2x), viewport 1440 x 776 so each 100vh section fills the screen
  d-hero-ui.png     the hero's overlay, text, buttons and header over a transparent video slot
  d-plate-<i>.png   the RD6 section in each of the seven colours without the pickup; d-car-<i>.png the pickup alone
  d-nav.png         the fixed header and the 'Made by Elevate' badge, matted over white and black
  m-plate-<i>.png, m-view-services.png   the same at 390 css px (3x) for the phone
  hero.mp4          the site's own hero film (4080 x 2160), shown only inside the screen
Added motion is limited to what the site does itself: the hero film plays; scrolling; a press (a veil on the control);
the colour change, timed from the site's own code (paint(): the background eases to the new colour over 0.5 s, the
pickup leaves to the left with translateX(-200vw) rotate(-5deg) over 1 s cubic-bezier(.4,0,.2,1) and fades over 0.4 s;
at 0.4 s the next colour's pickup comes in from the right the same way); and parts of the page lifting off the glass.
The dealership's contact details are never on screen: the contact view stops above them.
Film 01 (500):  A 1-170 the hero, its film playing; 'ติดต่อเรา' lifts 60-150, pressed 152-160
                B 171-330 the RD6 section: white -> black 186 -> blue 222 -> green 258 -> yellow 294
                C 331-440 scrolls to the three feature cards 334-360; they lift 366-436
                D 441-500 end card: the RD6 section yellow -> green 452 on the display and the phone
Film 02 (500):  A 1-170 services: scrolls from the section's title 1-28; the four service cards lift 30-150
                B 171-330 news: the three news cards lift 214-318
                C 331-440 scrolls to the contact form 334-356; the form lifts 366-436
                D 441-500 end card: services on the display and the phone
Writes <ui_dir>/layers/<part>.png + meta.json and <ui_dir>/f1|f2/display|phone/s_####.png."""
import sys, os, json, math, subprocess, shutil
from PIL import Image, ImageDraw, ImageFilter
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'common'))
from laptop_screen import laptop_texture

CAP, HERO, UI = sys.argv[1], sys.argv[2], sys.argv[3]; FINAL = len(sys.argv) > 4 and sys.argv[4] == 'final'
FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg')
TW = 2560 if FINAL else 1280; TH = round(TW * 9 / 16); PH_W = 1170 if FINAL else 585
PX = 2                                         # page px per css px (desktop captures)
PG = Image.open(os.path.join(CAP, 'd-page.png')).convert('RGB'); PW = PG.width
VW, VH = PW, 776 * PX                          # the viewport, in page px
NAV = Image.open(os.path.join(CAP, 'd-nav.png')).convert('RGBA')
HUI = Image.open(os.path.join(CAP, 'd-hero-ui.png')).convert('RGBA')
PLATE = [Image.open(os.path.join(CAP, 'd-plate-%d.png' % i)).convert('RGB') for i in range(7)]
MPLATE = [Image.open(os.path.join(CAP, 'm-plate-%d.png' % i)).convert('RGB') for i in range(7)]
MSERV = Image.open(os.path.join(CAP, 'm-view-services.png')).convert('RGB')
def _car(i):
    im = Image.open(os.path.join(CAP, 'd-car-%d.png' % i)).convert('RGBA')
    a = im.getchannel('A'); ImageDraw.Draw(a).rectangle((0, 0, 130, 160), fill=0); im.putalpha(a)   # the 'see more' link
    return im
CAR = [_car(i) for i in range(7)]
CARBOX = (144 * PX, 191 * PX)                  # the pickup's box in the viewport (css 144, 191)
MCARBOX, MCARW = (39 * 3, 367 * 3), round(292.5 * 3)
BG = [(255, 255, 255), (0, 0, 0), (0, 102, 204), (74, 97, 60), (128, 128, 128), (192, 192, 192), (255, 215, 0)]
BRAND = (74, 97, 60)
def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): t = cl(t); return t * t * (3 - 2 * t)
def bezier(x1, y1, x2, y2):
    def f(t):
        t = cl(t); lo, hi = 0., 1.
        for _ in range(30):
            m = (lo + hi) / 2; x = 3 * x1 * m * (1 - m) ** 2 + 3 * x2 * m * m * (1 - m) + m ** 3
            lo, hi = (m, hi) if x < t else (lo, m)
        m = (lo + hi) / 2; return 3 * y1 * m * (1 - m) ** 2 + 3 * y2 * m * m * (1 - m) + m ** 3
    return f
CSS_MOVE, CSS_EASE, CSS_INOUT = bezier(.4, 0, .2, 1), bezier(.25, .1, .25, 1), bezier(.42, 0, .58, 1)

S = TW / PW; BAR = round(TW * .024)
def tex(view):                                 # a viewport image (page px) -> the display texture with a dark browser bar
    im = laptop_texture(view, TW, bar=(22, 24, 23), pill=(40, 43, 41), dots=(64, 68, 66))
    return im.filter(ImageFilter.UnsharpMask(1.0, 40, 2)) if FINAL else im

# ---------- views (page px) ----------
def page_view(y):
    y = round(y * PX); v = PG.crop((0, y, VW, y + VH)).convert('RGBA'); v.alpha_composite(NAV); return v.convert('RGB')
HV = {}
def hero_frames():
    d = os.path.join(UI, '_hero'); os.makedirs(d, exist_ok=True)
    if len(os.listdir(d)) < 170:
        subprocess.run([FF, '-v', 'error', '-y', '-ss', '0', '-i', HERO, '-vf', 'fps=25,scale=-2:%d' % VH, '-frames:v', '172',
                        '-q:v', '2', d + '/h_%04d.jpg'], check=True)
    return d
def hero_view(i):
    im = Image.open(os.path.join(HD, 'h_%04d.jpg' % max(1, min(172, i)))).convert('RGB')
    x0 = (im.width - VW) // 2; im = im.crop((x0, 0, x0 + VW, VH))
    v = Image.blend(Image.new('RGB', (VW, VH), (26, 37, 30)), im, .8).convert('RGBA')      # video opacity 0.8 on #1A251E
    v.alpha_composite(HUI); return v.convert('RGB')

def car_at(canvas, car, box, u, side, scale=1.0):
    """The pickup at progress u of the site's exit/enter move: x = side*200vw*u, rotate side*5deg*u."""
    if u >= 1: return
    w, h = car.size
    if scale != 1: car = car.resize((round(w * scale), round(h * scale)), Image.LANCZOS); w, h = car.size
    cw = canvas.width
    if abs(u) > 1e-4:
        car = car.rotate(-side * 5 * u, resample=Image.BICUBIC, expand=True)
    dx = side * 2 * cw * u
    x = round(box[0] + w / 2 + dx - car.width / 2); y = round(box[1] + h / 2 - car.height / 2)
    if x > cw or x + car.width < 0: return
    canvas.alpha_composite(car, (x, y))

def colour_view(t, a, b, plates, cars, box, scale=1.0):
    """t frames since the colour change from a to b (None: just a)."""
    if b is None or t < 0: v = plates[a].convert('RGBA'); car_at(v, cars[a], box, 0, -1, scale); return v.convert('RGB')
    s = t / 25.
    v = Image.blend(plates[a], plates[b], CSS_EASE(s / .5)).convert('RGBA')
    if s < .4:                                 # leaving to the left, fading over 0.4 s
        car = cars[a]
        al = 1 - CSS_INOUT(s / .4)
        if al > 0:
            c = car.copy(); c.putalpha(c.getchannel('A').point(lambda p: int(p * al)))
            car_at(v, c, box, CSS_MOVE(s / 1.0), -1, scale)
    else:                                      # the next colour, from the right
        s2 = s - .4; al = CSS_INOUT(s2 / .4); c = cars[b]
        if al < 1: c = c.copy(); c.putalpha(c.getchannel('A').point(lambda p: int(p * al)))
        car_at(v, c, box, 1 - CSS_MOVE(s2 / 1.0), 1, scale)
    return v.convert('RGB')

def press(view, b, amt=.28):
    o = view.copy(); x0, y0, x1, y1 = [round(v * PX) for v in b]
    m = Image.new('L', (x1 - x0, y1 - y0), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, x1 - x0 - 1, y1 - y0 - 1), (y1 - y0) // 2, fill=int(255 * amt))
    o.paste(Image.new('RGB', m.size, (0, 0, 0)), (x0, y0), m); return o

# ---------- parts: css box in the page, css radius, the view they lift from ----------
PARTS = {
    'cta':  ((505, 478, 684, 547), 34.5, 'hero'),
    'fc1': ((64, 3732, 469, 4347), 12, 'cards'), 'fc2': ((517, 3732, 923, 4347), 12, 'cards'), 'fc3': ((971, 3732, 1376, 4347), 12, 'cards'),
    'sv1': ((32, 4782, 344, 5018), 14, 'services'), 'sv2': ((376, 4782, 688, 5018), 14, 'services'),
    'sv3': ((32, 5050, 344, 5291), 14, 'services'), 'sv4': ((376, 5050, 688, 5291), 14, 'services'),
    'nw1': ((140, 919, 507, 1652), 12, 'news'), 'nw2': ((537, 919, 903, 1652), 12, 'news'), 'nw3': ((933, 919, 1300, 1652), 12, 'news'),
    'form': ((785, 5698, 1253, 6198), 0, 'contact'),
}
SC = {'hero': 0, 'rd6': 1718, 'specs': 2494, 'cards': 3612, 'services': 4600, 'services0': 4380, 'news': 880, 'contact': 5436, 'contact0': 5100}
def vbox(b, sc):                               # css page box -> texture px at scroll sc
    return (round(b[0] * PX * S), round(BAR + (b[1] - sc) * PX * S), round(b[2] * PX * S), round(BAR + (b[3] - sc) * PX * S))
def part_image(k):
    b, r, src = PARTS[k]
    if src == 'hero': base = hero_view(1); crop = base.crop([round(v * PX) for v in b])
    else: crop = PG.crop([round(v * PX) for v in b])
    w = round((b[2] - b[0]) * PX * S); h = round((b[3] - b[1]) * PX * S); im = crop.convert('RGBA').resize((w, h), Image.LANCZOS)
    if FINAL: im = im.filter(ImageFilter.UnsharpMask(1.0, 40, 2))
    m = Image.new('L', (w * 4, h * 4), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w * 4 - 1, h * 4 - 1), max(0, round(r * PX * S * 4)), fill=255)
    im.putalpha(m.resize((w, h), Image.LANCZOS)); return im
def hole(view, sc, ks):
    """The space a lifted part leaves: the colour just outside it (a softened, shaded copy over photographs)."""
    o = view.copy(); d = ImageDraw.Draw(o)
    for k in ks:
        b, r, src = PARTS[k]; x0, y0, x1, y1 = [round(v * PX) for v in (b[0], b[1] - sc, b[2], b[3] - sc)]
        ring = [view.getpixel((min(VW - 1, max(0, x)), min(VH - 1, max(0, y)))) for x, y in
                ((x0 - 6, (y0 + y1) // 2), (x1 + 6, (y0 + y1) // 2), ((x0 + x1) // 2, y1 + 6), (x0 - 6, y1 + 6))]
        if src == 'hero':
            m = 30; reg = (x0 - m, y0 - m, x1 + m, y1 + m)
            rc = view.crop(reg).filter(ImageFilter.GaussianBlur(18)).point(lambda v: int(v * .55))
            mk = Image.new('L', rc.size, 0); ImageDraw.Draw(mk).rounded_rectangle((m - 2, m - 2, rc.width - m + 2, rc.height - m + 2), round(r * PX) + 2, fill=255)
            o.paste(rc, reg[:2], mk); d = ImageDraw.Draw(o); continue
        fill = tuple(sorted(c[i] for c in ring)[1] for i in range(3))
        d.rounded_rectangle((x0 - 2, y0 - 2, x1 + 2, y1 + 2), round(r * PX) + 2, fill=fill)
    return o
OUT1 = {'cta': (60, 150), 'fc1': (366, 436), 'fc2': (374, 436), 'fc3': (382, 436)}
OUT2 = {'sv1': (30, 150), 'sv2': (38, 150), 'sv3': (46, 150), 'sv4': (54, 150),
        'nw1': (214, 318), 'nw2': (224, 318), 'nw3': (234, 318), 'form': (366, 436)}
def out(f, tab, ks): return tuple(k for k in ks if tab[k][0] <= f <= tab[k][1])
def scroll(f, a, b, s0, s1): return round(s0 + (s1 - s0) * ease(seg(f, a, b)), 1)

_PV = {}
def PV(y):
    if y not in _PV:
        if len(_PV) > 30: _PV.clear()
        _PV[y] = page_view(y)
    return _PV[y]
def PVH(y, ks):
    return hole(PV(y), y, ks) if ks else PV(y)

SW1 = [(186, 0, 1), (222, 1, 2), (258, 2, 3), (294, 3, 6)]       # (frame, from, to): film 01 act B
SWD = (452, 6, 3)                                                # the end card: yellow -> green
def colour_state(f, swaps, start):
    a, b, t = start, None, -1
    for f0, i, j in swaps:
        if f >= f0: a, b, t = i, j, f - f0
    if b is not None and t > 36: a, b, t = b, None, -1
    return a, b, t
def wall(f, film):
    """The colour of the light on the wall behind the display, following the screen."""
    if film == 1:
        if f < 171: return (40, 56, 44)
        if 331 <= f < 441: return BRAND
        a, b, t = colour_state(f, SW1 if f < 441 else [SWD], 0 if f < 441 else 6)
        if b is None: return BG[a]
        u = CSS_EASE(t / 12.5); return tuple(round(BG[a][i] + (BG[b][i] - BG[a][i]) * u) for i in range(3))
    return BRAND

def film1(f):
    if f < 171:
        if 152 <= f < 161: return 'hp%d' % f, press(hero_view(f), PARTS['cta'][0])
        ks = out(f, OUT1, ('cta',))
        return 'h%d%s' % (f, '-'.join(ks)), hole(hero_view(f), 0, ks) if ks else hero_view(f)
    if f < 331:
        a, b, t = colour_state(f, SW1, 0)
        return 'c%d-%s-%d' % (a, b, t), colour_view(t, a, b, PLATE, CAR, CARBOX)
    if f < 441:
        if f < 362: y = scroll(f, 334, 360, SC['specs'], SC['cards']); return 'p%s' % y, PV(y)
        ks = out(f, OUT1, ('fc1', 'fc2', 'fc3')); return 'f' + '-'.join(ks), PVH(SC['cards'], ks)
    a, b, t = colour_state(f, [SWD], 6)
    return 'c%d-%s-%d' % (a, b, t), colour_view(t, a, b, PLATE, CAR, CARBOX)

def film2(f):
    if f < 171:
        if f < 30: y = scroll(f, 1, 28, SC['services0'], SC['services']); return 'p%s' % y, PV(y)
        ks = out(f, OUT2, ('sv1', 'sv2', 'sv3', 'sv4')); return 's' + '-'.join(ks), PVH(SC['services'], ks)
    if f < 331: ks = out(f, OUT2, ('nw1', 'nw2', 'nw3')); return 'n' + '-'.join(ks), PVH(SC['news'], ks)
    if f < 441:
        if f < 358: y = scroll(f, 334, 356, SC['contact0'], SC['contact']); return 'p%s' % y, PV(y)
        ks = out(f, OUT2, ('form',)); return 'c' + '-'.join(ks), PVH(SC['contact'], ks)
    return 'e', PV(SC['services0'])

def phone1(f):
    a, b, t = colour_state(f, [SWD], 6)
    return 'c%d-%s-%d' % (a, b, t), colour_view(t, a, b, MPLATE, CAR, MCARBOX, MCARW / CAR[0].width)
def phone2(f): return 'e', MSERV

def write_all(out_dir, fn, n, a=1, conv=tex):
    os.makedirs(out_dir, exist_ok=True); last = (None, None)
    for f in range(1, n + 1):
        p = os.path.join(out_dir, 's_%04d.png' % f)
        if os.path.lexists(p): os.remove(p)
        k, img = fn(max(f, a))
        if k == last[0]: os.symlink(os.path.basename(last[1]), p); continue
        conv(img).save(p, compress_level=1); last = (k, p)

def ptex(im): return im.resize((PH_W, round(im.height * PH_W / im.width)), Image.LANCZOS)
HD = hero_frames()
L = os.path.join(UI, 'layers'); os.makedirs(L, exist_ok=True)
meta = {'tex': [TW, TH], 'bar': BAR, 'scale': S, 'parts': {}, 'wall': {}}
for k, (b, r, src) in PARTS.items():
    part_image(k).save(os.path.join(L, k + '.png')); meta['parts'][k] = {'box': list(vbox(b, SC[src]))}
for i in range(7):                             # the page's colour slide: one still per paint colour
    tex(colour_view(0, i, None, PLATE, CAR, CARBOX)).save(os.path.join(L, 'col_%d.png' % i))
    ptex(colour_view(0, i, None, MPLATE, CAR, MCARBOX, MCARW / CAR[0].width)).save(os.path.join(L, 'mcol_%d.png' % i))
for film in (1, 2): meta['wall'][str(film)] = [wall(f, film) for f in range(1, 501)]
json.dump(meta, open(os.path.join(L, 'meta.json'), 'w'))
if os.environ.get('LAYERS_ONLY') != '1':
    only = os.environ.get('ONLY', '12')
    if '1' in only:
        write_all(os.path.join(UI, 'f1', 'display'), film1, 500)
        write_all(os.path.join(UI, 'f1', 'phone'), phone1, 500, 430, ptex)
    if '2' in only:
        write_all(os.path.join(UI, 'f2', 'display'), film2, 500)
        write_all(os.path.join(UI, 'f2', 'phone'), phone2, 500, 430, ptex)
print('ui riddara', UI, 'final' if FINAL else 'preview', TW, TH)
