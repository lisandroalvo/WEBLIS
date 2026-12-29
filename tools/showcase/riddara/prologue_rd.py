"""Riddara film openings from licensed Pexels footage (~/Projects/.weblis-prod/src/riddara/footage/LICENCES.md).
  python -I prologue_rd.py <film 1|2> <footage_dir> <out_dir>
Writes <out_dir>/p_0001.png ... at 1600x1080, 25 fps. Graded like a showroom at dusk: a little contrast, cool
shadows, colour kept (the paint is the story). The cars and people are stock: context only, never Pinpat Auto
Chonburi's staff, customers or vehicles; no car brand is readable.
  Film 01: a Thai highway -> a pickup on an empty road (drone) -> a spray gun laying paint -> a painter in the booth
  Film 02: a charger going into a car's port (reversed) -> a hand holding the plug -> a mechanic -> a handshake and keys"""
import os, sys, subprocess, shutil
import numpy as np
from PIL import Image

FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); W, H = 1600, 1080
# clip, start s, frames, crop x-centre, zoom (start, end), exposure, reverse
SHOTS = {
    '1': [('5359848.mp4', 7.0, 40, .50, (1.06, 1.0), 1.0, False),
          ('4904748.mp4', 0.4, 45, .50, (1.0, 1.06), 1.0, False),
          ('8469673.mp4', 6.0, 45, .45, (1.05, 1.0), 1.05, False),
          ('8469678.mp4', 11.3, 42, .55, (1.0, 1.04), 1.05, False)],
    '2': [('13919859.mp4', 0.3, 45, .50, (1.0, 1.05), 1.1, True),
          ('9790002.mp4', 0.6, 40, .50, (1.05, 1.0), 1.0, False),
          ('6870348.mp4', 2.0, 40, .55, (1.0, 1.04), 1.0, False),
          ('7154208.mp4', 0.8, 50, .50, (1.04, 1.0), 1.0, False)],
    # EV direction (v2): the pickup leads. HERO = the site's own RD6 brand film (src/riddara/site/hero.mp4), used
    # full-frame with the owner's approval; only shots without its on-screen figures (they differ from the site's) and
    # without people. Cut points from scene detection: 0-1.2 light bar, 1.48-2.72 profile, 5.24-6.68 cockpit,
    # 10.56-11.32 door, 11.32-11.92 tailgate, 19.76-20.92 hairpin, 20.92-22.44 water.
    'ev1': [('HERO', 0.04, 22, .50, (1.0, 1.05), 1.0, False),
            ('HERO', 1.56, 28, .50, (1.04, 1.0), 1.15, False),
            ('HERO', 10.60, 17, .50, (1.0, 1.04), 1.0, False),
            ('HERO', 11.36, 13, .50, (1.0, 1.03), 1.0, False),
            ('HERO', 19.80, 26, .50, (1.0, 1.06), 1.0, False),
            ('HERO', 20.96, 36, .50, (1.05, 1.0), 1.0, False)],
    'ev2': [('13919859.mp4', 0.3, 45, .50, (1.0, 1.05), 1.1, True),
            ('HERO', 5.28, 34, .50, (1.0, 1.05), 1.1, False),
            ('9790002.mp4', 0.6, 40, .50, (1.05, 1.0), 1.0, False),
            ('9130073.mp4', 1.0, 40, .50, (1.0, 1.04), 1.0, False)],
}
HERO = os.path.expanduser('~/Projects/.weblis-prod/src/riddara/site/hero.mp4')

def grade(im, exp):
    a = np.asarray(im).astype(float) / 255 * exp
    lum = (a @ np.array([.30, .59, .11]))[..., None]
    a = lum + (a - lum) * .86                                     # a touch less saturated
    a = a + .14 * (a - .5) * (1 - np.abs(2 * a - 1))              # gentle S-curve
    a = a + (1 - lum) ** 3 * np.array([-.010, .002, .014]) + lum ** 2 * np.array([.006, .004, -.004])
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))

def fit(im, cx, z):
    s = max(H / im.height, W / im.width) * z; im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x0 = int(min(max(im.width * cx - W / 2, 0), im.width - W)); y0 = (im.height - H) // 2
    return im.crop((x0, y0, x0 + W, y0 + H))

def main(film, src, out):
    os.makedirs(out, exist_ok=True); n = 0; work = os.path.join(out, '_in')
    for f in os.listdir(out):
        if f.startswith('p_'): os.remove(os.path.join(out, f))
    for i, (clip, t0, nf, cx, (z0, z1), exp, rev) in enumerate(SHOTS[film]):
        shutil.rmtree(work, ignore_errors=True); os.makedirs(work)
        subprocess.run([FF, '-v', 'error', '-y', '-ss', str(t0), '-i', HERO if clip == 'HERO' else os.path.join(src, clip), '-vf', 'fps=25', '-frames:v', str(nf),
                        work + '/f_%04d.png'], check=True)
        fs = sorted(os.listdir(work))
        if rev: fs = fs[::-1]
        for j, f in enumerate(fs):
            z = z0 + (z1 - z0) * j / max(1, len(fs) - 1); n += 1
            grade(fit(Image.open(os.path.join(work, f)).convert('RGB'), cx, z), exp).save(f'{out}/p_{n:04d}.png')
        print(f'shot {i}: {clip} {len(fs)} frames')
    shutil.rmtree(work, ignore_errors=True); print('prologue', film, n, 'frames ->', out)

if __name__ == '__main__':
    main(*sys.argv[1:4])
