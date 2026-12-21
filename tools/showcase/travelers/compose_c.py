"""Travelers film, Version C composite (Version B is compose.py, unchanged). Reads the film_scene_c passes,
the Pexels footage and the traced vector logo (rendered with resvg at the size it is shown), draws the type,
and pipes 1600x1080 frames at 30 fps into FFmpeg.
Usage: python compose.py <work_dir> <footage_dir> <out_mp4> [first last]   (work_dir holds earth/ and phone/)
Shot list (30 fps, 600 frames = 20 s):
  1-90    vector logo on a near-black studio
  91-212  the portfolio Earth turns Florida towards the camera; the phone rises with the feed
  200-600 Miami Beach from the air at dusk (one continuous Pexels clip): stories, map search for Miami,
          the places as pins, a place page, end card"""
import os, sys, math, random, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops, ImageEnhance

WORK, FOOT, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
A0, A1 = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (1, 600)
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = HERE + '/../../..'
FFMPEG = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg')
FONT = os.path.expanduser('~/Projects/.weblis-prod/fonts/Outfit.ttf')
W, H, FPS = 1600, 1080, 30
ORANGE = (248, 168, 0)

def clamp(v, a=0.0, b=1.0): return max(a, min(b, v))
def seg(f, a, b): return clamp((f - a) / (b - a))
def ease(t): return 1 - (1 - clamp(t)) ** 3
def inout(t): t = clamp(t); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2

def font(size, weight=300):
    f = ImageFont.truetype(FONT, size)
    try: f.set_variation_by_axes([weight])
    except Exception: pass
    return f

# ---------- footage: decode once at native 29.97 fps, take the nearest frame for each film frame ----------
def footage(name, start_s, nframes, tag):
    d = f'{WORK}/foot_{tag}'
    if not os.path.isdir(d) or len(os.listdir(d)) < nframes:
        os.makedirs(d, exist_ok=True)
        # cover 1600x1080 from the native 2560x1440: scale to 1920x1080 (a real downscale), crop the centre
        subprocess.run([FFMPEG, '-v', 'error', '-y', '-ss', str(start_s), '-i', f'{FOOT}/{name}', '-frames:v', str(nframes + 4),
                        '-vf', 'scale=1920:1080:flags=lanczos,crop=1600:1080', '-q:v', '2', f'{d}/%04d.jpg'], check=True)
    files = sorted(os.listdir(d))
    def get(t):  # t in seconds from clip start
        i = min(len(files) - 1, int(round(t * 29.97)))
        return Image.open(f'{d}/{files[i]}').convert('RGB')
    return get

# Pexels 34587813, "Aerial sunset view of Miami Beach skyline", Gene Telepov (Pexels License), 2560x1440 download
MIAMI = footage('pexels-34587813-2560.mp4', 0.0, 410, 'miami')

