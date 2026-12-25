"""Volindo laptop screen textures and lifted UI layers for both films.
  python -I ui_v.py <assets_dir> <out_dir> [LW]
<assets_dir> is assets/volindo/ (the owner's Figma exports already on the site, 2x of 1440-wide frames: search, hotel,
booking, reservations). Writes out/f1/l_####.png (frames 1..525) and out/f2/l_####.png (1..500); static stretches
are symlinks. Layers: out/layers/*.png and out/layers/meta.json (crop boxes in source px, source widths, timings).
Added motion is limited to scrolling the page under the design's fixed sidebar, and a darker, softened slot where a
lifted layer came from, so its origin stays readable. The browser bar is a neutral dark bar (no URL, no branding)."""
import sys, os, json
from PIL import Image, ImageFilter
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'common'))
from laptop_screen import laptop_texture

SRC, OUT = sys.argv[1], sys.argv[2]; LW = int(sys.argv[3]) if len(sys.argv) > 3 else 1600
def src(n): return Image.open(os.path.join(SRC, n + '-hd.png')).convert('RGB')
SEARCH, HOTEL, BOOK, RES = src('search'), src('hotel'), src('booking'), src('reservations')
L = os.path.join(OUT, 'layers'); os.makedirs(L, exist_ok=True)

BOX = {  # (image, box in source px)
    'panel':   ('search', (524, 270, 2776, 824)),      # search tabs + criteria + SEARCH button
    'c1':      ('search', (524, 1200, 1248, 1900)),    # first row of hotel cards
    'c2':      ('search', (1288, 1200, 2008, 1900)),
    'c3':      ('search', (2052, 1200, 2776, 1900)),
    'room':    ('hotel', (600, 3140, 2540, 3700)),     # first room with its BOOKING button
    'summary': ('booking', (1828, 200, 2880, 1880)),   # SALES SUMMARY down to TOTAL USD $750
    'filter':  ('reservations', (524, 420, 2776, 708)),
    'r1': ('reservations', (560, 1068, 2740, 1180)), 'r2': ('reservations', (560, 1180, 2740, 1292)),
    'r3': ('reservations', (560, 1304, 2740, 1416)), 'r4': ('reservations', (560, 1424, 2740, 1536)),
    'r5': ('reservations', (560, 1568, 2740, 1680)),
    'client':  ('reservations', (524, 1772, 2776, 2036)),
    'history': ('reservations', (524, 2040, 2776, 2780)),
}
IM = dict(search=SEARCH, hotel=HOTEL, booking=BOOK, reservations=RES)
for k, (n, b) in BOX.items(): IM[n].crop(b).save(os.path.join(L, k + '.png'))

def slot(img, *keys):
    """Where layers were lifted: the area darkened towards the page charcoal and softened."""
    o = img.copy()
    for k in keys:
        b = BOX[k][1]; r = o.crop(b).filter(ImageFilter.GaussianBlur(14))
        o.paste(Image.blend(r, Image.new('RGB', r.size, (40, 40, 40)), .72), b[:2])
    return o

def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)
SB = 392                                            # the fixed sidebar (x < 392 at 2x)
def view(img, y, vis):
    """The page scrolled by y under the fixed sidebar (the sidebar keeps its top)."""
    y = int(max(0, min(img.height - vis, y))); o = img.crop((0, 0, img.width, vis))
    o.paste(img.crop((SB, y, img.width, y + vis)), (SB, 0)); return o
def vis_h(img):    # page height that fills the 16:9 display below the browser bar
    W = img.width; bh = round(W * .024); return round(W * 9 / 16) - bh

def write(name, n, fn):
    d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True); last = lastp = None
    for f in range(1, n + 1):
        p = os.path.join(d, 'l_%04d.png' % f); k, img = fn(f)
        if os.path.lexists(p): os.remove(p)
        if k is not None and k == last: os.symlink(os.path.basename(lastp), p); continue
        laptop_texture(img, LW, bar=(30, 31, 33), pill=(48, 49, 52), dots=(70, 72, 76)).save(p, compress_level=1)
        last, lastp = k, p

