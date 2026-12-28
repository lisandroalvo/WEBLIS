"""Captain film openings from licensed Pexels footage (~/Projects/.weblis-prod/src/captain/footage/LICENCES.md).
  python -I prologue_c.py <film 1|2> <footage_dir> <out_dir>
Writes <out_dir>/p_0001.png ... at 1600x1080, 25 fps, graded black and white with a faint warm split, like the
black-and-white photography of the owner's design. The men are stock: context for a morning routine, never
Captain's customers. No product, label or brand is readable.
  Film 01: water over a face -> a towel -> cream -> a man in a robe at an arched mirror
  Film 02: plain black jars by a basin -> water on a glass bottle -> a face close-up -> a bearded man on black"""
import os, sys, subprocess, shutil
import numpy as np
from PIL import Image

FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); W, H = 1600, 1080
# clip, start s, frames, crop x-centre, zoom (start, end), exposure, saturation
SHOTS = {
    '1': [('4249232.mp4', 0.2, 50, .50, (1.0, 1.05), 1.05, 0),
          ('4249229.mp4', 13.0, 50, .50, (1.05, 1.0), 1.05, 0),
          ('5891043.mp4', 9.0, 45, .50, (1.0, 1.05), 1.0, 0),
          ('7614370.mp4', 11.5, 40, .50, (1.04, 1.0), 1.0, 0)],
    '2': [('5891051.mp4', 0.2, 55, .50, (1.0, 1.05), 1.0, 0),
          ('7815723.mp4', 3.0, 45, .50, (1.05, 1.0), 1.05, 0),
          ('9710161.mp4', 2.0, 40, .50, (1.0, 1.04), 1.0, 0),
          ('6415878.mp4', 10.0, 45, .50, (1.04, 1.0), 1.05, 0)],
}

def grade(im, exp, sat):
    """Black and white, a gentle S-curve, a faint warm split in the highlights and cool in the shadows."""
    a = np.asarray(im).astype(float) / 255
    g = a @ np.array([.30, .59, .11]); g = np.clip(g * exp, 0, 1)
    g = g + .18 * (g - .5) * (1 - np.abs(2 * g - 1))             # S-curve
    g = np.clip(g, 0, 1)[..., None]
    a = g + g ** 2 * np.array([.020, .008, -.016]) + (1 - g) ** 3 * np.array([-.004, 0, .010])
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
