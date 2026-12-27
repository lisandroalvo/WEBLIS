# Rendering pipeline (Blender, compositing, encoding)

## Environment (verified 2026-12-21)
M2 Pro, 16 GB, macOS 14.5. Blender 5.3 at `/Applications/Blender.app` (Cycles on Metal GPU, Eevee). FFmpeg 7.1 at
`~/Projects/.weblis-prod/bin/ffmpeg` (no ffprobe). Python venv `~/Projects/.weblis-prod/venv` (run with `-I`):
Pillow, numpy, resvg_py. Font: `~/Projects/.weblis-prod/fonts/Outfit.ttf`. Masters: `~/Projects/.weblis-prod/masters/<project>/`.

## Shared pieces — implemented
| Piece | File | Notes |
|---|---|---|
| Phone (procedural iPhone: bevels, titanium band, glass, buttons, antenna lines, screen with image or image sequence) | `tools/showcase/blender/phone2.py` (`build_phone`, `P` dimensions) | Used by every Travelers film. Older simpler phone: `phone.py`. |
| Studio lighting (key/fill/rim area lights, reflection cards, HDRI) | `phone2.studio()`, `studio_hdri()`, `card_light()` | `warm=0` cool, `warm=1` Travelers orange |
| Scene, keys, cards, area lights | `phone.py` (`reset_scene`, `key`, `card`, `area`) | cards = thin textured slabs for lifted UI |
| 3D graphics from app shapes | `graphics3d.py` (pin, globe) | Travelers-specific shapes; template for others |
| Render settings | `blender/render_setup.py` `configure(scene)` | env `FINAL`, `SPP`, `NOMB`, `CYCLES_DEVICE`, `SHUTTER`. New scripts should call it. |
| Resumable render driver | `common/render_frames.py` | chunks + watchdog + checkpoint (finished PNGs) + bounded retries (as is → no motion blur → CPU) + disk check |
| Web encode | `common/encode_web.py` | mp4 crf 27 faststart + VP9 webm crf 34 + poster |
| Review sheets | `common/tc_sheet.py`, `travelers/contact_sheet.py` | timecoded sheets; export contact sheet |

## Per-film pattern (as used for Travelers Video 02 / 04)
1. `ui_anim_*.py`: the in-screen animation as PNG frames at the screen's native aspect (390 px wide for
   animatics, `UIW=780` for finals) plus cut-outs for lifted cards.
2. `anim_*.py` (Blender): phone, camera, cards and light on one keyed timeline; transparent RGBA frames.
   Eevee 800×540 by default; `FINAL=1` Cycles 1600×1080.
3. `compose_*.py`: environment, footage, type, grade, grain; `SCALE=2` for 1600×1080; pipes to FFmpeg.
4. `encode_web.py`, then `tc_sheet.py` for review.
Timing on this Mac: animatic ≈ 4 min for 22 s; Cycles final ≈ 7–15 s a frame at 48 spp (550 frames ≈ 1.5–2 h).

## Hardware limitations (this Mac, not creative decisions)
- **Metal GPU page fault:** Cycles faults (Blender hangs or exits) when motion blur meets thin animated cards
  that appear/disappear, and when cards were hidden with scale 0. Fixes: hide with keyed visibility, never
  scale 0; render those frame ranges with `NOMB=1` (`render_frames.py --nomb`). Found on Travelers Video 04.
- 16 GB RAM: one Blender render at a time; persistent data on; avoid browser test runs during long renders when
  timing matters (they share the GPU).
- Sleep: the Mac sleeps overnight and a render then crawls (one frame took 30 min on Kitchen Tune-Up). Start
  finals with `caffeinate -i -m -s -w <run_finals pid>` on mains power; it ends with the render.
- Disk: keep ≥ 5 GB free (driver stops below `--min-free-gb`). A 1600×1080 RGBA frame ≈ 3–4 MB.

## Example
```
python tools/showcase/common/render_frames.py --script travelers/anim_v4.py \
  --args "$UI $OUT" --out "$OUT" --range 1-550 --nomb 128-206,478-505 --env FINAL=1 SPP=48
```

## Proposed, not implemented
- Laptop, tablet, monitor and browser-window models in the device library (build the first one when a project
  needs it: Gifts for Good, Waste Connections and Mediary are desktop-first).
- Wiring the existing Travelers scripts to `render_setup.py` (deferred so the running Video 04 render was not
  touched); render passes (separate shadow/reflection) for graphics that need them.

- Metal hang (Waste Connections, 2026-12-22): image planes with dithered alpha moving under motion blur hang Cycles Metal. Pass their frame ranges to `render_frames.py --nomb` up front instead of waiting for the watchdog.
- Metal wrong shadows, silently (DEK NOI Rewards, 2026-12-26): a window "gobo" built from overlapping thin boxes
  (four 4 m frame bars plus mullions, coplanar and overlapping) made the GPU lose the sun's shadow through it in
  horizontal bands, with no error in the log; at 16 spp it looked right, at 64–96 spp most of the frame was
  unshadowed. Enabling every device in `prefs.devices` also mixed the CPU in, splitting frames into CPU and GPU
  bands. Fixes: build such blockers as one flat mesh on a shared grid (no overlaps), and use the GPU only
  (`anim_r.py` `DEVICES=GPU`, the default; `DEVICES=CPU` renders correctly at ~50 s a frame). Always look at one
  full-quality frame before a long render: a matching Eevee preview does not prove the Cycles result.
