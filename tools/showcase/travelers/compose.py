"""Travelers film, final composite. Reads the Blender passes, the footage and the logo, draws the type,
and pipes 1600x1080 frames at 30 fps into FFmpeg.
Usage: python compose.py <work_dir> <footage_dir> <out_mp4> [first last]   (work_dir holds earth/ and phone/)
Shot list (30 fps, 480 frames = 16 s):
  1-90    logo on a warm dark studio
  91-215  the portfolio Earth, phone rises with the Travelers feed
  200-335 Florida coast at dusk, a story opens from the feed
  330-480 Miami at dusk, the map and a place page, end card"""
import os, sys, math, random, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops, ImageEnhance

WORK, FOOT, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
A0, A1 = (int(sys.argv[4]), int(sys.argv[5])) if len(sys.argv) > 5 else (1, 480)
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
        # cover 1600x1080 from 1280x720: scale to 1920x1080, crop the centre
        subprocess.run([FFMPEG, '-v', 'error', '-y', '-ss', str(start_s), '-i', f'{FOOT}/{name}', '-frames:v', str(nframes + 4),
                        '-vf', 'scale=1920:1080:flags=lanczos,crop=1600:1080', '-q:v', '2', f'{d}/%04d.jpg'], check=True)
    files = sorted(os.listdir(d))
    def get(t):  # t in seconds from clip start
        i = min(len(files) - 1, int(round(t * 29.97)))
        return Image.open(f'{d}/{files[i]}').convert('RGB')
    return get

COAST = footage('miami-coast-24550-720.mp4', 0.0, 150, 'coast')     # Florida coast at dusk
MIAMI = footage('miami-beach-24555-720.mp4', 3.0, 160, 'miami')      # palms at dusk, Miami

def grade(im, t_zoom=0.0):
    """Soft focus behind the phone, warm grade, darker on the left for the type."""
    if t_zoom:
        z = 1 + .06 * t_zoom; w, h = int(W / z), int(H / z)
        im = im.crop(((W - w) // 2, (H - h) // 2, (W + w) // 2, (H + h) // 2)).resize((W, H), Image.LANCZOS)
    im = im.filter(ImageFilter.GaussianBlur(2.2))
    im = ImageEnhance.Color(im).enhance(1.08)
    im = ImageEnhance.Brightness(im).enhance(.82)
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

LOGO = Image.open(ROOT + '/assets/showcase/travelers/logo.webp').convert('RGBA')   # 228x78, cut from App 1

def studio():
    g = Image.radial_gradient('L').resize((W * 2, H * 2)).crop((W // 2, H // 2 - 120, W // 2 + W, H // 2 - 120 + H))
    g = g.point(lambda v: 255 - v)
    return Image.composite(Image.new('RGB', (W, H), (46, 28, 10)), Image.new('RGB', (W, H), (7, 6, 5)), g.point(lambda v: int(v * .9)))
STUDIO = studio()

def logo_layer(f, scale, cx, cy, wipe=1.0, alpha=1.0):
    lg = LOGO.resize((int(LOGO.width * scale), int(LOGO.height * scale)), Image.LANCZOS)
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

def background(f):
    if f <= 90:
        return STUDIO.copy()
    if f <= 215:
        e = Image.open(f'{WORK}/earth/earth_{f:04d}.png').convert('RGB')
        bg = ImageChops.lighter(e, STARS)
        if f >= 200:   # fly into the planet: a short bright atmosphere flash, then the coast
            c = grade(COAST((f - 196) / FPS), t_zoom=1 - seg(f, 196, 240))
            fl = math.sin(math.pi * seg(f, 200, 212)) * .55
            bg = Image.blend(bg, Image.new('RGB', (W, H), (214, 228, 255)), fl)
            bg = Image.blend(bg, c, inout(seg(f, 205, 213)))
        if f < 100:
            bg = Image.blend(Image.new('RGB', (W, H)), bg, seg(f, 91, 100))
        return bg
    if f < 330:
        return grade(COAST((f - 196) / FPS), t_zoom=1 - seg(f, 196, 240))
    c = grade(MIAMI((f - 330) / FPS))
    if f < 340:
        c = Image.blend(grade(COAST((f - 196) / FPS)), c, inout(seg(f, 330, 340)))
    return c

def phone_layer(f, bg):
    p = Image.open(f'{WORK}/phone/phone_{f:04d}.png').convert('RGBA')
    if f > 200:   # soft shadow of the phone onto the scene behind it
        a = p.getchannel('A').filter(ImageFilter.GaussianBlur(28)).point(lambda v: int(v * .45))
        sh = Image.new('RGBA', (W, H), (0, 0, 0, 0)); sh.putalpha(a)
        sh = ImageChops.offset(sh, 26, 34)
        bg = Image.alpha_composite(bg, sh)
    return Image.alpha_composite(bg, p)

def frame(f):
    img = background(f).convert('RGBA')
    if f <= 90:   # logo
        wipe = ease(seg(f, 8, 40)); s = 2.0 + .08 * ease(seg(f, 0, 90))
        a = 1 - seg(f, 76, 90)
        img = Image.alpha_composite(img, logo_layer(f, s, W / 2, H / 2 - 10, wipe, a))
        img = Image.blend(Image.new('RGBA', (W, H), (0, 0, 0, 255)), img, seg(f, 0, 10))
    else:
        img = phone_layer(f, img)
    for blk in (
        text_block(f, 112, 196, [(70, 300, 'Discover the world', (246, 239, 230)), (40, 300, 'through the people who explore it.', (226, 214, 198))], y=430),
        text_block(f, 236, 324, [(66, 300, 'Follow their stories', (246, 239, 230)), (34, 300, 'Moments, shared as they happen.', (226, 214, 198))], y=440, eyebrow='Stories'),
        text_block(f, 352, 436, [(66, 300, 'Find places', (246, 239, 230)), (34, 300, "through the people who've been there.", (226, 214, 198))], y=440, eyebrow='Explore the map'),
    ):
        if blk: img = Image.alpha_composite(img, blk)
    if f >= 440:   # end card: the wordmark settles on the left
        t = ease(seg(f, 440, 462))
        img = Image.alpha_composite(img, logo_layer(f, 1.6, 150 + LOGO.width * .8, 520 - 16 * (1 - t), 1.0, t))
    img = img.convert('RGB')
    img = Image.composite(Image.new('RGB', (W, H)), img, VIGN)
    if f >= 470: img = Image.blend(img, Image.new('RGB', (W, H)), seg(f, 470, 480) * .0)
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
