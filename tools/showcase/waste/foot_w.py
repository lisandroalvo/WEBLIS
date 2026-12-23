"""Extract licensed footage segments as 25 fps frame sequences for the compositors.
  python -I foot_w.py <footage_dir> <out_dir> <scale K> <name>=<file>@<start_s>+<frames> ...
Each frame is scaled to height 600*K (a little larger than the 540*K film, so the compositor can push in) as JPEG q95."""
import sys, os, subprocess
FF = os.path.expanduser('~/Projects/.weblis-prod/bin/ffmpeg')
SRC, OUT, K = sys.argv[1], sys.argv[2], int(sys.argv[3])
for spec in sys.argv[4:]:
    name, rest = spec.split('='); fn, tail = rest.split('@'); st, n = tail.split('+')
    d = os.path.join(OUT, name); os.makedirs(d, exist_ok=True)
    subprocess.run([FF, '-v', 'error', '-y', '-ss', st, '-i', os.path.join(SRC, fn), '-vf', f'fps=25,scale=-2:{600 * K}:flags=lanczos',
                    '-frames:v', n, '-q:v', '2', os.path.join(d, 'f_%04d.jpg')], check=True)
    print(name, len(os.listdir(d)))
