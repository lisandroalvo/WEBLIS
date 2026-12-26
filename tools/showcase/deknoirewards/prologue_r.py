"""Dek Noi Rewards film openings from licensed Pexels footage (~/Projects/.weblis-prod/src/dek-noi-rewards/footage/LICENCES.md).
  python -I prologue_r.py <film 1|2> <footage_dir> <screens_dir> <work_dir> <out_dir>
Writes <out_dir>/p_0001.png ... at 1600x1080, 25 fps, graded towards the films' noon look: warm sunlit whites,
reds and yellows kept, everything else a touch quieter. The blank phone in 6177770 gets the owner's Bill Review
tracked onto its glass (common/screen_track.py). The people and places are stock: the world around the product, never
Dek Noi's shop, staff or members.
  Film 01: a receipt prints at a card terminal -> Bill Review in hand
28827282 (a cashier with a terminal) is not used: an emblem on her shirt shows at the frame edge.
  Film 02: a bottle of water from the cooler -> sweets scooped into a bag -> jelly sweets -> sweets in hand
6539945 (a shop counter) is not used: brand packaging is readable on the shelves."""
import os, sys, subprocess, shutil
import numpy as np
from PIL import Image, ImageEnhance

HERE = os.path.dirname(os.path.abspath(__file__))
TRACK = os.path.join(HERE, '..', 'common', 'screen_track.py')
FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); PY = sys.executable
W, H = 1600, 1080

# clip, start s, frames, screen (or None), phone-up vector, crop x-centre, zoom (start, end), exposure, saturation
SHOTS = {
    '1': [('5240825.mp4', 0.0, 75, None, None, .52, (1.08, 1.0), 1.02, .95),
          ('6177770.mp4', 1.0, 110, 'bills-cover-hd.png', '0,-1@1100,500', .56, (1.35, 1.5), 1.0, .95)],
    '2': [('8979646.mp4', 2.0, 45, None, None, .55, (1.0, 1.06), 1.0, .92),
          ('27604363.mp4', 0.1, 45, None, None, .45, (1.08, 1.0), .98, .95),
          ('8670648.mp4', 0.3, 45, None, None, .50, (1.0, 1.06), 1.0, .95),
          ('8670786.mp4', 1.4, 50, None, None, .55, (1.12, 1.04), 1.0, .95)],
}


def run(*a):
    subprocess.run([str(x) for x in a], check=True)


def grade(im, exp, sat):
    a = np.asarray(im).astype(float) / 255
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    warm = np.clip((np.minimum(r, np.maximum(g, r * .4)) - b) * 3, 0, 1)[..., None]   # keep reds and yellows
    grey = (a @ np.array([.299, .587, .114]))[..., None]
    a = grey + (a - grey) * (sat + (1.08 - sat) * warm)
    a = np.clip(a * exp, 0, 1) ** .97
    lum = (a @ np.array([.299, .587, .114]))[..., None]
    a = a + lum ** 2 * np.array([.020, .008, -.024])                    # warm noon highlights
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
