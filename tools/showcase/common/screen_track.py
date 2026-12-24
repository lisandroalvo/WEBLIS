"""Track a blank (white) phone screen through a stock clip and put one of the owner's screens on it.

  python -I screen_track.py track <frames_dir> <out.json> --up dx,dy [--thr 0.78] [--seed x,y]
  python -I screen_track.py comp  <frames_dir> <track.json> <screen.png|screens_dir> <out_dir> [--glare 0.10]

track: per frame, the bright low-saturation region around last frame's quad is found (the screen), its four edges
       are fitted as lines with outlier rejection (thumbs and rounded corners drop out) and intersected; corners are
       then smoothed over time. --up says which way the top of the phone points in the image (e.g. 0,-1).
comp:  the screen image is warped onto the quad (homography) and shown only where the clip's screen was bright, so
       fingers, the notch and the bezel stay in front; the clip's own light falloff and a little of its glass
       reflection are kept. A screens_dir holds per-frame PNGs named like the clip frames.
Frames are PNGs from ffmpeg (f_0001.png ...). Needs numpy, scipy, Pillow."""
import json, os, sys, argparse
import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage as ndi


def frames(d):
    return sorted(f for f in os.listdir(d) if f.endswith('.png'))


def order(c, up):
    """Order 4 points as TL, TR, BR, BL relative to the phone's own up vector."""
    c = np.asarray(c, float); cen = c.mean(0)
    u = np.asarray(up, float); u /= np.linalg.norm(u); r = np.array([-u[1], u[0]])   # right, in image coords
    a = [(np.dot(p - cen, u), np.dot(p - cen, r)) for p in c]
    top = sorted(range(4), key=lambda i: -a[i][0])[:2]; bot = [i for i in range(4) if i not in top]
    tl, tr = sorted(top, key=lambda i: a[i][1]); bl, br = sorted(bot, key=lambda i: a[i][1])
    return c[[tl, tr, br, bl]]


def seed_quad(img, up, thr_abs=185, seed=None):
    m = img.min(2) > thr_abs
    lab, n = ndi.label(m)
    if seed is not None: k = lab[seed[1], seed[0]]
    else: k = np.argmax(ndi.sum(m, lab, range(1, n + 1))) + 1
    ys, xs = np.nonzero(lab == k); P = np.c_[xs, ys].astype(float)
    cen = P.mean(0); u = np.asarray(up, float); u /= np.linalg.norm(u); r = np.array([-u[1], u[0]])
    # PCA long axis, signed to agree with up
    w, v = np.linalg.eigh(np.cov((P - cen).T)); ax = v[:, 1]
    if np.dot(ax, u) < 0: ax = -ax
    bx = np.array([-ax[1], ax[0]])
    pu, pr = (P - cen) @ ax, (P - cen) @ bx
    q = [cen + ax * pu.max() + bx * pr.min(), cen + ax * pu.max() + bx * pr.max(),
         cen + ax * pu.min() + bx * pr.max(), cen + ax * pu.min() + bx * pr.min()]
    return order(q, up)


def fit_edges(mask, quad):
    """Fit 4 lines to the mask boundary, assigning boundary pixels to the nearest edge of last quad."""
    er = ndi.binary_erosion(mask, iterations=1); bd = mask & ~er
    ys, xs = np.nonzero(bd); P = np.c_[xs, ys].astype(float)
    lines = []
    for i in range(4):
        a, b = quad[i], quad[(i + 1) % 4]; d = b - a; L = np.linalg.norm(d); t_ = d / L; nrm = np.array([-t_[1], t_[0]])
        s = (P - a) @ t_; dist = (P - a) @ nrm
        sel = (s > .14 * L) & (s < .86 * L) & (np.abs(dist) < max(8, .06 * L))
        Q = P[sel]
        if len(Q) < 20: lines.append(None); continue
        for _ in range(3):   # refit, dropping points far from the line (thumbs, glare)
            c0 = Q.mean(0); w, v = np.linalg.eigh(np.cov((Q - c0).T)); dirv = v[:, 1]; nv = np.array([-dirv[1], dirv[0]])
            res = np.abs((Q - c0) @ nv); keep = res < max(1.5, 2.5 * np.median(res))
            if keep.sum() < 15: break
            Q = Q[keep]
        c0 = Q.mean(0); w, v = np.linalg.eigh(np.cov((Q - c0).T)); lines.append((c0, v[:, 1]))
    if any(l is None for l in lines): return None
    out = []
    for i in range(4):   # corner i = intersection of edge i-1 and edge i
        (p1, d1), (p2, d2) = lines[i - 1], lines[i]
        A = np.c_[d1, -d2]
        if abs(np.linalg.det(A)) < 1e-6: return None
        t = np.linalg.solve(A, p2 - p1); out.append(p1 + d1 * t[0])
    return np.array(out)


