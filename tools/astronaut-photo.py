# Step 3: the site's assets: assets/env/astronaut/astro.webp (the cut-out) and astro.bin (Float32 header of 16:
#   grid w, h, width, height (m), x offset, top, helmet y, helmet z, visor radius, z min, z max; then Uint16 depth grid, top row first)
# usage: python3 tools/astronaut-photo.py <rgba.png> <depth.npy> assets/env/astronaut
import sys, json
import numpy as np
from PIL import Image
from scipy import ndimage as ndi
src, mlf, outdir = sys.argv[1:4]
rgba = np.asarray(Image.open(src)).astype(np.float32) / 255
A = rgba[..., 3]; fg = A > .5
H, W = A.shape
MM = 1.08e-3                       # metres per source pixel (the 1795 px figure stands 1.94 m)
CX, CY = 753, 337                  # centre of the helmet bubble (px)
FEET = 1921
HC = .03                           # helmet sphere centre z (suit-local; the site's camera aims at it)
VR = .22                           # its radius: the visor opening (.78 x .70 rad) then spans the photo's glass exactly
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
r = np.hypot(xx - CX, yy - CY) * MM

# the model's depth: relative disparity. Remove its tilt (feet read nearer), scale to metres
ml = np.load(mlf)[1]
ys, xs = np.nonzero(fg)
M = np.c_[ys, xs, np.ones_like(ys)].astype(np.float64)
coef, *_ = np.linalg.lstsq(M, ml[ys, xs], rcond=None)
mlz = ml - (coef[0] * yy + coef[1] * xx + coef[2])
lo, hi = np.percentile(mlz[fg], [3, 97])
mlz = np.clip((mlz - (lo + hi) / 2) * (.17 / (hi - lo)), -.1, .1)

D = ndi.distance_transform_edt(fg)
round_ = .0135 * np.sqrt(D)                                # volumes curve away at every outline
z = .02 + round_ - .2 + mlz
z = ndi.gaussian_filter(z, 1.5)

# the helmet shell: the sphere, out to where the photo's helmet ends
shell = r < .228
zs = HC + np.sqrt(np.clip(VR ** 2 - r ** 2, 0, None)) - .006     # just inside the visor sphere
blend_shell = np.clip((.228 - r) / .012, 0, 1)
z = z * (1 - blend_shell) + np.maximum(z, zs) * blend_shell
# the face, recessed: a dome under the glass plus the model's relief of the face itself
BR = .15
inb = r < BR
u = (xx - CX) * MM / BR; v = (yy - CY) * MM / BR
dome = np.sqrt(np.clip(1 - u ** 2 - (v * .92) ** 2, 0, None))
relief = mlz - ndi.gaussian_filter(mlz, 30)
zf = HC + .06 + .05 * dome + relief * 1.4
bf = np.clip((BR - r) / .012, 0, 1)
z = z * (1 - bf) + zf * bf
# the backpack, seen beside and above the helmet: well behind
pack = (r > .228) & (yy < 560) & (np.abs(xx - CX) > 150)
z = np.where(pack, np.minimum(z, HC - .1 - .1 * np.clip(1 - D / 60, 0, 1)), z)
# no cliffs: nothing may fall away more steeply than ~70 degrees from its neighbour (a cliff would show as a sheet of
# stretched pixels from the side); the lower side is lifted into a short ramp instead
zz = np.where(fg, z, -1.)
for _ in range(60): zz = np.maximum(zz, ndi.maximum_filter(zz, 3) - 2.8 * MM)
z = np.where(fg, np.maximum(zz, -.26), z)
z = ndi.gaussian_filter(z, 1.2)
z[~fg] = np.nan

x0, y0, x1, y1 = 340, 110, 1180, 1940
crop = rgba[y0:y1, x0:x1]
Image.fromarray((crop * 255).astype(np.uint8)).save(outdir + '/astro.webp', 'WEBP', quality=90, method=6)
STEP = 3
idx = ndi.distance_transform_edt(np.isnan(z), return_distances=False, return_indices=True)
filled = z[idx[0], idx[1]][y0:y1:STEP, x0:x1:STEP]
gh, gw = filled.shape
meta = dict(gw=gw, gh=gh, w=(x1 - x0) * MM, h=(y1 - y0) * MM, cx=(x0 + (x1 - x0) / 2 - CX) * MM, top=(FEET - y0) * MM,
            helmetY=(FEET - CY) * MM, helmetZ=HC, visorR=VR)
zlo, zhi = float(filled.min()), float(filled.max())
hdr = np.array([gw, gh, meta['w'], meta['h'], meta['cx'], meta['top'], meta['helmetY'], meta['helmetZ'], meta['visorR'], zlo, zhi, 0, 0, 0, 0, 0], np.float32)
q = np.round((filled - zlo) / (zhi - zlo) * 65535).astype(np.uint16)
open(outdir + '/astro.bin', 'wb').write(hdr.tobytes() + q.tobytes())
print(json.dumps({k: round(float(v), 4) for k, v in meta.items()}), 'z range', round(float(np.nanmin(z)), 3), round(float(np.nanmax(z)), 3))
