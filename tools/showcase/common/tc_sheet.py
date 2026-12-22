"""Timecoded contact sheet: python tc_sheet.py <video> <out.jpg> [step_s=0.5] [cols=10] [thumb_w=240]"""
import sys, subprocess, tempfile, glob, os
from PIL import Image, ImageDraw, ImageFont
v, out = sys.argv[1], sys.argv[2]; step = float(sys.argv[3]) if len(sys.argv) > 3 else .5
cols = int(sys.argv[4]) if len(sys.argv) > 4 else 10; tw = int(sys.argv[5]) if len(sys.argv) > 5 else 240
FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); FONT = os.path.expanduser('~/Projects/.weblis-prod/fonts/Outfit.ttf')
d = tempfile.mkdtemp()
subprocess.run([FF, '-v', 'error', '-i', v, '-vf', f'fps={1/step},scale={tw}:-2', f'{d}/f_%04d.png'], check=True)
fs = sorted(glob.glob(d + '/f_*.png')); im0 = Image.open(fs[0]); th = im0.height
rows = (len(fs) + cols - 1) // cols; S = Image.new('RGB', (cols * tw, rows * th), (20, 20, 20))
font = ImageFont.truetype(FONT, 13); dr = ImageDraw.Draw(S)
for i, f in enumerate(fs):
    x, y = (i % cols) * tw, (i // cols) * th; S.paste(Image.open(f).convert('RGB'), (x, y))
    t = i * step; dr.rectangle([x, y, x + 44, y + 17], fill=(0, 0, 0)); dr.text((x + 4, y + 1), f'{t:05.1f}s', font=font, fill=(255, 255, 255))
S.save(out, quality=82); print(out, len(fs), 'frames', S.size)
