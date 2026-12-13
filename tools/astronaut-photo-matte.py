# Step 1 of the photographic astronaut: cut the figure out of the author's front reference image (a studio backdrop).
# usage: python3 tools/astronaut-photo-matte.py <reference.jpg> <out rgba.png>   (numpy, scipy, pillow)
# The reference image itself is the author's and is not kept in the repository.
import sys
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi
src, out = sys.argv[1:3]
im = np.asarray(Image.open(src).convert('RGB')).astype(np.float32) / 255
lum = im @ [.299, .587, .114]; sat = im.max(2) - im.min(2)
# the backdrop: a smooth grey gradient. Seed it from clearly-background pixels connected to the border, model it with a
# normalised blur, then take everything that matches the model and connects to the border
seed = (lum < .3) & (sat < .07)
lab, n = ndi.label(seed); border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
seed = np.isin(lab, list(border)); seed = ndi.binary_erosion(seed, iterations=12)
w = ndi.gaussian_filter(seed.astype(np.float32), 60) + 1e-6
model = np.dstack([ndi.gaussian_filter(im[..., c] * seed, 60) / w for c in range(3)])
d = np.abs(im - model).max(2)
cand = (d < .055) | ((lum < .16) & (sat < .06))          # matches the backdrop, or is floor shadow
lab, n = ndi.label(cand); border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]]))) - {0}
bg = np.isin(lab, list(border))
bg = ndi.binary_opening(bg, iterations=1)
fg = ~bg
fg = ndi.binary_fill_holes(fg)
lab2, n2 = ndi.label(fg); sizes = ndi.sum(fg, lab2, range(1, n2 + 1)); fg = lab2 == (1 + int(np.argmax(sizes)))
# the boots: close the notches the shading cut and drop the floor-shadow fringe
low = np.zeros_like(fg); low[1650:] = True
closed = ndi.binary_opening(ndi.binary_closing(fg, iterations=7), iterations=4) & ndi.binary_dilation(ndi.binary_opening(fg, iterations=4), iterations=6)
fg = np.where(low, closed, fg)
# each boot: fill its convex outline (dark strap shadows match the backdrop and cut notches into it)
from scipy.spatial import ConvexHull
from PIL import ImageDraw
lowm = fg.copy(); lowm[:1690] = False
lb, nb = ndi.label(lowm)
for k in range(1, nb + 1):
    ys, xs = np.nonzero(lb == k)
    if len(xs) < 2000: continue
    pts = np.c_[xs, ys]; hull = pts[ConvexHull(pts).vertices]
    m = Image.new('L', (fg.shape[1], fg.shape[0]), 0); ImageDraw.Draw(m).polygon([tuple(map(int, q)) for q in hull], fill=1)
    hm = np.asarray(m).astype(bool); mlum = model @ [.299, .587, .114]
    add = hm & (lum < mlum - .035)
    add = ndi.binary_opening(add, iterations=2)
    fg |= add
# edges: pull the outline in by a pixel and a half (the backdrop bleeds into the last pixels), feather it, and give every
# edge pixel the colour of the nearest pixel safely inside the figure, so no dark fringe can show against space
core = ndi.binary_erosion(fg, iterations=3)
idx = ndi.distance_transform_edt(~core, return_distances=False, return_indices=True)
inner = im[idx[0], idx[1]]
dist_in = ndi.distance_transform_edt(fg) - ndi.distance_transform_edt(~fg)
a = np.clip((dist_in - 1.5) / 1.6 + .5, 0, 1).astype(np.float32)
w = np.clip((dist_in - 1.) / 3., 0, 1)[..., None]           # 0 at the outline .. 1 three pixels in
col = inner * (1 - w) + im * w
rgba = np.dstack([col, a])
Image.fromarray((rgba * 255).astype(np.uint8), 'RGBA').save(out)
ys, xs = np.nonzero(fg); print('bbox', xs.min(), ys.min(), xs.max(), ys.max(), 'fg', round(fg.mean(), 3))
