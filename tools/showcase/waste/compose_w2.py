"""Waste Connections Film 02 compositor: licensed collection footage + the Blender phone film + type and logo.
  python -I compose_w2.py <render_dir> <footage_dir> <type_dir> <figma_2x_dir> <out.mp4|out_dir> [first last]
SCALE=2 for 1600x1080. <footage_dir> holds foot_w.py segments (city, lift, dawn). Footage: Pexels License, see
~/Projects/.weblis-prod/src/waste-connections/footage/LICENSES.md (no logos or branding in the used ranges).
  1-44    city at dusk (Richmond, VA)          title: Start service in five steps.
  36-92   top-down: the truck's arm lifts a cart at the kerb (the service itself)
  80-92   push through the footage into the 3D street: the carts roll in
  92-520  the phone runs the flow (anim_w2.py)
  516-590 sunrise over tree-lined streets; logo and the case-study line"""
import os, sys, json, random, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageChops, ImageEnhance

R, FOOT, TYPE, SRC, OUT = sys.argv[1:6]
A0 = int(sys.argv[6]) if len(sys.argv) > 6 else 1
A1 = int(sys.argv[7]) if len(sys.argv) > 7 else 590
K = int(os.environ.get('SCALE', '1')); W, H, FPS = 800 * K, 540 * K, 25
FFMPEG = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg')

def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): return 1 - (1 - cl(t)) ** 3
def inout(t): t = cl(t); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2

def foot(name, i, z=1.0, cx=.5, cy=.5, grade=None):
    d = os.path.join(FOOT, name); n = len(os.listdir(d)); i = max(1, min(n, i))
    im = Image.open(f'{d}/f_{i:04d}.jpg').convert('RGB'); sw, sh = im.size
    ch = sh * .9 / z; cw = ch * W / H
    x0 = (sw - cw) * cx; y0 = (sh - ch) * cy
    im = im.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + cw, y0 + ch))
    if grade: im = grade(im)
    return im
TILT = None
def g_city(im):
    # tilt-shift over the skyline: soft focus on the tower tops keeps their company signs unreadable
    global TILT
    if TILT is None: TILT = Image.linear_gradient('L').resize((W, H)).point(lambda v: 255 if v < 92 else max(0, int(255 - (v - 92) * 255 / 40)))
    im = Image.composite(im.filter(ImageFilter.GaussianBlur(3.2 * K)), im, TILT)
    return ImageEnhance.Contrast(ImageEnhance.Color(im).enhance(.92)).enhance(1.06)
def g_day(im): return ImageEnhance.Contrast(im).enhance(1.05)

def render(f):
    f = max(80, min(520, f)); im = Image.open(f'{R}/m_{f:04d}.png').convert('RGB')
    return im if im.size == (W, H) else im.resize((W, H), Image.LANCZOS)

IX = json.load(open(os.path.join(TYPE, 'index.json')))
_W = {}
def word(fn):
    if fn not in _W:
        im = Image.open(os.path.join(TYPE, fn)).convert('RGBA')
        if K != 2: im = im.resize((max(1, round(im.width * K / 2)), max(1, round(im.height * K / 2))), Image.LANCZOS)
        _W[fn] = im
    return _W[fn]
def line_w(lid): w = IX[lid][-1]; return (w['x'] / 2) * K + word(w['file']).width
LINES = [  # (in, out, id, x, y, align) in 800x540 units
    (8, 70, 'eye', 52, 60, 'l'), (12, 70, 't1', 48, 76, 'l'), (15, 70, 't2', 48, 116, 'l'),
    (188, 236, 's1', 752, 44, 'r'), (191, 236, 's2', 752, 74, 'r'),
    (336, 382, 'g1', 48, 446, 'l'), (339, 382, 'g2', 48, 476, 'l'),
    (404, 438, 'k1', 752, 40, 'r'), (407, 438, 'k2', 752, 70, 'r'),
    (540, 999, 'e1', 52, 470, 'l'),
]
def text_layer(f):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for a, b, lid, x, y, al_ in LINES:
        if not (a <= f <= b + 18): continue
        x0 = x * K - (line_w(lid) if al_ == 'r' else 0)
        for i, w in enumerate(IX[lid]):
            t_in = ease(seg(f, a + i * 3, a + i * 3 + 16)); t_out = inout(seg(f, b + i * 2, b + 14 + i * 2))
            al = t_in * (1 - t_out)
            if al <= 0: continue
            im = word(w['file']); dy = -(1 - t_in) * 14 * K; dx = -t_out * 30 * K
            if al < 1: im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * al)))
            lay.alpha_composite(im, (int(x0 + w['x'] * K / 2 + dx), int(y * K + dy)))
    return lay

