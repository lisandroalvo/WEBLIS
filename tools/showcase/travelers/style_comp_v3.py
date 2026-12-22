"""Composite the Version 3 style frames (1600x1080): background, soft shadow, the Cycles render, type.
Usage: python style_comp_v3.py <style_dir with render-A/B/C.png> <miami_footage.mp4> <out_dir>"""
import sys, os, subprocess
from PIL import Image, ImageDraw, ImageFilter, ImageFont, ImageChops, ImageEnhance
SD, FOOT, OUT = sys.argv[1:4]; os.makedirs(OUT, exist_ok=True)
W, H = 1600, 1080; FONT = os.path.expanduser('~/Projects/.weblis-prod/fonts/Outfit.ttf'); FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg')
def font(s, w=300):
    f = ImageFont.truetype(FONT, s)
    try: f.set_variation_by_axes([w])
    except Exception: pass
    return f
def glow(cx, cy, rx, ry, col, a):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).ellipse((cx - rx, cy - ry, cx + rx, cy + ry), fill=int(255 * a))
    return Image.composite(Image.new('RGB', (W, H), col), Image.new('RGB', (W, H)), m.filter(ImageFilter.GaussianBlur(rx * .55)))
def studio(side, warm=(70, 30, 8)):
    im = Image.new('RGB', (W, H), (9, 9, 11)); im = ImageChops.add(im, glow(W * .62, -120, 840, 520, (40, 40, 46), 1))
    return ImageChops.add(im, glow(W * (.5 + .17 * side), H * .62, 460, 400, warm, .6))
def put(bg, rnd):
    out = bg.convert('RGBA'); sh = rnd.getchannel('A').filter(ImageFilter.GaussianBlur(28)).point(lambda v: int(v * .55))
    out.alpha_composite(Image.merge('RGBA', (Image.new('L', (W, H), 0),) * 3 + (sh,)), (16, 28)); out.alpha_composite(rnd); return out
def type_(im, x, y, eyebrow, lines, sub=None):
    d = ImageDraw.Draw(im); d.text((x, y - 38), eyebrow, font=font(22, 500), fill=(238, 150, 28))
    for i, l in enumerate(lines): d.text((x, y + i * 66), l, font=font(58), fill=(245, 243, 240))
    if sub: d.text((x, y + len(lines) * 66 + 18), sub, font=font(26), fill=(200, 196, 190))
VIGN = Image.radial_gradient('L').resize((W, H)).point(lambda v: int(170 * (v / 255) ** 2.0))
def finish(im, name):
    im = Image.composite(Image.new('RGB', (W, H)), im.convert('RGB'), VIGN); im.save(f'{OUT}/{name}', quality=92); print(name)

r = Image.open(f'{SD}/render-A.png').convert('RGBA')
a = put(studio(1), r); type_(a, 120, 470, 'T R A V E L E R S', ['Discover', 'somewhere new.'], 'Stories and posts from people on the road.')
finish(a, 'A-studio.jpg')

fr = f'{SD}/miami.jpg'
subprocess.run([FF, '-v', 'error', '-y', '-ss', '9', '-i', FOOT, '-frames:v', '1', '-vf', 'scale=1920:1080:flags=lanczos,crop=1600:1080', fr], check=True)
bg = Image.open(fr).convert('RGB').filter(ImageFilter.GaussianBlur(2.2)); bg = ImageEnhance.Brightness(ImageEnhance.Color(bg).enhance(1.05)).enhance(.72)
r = Image.open(f'{SD}/render-B.png').convert('RGBA'); r2 = r.split(); r = Image.merge('RGBA', (r2[0].point(lambda v: int(v * .94)), r2[1].point(lambda v: int(v * .96)), r2[2], r2[3]))
b = put(bg, r); type_(b, 1010, 470, 'M I A M I ,  F L', ['Its places,', 'right on the map.'], 'Open a pin to see what people shared.')
finish(b, 'B-destination.jpg')

r = Image.open(f'{SD}/render-C.png').convert('RGBA')
c = put(studio(-1, (60, 26, 8)), r); type_(c, 960, 470, 'P L A C E S', ['Open a place.'], 'Its rating, and what travelers posted there.')
finish(c, 'C-graphics.jpg')