# ---- Film 01: search -> hotel cards -> hotel -> rooms -> booking
T1 = dict(panel=(36, 118), scroll=(132, 170), cards=176, hotel=262, rscroll=(292, 332), room=338, book=380, summary=394)
VS, VH, VB = vis_h(SEARCH), vis_h(HOTEL), vis_h(BOOK)
Y_CARDS, Y_ROOMS = 830, 2880
S0, S0s = view(SEARCH, 0, VS), view(slot(SEARCH, 'panel'), 0, VS)
SC, SCs = view(SEARCH, Y_CARDS, VS), view(slot(SEARCH, 'c1', 'c2', 'c3'), Y_CARDS, VS)
H0, HR, HRs = view(HOTEL, 0, VH), view(HOTEL, Y_ROOMS, VH), view(slot(HOTEL, 'room'), Y_ROOMS, VH)
B0, B0s = view(BOOK, 0, VB), view(slot(BOOK, 'summary'), 0, VB)
def f1(f):
    if f < T1['panel'][0]: return 's0', S0
    if f < T1['panel'][1]: return 's0s', S0s
    if f < T1['scroll'][0]: return 's0', S0
    if f < T1['scroll'][1]:
        t = (f - T1['scroll'][0]) / (T1['scroll'][1] - T1['scroll'][0]); return None, view(SEARCH, Y_CARDS * ease(t), VS)
    if f < T1['cards']: return 'sc', SC
    if f < T1['hotel']: return 'scs', SCs
    if f < T1['rscroll'][0]: return 'h0', H0
    if f < T1['rscroll'][1]:
        t = (f - T1['rscroll'][0]) / (T1['rscroll'][1] - T1['rscroll'][0]); return None, view(HOTEL, Y_ROOMS * ease(t), VH)
    if f < T1['room']: return 'hr', HR
    if f < T1['book']: return 'hrs', HRs
    if f < T1['summary']: return 'b0', B0
    return 'b0s', B0s

# ---- Film 02: Manage Reservations -> filters -> rows -> client and travel history
T2 = dict(filter=(30, 112), rows=124, scroll=(236, 276), client=290, history=318, back=(446, 450))
VR = vis_h(RES); Y_END = RES.height - VR
R0 = view(RES, 0, VR); R0f = view(slot(RES, 'filter'), 0, VR)
R0r = view(slot(RES, 'r1', 'r2', 'r3', 'r4', 'r5'), 0, VR)
RE = view(RES, Y_END, VR); REc = view(slot(RES, 'client'), Y_END, VR); REh = view(slot(RES, 'client', 'history'), Y_END, VR)
REo = view(slot(RES, 'history'), Y_END, VR)
def f2(f):
    if f < T2['filter'][0]: return 'r0', R0
    if f < T2['filter'][1]: return 'r0f', R0f
    if f < T2['rows']: return 'r0', R0
    if f < T2['scroll'][0] - 10: return 'r0r', R0r
    if f < T2['scroll'][0]: return 'r0', R0          # the rows have settled back before the page scrolls
    if f < T2['scroll'][1]:
        t = (f - T2['scroll'][0]) / (T2['scroll'][1] - T2['scroll'][0]); return None, view(RES, Y_END * ease(t), VR)
    if f < T2['client']: return 're', RE
    if f < T2['history']: return 'rec', REc
    if f < T2['back'][0]: return 'reh', REh
    if f < T2['back'][1]: return 'reo', REo         # the client card is home, the history card lands next
    return 're', RE

write('f1', 525, f1); write('f2', 500, f2)
meta = dict(BOX={k: b for k, (n, b) in BOX.items()}, SRCW={k: IM[n].width for k, (n, b) in BOX.items()},
            SCROLL=dict(cards=Y_CARDS, rooms=Y_ROOMS, res_end=Y_END), VIS=dict(search=VS, hotel=VH, booking=VB, res=VR),
            T1=T1, T2=T2)
json.dump(meta, open(os.path.join(L, 'meta.json'), 'w'), indent=1)
print('ui volindo', OUT, LW)
