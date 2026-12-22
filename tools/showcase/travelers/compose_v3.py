"""Video 02 composite, "From inspiration to discovery" (25 fps, 500 frames = 20 s). SCALE=1: 800x540 animatic;
SCALE=2: 1600x1080 final over the Cycles render (anim_v3.py with FINAL=1).
Layers on one timeline: E environment (procedural near-black studio / Pexels Miami Beach aerial), B the anim_v3
phone render (transparent), F typography, G compositing (push-through wipe, light match, vignette, grain).
Usage: python compose_v3.py <render_dir> <footage_mp4> <out.mp4 | dir/for/pngs> [first last]
Transitions: 252-278 camera push-through into the Miami map, the map opens into aerial Miami (environment match);
410 cut back to the studio hidden by the phone's edge-on whip (device-rotation transition)."""
import os, sys, io, math, random, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops, ImageEnhance

R, FOOT, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
A0, A1 = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (1, 500)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../../..'
FFMPEG = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); FONT = os.path.expanduser('~/Projects/.weblis-prod/fonts/Outfit.ttf')
K = int(os.environ.get('SCALE', '1'))                 # 1: 800x540 animatic, 2: 1600x1080 final
W, H, FPS = 800 * K, 540 * K, 25
ORANGE = (238, 150, 28)

def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): return 1 - (1 - cl(t)) ** 3
def expo(t): t = cl(t); return 1 if t >= 1 else 1 - 2 ** (-10 * t)
def inout(t): t = cl(t); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2
def font(size, weight=300):
    f = ImageFont.truetype(FONT, size)
    try: f.set_variation_by_axes([weight])
    except Exception: pass
    return f

# ---------- E: studio ----------
def glow(cx, cy, rx, ry, color, a):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=int(255 * a))
    m = m.filter(ImageFilter.GaussianBlur(rx * .55)); return Image.composite(Image.new('RGB', (W, H), color), Image.new('RGB', (W, H)), m)
BASE = Image.new('RGB', (W, H), (9, 9, 11))
TOP = glow(W * .62, -60 * K, 420 * K, 260 * K, (40, 40, 46), 1)                       # overhead softbox spill
def studio(f):
    side = -1 if (230 <= f < 252 or 360 <= f < 410) else 1                 # the warm glow follows the phone's side
    cx = W * (.5 + .16 * side); a = .55 + .1 * math.sin(f / 40)
    im = ImageChops.add(BASE, TOP); im = ImageChops.add(im, glow(cx, H * .62, 230 * K, 200 * K, (70, 30, 8), a))
    return im

# ---------- E: Miami Beach aerial (Pexels 34587813, Gene Telepov, Pexels License, 2560x1440 source) ----------
FH = 810 if K == 1 else 1440; FW = round(FH * W / H)               # footage crop at this scale (source 2560x1440)
FD = R + '/../foot' + ('' if K == 1 else str(K))
if not os.path.isdir(FD) or len(os.listdir(FD)) < 180:
    os.makedirs(FD, exist_ok=True)
    subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', FOOT, '-frames:v', '200', '-vf',
                    f'fps=25,scale={round(FH * 16 / 9)}:{FH}:flags=lanczos,crop={FW}:{FH}', '-q:v', '2', f'{FD}/%04d.jpg'], check=True)
FF = sorted(os.listdir(FD))
def miami(f, z):
    i = cl(f - 262, 0, len(FF) - 1); im = Image.open(f'{FD}/{FF[int(i)]}').convert('RGB')
    w, h = FW / z, FH / z; c = im.crop(((FW - w) / 2, (FH - h) / 2, (FW + w) / 2, (FH + h) / 2)).resize((W, H), Image.LANCZOS)
    c = ImageEnhance.Brightness(ImageEnhance.Color(c).enhance(1.05)).enhance(.80)
    return c

# ---------- B: the phone ----------
def render(f):
    p = f'{R}/r_{f:04d}.png'
    return Image.open(p).convert('RGBA') if os.path.exists(p) else Image.new('RGBA', (W, H))
def tint(im, k):
    """Light match: cooler, a touch darker over the dusk footage (k 0..1)."""
    if k <= 0: return im
    r, g, b, a = im.split()
    r = r.point(lambda v: int(v * (1 - .07 * k))); g = g.point(lambda v: int(v * (1 - .04 * k))); b = b.point(lambda v: int(min(255, v * (1 + .02 * k))))
    return Image.merge('RGBA', (r, g, b, a))

