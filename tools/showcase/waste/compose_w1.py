"""Waste Connections Film 01 compositor: type, logo and a dawn grade over the Blender frames. Usage:
  python -I compose_w1.py <render_dir> <type_dir> <figma_2x_dir> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final. Type is pre-rendered per word by common/type_layers.mjs from type_w1.json (Roboto,
the UI kit's typeface, Apache 2.0) at 1600 wide. The logo is the one in the owner's homepage header (MacBook Pro 14"
- 1), shown on a white chip as it sits on the site. Motion: words are set down from slightly above with weight
(no bounce), and leave by sliding sideways like a route moving on."""
import os, sys, json, random, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageChops

R, TYPE, SRC, OUT = sys.argv[1:5]
A0 = int(sys.argv[5]) if len(sys.argv) > 5 else 1
A1 = int(sys.argv[6]) if len(sys.argv) > 6 else 500
K = int(os.environ.get('SCALE', '1')); W, H, FPS = 800 * K, 540 * K, 25
FFMPEG = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg')

def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): return 1 - (1 - cl(t)) ** 3
def inout(t): t = cl(t); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2

IX = json.load(open(os.path.join(TYPE, 'index.json')))
_W = {}
def word(fn):
    if fn not in _W:
        im = Image.open(os.path.join(TYPE, fn)).convert('RGBA')
        if K != 2: im = im.resize((max(1, round(im.width * K / 2)), max(1, round(im.height * K / 2))), Image.LANCZOS)
        _W[fn] = im
    return _W[fn]

LINES = [  # (in, out, line id, x, y) in 800x540 units (top of the word box)
    (14, 72, 'eye', 54, 52), (18, 72, 't1', 50, 68), (21, 72, 't2', 50, 104),
    (124, 194, 's1', 50, 58), (127, 194, 's2', 50, 90),
    (246, 280, 'h1', 50, 456),
    (330, 392, 'c1', 50, 66), (333, 392, 'c2', 50, 98),
    (466, 999, 'e1', 52, 134),
]
def text_layer(f):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for a, b, lid, x, y in LINES:
        if not (a <= f <= b + 18): continue
        for i, w in enumerate(IX[lid]):
            t_in = ease(seg(f, a + i * 3, a + i * 3 + 16)); t_out = inout(seg(f, b + i * 2, b + 14 + i * 2))
            al = t_in * (1 - t_out)
            if al <= 0: continue
            im = word(w['file']); dy = -(1 - t_in) * 14 * K; dx = -t_out * 30 * K
            if al < 1: im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * al)))
            lay.alpha_composite(im, (int(x * K + w['x'] * K / 2 + dx), int(y * K + dy)))
    return lay

