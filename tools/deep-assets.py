# Builds the textures and data of the four deep-space chapters (assets/env/deep/) from their sources.
# usage: python3 tools/deep-assets.py <downloads dir> [--depth]     (numpy, scipy, pillow; --depth also needs torch, transformers)
# Sources (see assets/env/LICENSES.md):
#   8k_sun.jpg                  Solar System Scope, CC BY 4.0
#   milkyway_2020_4k_gal.exr    NASA/Goddard SVS, Deep Star Maps 2020 (Gaia DR2: ESA/Gaia/DPAC), galactic plate carree
#   hiptyc_2020_4k_gal.exr      the same, bright stars (Hipparcos/Tycho)
#     (both EXRs converted to uncompressed half-float TIFF first with macOS: sips -s format tiff X.exr --out X.tif)
#   lroc_color_poles_4k.tif     NASA SVS CGI Moon Kit, LRO LROC colour
#   ldem_16_uint.tif            NASA SVS CGI Moon Kit, LRO LOLA elevation, 16 px/deg, half-metres + 20000
#   weic2205a.tif               NASA, ESA, CSA, and STScI: Webb NIRCam "Cosmic Cliffs" in Carina, 4000 x 2317
import sys, os, struct, numpy as np
from PIL import Image
from scipy import ndimage as nd

SRC = sys.argv[1]
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'env', 'deep')
os.makedirs(OUT, exist_ok=True)
Image.MAX_IMAGE_PIXELS = None

def tiff_raw(p):
    """minimal reader for uncompressed TIFF (half-float RGBA from sips, or uint16 grey)"""
    b = open(p, 'rb').read(); E = '<' if b[:2] == b'II' else '>'
    off = struct.unpack(E + 'I', b[4:8])[0]; n = struct.unpack(E + 'H', b[off:off + 2])[0]; tags = {}
    for i in range(n):
        e = off + 2 + 12 * i; t, ty, c, v = struct.unpack(E + 'HHII', b[e:e + 12])
        if ty == 3 and c == 1: v = struct.unpack(E + 'H', b[e + 8:e + 10])[0]
        tags[t] = (ty, c, v)
    def arr(t):
        ty, c, v = tags[t]; f = {3: 'H', 4: 'I'}[ty]; s = {3: 2, 4: 4}[ty]
        return [v] if c == 1 else list(struct.unpack(E + f * c, b[v:v + s * c]))
    W, H = tags[256][2], tags[257][2]; spp = tags.get(277, (0, 0, 1))[2]; bps = arr(258)[0]
    fmt = arr(339)[0] if 339 in tags else 1
    assert tags[259][2] == 1, 'compressed'
    data = b''.join(b[o:o + c] for o, c in zip(arr(273), arr(279)))
    dt = {(16, 3): 'f2', (32, 3): 'f4', (16, 1): 'u2', (8, 1): 'u1'}[(bps, fmt)]
    return np.frombuffer(data, dtype=np.dtype(dt).newbyteorder(E)).reshape(H, W, spp).astype('f4')

