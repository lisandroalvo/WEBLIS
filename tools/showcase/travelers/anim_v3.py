"""Video 02 animatic, "From inspiration to discovery" (Version 3 approval preview). Usage:
  Blender -b -P anim_v3.py -- <ui_dir> <out_dir> [start end] [percent]
Eevee, 800x540, 25 fps, frames 1-500, transparent background (the composite adds studio and footage).
The phone (phone2.py), camera and graphics are keyed separately on one master timeline:
  S1   1-62  spin-in from edge-on to three-quarter, feed          S5 250-325 push-through into the Miami map,
  S2  62-125 push towards the screen, feed swipe                             phone re-enters over Miami footage, pins drop
  S3 125-190 close on Kitty El.'s story opening                   S6 325-400 pin tap opens the place; phone swings to
  S4 190-250 phone moves left and turns; map tab, search "Miami"            the complementary angle
                                                                   S7 400-500 edge-on spin (cut back to the studio), pull-back,
                                                                              3D pins and the app-icon globe arrive
FINAL=1 [SPP=48] renders the approved final with Cycles at 1600x1080 (screen frames from ui_anim_v3.py at UIW=780)."""
import bpy, sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)) + '/../blender')
import importlib, phone, phone2, graphics3d
for m in (phone, phone2, graphics3d): importlib.reload(m)
from phone import reset_scene, key

argv = sys.argv[sys.argv.index('--') + 1:]
UI, OUT = argv[0], argv[1]
START = int(argv[2]) if len(argv) > 2 else 1
END = int(argv[3]) if len(argv) > 3 else 500
PCT = int(argv[4]) if len(argv) > 4 else 100

FINAL = os.environ.get('FINAL') == '1'                    # final: Cycles on the GPU at 1600x1080
s = reset_scene(res=(1600, 1080) if FINAL else (800, 540), engine='CYCLES' if FINAL else 'BLENDER_EEVEE', fps=25)
s.render.resolution_percentage = PCT; s.frame_start, s.frame_end = START, END
if FINAL:
    s.cycles.device = 'GPU'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'; prefs.get_devices()
    for d in prefs.devices: d.use = True
    s.cycles.samples = int(os.environ.get('SPP', '48')); s.cycles.use_denoising = True; s.cycles.denoiser = 'OPENIMAGEDENOISE'
    s.cycles.use_adaptive_sampling = True; s.cycles.adaptive_threshold = .02
    s.cycles.max_bounces = 6; s.cycles.glossy_bounces = 4; s.cycles.transmission_bounces = 4
    s.render.use_persistent_data = True
else:
    s.eevee.taa_render_samples = 24
s.render.use_motion_blur = True; s.render.motion_blur_shutter = .45
s.render.filepath = OUT + '/r_'

cam = bpy.data.objects.new('Cam', bpy.data.cameras.new('Cam')); bpy.context.collection.objects.link(cam)
cam.data.sensor_fit = 'VERTICAL'; cam.data.sensor_height = 24; cam.data.lens = 50; cam.data.clip_start = .005
s.camera = cam; cam.rotation_euler = (math.radians(90), 0, 0)
CAM = {1: (0, -.44, 0), 62: (.01, -.39, 0), 78: (.03, -.335, 0), 120: (.034, -.325, .002), 142: (.035, -.272, .018),
       180: (.035, -.276, .015), 202: (.02, -.35, 0), 240: (-.02, -.37, 0), 252: (-.04, -.33, 0),
       272: (-.042, -.085, -.006), 273: (0, -.38, 0), 296: (0, -.38, 0), 340: (.005, -.37, 0), 398: (-.005, -.36, 0),
       410: (0, -.38, 0), 440: (-.02, -.46, 0), 500: (-.022, -.475, 0)}
for f, p in CAM.items(): key(cam, f, loc=p)

