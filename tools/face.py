"""Builds the astronaut's face from a portrait: a depth-shaped head surface carrying the photograph.

  python tools/face.py <photo.jpg> <face.json> <mask.png> <mask2.png> <out dir>

Inputs come from MediaPipe (Google, Apache-2.0), run once on the photo:
  face.json  478 face landmarks (x, y normalised; z in image-width units, negative toward the camera)
  mask.png   confidences  R hair, G face skin, B body skin
  mask2.png  confidences  R background, G clothes, B other (glasses)
The face region takes its relief from the landmarks; hair, ears and the back of the head follow an ellipsoid fitted
to the head, blended smoothly into the face. Only the person is kept: the background is cut away by the masks.

Writes face.webp (RGBA albedo) and face.bin:
  Float32 [nv, ni, scale], Float32 positions (nv*3, metres, origin at the head centre, +z toward the viewer),
  Float32 uv (nv*2), Uint16 indices.
Requires numpy, scipy, pillow (build-time only)."""
import json, struct, sys, os
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
from scipy.interpolate import LinearNDInterpolator

photo, fj, mpath, m2path, out = sys.argv[1:6]
src = np.asarray(Image.open(photo).convert('RGB')).astype(np.float32) / 255
H, W = src.shape[:2]
F = json.load(open(fj))
lm = np.array(F['lm'], np.float64); P = np.stack([lm[:, 0] * W, lm[:, 1] * H, lm[:, 2] * W], 1)
m1 = np.asarray(Image.open(mpath).convert('RGB')).astype(np.float32) / 255
m2 = np.asarray(Image.open(m2path).convert('RGB')).astype(np.float32) / 255
hair, face, skin = m1[..., 0], m1[..., 1], m1[..., 2]
bg, clothes, other = m2[..., 0], m2[..., 1], m2[..., 2]

oval = sorted({a for e in F['oval'] for a in e})
ox, oy = P[oval, 0], P[oval, 1]
chin, top_face = P[152], P[10]
fw = ox.max() - ox.min()

# ---- alpha: hair, face and ears; glasses and small gaps filled inside the head; the neck fades below the jaw
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
core = np.maximum(np.maximum(hair, face), skin * (yy < chin[1] + .55 * fw))
solid = core > .5
r = int(fw * .06)
disk = (np.hypot(*np.mgrid[-r:r + 1, -r:r + 1]) <= r)
closed = ndimage.binary_fill_holes(ndimage.binary_closing(solid, structure=disk, iterations=1))
closed = ndimage.binary_opening(closed, structure=disk[::2, ::2])
lab, n = ndimage.label(closed)
if n > 1:
    sizes = ndimage.sum(closed, lab, range(1, n + 1)); closed = lab == (1 + int(np.argmax(sizes)))
