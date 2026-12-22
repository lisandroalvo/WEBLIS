"""Video 04 composite, "Share a moment" (25 fps, 550 frames = 22.0 s). SCALE=1: 800x540 animatic; SCALE=2: 1600x1080.
Layers on one timeline: E environment (cool studio lit by the screen's own colours; topographic contour lines while
the location is chosen; Nahuel Huapi aerial footage for the payoff), B the anim_v4 phone render (transparent),
F restrained typography, G compositing (post-to-landscape dissolve, light match, vignette, grain).
Footage: Pexels 13705250, "Drone Video of the Nahuel Huapi Lake and the Andes Mountains", Agustin Devani,
Pexels License (commercial use and modification allowed), 2560x1440 source. App 29's map places the post at
Nahuel Huapi, Patagonia, so this is the same region the post is pinned to.
Usage: python compose_v4.py <render_dir> <footage_mp4> <out.mp4 | dir/for/pngs> [first last]"""
import os, sys, io, math, random, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops, ImageEnhance

R, FOOT, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
A0, A1 = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (1, 550)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../../..'
FFMPEG = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); FONT = os.path.expanduser('~/Projects/.weblis-prod/fonts/Outfit.ttf')
K = int(os.environ.get('SCALE', '1'))
W, H, FPS = 800 * K, 540 * K, 25
WHITE, SAND = (242, 241, 238), (206, 186, 140)
UI = os.environ.get('UI_DIR', R + '/../ui')

def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): return 1 - (1 - cl(t)) ** 3
def inout(t): t = cl(t); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2
def font(size, weight=300):
    f = ImageFont.truetype(FONT, size)
    try: f.set_variation_by_axes([weight])
    except Exception: pass
    return f

# ---------- E: studio, lit by the screen ----------
def glow(cx, cy, rx, ry, color, a):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=int(255 * a))
    m = m.filter(ImageFilter.GaussianBlur(rx * .55)); return Image.composite(Image.new('RGB', (W, H), color), Image.new('RGB', (W, H)), m)
BASE = Image.new('RGB', (W, H), (10, 12, 15))
TOP = glow(W * .5, -60 * K, 470 * K, 250 * K, (30, 35, 42), 1)
SIDES = [(1, 108, .62), (108, 206, .36), (206, 290, .50), (290, 404, .62), (404, 476, .36), (476, 505, .50), (505, 999, .64)]
def side_x(f):
    for a, b, x in SIDES:
        if a <= f < b: return x
    return .5
_SPILL = {}
def spill(f):
    """The screen's average colour, muted: the studio takes on the content (grass, sky, map) as the story goes."""
    i = cl(f, 1, 550); p = f'{UI}/ui_{int(i):04d}.png'
    if i not in _SPILL:
        c = Image.open(p).convert('RGB').resize((1, 1), Image.BOX).getpixel((0, 0)) if os.path.exists(p) else (60, 60, 60)
        g = sum(c) / 3; c = tuple(int((g + (v - g) * 1.4) * .26) for v in c); _SPILL[i] = c
    return _SPILL[i]
def studio(f):
    sx = side_x(f); c = spill(f)
    # a smoothed side position so the glow glides between shots
    xs = sum(side_x(f + d) for d in range(-6, 7)) / 13
    im = ImageChops.add(BASE, TOP); return ImageChops.add(im, glow(W * xs, H * .58, 260 * K, 220 * K, c, .9))

# ---------- E: topographic contours (procedural; on while the location is chosen) ----------
rng = np.random.default_rng(7)
_h, _w = H + 120 * K, W + 240 * K
_y, _x = np.mgrid[0:_h, 0:_w].astype(np.float32) / (W)
_v = np.zeros((_h, _w), np.float32)
for i in range(7):                                                   # smooth terrain-like field, in float (no banding)
    fq = 1.2 + i * .55; ang = rng.uniform(0, np.pi); amp = 1 / (1 + i * .6)
    _v += amp * np.sin(2 * np.pi * fq * (_x * np.cos(ang) + _y * np.sin(ang)) + rng.uniform(0, 6.3))
_lv = (_v - _v.min()) / np.ptp(_v) * 14                               # 14 contour intervals
_gy, _gx = np.gradient(_lv); _g = np.hypot(_gx, _gy) + 1e-6
_fr = _lv - np.floor(_lv); _d = np.minimum(_fr, 1 - _fr) / _g        # distance to the nearest isoline, in px
_line = np.clip(1.1 * K - _d, 0, 1)                                   # ~1 px lines at any slope
_major = (np.round(_lv).astype(int) % 4 == 0)                         # every 4th line is an index contour
CONT = Image.fromarray((np.where(_major, 1.0, .55) * _line * 255).astype('uint8'))
def contours(f):
    a = .34 * ease(seg(f, 294, 318)) * (1 - inout(seg(f, 400, 418)))
    if a <= 0: return None
    dx = int((f - 294) * .45 * K); m = CONT.crop((dx, 30 * K, dx + W, 30 * K + H)).point(lambda v: int(v * a))
    return Image.merge('RGBA', (Image.new('L', (W, H), 128), Image.new('L', (W, H), 176), Image.new('L', (W, H), 182), m))

# ---------- E: Nahuel Huapi footage ----------
FH = 810 if K == 1 else 1440; FW = round(FH * W / H)
FD = R + '/../foot' + ('' if K == 1 else str(K))
if not os.path.isdir(FD) or len(os.listdir(FD)) < 70:
    os.makedirs(FD, exist_ok=True)
    subprocess.run([FFMPEG, '-v', 'error', '-y', '-ss', '1.0', '-i', FOOT, '-frames:v', '70', '-vf',
                    f'fps=25,scale={round(FH * 16 / 9)}:{FH}:flags=lanczos,crop={FW}:{FH}', '-q:v', '2', f'{FD}/%04d.jpg'], check=True)