_LG = {}
def logo_chip():
    if 'c' not in _LG:
        lg = Image.open(os.path.join(SRC, 'MacBook Pro 14_ - 1.png')).convert('RGB').crop((330, 100, 990, 280))
        tw = 188 * K; lg = lg.resize((tw, round(lg.height * tw / lg.width)), Image.LANCZOS)
        pad = 10 * K; cw, ch = lg.width + pad * 2, lg.height + pad
        chip = Image.new('RGBA', (cw + 24 * K, ch + 24 * K), (0, 0, 0, 0))
        sh = Image.new('L', chip.size, 0); ImageDraw.Draw(sh).rounded_rectangle((12 * K, 15 * K, 12 * K + cw, 15 * K + ch), radius=9 * K, fill=70)
        chip.putalpha(sh.filter(ImageFilter.GaussianBlur(6 * K)))
        body = Image.new('RGBA', (cw, ch), (255, 255, 255, 255)); m = Image.new('L', (cw, ch), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, cw - 1, ch - 1), radius=9 * K, fill=255); body.putalpha(m)
        body.paste(lg, (pad, pad // 2)); chip.alpha_composite(body, (12 * K, 12 * K)); _LG['c'] = chip
    return _LG['c']

VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(60 * (v / 255) ** 2.2))
random.seed(7); GRAIN = [Image.effect_noise((W, H), 3).convert('L') for _ in range(4)]
GRAD = Image.linear_gradient('L').resize((W, H))
TOP = GRAD.point(lambda v: int(150 * (1 - v / 255) ** 1.8)); BOT = TOP.transpose(Image.FLIP_TOP_BOTTOM)
def shade(img, mask, a, col=(6, 14, 28)):
    if a <= 0: return img
    o = img.convert('RGBA'); o.alpha_composite(Image.merge('RGBA', [Image.new('L', (W, H), c) for c in col] + [mask.point(lambda v: int(v * a))]))
    return o.convert('RGB')

def base(f):
    if f < 36: return shade(foot('city', f, 1.0 + .05 * f / 44, .5, .55, g_city), TOP, 1)
    if f < 44:                                    # city -> lift: the lift footage slides in from the right
        t = inout(seg(f, 36, 44)); a = shade(foot('city', f, 1.0 + .05 * f / 44, .5, .55, g_city), TOP, 1)
        b = shade(foot('lift', f - 35, 1.12, .5, .72, g_day), TOP, 1)
        out = a.copy(); xb = int(W * (1 - t)); out.paste(b.crop((0, 0, W - xb, H)), (xb, 0)); return out
    if f < 80: return shade(foot('lift', f - 35, 1.12 + .10 * seg(f, 44, 92), .5, .72, g_day), TOP, 1 - inout(seg(f, 64, 76)))
    if f < 92:                                    # push through: footage zooms past, 3D street resolves
        t = inout(seg(f, 80, 92)); a = foot('lift', f - 35, 1.22 + .5 * t, .5, .72, g_day)
        return Image.blend(a, render(f), t)
    if f < 516: return render(f)
    if f < 528:
        t = inout(seg(f, 516, 528)); return Image.blend(render(f), shade(foot('dawn', f - 515, 1.0, .5, .5, g_day), BOT, 1), t)
    return shade(foot('dawn', f - 515, 1 + .04 * seg(f, 516, 590), .5, .5, g_day), BOT, 1)

def frame(f):
    out = base(f).convert('RGBA')
    out.alpha_composite(text_layer(f))
    if f >= 532:
        t = ease(seg(f, 532, 550)); ch = logo_chip().copy(); ch.putalpha(ch.getchannel('A').point(lambda v: int(v * t)))
        out.alpha_composite(ch, (40 * K, int((372 - 8 * (1 - t)) * K)))
    rgb = out.convert('RGB')
    rgb = Image.composite(Image.new('RGB', (W, H), (10, 18, 30)), rgb, VIGN)
    g = GRAIN[f % 4]; rgb = ImageChops.add(rgb, Image.merge('RGB', (g, g, g)), 1, -128)
    if f <= 10: rgb = Image.blend(Image.new('RGB', (W, H), (4, 8, 16)), rgb, ease(f / 10))
    return rgb

if __name__ == '__main__':
    if OUT.endswith('.mp4'):
        p = subprocess.Popen([FFMPEG, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                              '-c:v', 'libx264', '-preset', 'slow', '-crf', '16' if K == 1 else '14', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT],
                             stdin=subprocess.PIPE)
        for f in range(A0, A1 + 1): p.stdin.write(frame(f).tobytes())
        p.stdin.close(); p.wait(); print('wrote', OUT, p.returncode)
    else:
        os.makedirs(OUT, exist_ok=True)
        for f in range(A0, A1 + 1): frame(f).save(f'{OUT}/c_{f:04d}.png')
        print('frames', A0, A1)