alpha = np.clip(np.maximum(core, closed * (1 - bg) * (1 - clothes * .85)), 0, 1)
alpha *= closed | (core > .5)
neck = np.clip(1 - (yy - (chin[1] + .12 * fw)) / (.38 * fw), 0, 1)
alpha *= neck * neck * (3 - 2 * neck)
alpha = np.asarray(Image.fromarray((alpha * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(np.float32) / 255

ys, xs = np.where(alpha > .02)
pad = int(fw * .05)
x0, x1 = max(0, xs.min() - pad), min(W, xs.max() + pad)
y0, y1 = max(0, ys.min() - pad), min(H, ys.max() + pad)

# ---- depth (in px, image-width units like the landmarks; more negative = nearer the camera)
top = ys.min()
# the skull: an ellipsoid that encloses the whole silhouette above the jaw, so hair and ears lie on it
hx = xs[ys < chin[1] - .1 * fw]
cx = (hx.min() + hx.max()) / 2 * .5 + (ox.min() + ox.max()) / 2 * .5
cy = (top + chin[1]) / 2
rx = max(cx - hx.min(), hx.max() - cx) * 1.08
ry = (chin[1] - top) / 2 * 1.12
rz = fw / 2 * 1.25
def ell(x, y):
    u, v = (x - cx) / rx, (y - cy) / ry
    q = np.clip(1 - u * u - v * v, 0, 1)
    return -rz * np.power(q, .62)                 # flatter than a sphere toward the rim: no cliff at the silhouette
# align the landmark relief to the ellipsoid along the face oval
cz = float(np.mean(P[oval, 2] - ell(ox, oy)))
ip = LinearNDInterpolator(P[:, :2], P[:, 2])
gx, gy = np.meshgrid(np.arange(x0, x1, dtype=np.float32), np.arange(y0, y1, dtype=np.float32))
dl = ip(gx, gy)
de = ell(gx, gy) + cz
inside = ~np.isnan(dl)
# the landmark relief is a coarse triangle mesh with holes at the eyes and mouth: remove spikes, then smooth
# (normalised convolution, so the edge of the region is not pulled toward zero)
raw = np.where(inside, dl, de)
med = ndimage.median_filter(raw, size=int(fw * .05) | 1)
sg = fw * .028
num = ndimage.gaussian_filter(np.where(inside, med, 0), sg); den = ndimage.gaussian_filter(inside.astype(np.float32), sg)
dl = np.where(inside, num / np.maximum(den, 1e-3), np.nan)
feather = ndimage.distance_transform_edt(inside)
w = np.clip(feather / (fw * .09), 0, 1); w = w * w * (3 - 2 * w)
D = np.where(inside, de * (1 - w) + np.nan_to_num(dl) * w, de)
# hair has a little volume over the skull
hc = ndimage.gaussian_filter(hair[y0:y1, x0:x1], fw * .03)
D = D - hc * fw * .025 * (1 - w)
D = ndimage.gaussian_filter(D, fw * .016)        # dissolves the seam where the landmark relief meets the skull

# ---- mesh: a grid over the crop, triangles kept where the head is
cols = 120
rows = int(round(cols * (y1 - y0) / (x1 - x0)))
s = .148 / fw                                     # the face, ear to ear, is about 14.8 cm
gxs = np.linspace(0, x1 - x0 - 1, cols); gys = np.linspace(0, y1 - y0 - 1, rows)
A = alpha[y0:y1, x0:x1]
verts, uvs, idx, vid = [], [], [], -np.ones((rows, cols), np.int64)
def at(arr, x, y): return arr[int(round(y)), int(round(x))]
keep = np.zeros((rows, cols), bool)
for j, y in enumerate(gys):
    for i, x in enumerate(gxs):
        keep[j, i] = at(A, x, y) > .004
keep = ndimage.binary_dilation(keep, iterations=1)
for j, y in enumerate(gys):
    for i, x in enumerate(gxs):
        if not keep[j, i]: continue
        z = at(D, x, y)
        vid[j, i] = len(verts)
        verts.append(((x + x0 - cx) * s, -(y + y0 - cy) * s, -(z - cz) * s))
        uvs.append((x / (x1 - x0 - 1), 1 - y / (y1 - y0 - 1)))
for j in range(rows - 1):
    for i in range(cols - 1):
        a, b, c, d = vid[j, i], vid[j, i + 1], vid[j + 1, i], vid[j + 1, i + 1]
        if min(a, b, c, d) < 0: continue
        idx += [a, c, b, b, c, d]
os.makedirs(out, exist_ok=True)
with open(os.path.join(out, 'face.bin'), 'wb') as f:
    f.write(struct.pack('<3f', len(verts), len(idx), s))
    f.write(np.asarray(verts, np.float32).tobytes()); f.write(np.asarray(uvs, np.float32).tobytes())
    f.write(np.asarray(idx, np.uint16).tobytes())
rgba = np.dstack([src[y0:y1, x0:x1], A])
# premultiply-safe edges: bleed colour outward under transparent pixels so filtering never pulls in the background
rgb = rgba[..., :3].copy(); m = A > .5
_, (iy, ix) = ndimage.distance_transform_edt(~m, return_indices=True)
rgb = np.where((A < .5)[..., None], rgb[iy, ix], rgb)
img = Image.fromarray((np.dstack([rgb, A]) * 255).astype(np.uint8))
img.save(os.path.join(out, 'face.webp'), quality=92, method=6)
# a depth preview for checking the relief
np.save(os.path.join(out, '_depth.npy'), np.dstack([D, A]).astype(np.float32)) if os.environ.get('FACE_DEBUG') else None
print(json.dumps({'crop': [int(x0), int(y0), int(x1), int(y1)], 'verts': len(verts), 'tris': len(idx) // 3, 'scale_m_per_px': s, 'head': [cx, cy, cz], 'rx_ry_rz': [rx, ry, rz]}))
