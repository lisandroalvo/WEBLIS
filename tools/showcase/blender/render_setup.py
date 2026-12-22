"""Shared render configuration for showcase scene scripts (Blender side).

Call `configure(scene, final)` right after building the scene. Environment switches, set by the caller or by
common/render_frames.py's retry ladder:
  FINAL=1            Cycles at the scene's resolution (else Eevee preview)
  SPP=48             Cycles samples (adaptive threshold .02, OpenImageDenoise)
  NOMB=1             motion blur off (Metal on an M2 Pro faults when motion blur meets thin animated cards)
  CYCLES_DEVICE=CPU  render on the CPU instead of the Metal GPU (slow fallback)
  SHUTTER=.4         motion-blur shutter
Presets for lighting and devices stay in phone.py / phone2.py / graphics3d.py; see docs/portfolio/rendering-pipeline.md."""
import os
import bpy

def env(name, default=None):
    v = os.environ.get(name); return default if v in (None, '') else v

def configure(scene=None, final=None, eevee_taa=24):
    s = scene or bpy.context.scene
    final = (env('FINAL', '0') == '1') if final is None else final
    s.render.use_motion_blur = env('NOMB', '0') != '1'
    s.render.motion_blur_shutter = float(env('SHUTTER', .4))
    if not final:
        s.render.engine = 'BLENDER_EEVEE'
        try: s.eevee.taa_render_samples = eevee_taa
        except AttributeError: pass
        return s
    s.render.engine = 'CYCLES'; c = s.cycles
    c.samples = int(env('SPP', 48)); c.use_adaptive_sampling = True; c.adaptive_threshold = .02
    c.use_denoising = True
    try: c.denoiser = 'OPENIMAGEDENOISE'
    except TypeError: pass
    c.max_bounces, c.glossy_bounces, c.transmission_bounces = 6, 4, 4      # same as the approved Video 02 final
    s.render.use_persistent_data = True
    device = env('CYCLES_DEVICE', 'GPU').upper()
    if device == 'CPU':
        c.device = 'CPU'
    else:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'METAL'; prefs.get_devices()
        for d in prefs.devices: d.use = True
        c.device = 'GPU'
    return s
