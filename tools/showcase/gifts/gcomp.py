"""Shared compositing for the Gifts for Good films: per-word type, licensed footage, the kraft-paper wipe and the
warm grade. The paper wipe is this project's signature transition: a sheet of kraft paper is drawn across the frame
like wrapping being pulled over a box, the next shot revealed behind its trailing edge (slight angle, fold highlight,
soft contact shadow on both shots). SCALE (K) = 1 for 800x540 previews, 2 for the 1600x1080 finals."""
import os, json, random, subprocess
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageChops

K = int(os.environ.get('SCALE', '1')); W, H, FPS = 800 * K, 540 * K, 25
FFMPEG = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg')
def cl(v, a=0., b=1.): return max(a, min(b, v))
def seg(f, a, b): return cl((f - a) / (b - a))
def ease(t): return 1 - (1 - cl(t)) ** 3
def inout(t): t = cl(t); return 4 * t ** 3 if t < .5 else 1 - (-2 * t + 2) ** 3 / 2

class Type:
    """Words set softly in place: rise a few px while fading in, settle; leave by fading with a small drift up."""
    def __init__(self, *dirs):
        self.ix, self.cache = {}, {}
        for d in dirs:
            for k, v in json.load(open(os.path.join(d, 'index.json'))).items(): self.ix[k] = (d, v)
    def word(self, d, fn):
        if (d, fn) not in self.cache:
            im = Image.open(os.path.join(d, fn)).convert('RGBA')
            if K != 2: im = im.resize((max(1, round(im.width * K / 2)), max(1, round(im.height * K / 2))), Image.LANCZOS)
            self.cache[(d, fn)] = im
        return self.cache[(d, fn)]
    def width(self, lid):
        d, ws = self.ix[lid]; return (ws[-1]['x'] + ws[-1]['w']) / 2
    def layer(self, f, lines):
        lay = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        for a, b, lid, x, y, *opt in lines:
            if not (a <= f <= b + 20): continue
            align = opt[0] if opt else 'l'
            d, ws = self.ix[lid]; x0 = x - self.width(lid) if align == 'r' else x
            for i, w in enumerate(ws):
                t_in = ease(seg(f, a + i * 4, a + i * 4 + 22)); t_out = inout(seg(f, b + i * 2, b + 16 + i * 2))
                al = t_in * (1 - t_out)
                if al <= 0: continue
                im = self.word(d, w['file']); dy = (1 - t_in) * 10 * K - t_out * 8 * K
                if al < 1: im = im.copy(); im.putalpha(im.getchannel('A').point(lambda v: int(v * al)))
                lay.alpha_composite(im, (int(x0 * K + w['x'] * K / 2), int(y * K + dy)))
        return lay

class Footage:
    def __init__(self, root): self.root = root; self.n = {}
    def get(self, name, i, z=1.0, cx=.5, cy=.5, grade=None):
        d = os.path.join(self.root, name)
        if name not in self.n: self.n[name] = len(os.listdir(d))
        i = max(1, min(self.n[name], i))
        im = Image.open(f'{d}/f_{i:04d}.jpg').convert('RGB'); sw, sh = im.size
        ch = sh * .9 / z; cw = ch * W / H; x0 = (sw - cw) * cx; y0 = (sh - ch) * cy
        im = im.resize((W, H), Image.LANCZOS, box=(x0, y0, x0 + cw, y0 + ch))
        return grade(im) if grade else im

