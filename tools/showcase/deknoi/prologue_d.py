"""Dek Noi Dashboard film openings from licensed Pexels footage (~/Projects/.weblis-prod/src/dek-noi/footage/LICENCES.md).
  python -I prologue_d.py <film 1|2> <footage_dir> <screens_dir> <work_dir> <out_dir>
Writes <out_dir>/p_0001.png ... at 1600x1080, 25 fps, graded towards the films' after-hours look: cool, low-key,
reds kept and everything else pulled back. The blank phone in 6787191 gets the owner's Overview tracked onto its
glass (common/screen_track.py). The people and places are stock: the world around the product, never Dek Noi's
shop, staff or suppliers. 10161763 (the shopkeeper) is not used: a soft-drink brand is readable beside him.
  Film 01: empty shelves -> a sale keyed in at the till -> the Overview in hand
  Film 02: unloading the delivery -> boxes onto the shelf -> scanning stock -> a phone scanning a carton"""
import os, sys, subprocess, shutil
import numpy as np
from PIL import Image, ImageEnhance

HERE = os.path.dirname(os.path.abspath(__file__))
TRACK = os.path.join(HERE, '..', 'common', 'screen_track.py')
FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); PY = sys.executable
W, H = 1600, 1080

# clip, start s, frames, screen (or None), phone-up vector, crop x-centre, zoom (start, end), exposure, saturation
SHOTS = {
    '1': [('3929080.mp4', 2.0, 55, None, None, .50, (1.0, 1.06), .80, .55),
          ('3970164.mp4', 3.0, 55, None, None, .40, (1.04, 1.0), .78, .70),
          ('6787191.mp4', 2.0, 75, 'overview-cover-hd.png', '0,-1@1248,800', .49, (1.55, 1.70), .62, .70)],
    '2': [('4295731.mp4', 4.0, 45, None, None, .45, (1.0, 1.05), .80, .65),
          ('6170331.mp4', 1.0, 40, None, None, .50, (1.05, 1.0), .78, .65),
          ('4292902.mp4', 2.0, 45, None, None, .70, (1.0, 1.05), .80, .65),
          ('7287306.mp4', 4.0, 55, None, None, .45, (1.0, 1.06), .78, .65)],
}


def run(*a):
    subprocess.run([str(x) for x in a], check=True)


def grade(im, exp, sat):
    a = np.asarray(im).astype(float) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    red = np.clip((r - np.maximum(g, b)) * 3, 0, 1)[..., None]          # keep reds, pull the rest back
    grey = (a @ np.array([.299, .587, .114]))[..., None]
    a = grey + (a - grey) * (sat + (1.1 - sat) * red)
    a = a * exp
    a = np.clip(a, 0, 1) ** 1.12                                                        # deeper shadows
    lum = (a @ np.array([.299, .587, .114]))[..., None]
    a = a + (1 - lum) ** 2 * np.array([-.010, .002, .014])               # cool fluorescent shadows
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))


def fit(im, cx, z):
    s = H / im.height * z; im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x0 = int(min(max(im.width * cx - W / 2, 0), im.width - W)); y0 = (im.height - H) // 2
    return im.crop((x0, y0, x0 + W, y0 + H))


def main(film, src, scr, work, out):
    os.makedirs(out, exist_ok=True); n = 0
    for f in os.listdir(out):
        if f.startswith('p_'): os.remove(os.path.join(out, f))
    for i, (clip, t0, nf, screen, up, cx, (z0, z1), exp, sat) in enumerate(SHOTS[film]):
        d = os.path.join(work, f'f{film}s{i}'); shutil.rmtree(d, ignore_errors=True); os.makedirs(d + '/in')
        run(FF, '-v', 'error', '-y', '-ss', t0, '-i', os.path.join(src, clip), '-vf', 'fps=25', '-frames:v', nf, d + '/in/f_%04d.png')
        fd = d + '/in'
        if screen:
            up, _, seed = up.partition('@')   # seed point on the phone: the white desk is a bigger bright region
            run(PY, '-I', TRACK, 'track', fd, d + '/track.json', '--up', up, *(['--seed', seed] if seed else []))
            run(PY, '-I', TRACK, 'comp', fd, d + '/track.json', os.path.join(scr, screen), d + '/out')
            fd = d + '/out'
        fs = sorted(os.listdir(fd))
        for j, f in enumerate(fs):
            z = z0 + (z1 - z0) * j / max(1, len(fs) - 1); n += 1
            grade(fit(Image.open(os.path.join(fd, f)).convert('RGB'), cx, z), exp, sat).save(f'{out}/p_{n:04d}.png')
        print(f'shot {i}: {clip} {len(fs)} frames')
    print('prologue', film, n, 'frames ->', out)


if __name__ == '__main__':
    main(*sys.argv[1:6])
