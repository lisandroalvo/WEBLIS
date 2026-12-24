"""Second Servings film openings from licensed Pexels footage (see ~/Projects/.weblis-prod/src/second-servings/footage/LICENSES.md).
  python -I prologue_b.py <film 1|2> <footage_dir> <screens_dir> <work_dir> <out_dir>
Writes <out_dir>/p_0001.png ... at 1600x1080, 25 fps, graded towards the films' fresh late-morning look. Shots with a
blank phone get one of the owner's screens tracked onto the glass (common/screen_track.py; the exports without the
3D phone's island: these phones have their own notch). The people and places are stock: shown as the world around
the product, never as Second Servings' users, donors or partners.
  Film 01: ripe tomatoes -> filling a bag with produce -> photographing vegetables -> a thumb on the dashboard
  Film 02: volunteers packing boxes -> a food box handed over -> picking apples -> the pick-up list in hand"""
import os, sys, subprocess, shutil
import numpy as np
from PIL import Image, ImageEnhance

HERE = os.path.dirname(os.path.abspath(__file__))
TRACK = os.path.join(HERE, '..', 'common', 'screen_track.py')
FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'); PY = sys.executable
W, H = 1600, 1080

# clip, start s, frames, turn 180, screen (or None), phone-up vector after turning [@seed x,y on the phone], crop x-centre (0..1), saturation
SHOTS = {
    '1': [('4139161-hd_1920_1080_30fps.mp4', 1.0, 30, False, None, None, .50, .95),
          ('4818228-uhd_2560_1440_30fps.mp4', 3.0, 40, False, None, None, .55, .95),
          ('4959731-uhd_2560_1440_24fps.mp4', 2.0, 40, False, None, None, .55, .90),
          ('6278827-uhd_2560_1440_30fps.mp4', 14.0, 75, False, 'home-6-hd.png', '0,-1', .52, .90)],
    '2': [('6590944-uhd_2732_1440_25fps.mp4', 4.0, 40, False, None, None, .50, .90),
          ('6590941-uhd_2732_1440_25fps.mp4', 2.0, 40, False, None, None, .45, .90),
          ('4122163-uhd_2560_1440_25fps.mp4', 3.0, 35, False, None, None, .50, .95),
          ('6278830-uhd_2560_1440_30fps.mp4', 2.0, 70, False, 'pickups-hd.png', '.04,-1@950,820', .45, .90)],
}


def run(*a):
    subprocess.run([str(x) for x in a], check=True)


def grade(im, sat):
    im = ImageEnhance.Color(im).enhance(sat)
    a = np.asarray(im).astype(float)
    a = a * np.array([1.02, 1.0, .975]) + np.array([4, 4, 2])      # fresh and a little warm, shadows lifted
    a = (a - 128) * 1.03 + 128
    return Image.fromarray(np.clip(a, 0, 255).astype(np.uint8))


def fit(im, cx):
    s = H / im.height; im = im.resize((round(im.width * s), H), Image.LANCZOS)
    x0 = int(min(max(im.width * cx - W / 2, 0), im.width - W)); return im.crop((x0, 0, x0 + W, H))


def main(film, src, scr, work, out):
    os.makedirs(out, exist_ok=True); n = 0
    for i, (clip, t0, nf, turn, screen, up, cx, sat) in enumerate(SHOTS[film]):
        d = os.path.join(work, f'f{film}s{i}'); shutil.rmtree(d, ignore_errors=True); os.makedirs(d + '/in')
        vf = 'fps=25' + (',hflip,vflip' if turn else '')
        run(FF, '-v', 'error', '-y', '-ss', t0, '-i', os.path.join(src, clip), '-vf', vf, '-frames:v', nf, d + '/in/f_%04d.png')
        fd = d + '/in'
        if screen:
            up, _, seed = up.partition('@')   # optional seed point on the phone (another white object is bigger)
            run(PY, '-I', TRACK, 'track', fd, d + '/track.json', '--up', up, *(['--seed', seed] if seed else []))
            run(PY, '-I', TRACK, 'comp', fd, d + '/track.json', os.path.join(scr, screen), d + '/out')
            fd = d + '/out'
        for f in sorted(os.listdir(fd)):
            n += 1; grade(fit(Image.open(os.path.join(fd, f)).convert('RGB'), cx), sat).save(f'{out}/p_{n:04d}.png')
        print(f'shot {i}: {clip} {nf} frames')
    print('prologue', film, n, 'frames ->', out)


if __name__ == '__main__':
    main(*sys.argv[1:6])