def webp(a, name, q=82, size=None):
    im = Image.fromarray(np.clip(a * 255 + .5, 0, 255).astype('u1'))
    if size: im = im.resize(size, Image.LANCZOS)
    im.save(os.path.join(OUT, name), 'WEBP', quality=q, method=6)
    print(name, im.size, os.path.getsize(os.path.join(OUT, name)) // 1024, 'KB')

# ---------- the Sun: the photographic map's large-scale activity, as luminance; the poles (smeared in the map) calmed
sun = np.asarray(Image.open(os.path.join(SRC, '8k_sun.jpg')).convert('RGB')).astype('f4') / 255
L = sun @ np.array([.3, .55, .15], 'f4')
L = (L - L.mean()) / L.std()
lat = np.linspace(90, -90, L.shape[0])[:, None]
L = L * (1 - np.clip((np.abs(lat) - 62) / 18, 0, 1))
webp(np.clip(.5 + L * .2, 0, 1), 'sun.webp', 86, (2048, 1024))

# ---------- the Milky Way: Gaia's sky, tone-mapped into 8 bits (log), galactic centre in the middle
mw = tiff_raw(os.path.join(SRC, 'milkyway_2020_4k_gal.tif'))[..., :3]
k = 60.
t = np.log1p(mw * k) / np.log1p(k * .45)
webp(np.clip(t, 0, 1), 'galaxy.webp', 84)
webp(np.clip(t, 0, 1), 'galaxy-2k.webp', 84, (2048, 1024))

# ---------- bright stars: every local peak of the Hipparcos/Tycho layer, as points (u, v, brightness, colour)
hs = tiff_raw(os.path.join(SRC, 'hiptyc_2020_4k_gal.tif'))[..., :3]
hl = hs.mean(2)
peak = (hl == nd.maximum_filter(hl, 5)) & (hl > .03)
ys, xs = np.nonzero(peak)
lum = nd.uniform_filter(hl, 3)[ys, xs] * 9
order = np.argsort(-lum)[:9000]
ys, xs, lum = ys[order], xs[order], lum[order]
col = hs[ys, xs] / np.maximum(hs[ys, xs].max(1, keepdims=True), 1e-4)
rec = np.zeros(len(xs), dtype=[('u', '<u2'), ('v', '<u2'), ('r', 'u1'), ('g', 'u1'), ('b', 'u1'), ('m', 'u1')])
rec['u'] = ((xs + .5) / hl.shape[1] * 65535).astype('u2'); rec['v'] = ((ys + .5) / hl.shape[0] * 65535).astype('u2')
rec['r'], rec['g'], rec['b'] = [(np.clip(col[:, i], 0, 1) * 255).astype('u1') for i in range(3)]
rec['m'] = (np.clip(np.log2(lum / lum.min()) / np.log2(lum.max() / lum.min()), 0, 1) * 255).astype('u1')
rec.tofile(os.path.join(OUT, 'stars.bin')); print('stars.bin', len(rec), 'stars')

# ---------- the Moon, low orbit: southern Mare Imbrium, Copernicus to Archimedes and the Apennines
# lon -34..+9, lat -4..+44, at LOLA's 16 px/deg; metres above 1737.4 km, as uint16 (offset 10 km, 0.25 m steps)
LON0, LON1, LAT0, LAT1 = -34, 9, -4, 44
d = np.asarray(Image.open(os.path.join(SRC, 'ldem_16_uint.tif'))).astype('f4')
reg = d[(90 - LAT1) * 16:(90 - LAT0) * 16, (180 + LON0) * 16:(180 + LON1) * 16]
m = (reg - 20000) / 2
q = np.clip((m + 10000) * 2, 0, 65535).astype('<u2')
with open(os.path.join(OUT, 'moon-h.bin'), 'wb') as f:
    f.write(struct.pack('<4h2H', LON0, LON1, LAT0, LAT1, q.shape[1], q.shape[0])); f.write(q.tobytes())
print('moon-h.bin', q.shape, round(m.min()), round(m.max()), 'm')
lroc = Image.open(os.path.join(SRC, 'lroc_color_poles_4k.tif')).convert('L')
sx = lroc.size[0] / 360
alb = np.asarray(lroc.crop((round((180 + LON0) * sx), round((90 - LAT1) * sx), round((180 + LON1) * sx), round((90 - LAT0) * sx)))).astype('f4') / 255
webp(alb, 'moon-albedo.webp', 88, (q.shape[1], q.shape[0]))
# the whole Moon, for the horizon and the approach: albedo, and elevation as a grey normal source
webp(np.asarray(lroc.resize((2048, 1024), Image.LANCZOS)).astype('f4') / 255, 'moon-global.webp', 84)
g = d[::4, ::4]; g = (g - 20000) / 2
webp(np.clip((g + 9000) / 20000, 0, 1), 'moon-global-h.webp', 90, (1440, 720))

# ---------- the nebula: Webb's Cosmic Cliffs, its stars lifted out (they are drawn as points in depth), and its depth
neb = np.asarray(Image.open(os.path.join(SRC, 'weic2205a.tif')).convert('RGB')).astype('f4') / 255
nl = neb.mean(2)
opened = np.stack([nd.grey_opening(neb[..., i], size=(9, 9)) for i in range(3)], 2)
resid = nl - opened.mean(2)
mask = resid > .06
# diffraction spikes are long and thin: open along lines too
mask |= (nl - nd.grey_opening(nl, footprint=np.ones((1, 15)))) > .12
mask |= (nl - nd.grey_opening(nl, footprint=np.ones((15, 1)))) > .12
mask = nd.binary_dilation(mask, iterations=3)
gas = neb.copy()
smooth = np.stack([nd.gaussian_filter(np.where(mask, np.nan, neb[..., i]), 0) for i in range(3)], 2)
# fill the holes from their surroundings (normalised convolution)
w = (~mask).astype('f4')
for s in (3, 7, 15):
    num = np.stack([nd.gaussian_filter(neb[..., i] * w, s) for i in range(3)], 2); den = nd.gaussian_filter(w, s)[..., None]
    fill = num / np.maximum(den, 1e-4)
    gas = np.where(mask[..., None] & (den > .15), fill, gas);
    mask = mask & ~(den[..., 0] > .15); w = (~mask).astype('f4'); neb = gas
webp(gas, 'nebula.webp', 86, (2048, 1186))
# the stars themselves: blobs of the residual, their centre, brightness and colour
src = np.asarray(Image.open(os.path.join(SRC, 'weic2205a.tif')).convert('RGB')).astype('f4') / 255
res = np.clip(src.mean(2) - gas.mean(2), 0, None)
lab, nlab = nd.label(res > .08)
idx = np.arange(1, nlab + 1)
flux = nd.sum(res, lab, idx); cy, cx = np.array(nd.center_of_mass(res, lab, idx)).T
keep = np.argsort(-flux)[:1400]
cols = np.array([src[int(cy[i]), int(cx[i])] for i in keep])
st = np.zeros(len(keep), dtype=[('u', '<u2'), ('v', '<u2'), ('r', 'u1'), ('g', 'u1'), ('b', 'u1'), ('m', 'u1')])
st['u'] = (cx[keep] / src.shape[1] * 65535).astype('u2'); st['v'] = (cy[keep] / src.shape[0] * 65535).astype('u2')
st['r'], st['g'], st['b'] = [(np.clip(cols[:, i], 0, 1) * 255).astype('u1') for i in range(3)]
fl = flux[keep]; st['m'] = (np.clip(np.log(fl / fl.min()) / np.log(fl.max() / fl.min()), 0, 1) * 255).astype('u1')
st.tofile(os.path.join(OUT, 'nebula-stars.bin')); print('nebula-stars.bin', len(st))

if '--depth' in sys.argv:
    import torch
    from transformers import AutoImageProcessor, AutoModelForDepthEstimation
    name = 'depth-anything/Depth-Anything-V2-Small-hf'
    proc = AutoImageProcessor.from_pretrained(name); model = AutoModelForDepthEstimation.from_pretrained(name).eval()
    img = Image.fromarray((gas * 255).astype('u1')).resize((1400, 811), Image.LANCZOS)
    inp = proc(images=img, return_tensors='pt')
    with torch.no_grad(): dd = model(**inp).predicted_depth[0].numpy()
    dd = np.asarray(Image.fromarray(dd).resize((1024, 593), Image.BICUBIC))
    dd = (dd - np.percentile(dd, 1)) / (np.percentile(dd, 99.5) - np.percentile(dd, 1))
    webp(np.clip(nd.gaussian_filter(dd, 1.2), 0, 1), 'nebula-depth.webp', 92)
