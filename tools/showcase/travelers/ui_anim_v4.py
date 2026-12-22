"""Video 04 "Share a moment": the animated app screen, 25 fps, frames 1-550 (22.0 s).
Only the owner's posting flow (App 1, 16-22, 24, 26-32, 34, 35) is used. Its states are animated by sliding,
revealing, scaling and fading the exported pixels. Nothing is redrawn except a touch ring and the text cursor that
travels ahead of the caption and search text while they are revealed.
Lifted cards (picker thumbnails, the chosen photo, the published post) leave a dimmed slot here; anim_v4.py lifts
the matching cut-outs in 3D on the same frames (LIFTS below is shared through cuts_v4.json).
Usage: python ui_anim_v4.py <zip_src_dir> <out_dir> [first last]   (UIW=390 preview, 780 final)"""
import os, sys, json
from PIL import Image, ImageDraw, ImageFilter

SRC, OUT = sys.argv[1], sys.argv[2]
FIRST, LAST = 1, 550
OUTW = int(os.environ.get('UIW', 390))
W, H = 780, 1688
os.makedirs(OUT, exist_ok=True)
S = {k: Image.open(f'{SRC}/App {k}.png').convert('RGB').crop((0, 0, W, H))
     for k in (1, 16, 17, 18, 19, 20, 21, 22, 24, 26, 27, 28, 29, 30, 31, 32, 34, 35)}

def cl(t): return min(1, max(0, t))
def ease(t): t = cl(t); return 1 - (1 - t) ** 3
def inout(t): t = cl(t); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2
def lerp(a, b, t): return a + (b - a) * t
def seg(f, a, b): return cl((f - a) / (b - a))
def blend(a, b, t): return Image.blend(a, b, cl(t))

# ---- measured regions (export px) ----
FAB = (685, 1395)
ALERT17 = (122, 872, 662, 1148); ACCEPT17 = (527, 1105)
HEADER = 220                                    # Travelers header height: the picker slides up below it
NEXT = (687, 313)
PREVIEW = (192, 234, 598, 940)                  # the chosen photo in the picker (App 18)
GRID = [(c * 195, 1020 + r * 182, c * 195 + 193, 1020 + r * 182 + 180) for r in range(3) for c in range(4)]
CAPTION_TAP = (526, 450)
KB = 1087                                       # keyboard top (App 20/21)
ROWS = [(386, 430, 398, 676), (438, 465, 394, 683), (482, 509, 409, 667), (526, 559, 395, 684), (562, 606, 460, 639)]
TEXTBOX = (386, 386, 686, 607)
BUSCAR = (390, 1360); MAP22 = (0, 824, 780, 1430)
SEARCH = (176, 1006, 504, 1050)
SUGGEST = (42, 848, 750, 1090); SUGGEST_TAP = (300, 1030)
PIN = (437, 830)
ALERT31 = (122, 840, 662, 1096); ACCEPT31 = (527, 1052)
SPIN_C, SPIN_R = (367, 928), 100
BANNER = (36, 114, 744, 326)
POSTPHOTO = (36, 560, 744, 1520)

# lift timing shared with anim_v4.py: (name, box, start, up, hold_end, down)
LIFTS = [(f'Thumb{i}', b, 128 + i * 2, 12, 166 + (i % 4) * 2, 12) for i, b in enumerate(GRID)]
LIFTS += [('Chosen', PREVIEW, 168, 16, 192, 12), ('Post', POSTPHOTO, 478, 22, 505, 0)]

def lift_amount(f, start, up, hold_end, down):
    if f < start: return 0
    if f < start + up: return ease((f - start) / up)
    if f < hold_end: return 1
    if down == 0: return 0
    return 1 - inout((f - hold_end) / down)

def slots(img, f):
    """A lifted cut-out leaves a dark slot behind, sized to the box (the 3D card covers it from the camera)."""
    o = img.convert('RGBA'); d = ImageDraw.Draw(o)
    for name, (x0, y0, x1, y1), s, u, h, dn in LIFTS:
        a = lift_amount(f, s, u, h, dn)
        if a > 0: d.rectangle((x0, y0, x1, y1), fill=(10, 10, 12, int(205 * a)))
    return o.convert('RGB')

def tap(img, xy, f, at):
    k = f - at
    if k < 0 or k > 16: return img
    a = ease(k / 4) * (1 - max(0, k - 8) / 8); r = 34 + 10 * ease(k / 6)
    o = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(o); x, y = xy
    d.ellipse((x - r, y - r, x + r, y + r), fill=(255, 255, 255, int(110 * a)), outline=(255, 255, 255, int(200 * a)), width=3)
    return Image.alpha_composite(img.convert('RGBA'), o.filter(ImageFilter.GaussianBlur(.6))).convert('RGB')

