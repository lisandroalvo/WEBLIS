"""Slot screens for the style frames: where a component is lifted off the display, the display shows the gap
it left (app background white with a faint inner shadow), so nothing is duplicated. For B the lifted pin is
removed by taking those pixels from App 13 (the same map before the pins appear).
Usage: python style_prep_v3.py <zip_src_dir> <out_dir>"""
import sys, os
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1:3]; os.makedirs(OUT, exist_ok=True)
def app(n): return Image.open(f'{SRC}/App {n}.png').convert('RGB').crop((0, 0, 780, 1688))
def slot(im, box, r=22):
    x0, y0, x1, y1 = box; d = ImageDraw.Draw(im); d.rounded_rectangle(box, r, fill=(244, 244, 246))
    sh = Image.new('L', im.size, 0); ImageDraw.Draw(sh).rounded_rectangle(box, r, outline=255, width=10)
    sh = sh.filter(ImageFilter.GaussianBlur(8)); m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle(box, r, fill=255)
    sh = Image.composite(sh, Image.new('L', im.size, 0), m).point(lambda v: int(v * .18))
    return Image.composite(Image.new('RGB', im.size, (60, 60, 70)), im, sh)
a = slot(app(1), (24, 222, 780, 520)); a = slot(a, (36, 558, 776, 1540)); a.save(f'{OUT}/slotA.png')
b = app(14); b.paste(app(13).crop((560, 744, 662, 874)), (560, 744)); b.save(f'{OUT}/slotB.png')
c = slot(app(15), (24, 418, 600, 1440)); c.save(f'{OUT}/slotC.png')
print('slots ok')
