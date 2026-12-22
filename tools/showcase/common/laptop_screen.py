"""Fit a desktop screen export into a 16:9 laptop display texture: the screen is scaled to the display width and
a neutral browser bar (no URL, no branding) fills the height above it; taller screens are cropped at the bottom.
Used by Blender scenes with blender/laptop.py.  laptop_texture(img, width) -> PIL.Image (RGB, width x width*9/16)."""
from PIL import Image, ImageDraw

def laptop_texture(img, width=1600, bar=(236, 238, 241), pill=(255, 255, 255), dots=(196, 199, 204)):
    W, H = width, round(width * 9 / 16)
    if img.mode in ('RGBA', 'LA'):    # exports with a drop shadow / rounded corners: keep the opaque screen only
        a = img.getchannel('A').point(lambda v: 255 if v >= 250 else 0); x0, y0, x1, y1 = a.getbbox()
        i = round((x1 - x0) * .004); img = img.crop((x0 + i, y0, x1 - i, y1 - i))
    sc = img.convert('RGB').resize((W, round(img.height * W / img.width)), Image.LANCZOS)
    bh = max(round(W * .024), H - sc.height)
    out = Image.new('RGB', (W, H), bar); out.paste(sc.crop((0, 0, W, H - bh)), (0, bh))
    d = ImageDraw.Draw(out); u = bh / 54
    for i in range(3):
        cx, cy, r = (22 + i * 18) * u, bh / 2, 5.5 * u
        d.ellipse((cx - r, cy - r, cx + r, cy + r), fill=dots)
    d.rounded_rectangle((W * .3, bh * .2, W * .7, bh * .8), radius=bh * .3, fill=pill)
    d.line((0, bh - 1, W, bh - 1), fill=(220, 223, 227), width=max(1, round(u)))
    return out