def poly_mask(shape, quad, grow=0):
    from PIL import ImageDraw
    c = quad.mean(0); q = c + (quad - c) * (1 + grow)
    im = Image.new('L', (shape[1], shape[0]), 0); ImageDraw.Draw(im).polygon([tuple(p) for p in q], fill=255)
    return np.asarray(im) > 0


def track(fd, out, up, thr, seed):
    fs = frames(fd); res = []
    img = np.asarray(Image.open(os.path.join(fd, fs[0])).convert('RGB')).astype(float)
    quad = seed_quad(img, up, seed=seed); first = True
    for f in fs:
        img = np.asarray(Image.open(os.path.join(fd, f)).convert('RGB')).astype(float)
        mn = img.min(2); sat = img.max(2) - mn
        inner = poly_mask(mn.shape, quad, -.12)
        ref = np.percentile(mn[inner], 60) if inner.any() else 200
        m = (mn > thr * ref) & (sat < 60) & poly_mask(mn.shape, quad, .10)
        m = ndi.binary_opening(m, iterations=2)
        lab, n = ndi.label(m)
        if n:
            ov = ndi.sum(inner, lab, range(1, n + 1)); m = lab == (np.argmax(ov) + 1)
            m = ndi.binary_fill_holes(m)
            for _ in range(6 if first else 1):   # the seed is a rough box: refine it a few times on frame one
                q = fit_edges(m, quad)
                if q is None: break
                if first or np.all(np.abs(q - quad) < 40): quad = order(q, up)
        first = False
        res.append(quad.tolist())
    R = np.array(res)   # temporal smoothing: centred moving average over 5 frames
    S = R.copy()
    for i in range(len(R)):
        S[i] = R[max(0, i - 2):i + 3].mean(0)
    json.dump({'frames': fs, 'quads': S.round(2).tolist(), 'up': up, 'size': list(img.shape[1::-1])}, open(out, 'w'))
    print('tracked', len(fs), 'frames ->', out)


def homography(src, dst):
    A = []
    for (x, y), (u, v) in zip(src, dst):
        A += [[x, y, 1, 0, 0, 0, -u * x, -u * y], [0, 0, 0, x, y, 1, -v * x, -v * y]]
    h = np.linalg.solve(np.array(A, float), np.array(dst, float).reshape(-1))
    return np.append(h, 1).reshape(3, 3)


def comp(fd, tj, scr, od, glare):
    T = json.load(open(tj)); os.makedirs(od, exist_ok=True)
    static = Image.open(scr).convert('RGB') if os.path.isfile(scr) else None
    for f, q in zip(T['frames'], T['quads']):
        fr = Image.open(os.path.join(fd, f)).convert('RGB'); a = np.asarray(fr).astype(float)
        S = static or Image.open(os.path.join(scr, f)).convert('RGB')
        sw, sh = S.size; q = np.array(q); c = q.mean(0); qg = c + (q - c) * 1.018   # cover the glass to its edges
        H = homography(qg, [(0, 0), (sw, 0), (sw, sh), (0, sh)])   # output px -> screen px (PIL wants inverse map)
        warped = S.transform(fr.size, Image.PERSPECTIVE, tuple((H / H[2, 2]).reshape(-1)[:8]), Image.BICUBIC)
        w = np.asarray(warped).astype(float)
        mn = a.min(2); sat = a.max(2) - mn
        quadm = poly_mask(mn.shape, q, .016)
        ref = np.percentile(mn[poly_mask(mn.shape, q, -.12)], 60)
        # soft key: fully the screen where the clip is bright and neutral, fading out over skin and bezel
        k = np.clip((mn / ref - .70) / .16, 0, 1) * np.clip((46 - sat) / 20, 0, 1) * quadm
        k = np.asarray(Image.fromarray((k * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(1.2))).astype(float) / 255
        shade = np.clip(ndi.gaussian_filter(mn, 9) / ref, .75, 1.08)[..., None]   # the clip's own light falloff
        lum = a.mean(2, keepdims=True); gl = np.clip(lum - ndi.gaussian_filter(lum, 25), 0, None) * glare
        out = w * shade + gl
        o = a * (1 - k[..., None]) + out * k[..., None]
        Image.fromarray(np.clip(o, 0, 255).astype(np.uint8)).save(os.path.join(od, f))
    print('composited', len(T['frames']), 'frames ->', od)


if __name__ == '__main__':
    ap = argparse.ArgumentParser(); ap.add_argument('mode'); ap.add_argument('a'); ap.add_argument('b'); ap.add_argument('c', nargs='?'); ap.add_argument('d', nargs='?')
    ap.add_argument('--up', default='0,-1'); ap.add_argument('--thr', type=float, default=.78); ap.add_argument('--seed'); ap.add_argument('--glare', type=float, default=.10)
    o = ap.parse_args()
    if o.mode == 'track':
        track(o.a, o.b, [float(v) for v in o.up.split(',')], o.thr, [int(v) for v in o.seed.split(',')] if o.seed else None)
    else:
        comp(o.a, o.b, o.c, o.d, o.glare)