# ---- kraft paper sheet (generated once per size): fibres, mottling and a folded leading edge
def _kraft():
    rng = np.random.default_rng(7); w, h = int(W * 1.3), H
    base = np.array([150, 108, 68], float)
    mott = Image.effect_noise((w // 8, h // 8), 40).resize((w, h), Image.BICUBIC); mott = np.array(mott, float) / 255 - .5
    fib = Image.effect_noise((w, h // 3), 90).resize((w, h), Image.BICUBIC).filter(ImageFilter.GaussianBlur(.6 * K))
    fib = np.array(fib, float) / 255 - .5
    img = base[None, None, :] * (1 + .10 * mott[..., None] + .07 * fib[..., None])
    return Image.fromarray(np.clip(img, 0, 255).astype('uint8'))
_P = {}
def paper_wipe(a, b, t, angle=7):
    """Transition from image a to image b, t in 0..1: the sheet enters from the left covering a, its trailing edge
    reveals b. Returns RGB."""
    if 'k' not in _P: _P['k'] = _kraft()
    t = inout(t); pw = int(W * 1.15); skew = H * np.tan(np.radians(angle))
    lead = -skew + (W + pw + 2 * skew) * t          # x of the leading edge at the top of the frame
    trail = lead - pw
    def edge_mask(x_top):                             # 255 left of a slanted line through (x_top, 0)
        m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).polygon([(-W, 0), (x_top, 0), (x_top + skew, H), (-W, H)], fill=255); return m
    left_of_lead, left_of_trail = edge_mask(lead), edge_mask(trail)
    sheet = ImageChops.subtract(left_of_lead, left_of_trail)
    out = Image.composite(b, a, left_of_trail)
    # contact shadows: on a just ahead of the leading edge, on b just behind the trailing edge
    sh = Image.new('L', (W, H), 0); d = ImageDraw.Draw(sh); g = 26 * K
    d.polygon([(lead, 0), (lead + g, 0), (lead + g + skew, H), (lead + skew, H)], fill=110)
    d.polygon([(trail - g * .6, 0), (trail, 0), (trail + skew, H), (trail - g * .6 + skew, H)], fill=90)
    sh = sh.filter(ImageFilter.GaussianBlur(10 * K))
    out = Image.composite(Image.new('RGB', (W, H), (40, 26, 14)), out, sh)
    k = _P['k'].crop((int(W * .15 * (1 - t)), 0, int(W * .15 * (1 - t)) + W, H))
    # fold highlight along the leading edge, a darker roll along the trailing edge
    hl = Image.new('L', (W, H), 0); d = ImageDraw.Draw(hl)
    d.polygon([(lead - 18 * K, 0), (lead, 0), (lead + skew, H), (lead - 18 * K + skew, H)], fill=70)
    hl = hl.filter(ImageFilter.GaussianBlur(5 * K)); k = Image.composite(Image.new('RGB', (W, H), (214, 178, 132)), k, hl)
    dk = Image.new('L', (W, H), 0); d = ImageDraw.Draw(dk)
    d.polygon([(trail, 0), (trail + 22 * K, 0), (trail + 22 * K + skew, H), (trail + skew, H)], fill=80)
    dk = dk.filter(ImageFilter.GaussianBlur(7 * K)); k = Image.composite(Image.new('RGB', (W, H), (92, 62, 36)), k, dk)
    return Image.composite(k, out, sheet)

def linen_tone(im, amt=.55):
    """Tone a clip shot on cool grey towards the films' linen so cuts stay warm."""
    g = im.convert('L'); t = Image.merge('RGB', (g.point(lambda v: min(255, int(v * 1.06 + 8))), g.point(lambda v: int(v * .98 + 4)), g.point(lambda v: int(v * .86))))
    return Image.blend(im, t, amt)

VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(60 * (v / 255) ** 2.4))
random.seed(3); GRAIN = [Image.effect_noise((W, H), 2.4).convert('L') for _ in range(4)]
def grade(rgb, f, warm=1.0):
    """Late-afternoon grade: lift the shadows warm, a soft vignette to umber, fine grain."""
    r, g, b = rgb.split()
    r = r.point(lambda v: min(255, int(v * (1 + .025 * warm) + 3 * warm))); b = b.point(lambda v: int(v * (1 - .04 * warm)))
    rgb = Image.merge('RGB', (r, g, b))
    rgb = Image.composite(Image.new('RGB', (W, H), (46, 30, 18)), rgb, VIGN)
    gr = GRAIN[f % 4]; return ImageChops.add(rgb, Image.merge('RGB', (gr, gr, gr)), 1, -128)

def shade(img, amount, side='top', col=(24, 16, 10)):
    """A soft gradient darkening behind white type (or lightening behind dark type with col=light)."""
    gmask = Image.linear_gradient('L').resize((W, H))
    if side == 'top': gmask = gmask.point(lambda v: int(255 * (1 - v / 255) ** 2))
    elif side == 'bottom': gmask = gmask.point(lambda v: int(255 * (v / 255) ** 2))
    elif side == 'left': gmask = gmask.rotate(90, expand=False).resize((W, H)).point(lambda v: int(255 * (v / 255) ** 2))
    elif side == 'right': gmask = gmask.rotate(-90, expand=False).resize((W, H)).point(lambda v: int(255 * (v / 255) ** 2))
    return Image.composite(Image.new('RGB', (W, H), col), img, gmask.point(lambda v: int(v * amount)))

def chip(word_png, line_png, pad=26):
    """End card: the GIFTforward wordmark (owner's sidebar, 2x) above the line, on a cream story card."""
    wm = Image.open(word_png).convert('RGBA'); tw = int(190 * K); wm = wm.resize((tw, round(wm.height * tw / wm.width)), Image.LANCZOS)
    ln = line_png; p = int(pad * K)
    cw = max(wm.width, ln.width) + p * 2; ch = wm.height + ln.height + p * 2 + int(14 * K)
    card = Image.new('RGBA', (cw + int(30 * K), ch + int(30 * K)), (0, 0, 0, 0))
    sh = Image.new('L', card.size, 0); ImageDraw.Draw(sh).rounded_rectangle((int(14 * K), int(18 * K), int(14 * K) + cw, int(18 * K) + ch), radius=int(6 * K), fill=90)
    card.putalpha(sh.filter(ImageFilter.GaussianBlur(8 * K)))
    body = Image.new('RGBA', (cw, ch), (247, 241, 231, 255)); m = Image.new('L', (cw, ch), 0)
    ImageDraw.Draw(m).rounded_rectangle((0, 0, cw - 1, ch - 1), radius=int(6 * K), fill=255); body.putalpha(m)
    body.alpha_composite(wm, (p, p)); body.alpha_composite(ln, (p, p + wm.height + int(14 * K)))
    card.alpha_composite(body, (int(15 * K), int(15 * K))); return card

def write(frames, out, a0, a1):
    if out.endswith('.mp4'):
        p = subprocess.Popen([FFMPEG, '-v', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{W}x{H}', '-r', str(FPS), '-i', '-',
                              '-c:v', 'libx264', '-preset', 'slow', '-crf', '16' if K == 1 else '14', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out],
                             stdin=subprocess.PIPE)
        for f in range(a0, a1 + 1): p.stdin.write(frames(f).tobytes())
        p.stdin.close(); p.wait(); print('wrote', out, p.returncode)
    else:
        os.makedirs(out, exist_ok=True)
        for f in range(a0, a1 + 1): frames(f).save(f'{out}/c_{f:04d}.png')
        print('frames', a0, a1)
