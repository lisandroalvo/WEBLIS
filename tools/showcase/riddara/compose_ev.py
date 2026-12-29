"""Riddara films, EV direction (v2): the pickup leads. Usage:
  python -I compose_ev.py <film 1|2> <out.mp4|out_dir> [first last]
SCALE=1 (800x540 preview) or 2 (1600x1080 final). Inputs, all under ~/Projects/.weblis-prod/renders/rid/:
  pre_ev1, pre_ev2  footage openings (prologue_rd.py ev1|ev2): film 01 is the site's own RD6 brand film (light bar,
                    profile, door, tailgate, hairpin, water), film 02 is charging, the RD6 cockpit, the plug, the wheel
  spec (SPEC=dir)   the specification sequence (spec/spec.html via spec/capture_spec.mjs), film 01 only
  f1F, f2F          the approved Cycles renders of the live site on the display (anim_rd.py), reused as they are
  type_ev           word layers (type_ev.json)
Film 01: opening -> spec -> 01 Arrival (render 1-170) -> 02 Features (331-440) -> end card (441-500 + hold)
Film 02: opening -> 03 Services (render 1-170) -> 04 Enquiry (331-440) -> end card (441-500 + hold)
The colour section (render 171-330) and the paint-booth clips are no longer used. Cuts keep the site's slanted
blade (skewX(-25deg)) but in the brand green and the RD6 ink, not in paint colours."""
import os, sys
from PIL import Image
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rcomp import K, W, H, seg, ease, Type, blade, grade, scrim, shade_right, write

R = os.path.expanduser('~/Projects/.weblis-prod/renders/rid')
FILM, OUT = sys.argv[1:3]
SPEC = os.environ.get('SPEC', f'{R}/spec')
T = Type(f'{R}/type_ev')
GREEN, INKG = (74, 97, 60), (23, 29, 24)
HOLD = 30

def loader(d, pat):
    cache = {}
    def get(i):
        if i not in cache:
            if len(cache) > 6: cache.clear()
            im = Image.open(f'{d}/{pat % i}').convert('RGB')
            cache[i] = im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)
        return cache[i]
    return get

pre = loader(f'{R}/pre_ev{FILM}', 'p_%04d.png'); npre = len([f for f in os.listdir(f'{R}/pre_ev{FILM}') if f.startswith('p_')])
ren = loader(f'{R}/f{FILM}F', 'r_%04d.png')
# segments: (name, frame function on local index 1..n, n, lines in local frames (a, b, id, x, y))
SEGS = [('pre', pre, npre, [(14, npre - 14, 'p1' if FILM == '1' else 'q1', 56, 380), (20, npre - 14, 'p2' if FILM == '1' else 'q2', 56, 430)])]
if FILM == '1':
    spec = loader(SPEC, 's_%04d.png'); nspec = len([f for f in os.listdir(SPEC) if f.startswith('s_')])
    SKIP = 10                                           # the pickup is already rolling in at the cut
    SEGS.append(('spec', lambda i: spec(i + SKIP), nspec - SKIP, []))
    SEGS += [('arrival', lambda i: ren(i), 170, [(36, 140, 'a0', 44, 402), (40, 140, 'a1', 44, 420)]),
             ('features', lambda i: ren(330 + i), 110, [(22, 90, 'c0', 44, 402), (26, 90, 'c1', 44, 420)])]
    ENDL = [(34, 600, 'e0', 474, 136), (38, 600, 'e1', 474, 198), (44, 600, 'e2', 474, 238)]
    COLS = [GREEN, INKG, GREEN, GREEN]
else:
    SEGS += [('services', lambda i: ren(i), 170, [(40, 140, 'r0', 44, 402), (44, 140, 'r1', 44, 420), (48, 140, 'r2', 44, 456)]),
             ('enquiry', lambda i: ren(330 + i), 110, [(22, 90, 'f0', 44, 402), (26, 90, 'f1', 44, 420)])]
    ENDL = [(34, 600, 'k0', 474, 144), (38, 600, 'k1', 474, 198), (44, 600, 'k2', 474, 238)]
    COLS = [GREEN, GREEN, GREEN]
SEGS.append(('end', lambda i: ren(440 + min(i, 60)), 60 + HOLD, ENDL))

START, LINES = [], []
g = 1
for name, fn, n, lines in SEGS:
    START.append(g)
    LINES += [(a + g - 1, b + g - 1, lid, x, y) for a, b, lid, x, y in lines]
    g += n
N = g - 1
END0 = START[-1] + 10                                   # the end card's right-side shade starts here

def local(g):
    for k in range(len(SEGS) - 1, -1, -1):
        if g >= START[k]: return k, g - START[k] + 1
def at(k, i):
    name, fn, n, _ = SEGS[k]; return fn(max(1, min(n, i)))
def source(g):
    k, i = local(g)
    for j in range(1, len(SEGS)):                        # a blade over 24 frames centred on each boundary
        b0 = START[j]
        if b0 - 11 <= g <= b0 + 12:
            t = seg(g, b0 - 11, b0 + 12)
            return blade(at(j - 1, SEGS[j - 1][2] if g >= b0 else i), at(j, 1 if g < b0 else g - b0 + 1), t, COLS[j - 1])
    return at(k, i)
def frames(g):
    img = source(g)
    if g >= END0: img = shade_right(img, ease(seg(g, END0, END0 + 26)))
    img = scrim(img, g, LINES, T.width)
    img = grade(img, g).convert('RGBA'); img.alpha_composite(T.layer(g, LINES)); return img.convert('RGB')

A0 = int(sys.argv[3]) if len(sys.argv) > 3 else 1
A1 = int(sys.argv[4]) if len(sys.argv) > 4 else N
print('film', FILM, 'segments', [(s[0], START[k], s[2]) for k, s in enumerate(SEGS)], 'total', N)
write(frames, OUT, A0, A1)
