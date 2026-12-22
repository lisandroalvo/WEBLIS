"""Resumable, fault-tolerant Blender frame renderer for any showcase scene script.

Generalises the Travelers Video 04 driver. A Metal GPU fault makes Blender either hang or exit, so frames are
rendered in chunks with a watchdog, and every chunk is checkpointed by the PNGs already on disk.

  python render_frames.py --script travelers/anim_v4.py --args "<ui_dir> <out_dir>" --out <out_dir> \
      --range 1-550 [--chunk 10] [--nomb 128-206,478-505] [--spf 40] [--min-free-gb 5] [--env FINAL=1 SPP=48]

The scene script must accept `-- <args...> <start> <end> [percent]` and write <out>/r_####.png (the convention of
every Travelers anim_*.py). Retry ladder for a frame still missing after its chunk (bounded):
  1. the frame alone, as configured;          2. the frame alone with NOMB=1 (no motion blur);
  3. the frame alone with CYCLES_DEVICE=CPU (scripts that use blender/render_setup.py honour it).
Ranges listed in --nomb skip straight to motion blur off (known GPU-fault ranges, see docs/portfolio/rendering-pipeline.md).
Stops before a chunk if free disk space falls below --min-free-gb. Log: <out>/render.log. Re-running resumes."""
import argparse, os, shutil, subprocess, sys, time

BLENDER = os.environ.get('BLENDER', '/Applications/Blender.app/Contents/MacOS/Blender')
HERE = os.path.dirname(os.path.abspath(__file__)); SHOWCASE = os.path.dirname(HERE)

def ranges(spec):
    out = set()
    for part in filter(None, (spec or '').split(',')):
        a, _, b = part.partition('-'); out.update(range(int(a), int(b or a) + 1))
    return out

def ok(path):
    """A frame counts as done when it exists, is non-empty and has a complete PNG trailer."""
    try:
        if os.path.getsize(path) < 1024: return False
        with open(path, 'rb') as f: f.seek(-12, 2); return f.read().endswith(b'IEND\xaeB`\x82')
    except OSError: return False

def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--script', required=True, help='scene script, relative to tools/showcase or absolute')
    ap.add_argument('--args', required=True, help='arguments before <start> <end>, e.g. "<ui_dir> <out_dir>"')
    ap.add_argument('--out', required=True, help='directory the script writes r_####.png into')
    ap.add_argument('--range', required=True); ap.add_argument('--chunk', type=int, default=10)
    ap.add_argument('--percent', type=int, default=100); ap.add_argument('--nomb', default='')
    ap.add_argument('--spf', type=int, default=40, help='watchdog seconds per frame')
    ap.add_argument('--launch', type=int, default=60, help='watchdog seconds per Blender launch')
    ap.add_argument('--min-free-gb', type=float, default=5); ap.add_argument('--env', nargs='*', default=[])
    ap.add_argument('--pattern', default='r_{:04d}.png'); ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    script = a.script if os.path.isabs(a.script) else os.path.join(SHOWCASE, a.script)
    first, _, last = a.range.partition('-'); first, last = int(first), int(last or first)
    nomb = ranges(a.nomb); base_env = dict(os.environ, **dict(e.split('=', 1) for e in a.env))
    os.makedirs(a.out, exist_ok=True); logf = open(os.path.join(a.out, 'render.log'), 'a')
    def log(msg):
        line = time.strftime('%H:%M:%S ') + msg; print(line, flush=True); logf.write(line + '\n'); logf.flush()
    frame = lambda f: os.path.join(a.out, a.pattern.format(f))
    missing = lambda s, e: [f for f in range(s, e + 1) if not ok(frame(f))]

    def run(s, e, extra):
        cmd = [BLENDER, '-b', '-P', script, '--', *a.args.split(), str(s), str(e), str(a.percent)]
        if a.dry_run: log(f'DRY {s}-{e} {extra} {" ".join(cmd)}'); return
        env = dict(base_env, **extra); limit = a.launch + a.spf * (e - s + 1)
        with open(os.path.join(a.out, 'blender.log'), 'a') as bl:
            p = subprocess.Popen(cmd, cwd=os.path.dirname(script), env=env, stdout=bl, stderr=subprocess.STDOUT)
            try: p.wait(timeout=limit)
            except subprocess.TimeoutExpired:
                p.terminate()
                try: p.wait(10)
                except subprocess.TimeoutExpired: p.kill()
                log(f'watchdog: {s}-{e} {extra} hung > {limit}s, killed')

    t0 = time.time(); log(f'start {first}-{last} chunk {a.chunk} nomb={a.nomb or "-"} env={a.env}')
    for c in range(first, last + 1, a.chunk):
        e = min(last, c + a.chunk - 1); todo = missing(c, e)
        if not todo: continue
        free = shutil.disk_usage(a.out).free / 1e9
        if free < a.min_free_gb: log(f'STOP: {free:.1f} GB free < {a.min_free_gb} GB'); break
        forced = {'NOMB': '1'} if any(f in nomb for f in todo) else {}
        run(todo[0], e, forced)
        if a.dry_run: continue
        for f in missing(c, e):                                       # bounded retry ladder
            for extra in ({**forced}, {'NOMB': '1'}, {'NOMB': '1', 'CYCLES_DEVICE': 'CPU'}):
                if extra == forced and forced: continue               # chunk already ran this way
                run(f, f, extra)
                if ok(frame(f)): log(f'frame {f} recovered with {extra or "defaults"}'); break
            else: log(f'frame {f} FAILED after retries')
        done = sum(ok(frame(f)) for f in range(first, last + 1))
        log(f'chunk {c}-{e} done; {done}/{last - first + 1} frames; {time.time() - t0:.0f}s')
    left = missing(first, last)
    log(f'END {first}-{last} in {time.time() - t0:.0f}s; missing: {left if left else "none"}')
    sys.exit(1 if left else 0)

if __name__ == '__main__': main()
