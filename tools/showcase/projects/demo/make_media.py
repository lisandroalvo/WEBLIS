"""Neutral test media for the demo project (no client material): python make_media.py  -> .showcase-build/demo/"""
import os, subprocess
from PIL import Image, ImageDraw, ImageFont
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..', '..'))
OUT = os.path.join(ROOT, '.showcase-build', 'demo'); os.makedirs(OUT, exist_ok=True)
FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); FONT = os.path.expanduser('~/Projects/.weblis-prod/fonts/Outfit.ttf')
def card(name, w, h, c0, c1, label):
    im = Image.linear_gradient('L').rotate(-35, expand=True).resize((w, h))
    im = Image.merge('RGB', [im.point(lambda v, a=a, b=b: int(a + (b - a) * v / 255)) for a, b in zip(c0, c1)])
    ImageDraw.Draw(im).text((80, h - 160), label, font=ImageFont.truetype(FONT, 72), fill=(255, 255, 255))
    im.save(os.path.join(OUT, name), quality=88)
card('still.jpg', 1820, 1024, (18, 32, 58), (40, 110, 150), 'DEMO · standard 1820×1024')
card('tall.jpg', 1820, 1456, (40, 20, 50), (160, 90, 60), 'DEMO · full height 1820×1456')
v = os.path.join(OUT, 'film.mp4')
subprocess.run([FF, '-v', 'error', '-y', '-f', 'lavfi', '-i', 'testsrc2=size=1600x1080:rate=25:duration=6', '-c:v', 'libx264', '-crf', '30', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', v], check=True)
subprocess.run([FF, '-v', 'error', '-y', '-i', v, '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '40', os.path.join(OUT, 'film.webm')], check=True)
subprocess.run([FF, '-v', 'error', '-y', '-i', v, '-frames:v', '1', os.path.join(OUT, 'film-poster.jpg')], check=True)
print('demo media in', OUT, sorted(os.listdir(OUT)))