def alert(base, top, box, t):
    """iOS alert presentation: the background dims (top's own dimmed pixels) and the alert scales 1.12 -> 1."""
    e = ease(t); out = blend(base, top, e)
    x0, y0, x1, y1 = box; card = top.crop(box); s = lerp(1.12, 1, e)
    w, h = int((x1 - x0) * s), int((y1 - y0) * s); c = card.resize((w, h), Image.LANCZOS)
    m = Image.new('L', (w, h), 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, w - 1, h - 1), int(26 * s), fill=int(255 * e))
    out.paste(c, ((x0 + x1 - w) // 2, (y0 + y1 - h) // 2), m); return out

def slide_up(a, b, t, top=HEADER):
    """b's content (below the header) slides up over a, as a modal sheet."""
    e = inout(t); out = a.copy(); dy = int((H - top) * (1 - e))
    out.paste(b.crop((0, top, W, H - dy)), (0, top + dy)); return out

def push(a, b, t, sb=100):
    e = inout(t); img = a.transform((W, H), Image.AFFINE, (1, 0, lerp(0, W * .3, e), 0, 1, 0))
    img = Image.blend(img, Image.new('RGB', (W, H)), .2 * e); img.paste(b, (int(lerp(W, 0, e)), 0))
    img.paste(b.crop((0, 0, W, sb)), (0, 0)); return img

def keyboard(base, kb_src, t, up=True):
    """The keyboard (rows below KB of kb_src) slides up over base, or down off it."""
    e = inout(t) if up else 1 - inout(t); out = base.copy(); dy = int((H - KB) * (1 - e))
    if dy < H - KB: out.paste(kb_src.crop((0, KB, W, H - dy)), (0, KB + dy))
    return out

def cursor(img, x, y0, y1, f, col=(255, 255, 255)):
    if (f // 6) % 2: return img
    d = ImageDraw.Draw(img); d.rectangle((x + 2, y0 + 2, x + 5, y1 - 2), fill=col); return img

EMPTY_BOX = S[21].copy(); ImageDraw.Draw(EMPTY_BOX).rectangle(TEXTBOX, fill=(0, 0, 0))
def typing(f, a, b):
    """App 21's caption revealed left to right, line by line, over the empty box (App 20 with its keyboard)."""
    img = S[20].copy(); img.paste(EMPTY_BOX.crop(TEXTBOX), TEXTBOX[:2])
    total = sum(x1 - x0 for _, _, x0, x1 in ROWS); done = (total + 1) * ease(seg(f, a, b)) if f < b else total + 1
    head = None
    for y0, y1, x0, x1 in ROWS:
        w = x1 - x0
        if done <= 0: break
        k = min(w, done); img.paste(S[21].crop((x0 - 4, y0, int(x0 + k), y1)), (x0 - 4, y0)); done -= w
        head = (int(x0 + k), y0, y1)
    if head and f < b + 30: img = cursor(img, *head, f)
    return img

def search_typing(f, a, b):
    img = S[24].copy(); x0, y0, x1, y1 = SEARCH; k = (x1 - x0) * ease(seg(f, a, b))
    img.paste(S[26].crop((x0, y0, int(x0 + k), y1)), (x0, y0))
    if f < b + 4: img = cursor(img, int(x0 + k), y0, y1, f, (40, 120, 240))
    return img

def zoom_cross(a, b, t):
    """Into the place: the keyboard slides away while the map zooms (b settles from 0.82 to 1 and fades in)."""
    e = inout(t); sb = lerp(.82, 1, e); B = b.resize((int(W * sb), int(H * sb)), Image.LANCZOS)
    out = Image.new('RGB', (W, H), (164, 196, 244)); out.paste(B, ((W - B.width) // 2, (H - B.height) // 2))
    top = a.crop((0, 300, W, KB)); m = Image.new('L', top.size, int(255 * (1 - e)))
    out.paste(top, (0, 300), m)                                         # the search UI fades into the zoom
    kdy = int((H - KB) * inout(cl(t * 1.6))); out.paste(a.crop((0, KB, W, H - kdy)), (0, KB + kdy))
    out.paste(b.crop((0, 0, W, 300)), (0, 0)); return out               # header and title stay

def spinner(img, f):
    cx, cy = SPIN_C; r = SPIN_R; box = (cx - r, cy - r, cx + r, cy + r)
    reg = img.crop(box).rotate(-(f * 14) % 360, resample=Image.BICUBIC, fillcolor=(255, 255, 255))
    m = Image.new('L', (2 * r, 2 * r), 0); ImageDraw.Draw(m).ellipse((0, 0, 2 * r - 1, 2 * r - 1), fill=255)
    out = img.copy(); out.paste(reg, box[:2], m); return out

def banner(f, a, hold, b):
    img = S[35].copy(); x0, y0, x1, y1 = BANNER
    if f < hold: dy = -(y1 + 10) * (1 - ease(seg(f, a, a + 10)))
    else: dy = -(y1 + 10) * inout(seg(f, hold, b))
    card = S[34].crop(BANNER); top = int(y0 + dy)
    if top + card.height > 0:
        m = Image.new('L', card.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, card.width - 1, card.height - 1), 26, fill=255)
        img.paste(card, (x0, top), m)
    img.paste(S[35].crop((0, 0, W, 104)), (0, 0)); return img

def frame(f):
    if f < 76: img = S[1]                                                   # feed
    elif f < 82: img = blend(S[1], S[16], seg(f, 76, 82))                  # + pressed: feed dims
    elif f < 94: img = alert(S[16], S[17], ALERT17, seg(f, 82, 94))        # "Upload video?"
    elif f < 104: img = S[17]
    elif f < 108: img = blend(S[17], S[1], seg(f, 104, 108))               # alert dismissed
    elif f < 122: img = slide_up(S[1], S[18], seg(f, 108, 122))            # the picker comes up
    elif f < 200: img = S[18]
    elif f < 212: img = push(S[18], S[19], seg(f, 200, 212))               # Next: the Posting screen
    elif f < 222: img = S[19]
    elif f < 232: img = keyboard(S[19], S[20], seg(f, 222, 232))            # keyboard up
    elif f < 280: img = typing(f, 236, 272)                                 # the caption is typed
    elif f < 290: img = keyboard(S[22], S[21], seg(f, 280, 290), up=False)  # keyboard down
    elif f < 294: img = S[22]
    elif f < 304: img = blend(S[22], S[24], ease(seg(f, 294, 304)))        # the map opens for search
    elif f < 332: img = search_typing(f, 306, 326)                          # "Patagonia, Argentina."
    elif f < 338: img = S[26] if f < 335 else S[27]                       # the bar jumps up: a cut, not a double-exposure blend
    elif f < 346:                                                           # suggestions drop down
        img = S[27].copy(); x0, y0, x1, y1 = SUGGEST; k = int((y1 - y0) * ease(seg(f, 338, 346)))
        if k > 0: img.paste(S[28].crop((x0, y0, x1, y0 + k)), (x0, y0))
    elif f < 354: img = S[28]
    elif f < 370: img = zoom_cross(S[28], S[29], seg(f, 354, 370))         # into Patagonia
    elif f < 378: img = S[29]
    elif f < 384: img = blend(S[29], S[30], seg(f, 378, 384))              # the pin is set
    elif f < 388: img = S[30]
    elif f < 398: img = alert(S[30], S[31], ALERT31, seg(f, 388, 398))     # "Is this the correct location?"
    elif f < 406: img = S[31]
    elif f < 412: img = blend(S[31], S[32], seg(f, 406, 412))
    elif f < 436: img = spinner(S[32], f)                                    # Loading
    elif f < 442: img = blend(spinner(S[32], f), S[35], seg(f, 436, 442))
    elif f < 476: img = banner(f, 440, 462, 472)                             # "Your new video was posting."
    else: img = S[35]                                                       # the new post in the feed
    img = slots(img, f)
    for xy, at in ((FAB, 72), (ACCEPT17, 98), (NEXT, 196), (CAPTION_TAP, 218), (BUSCAR, 290),
                   (SUGGEST_TAP, 349), (PIN, 374), (ACCEPT31, 402)):
        img = tap(img, xy, f, at)
    return img

if __name__ == '__main__':
    a, b = (int(sys.argv[3]), int(sys.argv[4])) if len(sys.argv) > 4 else (FIRST, LAST)
    CD = OUT.rstrip('/') + '_cuts'; os.makedirs(CD, exist_ok=True)
    for name, box, *_ in LIFTS:                       # the cut-outs the 3D cards use (export px, lossless)
        S[35 if name == 'Post' else 18].crop(box).save(f'{CD}/{name}.png')
    json.dump({'lifts': LIFTS}, open(f'{CD}/lifts.json', 'w'))
    for f in range(a, b + 1):
        im = frame(f)
        if OUTW != W: im = im.resize((OUTW, round(H * OUTW / W)), Image.LANCZOS)
        im.save(f'{OUT}/ui_{f:04d}.png', compress_level=1)
    print('ui frames', a, b)