# logo chip: the header logo on white, rounded, with a soft shadow
_LG = {}
def logo_chip():
    if 'c' not in _LG:
        lg = Image.open(os.path.join(SRC, 'MacBook Pro 14_ - 1.png')).convert('RGB').crop((330, 100, 990, 280))
        tw = 188 * K; lg = lg.resize((tw, round(lg.height * tw / lg.width)), Image.LANCZOS)
        pad = 10 * K; cw, ch = lg.width + pad * 2, lg.height + pad
        chip = Image.new('RGBA', (cw + 24 * K, ch + 24 * K), (0, 0, 0, 0))
        sh = Image.new('L', chip.size, 0); ImageDraw.Draw(sh).rounded_rectangle((12 * K, 15 * K, 12 * K + cw, 15 * K + ch), radius=9 * K, fill=70)
        sh = sh.filter(ImageFilter.GaussianBlur(6 * K)); chip.putalpha(sh)
        body = Image.new('RGBA', (cw, ch), (255, 255, 255, 255)); m = Image.new('L', (cw, ch), 0)
        ImageDraw.Draw(m).rounded_rectangle((0, 0, cw - 1, ch - 1), radius=9 * K, fill=255); body.putalpha(m)
        body.paste(lg, (pad, pad // 2)); chip.alpha_composite(body, (12 * K, 12 * K)); _LG['c'] = chip
    return _LG['c']

VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(70 * (v / 255) ** 2.2))
random.seed(5); GRAIN = [Image.effect_noise((W, H), 3).convert('L') for _ in range(4)]
# a darker band behind the opening title (the sky is dark there already; this keeps it legible over the kerb)
TOPSHADE = Image.linear_gradient('L').resize((W, H)).point(lambda v: int(120 * (1 - v / 255) ** 2))

# optional licensed footage (FOOT=<foot_w.py dir>): a collection truck on a residential street under the opening title,
# and a front-loader lifting a dumpster under "Commercial service, by container." (Pexels License, see LICENSES.md)
FOOT = os.environ.get('FOOT')
def foot(name, i, z=1.0, cx=.5, cy=.5):
    d = os.path.join(FOOT, name); n = len(os.listdir(d)); i = max(1, min(n, i))
    im = Image.open(f'{d}/f_{i:04d}.jpg').convert('RGB'); sw, sh = im.size
    ch = sh * .9 / z; cw = ch * W / H; x0 = (sw - cw) * cx; y0 = (sh - ch) * cy
    return im.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + cw, y0 + ch))
def blender(f):
    rgb = Image.open(f'{R}/w_{f:04d}.png').convert('RGB')
    return rgb if rgb.size == (W, H) else rgb.resize((W, H), Image.LANCZOS)
def source(f):
    if FOOT:
        if f < 70: return foot('street', f, 1.04 + .06 * f / 90)
        if f < 90: return Image.blend(foot('street', f, 1.04 + .06 * f / 90), blender(f), inout(seg(f, 70, 90)))
        if 300 <= f < 352:
            fr = foot('front', f - 299, .92 + .05 * seg(f, 300, 352), .55, .45)
            return Image.blend(fr, blender(f), inout(seg(f, 340, 352))) if f >= 340 else fr
    return blender(f)

def frame(f):
    rgb = source(f)
    out = rgb.convert('RGBA')
    shade = 0.
    if f <= 90: shade = 1 - inout(seg(f, 70, 90))
    if 118 <= f <= 212: shade = max(shade, ease(seg(f, 118, 130)) * (1 - inout(seg(f, 196, 212))) * .8)
    if 326 <= f <= 408: shade = max(shade, ease(seg(f, 326, 338)) * (1 - inout(seg(f, 392, 408))) * .6)
    if FOOT and 300 <= f < 340: shade = max(shade, .85)
    if shade > 0:
        out.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 6), Image.new('L', (W, H), 14), Image.new('L', (W, H), 30),
                                                 TOPSHADE.point(lambda v: int(v * shade)))))
    if 240 <= f <= 300:   # a soft dark base under the mascot line
        t = ease(seg(f, 240, 252)) * (1 - inout(seg(f, 288, 300)))
        bot = TOPSHADE.transpose(Image.FLIP_TOP_BOTTOM).point(lambda v: int(v * t * .9))
        out.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 6), Image.new('L', (W, H), 14), Image.new('L', (W, H), 30), bot)))
    out.alpha_composite(text_layer(f))
    if f >= 470:
        t = ease(seg(f, 470, 490)); ch = logo_chip().copy(); ch.putalpha(ch.getchannel('A').point(lambda v: int(v * t)))
        out.alpha_composite(ch, (40 * K, int((44 - 8 * (1 - t)) * K)))
    rgb = out.convert('RGB')
    rgb = Image.composite(Image.new('RGB', (W, H), (8, 16, 32)), rgb, VIGN)
    g = GRAIN[f % 4]; rgb = ImageChops.add(rgb, Image.merge('RGB', (g, g, g)), 1, -128)
    if f <= 12: rgb = Image.blend(Image.new('RGB', (W, H), (4, 8, 18)), rgb, ease(f / 12))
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