FF = sorted(os.listdir(FD))
def landscape(f, z):
    i = cl(f - 490, 0, len(FF) - 1); im = Image.open(f'{FD}/{FF[int(i)]}').convert('RGB')
    w, h = FW / z, FH / z; c = im.crop(((FW - w) / 2, (FH - h) * .35, (FW + w) / 2, (FH - h) * .35 + h)).resize((W, H), Image.LANCZOS)
    return ImageEnhance.Brightness(ImageEnhance.Color(c).enhance(1.04)).enhance(.84)
LEFT = Image.linear_gradient('L').rotate(90, expand=True).resize((W, H)).point(lambda v: int(150 * (v / 255) ** 1.6))  # dark on the left, for the type

# ---------- B ----------
def render(f):
    p = f'{R}/r_{f:04d}.png'
    return Image.open(p).convert('RGBA') if os.path.exists(p) else Image.new('RGBA', (W, H))
def tint(im, k):
    if k <= 0: return im
    r, g, b, a = im.split()
    r = r.point(lambda v: int(v * (1 - .05 * k))); b = b.point(lambda v: int(min(255, v * (1 + .03 * k))))
    return Image.merge('RGBA', (r, g, b, a))

# ---------- F: type ----------
LINES = [  # (in, out, x, y, size, weight, text, colour)
    (10, 58, 64, 222, 12, 500, 'T R A V E L E R S', SAND),
    (14, 58, 64, 244, 30, 300, 'Share a moment.', WHITE),
    (134, 190, 470, 236, 28, 300, 'Pick the shot.', WHITE),
    (238, 276, 604, 236, 26, 300, 'Tell the', WHITE),
    (241, 276, 604, 268, 26, 300, 'story.', WHITE),
    (306, 348, 64, 236, 30, 300, 'Pin it', WHITE),
    (309, 348, 64, 272, 30, 300, 'to the place.', WHITE),
    (370, 404, 64, 222, 12, 500, 'P A T A G O N I A ,   A R G E N T I N A', SAND),
    (374, 404, 64, 244, 30, 300, 'Confirm the spot.', WHITE),
    (446, 476, 500, 236, 28, 300, 'Shared with', WHITE),
    (449, 476, 500, 270, 28, 300, 'the community.', WHITE),
    (516, 999, 66, 334, 19, 300, 'Some places deserve to be shared.', (226, 224, 220)),
]
def text_layer(f):
    lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    for a, b, x, y, size, wt, txt, col in LINES:
        if not (a <= f <= b + 12): continue
        x, y, size = x * K, y * K, size * K
        fn = font(size, wt); spaced = txt[1:2] == ' '; words = [txt] if spaced else txt.split(' '); cx = x
        for i, wd in enumerate(words):
            t_in = ease(seg(f, a + i * 2, a + i * 2 + 14)); t_out = inout(seg(f, b - 2 + i, b + 10 + i))
            dy = (1 - t_in) * size * .9 - t_out * size * .6; al = t_in * (1 - t_out)
            ww = fn.getlength(wd + ' ')
            if al > 0:
                tl = Image.new('RGBA', (int(ww) + 4, int(size * 1.6)), (0, 0, 0, 0))
                ImageDraw.Draw(tl).text((0, int(size * .2 + dy)), wd, font=fn, fill=(*col, int(255 * al)))
                lay.alpha_composite(tl, (int(cx), int(y - size * .2)))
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
VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(165 * (v / 255) ** 2.0))
random.seed(3); GRAIN = [Image.effect_noise((W, H), 5 if K == 1 else 4).convert('L') for _ in range(4)]

def frame(f):
    rnd = render(f)
    if f < 492:
        out = studio(f).convert('RGBA'); c = contours(f)
        if c is not None: out.alpha_composite(c)
    else:
        z = 1.28 - .28 * inout(seg(f, 492, 550))                          # the landscape keeps opening up
        land = landscape(f, z)
        if f < 510:                                                          # the post becomes the place
            st = studio(f).convert('RGBA'); st.alpha_composite(rnd); t = inout(seg(f, 492, 508))
            m = Image.radial_gradient('L').resize((W, H)).point(lambda v: 255 if v / 255 < t * 1.5 - .25 else 0).filter(ImageFilter.GaussianBlur(60 * K))
            out = Image.composite(land, st.convert('RGB'), m)                # opens from the centre outwards
            out = Image.blend(st.convert('RGB'), out, cl(t * 1.4)).convert('RGBA'); rnd = None
        else:
            out = Image.composite(Image.new('RGB', (W, H)), land, LEFT).convert('RGBA')
    if rnd is not None:
        if f >= 505: rnd = tint(rnd, 1)
        sh = rnd.getchannel('A').filter(ImageFilter.GaussianBlur(14 * K)).point(lambda v: int(v * .5))
        out.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 0),) * 3 + (sh,)), (8 * K, 14 * K))
        out.alpha_composite(rnd)
    out.alpha_composite(text_layer(f))
    if f >= 510:
        t = ease(seg(f, 510, 530)); lg = logo(250 * K); lg2 = lg.copy(); lg2.putalpha(lg.getchannel('A').point(lambda v: int(v * t)))
        out.alpha_composite(lg2, (64 * K, int((212 + 14 * (1 - t)) * K)))
    rgb = out.convert('RGB')
    rgb = Image.composite(Image.new('RGB', (W, H)), rgb, VIGN)
    g = GRAIN[f % 4]; rgb = ImageChops.add(rgb, Image.merge('RGB', (g, g, g)), 1, -128)
    if f <= 6: rgb = Image.blend(Image.new('RGB', (W, H)), rgb, f / 6)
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
