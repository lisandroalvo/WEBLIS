"""Vector reconstruction PROPOSAL of the Travelers wordmark, traced from the owner's own
228x78 export ("Frame 3.png" in Travelers.zip). No vector original exists in any reachable source.
Usage: python trace_logo.py <Frame 3.png> <out.svg>"""
import sys
from collections import Counter
import numpy as np, potrace
from PIL import Image, ImageFilter

src, out = sys.argv[1], sys.argv[2]
im = Image.open(src).convert('RGBA')
# brand colour = the most common fully-opaque colour
col = Counter(p[:3] for p in im.getdata() if p[3] == 255).most_common(1)[0][0]
S = 10                                                    # trace at 10x
a = im.getchannel('A').resize((im.width * S, im.height * S), Image.LANCZOS).filter(ImageFilter.GaussianBlur(S * .6))
mask = np.array(a) > 127
path = potrace.Bitmap(~mask).trace(turdsize=40, alphamax=1.25, opticurve=True, opttolerance=0.5)
def fmt(v): return f'{v.x / S:.3f},{v.y / S:.3f}'
d = []
for c in path:
    d.append('M' + fmt(c.start_point))
    for seg in c.segments:
        if seg.is_corner: d.append('L' + fmt(seg.c) + 'L' + fmt(seg.end_point))
        else: d.append('C' + fmt(seg.c1) + ' ' + fmt(seg.c2) + ' ' + fmt(seg.end_point))
    d.append('Z')
hexcol = '#%02X%02X%02X' % col
open(out, 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {im.width} {im.height}" width="{im.width * 4}" height="{im.height * 4}">'
                     f'<title>Travelers (vector reconstruction proposal)</title><path fill="{hexcol}" fill-rule="evenodd" d="{"".join(d)}"/></svg>')
print('colour', hexcol, 'curves', len(path))
