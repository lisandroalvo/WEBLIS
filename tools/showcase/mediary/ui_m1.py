"""Mediary Film 01 "From conversation": per-frame screen textures for the phone and the laptop.
  python -I ui_m1.py <src_svg_dir> <assets_mediary_dir> <out_dir> [UIW]
Writes out/phone/p_0001.png.. and out/laptop/l_0001.png.. (frames 1-520, 25 fps). Static stretches are symlinks.
Only the owner's real screens are used; the only motion added is the record-button tap ripple and the recorded
waveform strip scrolling (the strip itself is the original artwork, moved sideways)."""
import sys, os
from PIL import Image, ImageDraw
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'common'))
from laptop_screen import laptop_texture

SRC, ASSETS, OUT = sys.argv[1:4]; UIW = int(sys.argv[4]) if len(sys.argv) > 4 else 780
N = 520
T_REC, T_SUM, T_NOTE, T_READYL = 84, 400, 352, 1   # phone: recording from 84, summary from 400; laptop note from 352
LW = 1600 if UIW <= 780 else 3200

def ph(name):
    im = Image.open(os.path.join(SRC, name)).convert('RGB'); return im.resize((UIW, round(im.height * UIW / im.width)), Image.LANCZOS)
ready, rec, summ = ph('2.png'), ph('New Encounter - Recording.png'), ph('Summary - New Encounter.png')
k = UIW / 1170; WY0, WY1 = round(870 * k), round(1199 * k)          # waveform strip on the recording screen
BX, BY, BR = 587 * k, 2219 * k, 122 * k                                # record button on the ready screen
strip = rec.crop((0, WY0, UIW, WY1))

def ease(t): t = max(0., min(1., t)); return t * t * (3 - 2 * t)

def tap(img, f, f0):
    """iOS-like touch: a soft grey disc grows under the finger and fades (frames f0..f0+10)."""
    t = (f - f0) / 10
    if not 0 <= t <= 1: return img
    o = img.copy().convert('RGBA'); lay = Image.new('RGBA', o.size, (0, 0, 0, 0)); d = ImageDraw.Draw(lay)
    r = BR * (.6 + .9 * ease(t)); a = int(110 * (1 - t))
    d.ellipse((BX - r, BY - r, BX + r, BY + r), fill=(255, 255, 255, a))
    return Image.alpha_composite(o, lay).convert('RGB')

def rec_frame(f):
    """The recorded waveform drifts left (2.2 px/frame at 780 wide), wrapping with a soft seam."""
    o = rec.copy(); dx = int((f - T_REC) * 2.2 * k * 1.5) % UIW
    s2 = Image.new('RGB', strip.size); s2.paste(strip.crop((dx, 0, UIW, strip.height)), (0, 0)); s2.paste(strip.crop((0, 0, dx, strip.height)), (UIW - dx, 0))
    o.paste(s2, (0, WY0)); return o

def write(dirn, pre, frames):
    os.makedirs(dirn, exist_ok=True); last = None; lastp = None
    for f in range(1, N + 1):
        p = os.path.join(dirn, '%s_%04d.png' % (pre, f)); key, img = frames(f)
        if os.path.lexists(p): os.remove(p)
        if key is not None and key == last: os.symlink(os.path.basename(lastp), p); continue
        img.save(p, compress_level=1); last, lastp = key, p

def phone(f):
    if f < 78: return 'ready', ready
    if f < T_REC: return None, tap(ready, f, 76)
    if f < T_SUM: return None, rec_frame(f)
    return 'summ', summ
write(os.path.join(OUT, 'phone'), 'p', phone)

ldir = os.path.join(ASSETS)
L_ready = laptop_texture(Image.open(os.path.join(ldir, 'screens', 'ready.webp')), LW)
L_work = laptop_texture(Image.open(os.path.join(ldir, 'workspace-hd.png')), LW)
L_note = laptop_texture(Image.open(os.path.join(ldir, 'encounter-hd.png')), LW)
def laptop(f):
    if f < T_REC + 6: return 'ready', L_ready
    if f < T_NOTE: return 'work', L_work
    return 'note', L_note
write(os.path.join(OUT, 'laptop'), 'l', laptop)
print('ui frames', OUT, UIW, LW)
