"""Kitchen Tune-Up film openings from licensed Pexels footage (~/Projects/.weblis-prod/src/kitchen-tune-up/footage/LICENCES.md).
  python -I prologue_k.py <film 1|2> <footage_dir> <out_dir>
Writes <out_dir>/p_0001.png ... at 1600x1080, 25 fps, graded towards the films' warm pendant look. The people and
kitchens are stock: context for the page's own steps, never Kitchen Tune-Up's work, staff or customers, never a
before/after.
  Film 01: a couple talking over their kitchen cabinets -> a designer choosing between door samples -> samples laid out
  Film 02: sanding a cabinet door -> a hinge screwed on -> a kitchen drawer opened -> a bright kitchen"""
import os, sys, subprocess, shutil
import numpy as np
from PIL import Image

FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); W, H = 1600, 1080
# clip, start s, frames, crop x-centre, zoom (start, end), exposure, saturation
SHOTS = {
    '1': [('4824593.mp4', 0.6, 80, .66, (1.0, 1.07), 1.0, .92),
          ('41120481.mp4', 3.0, 55, .50, (1.06, 1.0), 1.0, .92),
          ('41120483.mp4', 0.2, 50, .52, (1.0, 1.05), 1.0, .92)],
    '2': [('41120463.mp4', 2.0, 50, .52, (1.06, 1.0), 1.0, .92),
          ('7314250.mp4', 0.3, 45, .45, (1.0, 1.06), .98, .92),
          ('41120467.mp4', 0.2, 40, .50, (1.0, 1.04), 1.0, .92),
          ('19227875.mp4', 1.0, 50, .50, (1.08, 1.0), 1.0, .92)],
}

def grade(im, exp, sat):
    a = np.asarray(im).astype(float) / 255
    grey = (a @ np.array([.299, .587, .114]))[..., None]
    a = grey + (a - grey) * sat
    a = np.clip(a * exp, 0, 1) ** .98
    lum = (a @ np.array([.299, .587, .114]))[..., None]
    a = a + lum ** 2 * np.array([.024, .010, -.024]) + (1 - lum) ** 2 * np.array([.010, .003, -.008])
    return Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))

def fit(im, cx, z):
    s = H / im.height * z; im = im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)
    x0 = int(min(max(im.width * cx - W / 2, 0), im.width - W)); y0 = (im.height - H) // 2
    return im.crop((x0, y0, x0 + W, y0 + H))

def main(film, src, out):
    os.makedirs(out, exist_ok=True); n = 0; work = os.path.join(out, '_in')
    for f in os.listdir(out):
        if f.startswith('p_'): os.remove(os.path.join(out, f))
    for i, (clip, t0, nf, cx, (z0, z1), exp, sat) in enumerate(SHOTS[film]):
        shutil.rmtree(work, ignore_errors=True); os.makedirs(work)
        subprocess.run([FF, '-v', 'error', '-y', '-ss', str(t0), '-i', os.path.join(src, clip), '-vf', 'fps=25', '-frames:v', str(nf),
                        work + '/f_%04d.png'], check=True)
        fs = sorted(os.listdir(work))
        for j, f in enumerate(fs):
            z = z0 + (z1 - z0) * j / max(1, len(fs) - 1); n += 1
            grade(fit(Image.open(os.path.join(work, f)).convert('RGB'), cx, z), exp, sat).save(f'{out}/p_{n:04d}.png')
        print(f'shot {i}: {clip} {len(fs)} frames')
    shutil.rmtree(work, ignore_errors=True); print('prologue', film, n, 'frames ->', out)

if __name__ == '__main__':
    main(*sys.argv[1:4])