# ---------- F: type ----------
LINES = [  # (in, out, x, y, size, weight, text, color, align)
    (10, 70, 56, 214, 12, 500, 'T R A V E L E R S', ORANGE, 'l'),
    (14, 70, 56, 236, 30, 300, 'Discover somewhere new.', (245, 243, 240), 'l'),
    (86, 124, 44, 236, 22, 300, 'Through the people', (245, 243, 240), 'l'),
    (90, 124, 44, 264, 22, 300, 'who explore it.', (245, 243, 240), 'l'),
    (150, 186, 40, 236, 22, 300, 'Follow their stories.', (245, 243, 240), 'l'),
    (214, 248, 470, 236, 28, 300, 'Search a city.', (245, 243, 240), 'l'),
    (298, 334, 64, 236, 30, 300, 'Its places,', (245, 243, 240), 'l'),
    (302, 334, 64, 272, 30, 300, 'right on the map.', (245, 243, 240), 'l'),
    (368, 404, 470, 236, 28, 300, 'Open a place.', (245, 243, 240), 'l'),
    (372, 404, 470, 270, 18, 300, 'See what travelers shared there.', (205, 200, 195), 'l'),
    (456, 999, 66, 336, 15, 300, 'Discover the world through the people who explore it.', (200, 196, 190), 'l'),
]
def text_layer(f):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for a, b, x, y, size, wt, txt, col, _ in LINES:
        x, y, size = x * K, y * K, size * K
        if not (a <= f <= b + 12): continue
        fn = font(size, wt); words = txt.split(' ') if not txt.startswith('T R') else [txt]; cx = x
        for i, wd in enumerate(words):
            t_in = ease(seg(f, a + i * 2, a + i * 2 + 14)); t_out = inout(seg(f, b - 2 + i, b + 10 + i))
            dy = (1 - t_in) * size * .9 - t_out * size * .6; al = t_in * (1 - t_out)
            ww = fn.getlength(wd + ' ')
            if al > 0:
                tl = Image.new('RGBA', (int(ww) + 4, int(size * 1.6)), (0, 0, 0, 0))
                ImageDraw.Draw(tl).text((0, int(size * .2 + dy)), wd, font=fn, fill=(*col, int(255 * al)))
                lay.alpha_composite(tl, (int(cx), int(y - size * .2)))      # clipped to its line box: a mask reveal
            cx += ww
    return lay

import resvg_py
SVG = ROOT + '/assets/showcase/travelers/c/logo-proposal.svg'
_LG = {}
def logo(width):
    width = int(width)
    if width not in _LG: _LG[width] = Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_path=SVG, width=width)))).convert('RGBA')
    return _LG[width]

# ---------- G ----------
VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(170 * (v / 255) ** 2.0))
random.seed(3); GRAIN = [Image.effect_noise((W, H), 5 if K == 1 else 4).convert('L') for _ in range(4)]

def frame(f):
    rnd = render(f)
    if 273 <= f < 289: rnd = Image.new('RGBA', (W, H))                        # the phone is off-frame, re-entering
    in_miami = 262 <= f < 410
    if in_miami:
        z = 1.45 - .45 * inout(seg(f, 262, 304))                               # keeps travelling into the city
        bg = miami(f, z)
        if f < 279:                                                            # push-through: the map opens into the city
            st = studio(f).convert('RGBA'); st.alpha_composite(rnd)            # the render here is the screen, full frame
            t = inout(seg(f, 264, 278)); m = Image.new('L', (W, H), 0); r = (t ** 1.2) * 560 * K
            ImageDraw.Draw(m).ellipse((W * .5 - r, H * .5 - r, W * .5 + r, H * .5 + r), fill=255)
            m = m.filter(ImageFilter.GaussianBlur((40 * (1 - t) + 2) * K))
            mix = Image.composite(bg, st.convert('RGB'), m)
            out = Image.blend(st.convert('RGB'), mix, cl(t * 1.6))
            rnd = None
        else:
            out = bg
    else:
        out = studio(f)
    out = out.convert('RGBA')
    if rnd is not None:
        if in_miami: rnd = tint(rnd, seg(f, 289, 300))
        # soft contact shadow under the phone (a blurred, offset copy of its alpha)
        sh = rnd.getchannel('A').filter(ImageFilter.GaussianBlur(14 * K)).point(lambda v: int(v * .55))
        out.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 0),) * 3 + (sh,)), (8 * K, 14 * K))
        out.alpha_composite(rnd)
    out.alpha_composite(text_layer(f))
    if f >= 436:                                                               # end card: the wordmark
        t = ease(seg(f, 436, 456)); lg = logo(250 * K); lg2 = lg.copy(); lg2.putalpha(lg.getchannel('A').point(lambda v: int(v * t)))
        out.alpha_composite(lg2, (64 * K, int((210 + 14 * (1 - t)) * K)))
    rgb = out.convert('RGB')
    rgb = Image.composite(Image.new('RGB', (W, H)), rgb, VIGN)
    g = GRAIN[f % 4]; rgb = ImageChops.add(rgb, Image.merge("RGB", (g, g, g)), 1, -128)   # zero-mean grain
    if f <= 6: rgb = Image.blend(Image.new('RGB', (W, H)), rgb, f / 6)
    if f >= 494: rgb = Image.blend(rgb, Image.new('RGB', (W, H)), (f - 494) / 6 * .0)
    return rgb

if __name__ == '__main__':
    if OUT.endswith('.mp4'):
        p = subprocess.Popen([FFMPEG, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                              '-c:v', 'libx264', '-preset', 'slow', '-crf', '16' if K == 1 else '14', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', OUT], stdin=subprocess.PIPE)
        for f in range(A0, A1 + 1): p.stdin.write(frame(f).tobytes())
        p.stdin.close(); p.wait(); print('wrote', OUT, p.returncode)
    else:
        os.makedirs(OUT, exist_ok=True)
        for f in range(A0, A1 + 1): frame(f).save(f'{OUT}/c_{f:04d}.png')
        print('frames', A0, A1)
