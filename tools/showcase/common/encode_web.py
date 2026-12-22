"""Encode a showcase film master into website delivery files (the settings used for the approved Travelers Video 02).

  python encode_web.py <master.mp4> <out_dir> <name> [--poster-frame 320] [--fps 25] [--mp4-crf 27] [--webm-crf 34]

Writes <out_dir>/<name>.mp4 (H.264 high, yuv420p, faststart), <name>.webm (VP9, two-pass-free constant quality),
<name>-poster.jpg (the given frame), then prints sizes. Masters stay outside the repo
(~/Projects/.weblis-prod/masters/<project>/); only these delivery files go under assets/showcase/<project>/media/."""
import argparse, os, subprocess

FF = os.environ.get('FFMPEG', os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg'))

def main():
    ap = argparse.ArgumentParser(); ap.add_argument('master'); ap.add_argument('out'); ap.add_argument('name')
    ap.add_argument('--poster-frame', type=int, default=1); ap.add_argument('--fps', type=float, default=25)
    ap.add_argument('--mp4-crf', type=int, default=27); ap.add_argument('--webm-crf', type=int, default=34)
    a = ap.parse_args(); os.makedirs(a.out, exist_ok=True); o = lambda ext: os.path.join(a.out, a.name + ext)
    run = lambda *c: subprocess.run([FF, '-v', 'error', '-y', *c], check=True)
    run('-i', a.master, '-an', '-c:v', 'libx264', '-preset', 'slow', '-crf', str(a.mp4_crf), '-profile:v', 'high',
        '-pix_fmt', 'yuv420p', '-movflags', '+faststart', o('.mp4'))
    run('-i', a.master, '-an', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', str(a.webm_crf), '-row-mt', '1',
        '-deadline', 'good', '-cpu-used', '2', '-pix_fmt', 'yuv420p', o('.webm'))
    t = max(0, (a.poster_frame - 1) / a.fps)
    run('-ss', f'{t:.3f}', '-i', a.master, '-frames:v', '1', '-q:v', '3', o('-poster.jpg'))
    for ext in ('.mp4', '.webm', '-poster.jpg'): print(f'{o(ext)}  {os.path.getsize(o(ext)) / 1e6:.2f} MB')

if __name__ == '__main__': main()
