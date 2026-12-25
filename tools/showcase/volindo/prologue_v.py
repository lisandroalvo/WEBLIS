"""Volindo film openings from licensed Pexels footage (~/Projects/.weblis-prod/src/volindo/footage/LICENCES.md).
  python -I prologue_v.py <film 1|2> <footage_dir> <work_dir> <out_dir>
Writes <out_dir>/p_0001.png ... at 1600x1080, 25 fps, graded towards the films' evening look (charcoal shadows with
a little teal, warm brass highlights). The people and places are stock: the world around the product, never
Volindo's agents, clients or hotels. Shots with face masks (7820475 after 4.4 s) are not used.
  Film 01: Cancún beach and resorts -> the hotel zone -> an agent at work -> her hands on the keys
  Film 02: the brass bell -> a hand rings it -> the lobby chandelier -> a room with a water view"""
import os, sys, subprocess, shutil
import numpy as np
from PIL import Image, ImageEnhance

FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg')
W, H = 1600, 1080

# clip, start s, frames, crop x-centre (0..1), zoom drift (start, end), saturation[, crop y-centre (0..1)]
SHOTS = {
    '1': [('38456740.mp4', .4, 46, .50, (1.0, 1.05), .85),
          ('36133897.mp4', 1.0, 44, .55, (1.04, 1.0), .82),
          ('8682322.mp4', 21.0, 44, .40, (1.0, 1.04), .80),
          ('8682322.mp4', 38.0, 51, .30, (1.55, 1.62), .80, .78)],  # hands on the keys (35331912 dropped: shirt logo, printed mug)
    '2': [('5378937.mp4', 1.0, 52, .45, (1.0, 1.05), .9),
          ('7820475.mp4', .4, 44, .50, (1.02, 1.0), .85),
          ('34555902.mp4', 1.0, 40, .50, (1.25, 1.28), .9, .0),     # cropped above a venue sign
          ('39024331.mp4', 1.2, 49, .45, (1.0, 1.04), .82)],
}


def grade(im, sat):
    im = ImageEnhance.Color(im).enhance(sat)
    a = np.asarray(im).astype(float) / 255
    lum = a @ np.array([.299, .587, .114])
    sh = (1 - lum)[..., None] ** 2; hi = lum[..., None] ** 2
    a = a + sh * np.array([-.012, .010, .016]) + hi * np.array([.035, .012, -.03])   # teal shadows, warm highlights
    a = (a - .5) * 1.05 + .5 - .015
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))


def fit(im, cx, z, cy=.5):
    s = H / im.height * z; im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x0 = int(min(max(im.width * cx - W / 2, 0), im.width - W)); y0 = int((im.height - H) * cy)
    return im.crop((x0, y0, x0 + W, y0 + H))


def main(film, src, work, out):
    os.makedirs(out, exist_ok=True); n = 0
    for i, (clip, t0, nf, cx, (z0, z1), sat, *cy) in enumerate(SHOTS[film]):
        d = os.path.join(work, f'f{film}s{i}'); shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
        subprocess.run([FF, '-v', 'error', '-y', '-ss', str(t0), '-i', os.path.join(src, clip), '-vf', 'fps=25',
                        '-frames:v', str(nf), d + '/f_%04d.png'], check=True)
        fs = sorted(os.listdir(d))
        for j, f in enumerate(fs):
            z = z0 + (z1 - z0) * j / max(1, len(fs) - 1); n += 1
            grade(fit(Image.open(os.path.join(d, f)).convert('RGB'), cx, z, *cy), sat).save(f'{out}/p_{n:04d}.png')
        print(f'shot {i}: {clip} {len(fs)} frames')
    print('prologue', film, n, 'frames ->', out)


if __name__ == '__main__':
    main(*sys.argv[1:5])
