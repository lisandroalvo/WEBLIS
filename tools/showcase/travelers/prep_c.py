"""Version C web assets, cut only from the owner's Travelers export (Travelers.zip -> src/).
Screens are kept at their exported 780 x 1688 (2x of the 390 x 844 design). Pins are lifted from App 14
with a colour mask so they can animate onto App 13 and end exactly as the design shows them.
Usage: python prep_c.py <src_dir> <out_dir>"""
import sys, json, os
import numpy as np
from PIL import Image
from scipy import ndimage

src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
def load(n): return Image.open(os.path.join(src, n + '.png')).convert('RGB')
def save(im, name, q=90): im.save(os.path.join(out, name + '.webp'), quality=q, method=6)
for n in ['App 1', 'App 2', 'App 3', 'App 4', 'App 5', 'App 6', 'App 8', 'App 10', 'App 12', 'App 13', 'App 14', 'App 15']:
    save(load(n), n.lower().replace(' ', '-'))
save(load('App 7').crop((0, 0, 780, 1688)), 'app-7')
meta = {}
# lifted components (x0, y0, x1, y1) in 780-px screen coordinates
cuts = {'post': ('App 1', (36, 558, 776, 1540)), 'stories': ('App 1', (24, 222, 780, 520)),
        'place': ('App 15', (24, 236, 780, 380)), 'placepost': ('App 15', (24, 418, 600, 1440))}
for k, (n, box) in cuts.items():
    save(load(n).crop(box), 'cut-' + k, 92); meta[k] = box
# pins: orange teardrops (with their white ring) in App 14 that are not in App 13
a14 = np.asarray(load('App 14')).astype(int); a13 = np.asarray(load('App 13')).astype(int)
r, g, b = a14[..., 0], a14[..., 1], a14[..., 2]
orange = (r > 215) & (g > 120) & (g < 200) & (b < 80)
changed = np.abs(a14 - a13).sum(-1) > 40
lab, n = ndimage.label(ndimage.binary_closing(orange & changed, iterations=2))
objs = ndimage.find_objects(lab)
def inside(p, q): return p is not q and q[0].start <= p[0].start and p[0].stop <= q[0].stop and q[1].start <= p[1].start and p[1].stop <= q[1].stop
pins = []
for i, sl in enumerate(objs):
    m = lab[sl] == i + 1
    if m.sum() < 300 or any(inside(sl, o) for o in objs): continue   # the pin's inner dot is part of the pin
    m = ndimage.binary_fill_holes(m)                       # include the white ring inside the pin
    m = ndimage.binary_dilation(m, iterations=2)            # keep the anti-aliased edge
    y0, y1, x0, x1 = sl[0].start - 2, sl[0].stop + 2, sl[1].start - 2, sl[1].stop + 2
    mm = np.zeros((y1 - y0, x1 - x0), bool); mm[2:-2, 2:-2] = m
    rgba = np.dstack([a14[y0:y1, x0:x1].astype(np.uint8), (mm * 255).astype(np.uint8)])
    Image.fromarray(rgba).save(os.path.join(out, f'pin-{len(pins)}.png'))
    pins.append([int(x0), int(y0), int(x1), int(y1)])
meta['pins'] = pins
json.dump(meta, open(os.path.join(out, 'cuts.json'), 'w'), indent=1)
print(len(pins), 'pins', pins)