ph = phone2.build_phone('Phone', screen=UI + '/ui_0001.png', sequence=(1, 500)); ph.rotation_mode = 'XYZ'
PH = {1: (.075, -.012, -8, 86, 4), 22: (.052, -.002, -4, -20, 2), 62: (.048, 0, -3, -12, 1.5), 125: (.036, .002, -2, -6, .8),
      150: (.036, .002, -1, -4, .5), 190: (.036, 0, -2, -8, 1), 230: (-.040, 0, -3, 14, -1.5), 252: (-.040, 0, -1, 3, -.3),
      272: (-.040, 0, -1, 3, -.3), 273: (.12, -.11, -20, -70, 10), 290: (.12, -.11, -20, -70, 10), 322: (.045, 0, -3, -16, 2),
      340: (.045, .001, -2, -10, 1.2), 365: (-.040, 0, -3, 15, -1.5), 398: (-.040, .001, -2, 11, -1),
      410: (-.010, 0, -4, -84, 4), 438: (.040, 0, -5, -24, 3), 470: (.041, .002, -4, -20, 2.5), 500: (.042, .003, -3.5, -17, 2)}
for f, (x, z, rx, ry, rz) in PH.items():
    key(ph, f, loc=(x, 0, z), rot=(math.radians(90 + rx), math.radians(-rz), math.radians(ry)))

G = []
for name, size, loc, f0 in (('PinA', .026, (.096, -.02, .030), 418), ('PinB', .019, (.090, .02, -.056), 426),
                            ('PinC', .014, (-.030, -.05, .056), 434)):
    p = graphics3d.pin_icon(name, size); p.location = loc; G.append((p, f0, size))
glb = graphics3d.app_globe('Globe', .017); glb.location = (-.022, 0, -.060); G.append((glb, 440, .017))
for o, f0, size in G:
    base = o.rotation_euler.copy(); o.rotation_mode = 'XYZ'
    key(o, 1, scale=(0, 0, 0)); key(o, f0, scale=(0, 0, 0)); key(o, f0 + 14, scale=(1.06,) * 3); key(o, f0 + 22, scale=(1, 1, 1))
    o.rotation_euler = (base.x, base.y, base.z + math.radians(-35)); o.keyframe_insert('rotation_euler', frame=f0)
    o.rotation_euler = (base.x, base.y, base.z + math.radians(12)); o.keyframe_insert('rotation_euler', frame=500)
    z0 = o.location.z; o.location.z = z0 - .02; o.keyframe_insert('location', frame=f0)
    o.location.z = z0; o.keyframe_insert('location', frame=f0 + 22); o.location.z = z0 + .004; o.keyframe_insert('location', frame=500)

def curves(o):
    ad = o.animation_data
    if not ad or not ad.action: return []
    try: return list(ad.action.fcurves)
    except Exception:
        return [fc for l in ad.action.layers for st in l.strips for cb in st.channelbags for fc in cb.fcurves]
CUT = {273}                                               # hard cuts: hold the previous value, then jump
for o in [cam, ph] + [g[0] for g in G]:
    for fc in curves(o):
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'; kp.easing = 'AUTO'; kp.handle_left_type = kp.handle_right_type = 'AUTO_CLAMPED'
            if int(kp.co.x) + 1 in CUT: kp.interpolation = 'CONSTANT'
# the spin-in and the edge-on whip: strong ease-out, not auto-smoothed
for o in (ph,):
    for fc in curves(o):
        for kp in fc.keyframe_points:
            if int(kp.co.x) in (1, 400 if False else -1, 410): kp.interpolation = 'EXPO'; kp.easing = 'EASE_OUT'

phone2.studio(subject=(.02, 0, 0), warm=.7)
phone2.studio_hdri(.75, 0.0)
if os.environ.get('SAVE_BLEND'): bpy.ops.wm.save_as_mainfile(filepath=OUT + '/anim_v3.blend')
bpy.ops.render.render(animation=True)
