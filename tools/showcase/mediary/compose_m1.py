"""Mediary Film 01 compositor: type, wordmark and a light daylight grade over the Blender frames (which already
contain the set). Usage:  python -I compose_m1.py <render_dir> <out.mp4|out_dir> [first last]
SCALE=2 for the 1600x1080 final. Type: Inter (SIL OFL, the copy bundled with Blender), Light for lines, Medium for
the eyebrow; colours from the Mediary palette (#095D7E blue, #14967F green). Fades in from white, not black."""
import os, sys, io, random, subprocess
from PIL import Image, ImageDraw, ImageFont, ImageChops, ImageFilter
import resvg_py

R, OUT = sys.argv[1], sys.argv[2]
A0 = int(sys.argv[3]) if len(sys.argv) > 3 else 1
A1 = int(sys.argv[4]) if len(sys.argv) > 4 else 520
K = int(os.environ.get('SCALE', '1')); W, H, FPS = 800 * K, 540 * K, 25
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', '..'))
FFMPEG = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); FD = os.path.expanduser('~/Projects/.weblis-prod/fonts/')
BLUE, GREEN, INK = (9, 93, 126), (20, 150, 127), (16, 52, 68)

def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): return 1 - (1 - cl(t)) ** 3
def inout(t): t = cl(t); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2
_F = {}
def font(size, weight):
    k = (int(size), weight)
    if k not in _F: _F[k] = ImageFont.truetype(FD + ('Inter-Medium.ttf' if weight >= 500 else 'Inter-Light.ttf'), int(size))
    return _F[k]

LINES = [  # (in, out, x, y, size, weight, text, colour) in 800x540 units; calm: slow rise, long holds
    (12, 70, 56, 212, 11, 500, 'M E D I A R Y', GREEN),
    (16, 70, 56, 232, 34, 300, 'From conversation', INK),
    (118, 188, 56, 446, 28, 300, 'Record the visit.', INK),
    (232, 290, 56, 446, 26, 300, 'The coding level, in view', INK),
    (236, 290, 56, 480, 26, 300, 'during the visit.', INK),
    (426, 452, 56, 214, 26, 300, 'A structured note,', INK),
    (429, 452, 56, 248, 26, 300, 'ready to review.', INK),
    (498, 999, 476, 158, 15, 300, 'From conversation to a', (40, 70, 84)),
    (501, 999, 476, 180, 15, 300, 'connected clinical record.', (40, 70, 84)),
]
def text_layer(f):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for a, b, x, y, size, wt, txt, col in LINES:
        if not (a <= f <= b + 16): continue
        x, y, size = x * K, y * K, size * K
        fn = font(size, wt); spaced = txt[1:2] == ' '; words = [txt] if spaced else txt.split(' '); cx = x
        for i, wd in enumerate(words):
            t_in = ease(seg(f, a + i * 3, a + i * 3 + 20)); t_out = inout(seg(f, b + i, b + 14 + i))
            dy = (1 - t_in) * size * .5; al = t_in * (1 - t_out)
            ww = fn.getlength(wd + ' ')
            if al > 0:
                tl = Image.new('RGBA', (int(ww) + 4, int(size * 1.6)), (0, 0, 0, 0))
                ImageDraw.Draw(tl).text((0, int(size * .2 + dy)), wd, font=fn, fill=(*col, int(255 * al)))
                lay.alpha_composite(tl, (int(cx), int(y - size * .2)))
            cx += ww
    return lay

SVG = ROOT + '/mediary/Templ_Logo.svg'   # the owner's wordmark (vector)
_LG = {}
def logo(width):
    width = int(width)
    if width not in _LG: _LG[width] = Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_path=SVG, width=width)))).convert('RGBA')
    return _LG[width]

# soft white plate behind type over busy screens (the note shot)
BPLATE = Image.linear_gradient('L').resize((W, H)).point(lambda v: int(232 * cl((v / 255 - .58) / .42) ** 1.3))
PLATE = Image.linear_gradient('L').rotate(90, expand=True).resize((W, H)).point(lambda v: int(235 * cl((v / 255 - .45) / .55) ** 1.6))
VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(40 * (v / 255) ** 2.4))
random.seed(5); GRAIN = [Image.effect_noise((W, H), 3).convert('L') for _ in range(4)]

def frame(f):
    rgb = Image.open(f'{R}/m_{f:04d}.png').convert('RGB')
    if rgb.size != (W, H): rgb = rgb.resize((W, H), Image.LANCZOS)
    out = rgb.convert('RGBA')
    if 226 <= f <= 298:          # soft white haze rising from the bottom, behind the coding caption
        t = ease(seg(f, 226, 240)) * (1 - inout(seg(f, 282, 298)))
        out.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 246),) * 3 + (BPLATE.point(lambda v: int(v * t)),)))
    if 418 <= f <= 474:
        t = ease(seg(f, 418, 432)) * (1 - inout(seg(f, 456, 474)))
        out.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 248),) * 3 + (PLATE.point(lambda v: int(v * t)),)))
    out.alpha_composite(text_layer(f))
    if f >= 490:
        t = ease(seg(f, 490, 510)); lg = logo(210 * K); lg2 = lg.copy(); lg2.putalpha(lg.getchannel('A').point(lambda v: int(v * t)))
        out.alpha_composite(lg2, (474 * K, int((104 + 10 * (1 - t)) * K)))
    rgb = out.convert('RGB')
    rgb = Image.composite(Image.new('RGB', (W, H), (60, 80, 92)), rgb, VIGN)
    g = GRAIN[f % 4]; rgb = ImageChops.add(rgb, Image.merge('RGB', (g, g, g)), 1, -128)
    if f <= 10: rgb = Image.blend(Image.new('RGB', (W, H), (246, 250, 252)), rgb, ease(f / 10))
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