def grade(im, t_zoom=0.0):
    """Soft focus behind the phone, warm grade, darker on the left for the type."""
    if t_zoom:
        z = 1 + .06 * t_zoom; w, h = int(W / z), int(H / z)
        im = im.crop(((W - w) // 2, (H - h) // 2, (W + w) // 2, (H + h) // 2)).resize((W, H), Image.LANCZOS)
    im = im.filter(ImageFilter.GaussianBlur(1.4))
    im = ImageEnhance.Color(im).enhance(1.04)
    im = ImageEnhance.Brightness(im).enhance(.78)
    return Image.composite(Image.new('RGB', (W, H), (8, 6, 4)), im, SHADE)

SHADE = Image.linear_gradient('L').rotate(90, expand=True).resize((W, H))   # 255 on the left
SHADE = SHADE.point(lambda v: int(185 * (v / 255) ** 1.6))
VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(150 * (v / 255) ** 2.2))

random.seed(7)
STARS = Image.new('RGB', (W, H)); sd = ImageDraw.Draw(STARS)
for _ in range(420):
    x, y = random.random() * W, random.random() * H * .8; r = random.choice((.6, .6, .8, 1.1)); v = random.randint(70, 210)
    sd.ellipse((x - r, y - r, x + r, y + r), fill=(v, v, int(v * .95)))
STARS = STARS.filter(ImageFilter.GaussianBlur(.4))

import io, resvg_py
SVG = ROOT + '/assets/showcase/travelers/c/logo-proposal.svg'      # traced from the 228x78 wordmark: a proposal
_LOGOS = {}
def logo_at(width):
    """The vector wordmark rasterised at exactly the width it is shown (never an upscaled bitmap)."""
    width = int(round(width))
    if width not in _LOGOS:
        _LOGOS[width] = Image.open(io.BytesIO(bytes(resvg_py.svg_to_bytes(svg_path=SVG, width=width)))).convert('RGBA')
    return _LOGOS[width]
class _L:  # the width/height the old raster had, so layouts keep their proportions
    width, height = 228, 78
LOGO = _L

def studio():
    g = Image.radial_gradient('L').resize((W * 2, H * 2)).crop((W // 2, H // 2 - 120, W // 2 + W, H // 2 - 120 + H))
    g = g.point(lambda v: 255 - v)
    return Image.composite(Image.new('RGB', (W, H), (30, 22, 14)), Image.new('RGB', (W, H), (5, 5, 5)), g.point(lambda v: int(v * .8)))
STUDIO = studio()

def logo_layer(f, scale, cx, cy, wipe=1.0, alpha=1.0):
    lg = logo_at(244 * scale * 228 / 244).copy()
    a = lg.getchannel('A')
    if wipe < 1:   # soft left-to-right reveal, following the plane's swoosh
        m = Image.new('L', lg.size, 0); edge = int(lg.width * wipe * 1.25)
        md = ImageDraw.Draw(m); md.rectangle((0, 0, max(0, edge - 40), lg.height), fill=255)
        for i in range(40): md.line((edge - 40 + i, 0, edge - 40 + i, lg.height), fill=int(255 * (1 - i / 40)))
        a = ImageChops.multiply(a, m)
    a = a.point(lambda v: int(v * alpha)); lg.putalpha(a)
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0)); layer.paste(lg, (int(cx - lg.width / 2), int(cy - lg.height / 2)), lg)
    return layer

def text_block(f, start, end, lines, x=150, y=470, eyebrow=None):
    """Kinetic type: words rise 26px and fade in, staggered 3 frames; the block fades out over 12 frames."""
    if f < start or f > end: return None
    layer = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(layer)
    out = 1 - seg(f, end - 12, end)
    yy = y; k = 0
    if eyebrow:
        t = ease(seg(f, start, start + 14)); fe = font(20, 500)
        txt = '  '.join(eyebrow.upper())
        d.text((x, yy - 14 * (1 - t)), txt, font=fe, fill=ORANGE + (int(255 * t * out),)); yy += 44
    for size, weight, txt, col in lines:
        fnt = font(size, weight); xx = x
        for word in txt.split(' '):
            t = ease(seg(f, start + 4 + k * 3, start + 22 + k * 3)); k += 1
            d.text((xx, yy + 26 * (1 - t)), word, font=fnt, fill=col + (int(255 * t * out),))
            xx += d.textlength(word + ' ', font=fnt)
        yy += int(size * 1.18)
    return layer

FL = (.3241 * W, .3412 * H)           # where Florida sits on screen at frame 196 (printed by film_scene_c.py)
def towards(im, cx, cy, z):
    """Scale about a screen point (a camera move, not a distortion: the same factor on both axes)."""
    if z <= 1.0001: return im
    w, h = W / z, H / z; x0 = cx - (cx / W) * w; y0 = cy - (cy / H) * h
    return im.crop((int(x0), int(y0), int(x0 + w), int(y0 + h))).resize((W, H), Image.LANCZOS)

def background(f):
    if f <= 90:
        return STUDIO.copy()
    if f <= 212:
        e = Image.open(f'{WORK}/earth/earth_{min(f, 215):04d}.png').convert('RGB')
        bg = ImageChops.lighter(e, STARS)
        bg = towards(bg, *FL, 1 + 1.6 * inout(seg(f, 184, 212)) ** 2)          # dive towards Florida
        if f >= 200:
            c = grade(MIAMI((f - 200) / FPS), t_zoom=1 - seg(f, 200, 250))
            fl = math.sin(math.pi * seg(f, 200, 210)) * .5
            bg = Image.blend(bg, Image.new('RGB', (W, H), (214, 228, 255)), fl)
            bg = Image.blend(bg, c, inout(seg(f, 203, 212)))
        if f < 100:
            bg = Image.blend(Image.new('RGB', (W, H)), bg, seg(f, 91, 100))
        return bg
    return grade(MIAMI((f - 200) / FPS), t_zoom=1 - seg(f, 200, 250))

def phone_layer(f, bg):
    p = Image.open(f'{WORK}/phone/phone_{f:04d}.png').convert('RGBA')
    if f > 205:   # soft shadow of the phone onto the scene behind it
        a = p.getchannel('A').filter(ImageFilter.GaussianBlur(28)).point(lambda v: int(v * .45))
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sh.putalpha(a)
        sh = ImageChops.offset(sh, 26, 34)
        bg = Image.alpha_composite(bg, sh)
    return Image.alpha_composite(bg, p)

def frame(f):
    img = background(f).convert('RGBA')
    if f <= 90:   # logo
        wipe = ease(seg(f, 8, 40)); s = 2.4 + .08 * ease(seg(f, 0, 90))
        a = 1 - seg(f, 76, 90)
        img = Image.alpha_composite(img, logo_layer(f, s, W / 2, H / 2 - 10, wipe, a))
        img = Image.blend(Image.new('RGBA', (W, H), (0, 0, 0, 255)), img, seg(f, 0, 10))
    else:
        img = phone_layer(f, img)
    for blk in (
        text_block(f, 112, 196, [(70, 300, 'Discover the world', (246, 239, 230)), (40, 300, 'through the people who explore it.', (226, 214, 198))], y=430),
        text_block(f, 240, 346, [(66, 300, 'Follow their stories', (246, 239, 230)), (34, 300, 'Moments, shared as they happen.', (226, 214, 198))], y=440, eyebrow='Stories'),
        text_block(f, 392, 500, [(66, 300, 'Search a city', (246, 239, 230)), (34, 300, 'and its places appear on the map.', (226, 214, 198))], y=440, eyebrow='Map'),
        text_block(f, 512, 566, [(66, 300, 'Open a place', (246, 239, 230)), (34, 300, 'and see what travelers shared there.', (226, 214, 198))], y=440, eyebrow='Places'),
    ):
        if blk: img = Image.alpha_composite(img, blk)
    if f >= 568:   # end card: the wordmark settles on the left
        t = ease(seg(f, 568, 588))
        img = Image.alpha_composite(img, logo_layer(f, 1.8, 150 + LOGO.width * .9, 520 - 16 * (1 - t), 1.0, t))
    img = img.convert('RGB')
    img = Image.composite(Image.new('RGB', (W, H)), img, VIGN)
    return img

if __name__ == '__main__':
    if OUT.endswith('.png'):   # single-frame preview: OUT is a pattern like /x/f_%04d.png
        for f in range(A0, A1 + 1): frame(f).save(OUT % f)
        sys.exit()
    cmd = [FFMPEG, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
           '-c:v', 'libx264', '-preset', 'slow', '-crf', '12', '-pix_fmt', 'yuv420p', '-profile:v', 'high', '-tune', 'film',
           '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-movflags', '+faststart', OUT]
    p = subprocess.Popen(cmd, stdin=subprocess.PIPE)
    for f in range(A0, A1 + 1):
        p.stdin.write(frame(f).tobytes())
    p.stdin.close(); p.wait(); print('wrote', OUT, p.returncode)
